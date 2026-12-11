import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import { Rnd } from 'react-rnd';
import dayjs from 'dayjs';
import {
  Card,
  CardContent,
  Typography,
  CardActions,
  IconButton,
  Table,
  TableBody,
  TableRow,
  TableCell,
  Menu,
  MenuItem,
  CardMedia,
  TableFooter,
  Link,
  Tooltip,
  LinearProgress,
  Button,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import { alpha } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import RouteIcon from '@mui/icons-material/Route';
import SendIcon from '@mui/icons-material/Send';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import PendingIcon from '@mui/icons-material/Pending';
import DirectionsCarIcon from '@mui/icons-material/DirectionsCar';
import LocalParkingIcon from '@mui/icons-material/LocalParking';
import PlaceIcon from '@mui/icons-material/Place';
import FitScreenIcon from '@mui/icons-material/FitScreen';
import LocalGasStationIcon from '@mui/icons-material/LocalGasStation';
import BatteryStdIcon from '@mui/icons-material/BatteryStd';

import { useTranslation } from './LocalizationProvider';
import RemoveDialog from './RemoveDialog';
import PositionValue from './PositionValue';
import { useDeviceReadonly, useRestriction } from '../util/permissions';
import usePositionAttributes from '../attributes/usePositionAttributes';
import { devicesActions } from '../../store';
import { useCatch, useCatchCallback } from '../../reactHelper';
import { useAttributePreference } from '../util/preferences';
import fetchOrThrow from '../util/fetchOrThrow';
import {
  distanceFromMeters,
  distanceUnitString,
  speedFromKnots,
  speedUnitString,
} from '../util/converter';
import { HISTORY_RANGES, getHistoryRangeBounds } from '../util/historyRange';
import { isRealisticIcon, mapIcons, resolveDeviceIconKey } from '../../map/core/preloadImages';
import EngineIcon from '../../resources/images/data/engine.svg?react';

const formatDurationShort = (durationMs) => {
  if (durationMs == null || durationMs < 0) {
    return null;
  }
  const totalMins = Math.floor(durationMs / 60000);
  if (totalMins < 1) {
    return '< 1m';
  }
  const days = Math.floor(totalMins / 1440);
  const hours = Math.floor((totalMins % 1440) / 60);
  const mins = totalMins % 60;
  if (days > 0) {
    return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  }
  if (hours > 0 && mins > 0) {
    return `${hours}h ${mins}m`;
  }
  if (hours > 0) {
    return `${hours}h`;
  }
  return `${mins}m`;
};

const formatRelativeAgo = (timestamp) => {
  if (!timestamp) return null;
  const parsed = dayjs(timestamp);
  if (!parsed.isValid()) return null;
  const diffMs = Math.max(0, Date.now() - parsed.valueOf());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
};

const trimAddress = (address) => {
  if (!address) return null;
  const parts = String(address)
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length <= 2) return parts.join(', ');
  return `${parts[0]}, ${parts[1]}`;
};

const useStyles = makeStyles()((theme, { desktopPadding }) => {
  const isDark = theme.palette.mode === 'dark';
  return {
    root: {
      pointerEvents: 'none',
      position: 'fixed',
      zIndex: 5,
      left: '50%',
      [theme.breakpoints.up('md')]: {
        left: `calc(50% + ${desktopPadding} / 2)`,
        bottom: theme.spacing(2.5),
      },
      [theme.breakpoints.down('md')]: {
        left: '50%',
        bottom: `calc(${theme.spacing(2)} + ${theme.dimensions.bottomBarHeight}px)`,
      },
      transform: 'translateX(-50%)',
    },
    card: {
      pointerEvents: 'auto',
      width: theme.dimensions.popupMaxWidth,
      maxWidth: 'calc(100vw - 24px)',
      borderRadius: 16,
      overflow: 'hidden',
      border: `1px solid ${isDark ? 'rgba(188, 188, 188, 0.16)' : 'rgba(26, 26, 26, 0.1)'}`,
      backgroundColor: isDark ? 'rgba(22, 22, 22, 0.94)' : 'rgba(255, 255, 255, 0.96)',
      backdropFilter: 'blur(18px)',
      boxShadow: isDark
        ? '0 20px 44px -12px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(255,255,255,0.04)'
        : '0 20px 44px -12px rgba(0, 0, 0, 0.24), 0 4px 12px -4px rgba(0, 0, 0, 0.08)',
      '&::before': {
        content: '""',
        display: 'block',
        height: 3,
        width: '100%',
        background: 'linear-gradient(90deg, #cc7722 0%, #e08328 52%, #bb2222 100%)',
      },
    },
    media: {
      height: 112,
      position: 'relative',
      '&::after': {
        content: '""',
        position: 'absolute',
        inset: 0,
        background:
          'linear-gradient(180deg, rgba(15,23,42,0.72) 0%, rgba(15,23,42,0.22) 55%, rgba(15,23,42,0.68) 100%)',
        pointerEvents: 'none',
      },
    },
    headerWrap: {
      cursor: 'grab',
      '&:active': {
        cursor: 'grabbing',
      },
    },
    header: {
      position: 'relative',
      zIndex: 1,
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: theme.spacing(1),
      padding: theme.spacing(1.25, 1.25, 1, 1.5),
      borderBottom: `1px solid ${theme.palette.divider}`,
    },
    headerOverMedia: {
      borderBottom: 'none',
      color: '#ffffff',
    },
    headerLeft: {
      display: 'flex',
      alignItems: 'center',
      gap: theme.spacing(1.1),
      minWidth: 0,
      flex: 1,
    },
    vehicleThumb: {
      width: 34,
      height: 34,
      borderRadius: 10,
      flexShrink: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isDark ? 'rgba(38, 38, 38, 0.95)' : 'rgba(243, 243, 243, 0.95)',
      border: `1px solid ${isDark ? 'rgba(188,188,188,0.18)' : 'rgba(26,26,26,0.08)'}`,
    },
    thumbTopDown: {
      width: 28,
      height: 28,
      objectFit: 'contain',
    },
    thumbStandard: {
      width: 18,
      height: 18,
      filter: isDark ? 'brightness(0) invert(1)' : 'none',
      opacity: 0.85,
    },
    titleBlock: {
      minWidth: 0,
      flex: 1,
    },
    deviceName: {
      fontSize: '0.9rem',
      fontWeight: 700,
      lineHeight: 1.2,
      letterSpacing: '-0.01em',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    },
    statusMetaRow: {
      display: 'flex',
      alignItems: 'center',
      gap: theme.spacing(0.75),
      marginTop: 3,
      flexWrap: 'wrap',
    },
    statusPill: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 5,
      fontSize: '0.68rem',
      fontWeight: 700,
      padding: '1.5px 7px',
      borderRadius: 999,
      lineHeight: 1.35,
      fontVariantNumeric: 'tabular-nums',
    },
    statusMoving: {
      backgroundColor: alpha('#10b981', isDark ? 0.22 : 0.14),
      color: isDark ? '#34d399' : '#047857',
    },
    statusOnline: {
      backgroundColor: alpha('#cc7722', isDark ? 0.24 : 0.14),
      color: isDark ? '#f09436' : '#a85d14',
    },
    statusOffline: {
      backgroundColor: alpha('#b5b5b5', isDark ? 0.18 : 0.2),
      color: isDark ? '#d4d4d4' : '#555555',
    },
    statusDot: {
      width: 6,
      height: 6,
      borderRadius: '50%',
      backgroundColor: 'currentColor',
    },
    miniChip: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 3,
      fontSize: '0.68rem',
      fontWeight: 600,
      color: theme.palette.text.secondary,
      fontVariantNumeric: 'tabular-nums',
    },
    miniChipOverMedia: {
      color: 'rgba(255, 255, 255, 0.88)',
    },
    addressStrip: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing(1),
      padding: theme.spacing(0.75, 1.5),
      backgroundColor: isDark ? 'rgba(38, 38, 38, 0.55)' : 'rgba(245, 245, 245, 0.95)',
      borderBottom: `1px solid ${theme.palette.divider}`,
      fontSize: '0.73rem',
      color: theme.palette.text.secondary,
    },
    addressText: {
      display: 'flex',
      alignItems: 'center',
      gap: 4,
      minWidth: 0,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    },
    updatedText: {
      flexShrink: 0,
      fontSize: '0.7rem',
      fontVariantNumeric: 'tabular-nums',
      opacity: 0.85,
    },
    content: {
      padding: `${theme.spacing(1.25, 1.5)} !important`,
      maxHeight: theme.dimensions.cardContentMaxHeight,
      overflowY: 'auto',
    },
    rangeRow: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing(1),
      marginBottom: theme.spacing(1),
    },
    rangePills: {
      display: 'inline-flex',
      padding: 2,
      borderRadius: 9,
      backgroundColor: isDark ? 'rgba(38, 38, 38, 0.9)' : 'rgba(243, 243, 243, 0.95)',
      border: `1px solid ${theme.palette.divider}`,
    },
    rangePill: {
      border: 'none',
      background: 'transparent',
      cursor: 'pointer',
      fontFamily: theme.typography.fontFamily,
      fontSize: '0.71rem',
      fontWeight: 600,
      padding: '3px 9px',
      borderRadius: 7,
      color: theme.palette.text.secondary,
      transition: 'all 140ms ease',
      '&:hover': {
        color: theme.palette.text.primary,
      },
    },
    rangePillActive: {
      backgroundColor: theme.palette.primary.main,
      color: theme.palette.primary.contrastText,
      boxShadow: '0 1px 4px rgba(15, 23, 42, 0.18)',
      '&:hover': {
        color: theme.palette.primary.contrastText,
      },
    },
    fitButton: {
      padding: 4,
      border: `1px solid ${theme.palette.divider}`,
      borderRadius: 8,
    },
    progressBar: {
      height: 2,
      borderRadius: 2,
      marginBottom: theme.spacing(0.75),
    },
    kpiGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
      gap: theme.spacing(0.85),
      marginBottom: theme.spacing(1.1),
    },
    kpiCard: {
      padding: theme.spacing(0.8, 0.9),
      borderRadius: 10,
      border: `1px solid ${theme.palette.divider}`,
      backgroundColor: isDark ? 'rgba(38, 38, 38, 0.6)' : 'rgba(245, 245, 245, 0.95)',
      display: 'flex',
      flexDirection: 'column',
      gap: 2,
    },
    kpiLabel: {
      fontSize: '0.64rem',
      fontWeight: 700,
      textTransform: 'uppercase',
      letterSpacing: '0.04em',
      color: theme.palette.text.secondary,
    },
    kpiValue: {
      fontSize: '0.9rem',
      fontWeight: 700,
      lineHeight: 1.15,
      color: theme.palette.text.primary,
      fontVariantNumeric: 'tabular-nums',
    },
    kpiSub: {
      fontSize: '0.67rem',
      color: theme.palette.text.secondary,
      fontVariantNumeric: 'tabular-nums',
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
    },
    timelineWrap: {
      marginBottom: theme.spacing(1.1),
    },
    timelineTrack: {
      position: 'relative',
      height: 10,
      borderRadius: 999,
      overflow: 'hidden',
      backgroundColor: isDark ? 'rgba(56, 56, 56, 0.7)' : 'rgba(224, 224, 224, 0.95)',
    },
    timelineSegment: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      cursor: 'pointer',
      transition: 'opacity 120ms ease',
      '&:hover': {
        opacity: 0.82,
      },
    },
    segmentTrip: {
      backgroundColor: '#22c55e',
      zIndex: 2,
    },
    segmentStop: {
      backgroundColor: isDark ? 'rgba(224, 131, 40, 0.58)' : 'rgba(204, 119, 34, 0.48)',
      zIndex: 1,
    },
    timelineTicks: {
      display: 'flex',
      justifyContent: 'space-between',
      marginTop: 4,
      fontSize: '0.65rem',
      color: theme.palette.text.secondary,
      fontVariantNumeric: 'tabular-nums',
    },
    tabRow: {
      display: 'flex',
      gap: theme.spacing(0.5),
      marginBottom: theme.spacing(0.85),
      borderBottom: `1px solid ${theme.palette.divider}`,
      paddingBottom: theme.spacing(0.6),
    },
    tabBtn: {
      border: 'none',
      background: 'transparent',
      cursor: 'pointer',
      fontFamily: theme.typography.fontFamily,
      fontSize: '0.73rem',
      fontWeight: 600,
      padding: '4px 10px',
      borderRadius: 8,
      color: theme.palette.text.secondary,
      display: 'inline-flex',
      alignItems: 'center',
      gap: 5,
      transition: 'all 140ms ease',
      '&:hover': {
        backgroundColor: theme.palette.action.hover,
        color: theme.palette.text.primary,
      },
    },
    tabBtnActive: {
      backgroundColor: alpha(theme.palette.primary.main, isDark ? 0.22 : 0.1),
      color: theme.palette.primary.main,
      '&:hover': {
        backgroundColor: alpha(theme.palette.primary.main, isDark ? 0.28 : 0.14),
        color: theme.palette.primary.main,
      },
    },
    tabBadge: {
      fontSize: '0.65rem',
      fontWeight: 700,
      padding: '0 5px',
      borderRadius: 999,
      backgroundColor: isDark ? 'rgba(148,163,184,0.18)' : 'rgba(15,23,42,0.08)',
      fontVariantNumeric: 'tabular-nums',
    },
    feedList: {
      display: 'flex',
      flexDirection: 'column',
      gap: theme.spacing(0.55),
    },
    feedItem: {
      display: 'flex',
      alignItems: 'flex-start',
      gap: theme.spacing(0.9),
      padding: theme.spacing(0.7, 0.9),
      borderRadius: 10,
      border: `1px solid ${theme.palette.divider}`,
      backgroundColor: isDark ? 'rgba(38, 38, 38, 0.45)' : 'rgba(255, 255, 255, 0.9)',
      cursor: 'pointer',
      transition: 'border-color 140ms ease, background-color 140ms ease',
      '&:hover': {
        borderColor: alpha(theme.palette.primary.main, 0.55),
        backgroundColor: isDark ? 'rgba(48, 48, 48, 0.78)' : 'rgba(245, 245, 245, 0.95)',
      },
    },
    feedIconWrap: {
      width: 24,
      height: 24,
      borderRadius: 7,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      marginTop: 1,
    },
    feedIconTrip: {
      backgroundColor: alpha('#22c55e', isDark ? 0.2 : 0.14),
      color: isDark ? '#4ade80' : '#16a34a',
    },
    feedIconStop: {
      backgroundColor: alpha('#cc7722', isDark ? 0.24 : 0.14),
      color: isDark ? '#f09436' : '#cc7722',
    },
    feedBody: {
      minWidth: 0,
      flex: 1,
    },
    feedTopLine: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: theme.spacing(0.75),
    },
    feedPrimary: {
      fontSize: '0.76rem',
      fontWeight: 600,
      color: theme.palette.text.primary,
      fontVariantNumeric: 'tabular-nums',
    },
    feedMetric: {
      fontSize: '0.71rem',
      fontWeight: 700,
      color: theme.palette.text.secondary,
      fontVariantNumeric: 'tabular-nums',
      flexShrink: 0,
    },
    feedSub: {
      fontSize: '0.71rem',
      color: theme.palette.text.secondary,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      marginTop: 2,
    },
    emptyBox: {
      padding: theme.spacing(1.75, 1.5),
      textAlign: 'center',
      borderRadius: 10,
      border: `1px dashed ${theme.palette.divider}`,
      color: theme.palette.text.secondary,
      fontSize: '0.78rem',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: theme.spacing(0.75),
    },
    geofenceBox: {
      border: `1px solid ${theme.palette.divider}`,
      borderRadius: 10,
      backgroundColor: isDark ? 'rgba(38, 38, 38, 0.45)' : 'rgba(245, 245, 245, 0.85)',
      overflow: 'hidden',
    },
    geofenceItem: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: theme.spacing(1),
      padding: theme.spacing(0.75, 1.1),
      fontSize: '0.77rem',
      '&:not(:last-child)': {
        borderBottom: `1px solid ${theme.palette.divider}`,
      },
    },
    geofenceItemLeft: {
      display: 'flex',
      alignItems: 'center',
      gap: theme.spacing(0.75),
      minWidth: 0,
      flex: 1,
    },
    geofenceBadgeEnter: {
      fontSize: '0.64rem',
      fontWeight: 700,
      padding: '1px 5px',
      borderRadius: 5,
      backgroundColor: alpha('#10b981', isDark ? 0.22 : 0.14),
      color: isDark ? '#34d399' : '#047857',
      textTransform: 'uppercase',
      flexShrink: 0,
    },
    geofenceBadgeExit: {
      fontSize: '0.64rem',
      fontWeight: 700,
      padding: '1px 5px',
      borderRadius: 5,
      backgroundColor: alpha('#f59e0b', isDark ? 0.22 : 0.14),
      color: isDark ? '#fbbf24' : '#b45309',
      textTransform: 'uppercase',
      flexShrink: 0,
    },
    geofenceName: {
      fontSize: '0.77rem',
      fontWeight: 500,
      color: theme.palette.text.primary,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    },
    geofenceItemRight: {
      display: 'flex',
      alignItems: 'center',
      gap: theme.spacing(0.5),
      flexShrink: 0,
      fontSize: '0.72rem',
      color: theme.palette.text.secondary,
      fontVariantNumeric: 'tabular-nums',
    },
    geofenceDuration: {
      fontWeight: 600,
      color: theme.palette.text.primary,
    },
    table: {
      '& .MuiTableCell-sizeSmall': {
        paddingLeft: 0,
        paddingRight: 0,
        paddingTop: 5,
        paddingBottom: 5,
      },
      '& .MuiTableCell-sizeSmall:first-of-type': {
        paddingRight: theme.spacing(1.5),
      },
    },
    cell: {
      borderBottom: `1px solid ${alpha(theme.palette.divider, 0.5)}`,
    },
    footerCell: {
      borderBottom: 'none',
      paddingTop: theme.spacing(1),
    },
    actions: {
      justifyContent: 'space-between',
      padding: theme.spacing(0.5, 1.25),
      borderTop: `1px solid ${theme.palette.divider}`,
      backgroundColor: isDark ? 'rgba(20, 20, 20, 0.75)' : 'rgba(245, 245, 245, 0.95)',
    },
  };
});

const StatusRow = ({ name, content }) => {
  const { classes } = useStyles({ desktopPadding: 0 });

  return (
    <TableRow>
      <TableCell className={classes.cell}>
        <Typography variant="body2" fontSize="0.78rem" fontWeight={500}>
          {name}
        </Typography>
      </TableCell>
      <TableCell className={classes.cell} align="right">
        <Typography variant="body2" fontSize="0.78rem" color="textSecondary">
          {content}
        </Typography>
      </TableCell>
    </TableRow>
  );
};

const StatusCard = ({
  deviceId,
  position,
  onClose,
  disableActions,
  desktopPadding = 0,
  historyRange: controlledRange,
  onHistoryRangeChange,
  onFitRoute,
  onFocusLocation,
}) => {
  const { classes, cx } = useStyles({ desktopPadding });
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const t = useTranslation();

  const readonly = useRestriction('readonly');
  const deviceReadonly = useDeviceReadonly();

  const shareDisabled = useSelector((state) => state.session.server.attributes.disableShare);
  const user = useSelector((state) => state.session.user);
  const device = useSelector((state) => state.devices.items[deviceId]);
  const geofences = useSelector((state) => state.geofences.items);
  const liveEvents = useSelector((state) => state.events.items);

  const deviceImage = device?.attributes?.deviceImage;
  const iconKey = resolveDeviceIconKey(device);

  const positionAttributes = usePositionAttributes(t);
  const positionItems = useAttributePreference(
    'positionItems',
    'fixTime,address,speed,totalDistance',
  );
  const speedUnit = useAttributePreference('speedUnit', 'kmh');
  const distanceUnit = useAttributePreference('distanceUnit', 'km');

  const navigationAppLink = useAttributePreference('navigationAppLink');
  const navigationAppTitle = useAttributePreference('navigationAppTitle');

  const [localRange, setLocalRange] = useState('today');
  const activeRange = controlledRange || localRange;
  const setActiveRange = (nextRange) => {
    if (onHistoryRangeChange) {
      onHistoryRangeChange(nextRange);
    } else {
      setLocalRange(nextRange);
    }
  };

  const [activeTab, setActiveTab] = useState('history');
  const [anchorEl, setAnchorEl] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [trips, setTrips] = useState([]);
  const [stops, setStops] = useState([]);
  const [summary, setSummary] = useState(null);
  const [fetchedEvents, setFetchedEvents] = useState([]);
  const [fetchedIntervals, setFetchedIntervals] = useState([]);

  const geofenceIdsKey = (position?.geofenceIds || []).join(',');

  useEffect(() => {
    if (!deviceId) {
      setTrips([]);
      setStops([]);
      setSummary(null);
      setFetchedEvents([]);
      setFetchedIntervals([]);
      return undefined;
    }

    const controller = new AbortController();
    const { from, to } = getHistoryRangeBounds(activeRange);
    const geofenceFrom = dayjs(from).subtract(1, 'day').toISOString();

    const loadHistory = async () => {
      setLoadingHistory(true);
      try {
        const baseParams = new URLSearchParams({ deviceId, from, to }).toString();
        const eventsQuery = new URLSearchParams({ deviceId, from: geofenceFrom, to });
        eventsQuery.append('type', 'geofenceEnter');
        eventsQuery.append('type', 'geofenceExit');

        const fetchJson = async (url) => {
          const res = await fetch(url, {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
          });
          if (!res.ok) return null;
          return res.json();
        };

        const [tripsData, stopsData, summaryData, eventsData, intervalsData] = await Promise.all([
          fetchJson(`/api/reports/trips?${baseParams}`),
          fetchJson(`/api/reports/stops?${baseParams}`),
          fetchJson(`/api/reports/summary?${baseParams}`),
          fetchJson(`/api/reports/events?${eventsQuery.toString()}`),
          fetchJson(
            `/api/reports/geofences?${new URLSearchParams({ deviceId, from: geofenceFrom, to }).toString()}`,
          ),
        ]);

        if (!controller.signal.aborted) {
          setTrips(Array.isArray(tripsData) ? tripsData : []);
          setStops(Array.isArray(stopsData) ? stopsData : []);
          setSummary(Array.isArray(summaryData) ? summaryData[0] || null : null);
          setFetchedEvents(Array.isArray(eventsData) ? eventsData : []);
          setFetchedIntervals(Array.isArray(intervalsData) ? intervalsData : []);
        }
      } catch {
        // ignore abort or network errors
      } finally {
        if (!controller.signal.aborted) {
          setLoadingHistory(false);
        }
      }
    };

    loadHistory();
    return () => controller.abort();
  }, [deviceId, activeRange, geofenceIdsKey]);

  const rangeBounds = useMemo(() => getHistoryRangeBounds(activeRange), [activeRange]);

  const kpiStats = useMemo(() => {
    const tripDistance = trips.reduce((acc, item) => acc + (item.distance || 0), 0);
    const totalDistanceMeters = summary?.distance ?? tripDistance;
    const totalDriveMs = trips.reduce((acc, item) => acc + (item.duration || 0), 0);
    const maxSpeedKnots = Math.max(
      summary?.maxSpeed || 0,
      ...trips.map((item) => item.maxSpeed || 0),
    );
    const maxSpeedValue = Math.round(speedFromKnots(maxSpeedKnots, speedUnit));
    const avgKnotsFromTrip =
      totalDistanceMeters > 0 && totalDriveMs > 0
        ? totalDistanceMeters / (totalDriveMs / 1000) / 0.514444
        : 0;
    const avgSpeedKnots = summary?.averageSpeed || avgKnotsFromTrip;
    const avgSpeedValue = Math.round(speedFromKnots(avgSpeedKnots, speedUnit));
    const useAvgSpeed = maxSpeedValue === 0 && avgSpeedValue > 0;
    return {
      distanceValue: distanceFromMeters(totalDistanceMeters, distanceUnit),
      driveDuration: formatDurationShort(totalDriveMs) || '0m',
      speedLabel: useAvgSpeed ? 'Avg Speed' : 'Max Speed',
      speedValue: useAvgSpeed ? avgSpeedValue : maxSpeedValue,
      tripCount: trips.length,
      stopCount: stops.length,
    };
  }, [trips, stops, summary, distanceUnit, speedUnit]);

  const timelineSegments = useMemo(() => {
    const { startMs, endMs } = rangeBounds;
    const span = Math.max(1, endMs - startMs);
    const toPercent = (ms) => Math.max(0, Math.min(100, ((ms - startMs) / span) * 100));
    const segments = [];

    stops.forEach((stop, idx) => {
      const s = Date.parse(stop.startTime);
      const e = Date.parse(stop.endTime);
      if (!Number.isFinite(s) || !Number.isFinite(e) || e <= startMs || s >= endMs) return;
      const left = toPercent(s);
      const right = toPercent(e);
      segments.push({
        key: `stop-${idx}-${stop.startTime}`,
        kind: 'stop',
        left,
        width: Math.max(1.2, right - left),
        lat: stop.latitude,
        lon: stop.longitude,
        tooltip: `Stopped ${dayjs(s).format('HH:mm')}–${dayjs(e).format('HH:mm')} (${formatDurationShort(stop.duration) || '< 1m'})${stop.address ? ` · ${trimAddress(stop.address)}` : ''}`,
      });
    });

    trips.forEach((trip, idx) => {
      const s = Date.parse(trip.startTime);
      const e = Date.parse(trip.endTime);
      if (!Number.isFinite(s) || !Number.isFinite(e) || e <= startMs || s >= endMs) return;
      const left = toPercent(s);
      const right = toPercent(e);
      const dist = `${distanceFromMeters(trip.distance || 0, distanceUnit).toFixed(1)} ${distanceUnitString(distanceUnit, t)}`;
      segments.push({
        key: `trip-${idx}-${trip.startTime}`,
        kind: 'trip',
        left,
        width: Math.max(1.5, right - left),
        lat: trip.endLat,
        lon: trip.endLon,
        tooltip: `Driving ${dayjs(s).format('HH:mm')}–${dayjs(e).format('HH:mm')} · ${dist} (${formatDurationShort(trip.duration) || '< 1m'})`,
      });
    });

    return segments;
  }, [trips, stops, rangeBounds, distanceUnit, t]);

  const timelineItems = useMemo(() => {
    const combined = [];
    const showDate = activeRange === '7d' || activeRange === '24h';
    const timeFmt = showDate ? 'ddd HH:mm' : 'HH:mm';

    trips.forEach((trip, idx) => {
      const startMs = Date.parse(trip.startTime);
      const endMs = Date.parse(trip.endTime);
      const startAddr = trimAddress(trip.startAddress);
      const endAddr = trimAddress(trip.endAddress);
      const tripMaxSpeed = Math.round(speedFromKnots(trip.maxSpeed || 0, speedUnit));
      const tripAvgSpeed = Math.round(speedFromKnots(trip.averageSpeed || 0, speedUnit));
      let subtitle;
      if (startAddr && endAddr) {
        subtitle = `${startAddr} → ${endAddr}`;
      } else if (endAddr) {
        subtitle = `→ ${endAddr}`;
      } else if (startAddr) {
        subtitle = `${startAddr} →`;
      } else if (tripMaxSpeed > 0) {
        subtitle = `Max ${tripMaxSpeed} ${speedUnitString(speedUnit, t)}`;
      } else if (tripAvgSpeed > 0) {
        subtitle = `Avg ${tripAvgSpeed} ${speedUnitString(speedUnit, t)}`;
      } else {
        subtitle = 'Completed trip';
      }
      combined.push({
        key: `trip-${idx}-${trip.startTime}`,
        kind: 'trip',
        sortTime: Number.isFinite(endMs) ? endMs : startMs || 0,
        timeLabel: `${dayjs(trip.startTime).format(timeFmt)} → ${dayjs(trip.endTime).format('HH:mm')}`,
        durationLabel: formatDurationShort(trip.duration) || '< 1m',
        metricLabel: `${distanceFromMeters(trip.distance || 0, distanceUnit).toFixed(1)} ${distanceUnitString(distanceUnit, t)}`,
        maxSpeed: tripMaxSpeed,
        subtitle,
        lat: trip.endLat ?? trip.startLat,
        lon: trip.endLon ?? trip.startLon,
      });
    });

    stops.forEach((stop, idx) => {
      const startMs = Date.parse(stop.startTime);
      const endMs = Date.parse(stop.endTime);
      combined.push({
        key: `stop-${idx}-${stop.startTime}`,
        kind: 'stop',
        sortTime: Number.isFinite(endMs) ? endMs : startMs || 0,
        timeLabel: `${dayjs(stop.startTime).format(timeFmt)} → ${dayjs(stop.endTime).format('HH:mm')}`,
        durationLabel: formatDurationShort(stop.duration) || '< 1m',
        metricLabel: formatDurationShort(stop.duration) || '< 1m',
        subtitle: trimAddress(stop.address) || 'Parked location',
        lat: stop.latitude,
        lon: stop.longitude,
      });
    });

    return combined.sort((a, b) => b.sortTime - a.sortTime);
  }, [trips, stops, activeRange, distanceUnit, speedUnit, t]);

  const rangeGeofenceEvents = useMemo(() => {
    if (!deviceId) {
      return [];
    }
    const { startMs } = rangeBounds;
    const combinedMap = new Map();

    fetchedEvents.forEach((ev) => {
      if (ev.deviceId === deviceId && (ev.type === 'geofenceEnter' || ev.type === 'geofenceExit')) {
        const key = ev.id || `${ev.type}_${ev.geofenceId}_${ev.eventTime}`;
        combinedMap.set(key, ev);
      }
    });

    liveEvents.forEach((ev) => {
      if (ev.deviceId === deviceId && (ev.type === 'geofenceEnter' || ev.type === 'geofenceExit')) {
        const key = ev.id || `${ev.type}_${ev.geofenceId}_${ev.eventTime}`;
        combinedMap.set(key, ev);
      }
    });

    if (combinedMap.size === 0 && fetchedIntervals.length > 0) {
      fetchedIntervals.forEach((interval) => {
        if (interval.deviceId === deviceId) {
          if (interval.startTime) {
            const enterKey = `geofenceEnter_${interval.geofenceId}_${interval.startTime}`;
            combinedMap.set(enterKey, {
              id: enterKey,
              deviceId,
              geofenceId: interval.geofenceId,
              type: 'geofenceEnter',
              eventTime: interval.startTime,
              durationMs:
                interval.startTime && interval.endTime
                  ? Math.max(0, Date.parse(interval.endTime) - Date.parse(interval.startTime))
                  : null,
            });
          }
          if (interval.endTime) {
            const exitKey = `geofenceExit_${interval.geofenceId}_${interval.endTime}`;
            combinedMap.set(exitKey, {
              id: exitKey,
              deviceId,
              geofenceId: interval.geofenceId,
              type: 'geofenceExit',
              eventTime: interval.endTime,
            });
          }
        }
      });
    }

    const chronological = Array.from(combinedMap.values()).sort(
      (a, b) => dayjs(a.eventTime).valueOf() - dayjs(b.eventTime).valueOf(),
    );

    const enriched = chronological.map((ev) => ({ ...ev }));
    const lastEnterIndexByGeofence = {};

    enriched.forEach((ev, idx) => {
      if (ev.type === 'geofenceEnter') {
        lastEnterIndexByGeofence[ev.geofenceId] = idx;
      } else if (ev.type === 'geofenceExit') {
        const enterIdx = lastEnterIndexByGeofence[ev.geofenceId];
        if (enterIdx !== undefined) {
          const enterEvent = enriched[enterIdx];
          enterEvent.durationMs = Math.max(
            0,
            dayjs(ev.eventTime).valueOf() - dayjs(enterEvent.eventTime).valueOf(),
          );
          delete lastEnterIndexByGeofence[ev.geofenceId];
        }
      }
    });

    enriched.forEach((ev) => {
      if (ev.type === 'geofenceEnter' && ev.durationMs == null && fetchedIntervals.length > 0) {
        const matchedInterval = fetchedIntervals.find(
          (it) =>
            it.geofenceId === ev.geofenceId &&
            it.startTime &&
            it.endTime &&
            Math.abs(Date.parse(it.startTime) - Date.parse(ev.eventTime)) < 60000,
        );
        if (matchedInterval) {
          ev.durationMs = Math.max(
            0,
            Date.parse(matchedInterval.endTime) - Date.parse(matchedInterval.startTime),
          );
        }
      }
    });

    return enriched.filter((ev) => dayjs(ev.eventTime).valueOf() >= startMs).reverse();
  }, [deviceId, fetchedEvents, fetchedIntervals, liveEvents, rangeBounds]);

  const handleRemove = useCatch(async (removed) => {
    if (removed) {
      const response = await fetchOrThrow('/api/devices');
      dispatch(devicesActions.refresh(await response.json()));
    }
    setRemoving(false);
  });

  const handleGeofence = useCatchCallback(async () => {
    const newItem = {
      name: t('sharedGeofence'),
      area: `CIRCLE (${position.latitude} ${position.longitude}, 50)`,
    };
    const response = await fetchOrThrow('/api/geofences', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newItem),
    });
    const item = await response.json();
    await fetchOrThrow('/api/permissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: position.deviceId, geofenceId: item.id }),
    });
    navigate(`/settings/geofence/${item.id}`);
  }, [navigate, position, t]);

  const liveSpeed =
    position && position.speed != null
      ? Math.round(speedFromKnots(position.speed, speedUnit))
      : null;
  const isMoving = device?.status === 'online' && liveSpeed > 2;
  const fuelLevel = position?.attributes?.fuelLevel;
  const batteryLevel = position?.attributes?.batteryLevel;
  const ignition = position?.attributes?.ignition;

  const statusPillClass = isMoving
    ? classes.statusMoving
    : device?.status === 'online'
      ? classes.statusOnline
      : classes.statusOffline;
  const statusPillLabel = isMoving
    ? `Moving · ${liveSpeed} ${speedUnitString(speedUnit, t)}`
    : device?.status === 'online'
      ? 'Online · Parked'
      : 'Offline';

  const tickFormat = activeRange === '7d' ? 'DD MMM' : 'HH:mm';
  const midMs = (rangeBounds.startMs + rangeBounds.endMs) / 2;

  return (
    <>
      <div className={classes.root}>
        {device && (
          <Rnd
            default={{ x: 0, y: 0, width: 'auto', height: 'auto' }}
            enableResizing={false}
            dragHandleClassName="draggable-header"
            style={{ position: 'relative' }}
          >
            <Card elevation={0} className={classes.card}>
              <CardMedia
                className={cx('draggable-header', classes.headerWrap, deviceImage && classes.media)}
                image={deviceImage && `/api/media/${device.uniqueId}/${deviceImage}`}
              >
                <div className={cx(classes.header, deviceImage && classes.headerOverMedia)}>
                  <div className={classes.headerLeft}>
                    <div className={classes.vehicleThumb}>
                      <img
                        className={
                          isRealisticIcon(iconKey) ? classes.thumbTopDown : classes.thumbStandard
                        }
                        src={mapIcons[iconKey]}
                        alt=""
                      />
                    </div>
                    <div className={classes.titleBlock}>
                      <Typography
                        className={classes.deviceName}
                        color="inherit"
                        title={device.name}
                      >
                        {device.name}
                      </Typography>
                      <div className={classes.statusMetaRow}>
                        <span className={cx(classes.statusPill, statusPillClass)}>
                          <span className={classes.statusDot} />
                          {statusPillLabel}
                        </span>
                        {ignition != null && (
                          <Tooltip title={`Ignition: ${ignition ? 'On' : 'Off'}`}>
                            <span
                              className={cx(
                                classes.miniChip,
                                deviceImage && classes.miniChipOverMedia,
                              )}
                            >
                              <EngineIcon
                                width={13}
                                height={13}
                                style={{ color: ignition ? '#10b981' : '#94a3b8' }}
                              />
                              {ignition ? 'IGN' : 'OFF'}
                            </span>
                          </Tooltip>
                        )}
                        {fuelLevel != null && (
                          <Tooltip title={`Fuel level: ${Math.round(fuelLevel)}%`}>
                            <span
                              className={cx(
                                classes.miniChip,
                                deviceImage && classes.miniChipOverMedia,
                              )}
                            >
                              <LocalGasStationIcon sx={{ fontSize: 13 }} />
                              {`${Math.round(fuelLevel)}%`}
                            </span>
                          </Tooltip>
                        )}
                        {batteryLevel != null && (
                          <Tooltip title={`Battery: ${Math.round(batteryLevel)}%`}>
                            <span
                              className={cx(
                                classes.miniChip,
                                deviceImage && classes.miniChipOverMedia,
                              )}
                            >
                              <BatteryStdIcon sx={{ fontSize: 13 }} />
                              {`${Math.round(batteryLevel)}%`}
                            </span>
                          </Tooltip>
                        )}
                      </div>
                    </div>
                  </div>
                  <IconButton size="small" color="inherit" onClick={onClose} onTouchStart={onClose}>
                    <CloseIcon fontSize="small" />
                  </IconButton>
                </div>
              </CardMedia>

              {position && (
                <div className={classes.addressStrip}>
                  <span className={classes.addressText} title={position.address || ''}>
                    <PlaceIcon sx={{ fontSize: 14, flexShrink: 0, opacity: 0.75 }} />
                    {trimAddress(position.address) ||
                      `${position.latitude.toFixed(4)}, ${position.longitude.toFixed(4)}`}
                  </span>
                  <span className={classes.updatedText}>
                    {formatRelativeAgo(position.fixTime || device.lastUpdate)}
                  </span>
                </div>
              )}

              <CardContent className={classes.content}>
                {/* History Range Controls + Fit Route */}
                <div className={classes.rangeRow}>
                  <div className={classes.rangePills} role="group" aria-label="History range">
                    {HISTORY_RANGES.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setActiveRange(item.key)}
                        className={cx(
                          classes.rangePill,
                          activeRange === item.key && classes.rangePillActive,
                        )}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                  {onFitRoute && (
                    <Tooltip title="Zoom map to fit route trail">
                      <IconButton size="small" className={classes.fitButton} onClick={onFitRoute}>
                        <FitScreenIcon sx={{ fontSize: 16 }} />
                      </IconButton>
                    </Tooltip>
                  )}
                </div>

                {loadingHistory && <LinearProgress className={classes.progressBar} />}

                {/* At-a-Glance KPI Cards */}
                <div className={classes.kpiGrid}>
                  <div className={classes.kpiCard}>
                    <span className={classes.kpiLabel}>Distance</span>
                    <span className={classes.kpiValue}>
                      {`${kpiStats.distanceValue.toFixed(1)} ${distanceUnitString(distanceUnit, t)}`}
                    </span>
                    <span className={classes.kpiSub}>
                      {`${kpiStats.tripCount} ${kpiStats.tripCount === 1 ? 'trip' : 'trips'}`}
                    </span>
                  </div>
                  <div className={classes.kpiCard}>
                    <span className={classes.kpiLabel}>Driving</span>
                    <span className={classes.kpiValue}>{kpiStats.driveDuration}</span>
                    <span className={classes.kpiSub}>
                      {`${kpiStats.stopCount} ${kpiStats.stopCount === 1 ? 'stop' : 'stops'}`}
                    </span>
                  </div>
                  <div className={classes.kpiCard}>
                    <span className={classes.kpiLabel}>{kpiStats.speedLabel}</span>
                    <span className={classes.kpiValue}>
                      {`${kpiStats.speedValue} ${speedUnitString(speedUnit, t)}`}
                    </span>
                    <span className={classes.kpiSub}>
                      {`${rangeGeofenceEvents.length} ${rangeGeofenceEvents.length === 1 ? 'geofence' : 'geofences'}`}
                    </span>
                  </div>
                </div>

                {/* Visual Activity Timeline Bar */}
                <div className={classes.timelineWrap}>
                  <div className={classes.timelineTrack}>
                    {timelineSegments.map((seg) => (
                      <Tooltip key={seg.key} title={seg.tooltip} arrow placement="top">
                        <div
                          onClick={() => {
                            if (seg.lat != null && seg.lon != null) {
                              onFocusLocation?.(seg.lat, seg.lon);
                            }
                          }}
                          className={cx(
                            classes.timelineSegment,
                            seg.kind === 'trip' ? classes.segmentTrip : classes.segmentStop,
                          )}
                          style={{
                            left: `${seg.left}%`,
                            width: `${seg.width}%`,
                          }}
                        />
                      </Tooltip>
                    ))}
                  </div>
                  <div className={classes.timelineTicks}>
                    <span>{dayjs(rangeBounds.startMs).format(tickFormat)}</span>
                    <span>{dayjs(midMs).format(tickFormat)}</span>
                    <span>Now</span>
                  </div>
                </div>

                {/* Segmented Tabs: History / Geofences / Telemetry */}
                <div className={classes.tabRow}>
                  <button
                    type="button"
                    onClick={() => setActiveTab('history')}
                    className={cx(classes.tabBtn, activeTab === 'history' && classes.tabBtnActive)}
                  >
                    Trips &amp; Stops
                    <span className={classes.tabBadge}>{timelineItems.length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('geofences')}
                    className={cx(
                      classes.tabBtn,
                      activeTab === 'geofences' && classes.tabBtnActive,
                    )}
                  >
                    Geofences
                    <span className={classes.tabBadge}>{rangeGeofenceEvents.length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('telemetry')}
                    className={cx(
                      classes.tabBtn,
                      activeTab === 'telemetry' && classes.tabBtnActive,
                    )}
                  >
                    Details
                  </button>
                </div>

                {activeTab === 'history' && (
                  <div className={classes.feedList}>
                    {timelineItems.length === 0 ? (
                      <div className={classes.emptyBox}>
                        <span>No trips or stops recorded in this period</span>
                        {activeRange !== '7d' && (
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() =>
                              setActiveRange(
                                activeRange === '1h'
                                  ? 'today'
                                  : activeRange === 'today'
                                    ? '24h'
                                    : '7d',
                              )
                            }
                          >
                            {activeRange === '1h'
                              ? 'View Today'
                              : activeRange === 'today'
                                ? 'View Last 24H'
                                : 'View Last 7 Days'}
                          </Button>
                        )}
                      </div>
                    ) : (
                      timelineItems.slice(0, 12).map((item) => (
                        <div
                          key={item.key}
                          className={classes.feedItem}
                          onClick={() => {
                            if (item.lat != null && item.lon != null) {
                              onFocusLocation?.(item.lat, item.lon);
                            }
                          }}
                        >
                          <div
                            className={cx(
                              classes.feedIconWrap,
                              item.kind === 'trip' ? classes.feedIconTrip : classes.feedIconStop,
                            )}
                          >
                            {item.kind === 'trip' ? (
                              <DirectionsCarIcon sx={{ fontSize: 15 }} />
                            ) : (
                              <LocalParkingIcon sx={{ fontSize: 15 }} />
                            )}
                          </div>
                          <div className={classes.feedBody}>
                            <div className={classes.feedTopLine}>
                              <span className={classes.feedPrimary}>{item.timeLabel}</span>
                              <span className={classes.feedMetric}>
                                {item.kind === 'trip'
                                  ? `${item.metricLabel} · ${item.durationLabel}`
                                  : `Parked ${item.durationLabel}`}
                              </span>
                            </div>
                            <div className={classes.feedSub} title={item.subtitle}>
                              {item.subtitle}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {activeTab === 'geofences' && (
                  <div className={classes.geofenceBox}>
                    {rangeGeofenceEvents.length === 0 ? (
                      <div className={classes.emptyBox} style={{ border: 'none' }}>
                        No geofence activity in this period
                      </div>
                    ) : (
                      rangeGeofenceEvents.map((ev) => {
                        const isEnter = ev.type === 'geofenceEnter';
                        const geofenceName =
                          geofences[ev.geofenceId]?.name ||
                          ev.attributes?.geofence ||
                          `Geofence #${ev.geofenceId}`;
                        const durationText = isEnter ? formatDurationShort(ev.durationMs) : null;
                        return (
                          <div
                            key={ev.id || `${ev.type}_${ev.geofenceId}_${ev.eventTime}`}
                            className={classes.geofenceItem}
                          >
                            <div className={classes.geofenceItemLeft}>
                              <span
                                className={
                                  isEnter ? classes.geofenceBadgeEnter : classes.geofenceBadgeExit
                                }
                              >
                                {isEnter ? 'IN' : 'OUT'}
                              </span>
                              <span className={classes.geofenceName} title={geofenceName}>
                                {geofenceName}
                              </span>
                            </div>
                            <div className={classes.geofenceItemRight}>
                              {durationText && (
                                <span className={classes.geofenceDuration}>
                                  {`(${durationText})`}
                                </span>
                              )}
                              <span>
                                {dayjs(ev.eventTime).format(
                                  activeRange === '7d' ? 'DD/MM HH:mm' : 'HH:mm',
                                )}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {activeTab === 'telemetry' && position && (
                  <Table size="small" className={classes.table}>
                    <TableBody>
                      {positionItems
                        .split(',')
                        .filter(
                          (key) =>
                            position.hasOwnProperty(key) || position.attributes.hasOwnProperty(key),
                        )
                        .map((key) => (
                          <StatusRow
                            key={key}
                            name={positionAttributes[key]?.name || key}
                            content={
                              <PositionValue
                                position={position}
                                property={position.hasOwnProperty(key) ? key : null}
                                attribute={position.hasOwnProperty(key) ? null : key}
                              />
                            }
                          />
                        ))}
                    </TableBody>
                    <TableFooter>
                      <TableRow>
                        <TableCell colSpan={2} className={classes.footerCell}>
                          <Typography variant="body2" fontSize="0.78rem">
                            <Link component={RouterLink} to={`/position/${position.id}`}>
                              {t('sharedShowDetails')}
                            </Link>
                          </Typography>
                        </TableCell>
                      </TableRow>
                    </TableFooter>
                  </Table>
                )}
              </CardContent>

              <CardActions className={classes.actions} disableSpacing>
                <Tooltip title={t('sharedExtra')}>
                  <IconButton
                    size="small"
                    color="secondary"
                    onClick={(e) => setAnchorEl(e.currentTarget)}
                    disabled={!position}
                  >
                    <PendingIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title={t('reportReplay')}>
                  <IconButton
                    size="small"
                    onClick={() => navigate(`/replay?deviceId=${deviceId}`)}
                    disabled={disableActions || !position}
                  >
                    <RouteIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title={t('commandTitle')}>
                  <IconButton
                    size="small"
                    onClick={() => navigate(`/settings/device/${deviceId}/command`)}
                    disabled={disableActions}
                  >
                    <SendIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title={t('sharedEdit')}>
                  <IconButton
                    size="small"
                    onClick={() => navigate(`/settings/device/${deviceId}`)}
                    disabled={disableActions || deviceReadonly}
                  >
                    <EditIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title={t('sharedRemove')}>
                  <IconButton
                    size="small"
                    color="error"
                    onClick={() => setRemoving(true)}
                    disabled={disableActions || deviceReadonly}
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </CardActions>
            </Card>
          </Rnd>
        )}
      </div>
      {position && (
        <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
          <MenuItem
            onClick={() => navigate(`/stream?deviceId=${deviceId}`)}
            disabled={position.protocol !== 'jt808'}
          >
            {t('linkLiveVideo')}
          </MenuItem>
          {!readonly && <MenuItem onClick={handleGeofence}>{t('sharedCreateGeofence')}</MenuItem>}
          <MenuItem
            component="a"
            target="_blank"
            href={`https://www.google.com/maps/search/?api=1&query=${position.latitude}%2C${position.longitude}`}
          >
            {t('linkGoogleMaps')}
          </MenuItem>
          <MenuItem
            component="a"
            target="_blank"
            href={`https://maps.apple.com/?ll=${position.latitude},${position.longitude}`}
          >
            {t('linkAppleMaps')}
          </MenuItem>
          <MenuItem
            component="a"
            target="_blank"
            href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${position.latitude}%2C${position.longitude}&heading=${position.course}`}
          >
            {t('linkStreetView')}
          </MenuItem>
          {navigationAppTitle && navigationAppLink && (
            <MenuItem
              component="a"
              target="_blank"
              href={navigationAppLink
                .replace('{latitude}', position.latitude)
                .replace('{longitude}', position.longitude)}
            >
              {navigationAppTitle}
            </MenuItem>
          )}
          {!shareDisabled && !user.temporary && (
            <MenuItem onClick={() => navigate(`/settings/device/${deviceId}/share`)}>
              <Typography color="secondary">{t('sharedShare')}</Typography>
            </MenuItem>
          )}
        </Menu>
      )}
      <RemoveDialog
        open={removing}
        endpoint="devices"
        itemId={deviceId}
        onResult={(removed) => handleRemove(removed)}
      />
    </>
  );
};

export default StatusCard;
