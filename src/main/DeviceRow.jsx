import { useDispatch, useSelector } from 'react-redux';
import { makeStyles } from 'tss-react/mui';
import { alpha } from '@mui/material/styles';
import {
  IconButton,
  Tooltip,
  ListItemAvatar,
  ListItemText,
  ListItemButton,
  Typography,
  Divider,
} from '@mui/material';
import BatteryFullIcon from '@mui/icons-material/BatteryFull';
import BatteryChargingFullIcon from '@mui/icons-material/BatteryChargingFull';
import Battery60Icon from '@mui/icons-material/Battery60';
import BatteryCharging60Icon from '@mui/icons-material/BatteryCharging60';
import Battery20Icon from '@mui/icons-material/Battery20';
import BatteryCharging20Icon from '@mui/icons-material/BatteryCharging20';
import ErrorIcon from '@mui/icons-material/Error';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { devicesActions } from '../store';
import {
  formatAlarm,
  formatBoolean,
  formatPercentage,
  formatSpeed,
  formatStatus,
  getStatusColor,
} from '../common/util/formatter';
import { speedFromKnots, speedUnitString } from '../common/util/converter';
import { useTranslation } from '../common/components/LocalizationProvider';
import { isRealisticIcon, mapIcons, resolveDeviceIconKey } from '../map/core/preloadImages';
import { useAdministrator } from '../common/util/permissions';
import EngineIcon from '../resources/images/data/engine.svg?react';
import { useAttributePreference } from '../common/util/preferences';
import GeofencesValue from '../common/components/GeofencesValue';
import DriverValue from '../common/components/DriverValue';
import MotionBar from './components/MotionBar';

dayjs.extend(relativeTime);

const formatTimePassed = (lastTime) => {
  if (!lastTime) {
    return null;
  }
  const parsed = dayjs(lastTime);
  if (!parsed.isValid()) {
    return null;
  }
  const diffMs = Math.max(0, Date.now() - parsed.valueOf());
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) {
    return '< 1 min ago';
  }
  if (diffMins < 60) {
    return `${diffMins} ${diffMins === 1 ? 'min' : 'mins'} ago`;
  }
  const diffHours = Math.floor(diffMs / 3600000);
  if (diffHours < 24) {
    return `${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`;
  }
  const diffDays = Math.floor(diffMs / 86400000);
  return `${diffDays} ${diffDays === 1 ? 'day' : 'days'} ago`;
};

export const shouldShowGroupDivider = (devices, index) => {
  if (index <= 0 || !devices[index] || !devices[index - 1]) {
    return false;
  }
  const prev = devices[index - 1];
  const curr = devices[index];
  const prevOnline = prev.status === 'online';
  const currOnline = curr.status === 'online';
  if (prevOnline !== currOnline) {
    return true;
  }
  return resolveDeviceIconKey(prev) !== resolveDeviceIconKey(curr);
};

const useStyles = makeStyles()((theme) => {
  const isDark = theme.palette.mode === 'dark';
  return {
    rowContainer: {
      display: 'flex',
      flexDirection: 'column',
      padding: theme.spacing(0, 0.9),
      boxSizing: 'border-box',
    },
    groupDivider: {
      margin: theme.spacing(0.6, 0.75),
      borderColor: theme.palette.divider,
    },
    rowButton: {
      flex: 1,
      minHeight: 0,
      padding: theme.spacing(0.65, 1),
      margin: theme.spacing(0.2, 0),
      borderRadius: 11,
      position: 'relative',
      transition: 'background-color 140ms ease, box-shadow 140ms ease',
      '&:hover': {
        backgroundColor: isDark ? 'rgba(56, 56, 56, 0.45)' : 'rgba(243, 243, 243, 0.95)',
      },
    },
    selected: {
      backgroundColor: `${alpha(theme.palette.primary.main, isDark ? 0.2 : 0.11)} !important`,
      boxShadow: `inset 3px 0 0 ${theme.palette.primary.main}`,
    },
    avatarWrapper: {
      minWidth: 44,
    },
    avatarBox: {
      position: 'relative',
      width: 36,
      height: 36,
      borderRadius: 10,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isDark ? 'rgba(38, 38, 38, 0.92)' : 'rgba(243, 243, 243, 0.95)',
      border: `1px solid ${isDark ? 'rgba(188, 188, 188, 0.16)' : 'rgba(26, 26, 26, 0.08)'}`,
    },
    statusDot: {
      position: 'absolute',
      right: -2,
      bottom: -2,
      width: 10,
      height: 10,
      borderRadius: '50%',
      border: `2px solid ${isDark ? '#181818' : '#ffffff'}`,
    },
    dotOnline: {
      backgroundColor: '#22c55e',
    },
    dotOffline: {
      backgroundColor: '#888888',
    },
    dotUnknown: {
      backgroundColor: '#e08328',
    },
    icon: {
      width: 19,
      height: 19,
      filter: isDark ? 'brightness(0) invert(1)' : 'none',
      opacity: 0.78,
    },
    topDownIcon: {
      width: 30,
      height: 30,
      objectFit: 'contain',
    },
    text: {
      margin: 0,
      marginRight: theme.spacing(0.5),
    },
    primaryText: {
      fontSize: '0.84rem',
      fontWeight: 600,
      lineHeight: 1.25,
      letterSpacing: '-0.01em',
    },
    secondaryText: {
      fontSize: '0.71rem',
      lineHeight: 1.25,
      marginTop: 1,
    },
    statusIconButton: {
      padding: 3,
    },
    speedPill: {
      fontSize: '0.7rem',
      fontWeight: 700,
      lineHeight: 1,
      padding: '4px 7px',
      borderRadius: 999,
      marginRight: theme.spacing(0.45),
      color: theme.palette.text.secondary,
      backgroundColor: isDark ? 'rgba(38, 38, 38, 0.9)' : 'rgba(243, 243, 243, 0.95)',
      whiteSpace: 'nowrap',
      fontVariantNumeric: 'tabular-nums',
    },
    speedUnit: {
      fontSize: '0.62rem',
      fontWeight: 500,
      marginLeft: 2,
      opacity: 0.85,
    },
    speedMoving: {
      backgroundColor: alpha('#10b981', isDark ? 0.22 : 0.14),
      color: isDark ? '#34d399' : '#047857',
    },
    success: {
      color: theme.palette.success.main,
    },
    warning: {
      color: theme.palette.warning.main,
    },
    error: {
      color: theme.palette.error.main,
    },
    neutral: {
      color: theme.palette.neutral.main,
    },
  };
});

const DeviceRow = ({ devices, index, style }) => {
  const { classes, cx } = useStyles();
  const dispatch = useDispatch();
  const t = useTranslation();

  const admin = useAdministrator();
  const selectedDeviceId = useSelector((state) => state.devices.selectedId);

  const item = devices[index];
  const position = useSelector((state) => state.session.positions[item.id]);
  const iconKey = resolveDeviceIconKey(item);
  const showDivider = shouldShowGroupDivider(devices, index);

  const devicePrimary = useAttributePreference('devicePrimary', 'name');
  const deviceSecondary = useAttributePreference('deviceSecondary', '');
  const speedUnit = useAttributePreference('speedUnit', 'kmh');

  const resolveFieldValue = (field) => {
    if (field === 'geofenceIds') {
      const geofenceIds = position?.geofenceIds;
      return geofenceIds?.length ? <GeofencesValue geofenceIds={geofenceIds} /> : null;
    }
    if (field === 'driverUniqueId') {
      const driverUniqueId = position?.attributes?.driverUniqueId;
      return driverUniqueId ? <DriverValue driverUniqueId={driverUniqueId} /> : null;
    }
    if (field === 'motion') {
      return <MotionBar deviceId={item.id} />;
    }
    return item[field];
  };

  const primaryValue = resolveFieldValue(devicePrimary);
  const secondaryValue = resolveFieldValue(deviceSecondary);

  const speedValue =
    position && position.speed != null
      ? Math.round(speedFromKnots(position.speed, speedUnit))
      : null;

  const secondaryText = () => {
    let status;
    if (item.status === 'online') {
      status = speedValue > 2 ? 'Moving' : formatStatus(item.status, t);
    } else {
      const lastOnline = item.lastUpdate || position?.fixTime || position?.serverTime;
      status = formatTimePassed(lastOnline) || formatStatus(item.status, t);
    }
    return (
      <>
        {secondaryValue && (
          <>
            {secondaryValue}
            {' • '}
          </>
        )}
        <span className={classes[getStatusColor(item.status)]}>{status}</span>
      </>
    );
  };

  const dotClass =
    item.status === 'online'
      ? classes.dotOnline
      : item.status === 'unknown'
        ? classes.dotUnknown
        : classes.dotOffline;

  return (
    <div style={style} className={classes.rowContainer}>
      {showDivider && <Divider className={classes.groupDivider} />}
      <ListItemButton
        key={item.id}
        onClick={() => dispatch(devicesActions.selectId(item.id))}
        disabled={!admin && item.disabled}
        selected={selectedDeviceId === item.id}
        className={cx(classes.rowButton, selectedDeviceId === item.id && classes.selected)}
      >
        <ListItemAvatar className={classes.avatarWrapper}>
          <div className={classes.avatarBox}>
            <img
              className={isRealisticIcon(iconKey) ? classes.topDownIcon : classes.icon}
              src={mapIcons[iconKey]}
              alt=""
            />
            <span className={cx(classes.statusDot, dotClass)} />
          </div>
        </ListItemAvatar>
        <ListItemText
          className={classes.text}
          primary={primaryValue}
          secondary={secondaryText()}
          slots={{
            primary: Typography,
            secondary: Typography,
          }}
          slotProps={{
            primary: { noWrap: true, className: classes.primaryText },
            secondary: { noWrap: true, className: classes.secondaryText },
          }}
        />
        {position && (
          <>
            {position.attributes.hasOwnProperty('alarm') && (
              <Tooltip title={`${t('eventAlarm')}: ${formatAlarm(position.attributes.alarm, t)}`}>
                <IconButton size="small" className={classes.statusIconButton}>
                  <ErrorIcon fontSize="small" className={classes.error} />
                </IconButton>
              </Tooltip>
            )}
            {speedValue !== null && (
              <Tooltip
                title={`${t('positionSpeed')}: ${formatSpeed(position.speed, speedUnit, t)}`}
              >
                <span className={cx(classes.speedPill, speedValue > 2 && classes.speedMoving)}>
                  {speedValue}
                  <span className={classes.speedUnit}>{speedUnitString(speedUnit, t)}</span>
                </span>
              </Tooltip>
            )}
            {position.attributes.hasOwnProperty('ignition') && (
              <Tooltip
                title={`${t('positionIgnition')}: ${formatBoolean(position.attributes.ignition, t)}`}
              >
                <IconButton size="small" className={classes.statusIconButton}>
                  {position.attributes.ignition ? (
                    <EngineIcon width={17} height={17} className={classes.success} />
                  ) : (
                    <EngineIcon width={17} height={17} className={classes.neutral} />
                  )}
                </IconButton>
              </Tooltip>
            )}
            {position.attributes.hasOwnProperty('batteryLevel') && (
              <Tooltip
                title={`${t('positionBatteryLevel')}: ${formatPercentage(position.attributes.batteryLevel)}`}
              >
                <IconButton size="small" className={classes.statusIconButton}>
                  {(position.attributes.batteryLevel > 70 &&
                    (position.attributes.charge ? (
                      <BatteryChargingFullIcon fontSize="small" className={classes.success} />
                    ) : (
                      <BatteryFullIcon fontSize="small" className={classes.success} />
                    ))) ||
                    (position.attributes.batteryLevel > 30 &&
                      (position.attributes.charge ? (
                        <BatteryCharging60Icon fontSize="small" className={classes.warning} />
                      ) : (
                        <Battery60Icon fontSize="small" className={classes.warning} />
                      ))) ||
                    (position.attributes.charge ? (
                      <BatteryCharging20Icon fontSize="small" className={classes.error} />
                    ) : (
                      <Battery20Icon fontSize="small" className={classes.error} />
                    ))}
                </IconButton>
              </Tooltip>
            )}
          </>
        )}
      </ListItemButton>
    </div>
  );
};

export default DeviceRow;
