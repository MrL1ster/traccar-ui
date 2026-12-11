import { useMemo, useState, useRef } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  Toolbar,
  IconButton,
  OutlinedInput,
  InputAdornment,
  Popover,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormGroup,
  FormControlLabel,
  Checkbox,
  Badge,
  ListItemButton,
  ListItemText,
  Tooltip,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import { alpha, useTheme } from '@mui/material/styles';
import MapIcon from '@mui/icons-material/Map';
import DnsIcon from '@mui/icons-material/Dns';
import AddIcon from '@mui/icons-material/Add';
import TuneIcon from '@mui/icons-material/Tune';
import SearchIcon from '@mui/icons-material/Search';
import ClearIcon from '@mui/icons-material/Clear';
import DevicesOtherIcon from '@mui/icons-material/DevicesOther';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useDeviceReadonly } from '../common/util/permissions';
import { isPhoneOrTabletDevice } from '../common/util/deviceVisibility';
import DeviceRow from './DeviceRow';

const useStyles = makeStyles()((theme) => {
  const isDark = theme.palette.mode === 'dark';
  return {
    wrapper: {
      display: 'flex',
      flexDirection: 'column',
    },
    toolbar: {
      display: 'flex',
      gap: theme.spacing(0.75),
      minHeight: '54px !important',
      paddingLeft: `${theme.spacing(1.25)} !important`,
      paddingRight: `${theme.spacing(1.25)} !important`,
    },
    searchInput: {
      fontSize: '0.84rem',
      '& .MuiOutlinedInput-input': {
        paddingTop: 7,
        paddingBottom: 7,
      },
    },
    iconBtn: {
      borderRadius: 10,
      width: 34,
      height: 34,
      border: `1px solid ${theme.palette.divider}`,
      backgroundColor: isDark ? 'rgba(38, 38, 38, 0.8)' : 'rgba(245, 245, 245, 0.95)',
      '&:hover': {
        backgroundColor: isDark ? 'rgba(204, 119, 34, 0.2)' : 'rgba(204, 119, 34, 0.12)',
        borderColor: alpha(theme.palette.primary.main, 0.45),
      },
    },
    subBar: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing(1),
      padding: theme.spacing(0.45, 1.5, 0.75),
      fontSize: '0.73rem',
    },
    fleetPills: {
      display: 'flex',
      alignItems: 'center',
      gap: theme.spacing(0.65),
    },
    onlinePill: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 5,
      padding: '2px 8px',
      borderRadius: 999,
      fontWeight: 600,
      fontSize: '0.7rem',
      fontVariantNumeric: 'tabular-nums',
      backgroundColor: alpha('#10b981', isDark ? 0.18 : 0.12),
      color: isDark ? '#34d399' : '#047857',
    },
    onlineDot: {
      width: 6,
      height: 6,
      borderRadius: '50%',
      backgroundColor: 'currentColor',
    },
    totalPill: {
      fontSize: '0.7rem',
      fontWeight: 600,
      color: theme.palette.text.secondary,
      fontVariantNumeric: 'tabular-nums',
    },
    mobileToggleLabel: {
      marginRight: 0,
      marginLeft: 0,
      userSelect: 'none',
      '& .MuiFormControlLabel-label': {
        fontSize: '0.72rem',
        fontWeight: 500,
        color: theme.palette.text.secondary,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
      },
    },
    mobileToggleCheckbox: {
      padding: 3,
      marginRight: 2,
    },
    countChip: {
      fontSize: '0.66rem',
      fontWeight: 700,
      padding: '0 5px',
      borderRadius: 999,
      backgroundColor: isDark ? 'rgba(188, 188, 188, 0.16)' : 'rgba(26, 26, 26, 0.08)',
      color: theme.palette.text.secondary,
      fontVariantNumeric: 'tabular-nums',
    },
    filterPanel: {
      display: 'flex',
      flexDirection: 'column',
      padding: theme.spacing(2),
      gap: theme.spacing(1.75),
      width: theme.dimensions.drawerWidthTablet,
    },
  };
});

const MainToolbar = ({
  filteredDevices,
  devicesOpen,
  setDevicesOpen,
  keyword,
  setKeyword,
  filter,
  setFilter,
  filterSort,
  setFilterSort,
  filterMap,
  setFilterMap,
  showPhonesAndTablets,
  setShowPhonesAndTablets,
}) => {
  const { classes } = useStyles();
  const theme = useTheme();
  const navigate = useNavigate();
  const t = useTranslation();

  const deviceReadonly = useDeviceReadonly();

  const groups = useSelector((state) => state.groups.items);
  const devices = useSelector((state) => state.devices.items);
  const devicesLoaded = useSelector((state) => state.devices.loaded);
  const geofences = useSelector((state) => state.geofences.items);

  const toolbarRef = useRef();
  const inputRef = useRef();
  const [filterAnchorEl, setFilterAnchorEl] = useState(null);
  const [devicesAnchorEl, setDevicesAnchorEl] = useState(null);

  const { visibleDevices, phoneTabletCount, onlineCount } = useMemo(() => {
    const all = Object.values(devices);
    let mobileCount = 0;
    const allowed = [];
    all.forEach((d) => {
      const isMobile = isPhoneOrTabletDevice(d, groups);
      if (isMobile) mobileCount += 1;
      if (showPhonesAndTablets || !isMobile) {
        allowed.push(d);
      }
    });
    return {
      visibleDevices: allowed,
      phoneTabletCount: mobileCount,
      onlineCount: allowed.filter((d) => d.status === 'online').length,
    };
  }, [devices, groups, showPhonesAndTablets]);

  const deviceStatusCount = (status) => visibleDevices.filter((d) => d.status === status).length;

  const hasActiveFilter =
    Boolean(filter.statuses.length) ||
    Boolean(filter.groups.length) ||
    Boolean(filter.geofences.length);

  return (
    <div className={classes.wrapper}>
      <Toolbar ref={toolbarRef} className={classes.toolbar} disableGutters>
        <Tooltip title={devicesOpen ? 'Collapse device list' : 'Show device list'}>
          <IconButton
            size="small"
            className={classes.iconBtn}
            onClick={() => setDevicesOpen(!devicesOpen)}
          >
            {devicesOpen ? <MapIcon fontSize="small" /> : <DnsIcon fontSize="small" />}
          </IconButton>
        </Tooltip>
        <OutlinedInput
          ref={inputRef}
          className={classes.searchInput}
          placeholder={t('sharedSearchDevices')}
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          onFocus={() => setDevicesAnchorEl(toolbarRef.current)}
          onBlur={() => setDevicesAnchorEl(null)}
          startAdornment={
            <InputAdornment position="start">
              <SearchIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
            </InputAdornment>
          }
          endAdornment={
            <InputAdornment position="end">
              {keyword && (
                <IconButton size="small" onClick={() => setKeyword('')} sx={{ mr: 0.25 }}>
                  <ClearIcon sx={{ fontSize: 16 }} />
                </IconButton>
              )}
              <Tooltip title="Filters & sorting">
                <IconButton
                  size="small"
                  edge="end"
                  onClick={() => setFilterAnchorEl(inputRef.current)}
                >
                  <Badge color="primary" variant="dot" invisible={!hasActiveFilter}>
                    <TuneIcon fontSize="small" />
                  </Badge>
                </IconButton>
              </Tooltip>
            </InputAdornment>
          }
          size="small"
          fullWidth
        />
        <Popover
          open={!!devicesAnchorEl && !devicesOpen}
          anchorEl={devicesAnchorEl}
          onClose={() => setDevicesAnchorEl(null)}
          anchorOrigin={{
            vertical: 'bottom',
            horizontal: Number(theme.spacing(2).slice(0, -2)),
          }}
          marginThreshold={0}
          slotProps={{
            paper: {
              style: { width: `calc(${toolbarRef.current?.clientWidth}px - ${theme.spacing(4)})` },
            },
          }}
          elevation={2}
          disableAutoFocus
          disableEnforceFocus
        >
          {filteredDevices.slice(0, 3).map((_, index) => (
            <DeviceRow key={filteredDevices[index].id} devices={filteredDevices} index={index} />
          ))}
          {filteredDevices.length > 3 && (
            <ListItemButton alignItems="center" onClick={() => setDevicesOpen(true)}>
              <ListItemText primary={t('notificationAlways')} style={{ textAlign: 'center' }} />
            </ListItemButton>
          )}
        </Popover>
        <Popover
          open={!!filterAnchorEl}
          anchorEl={filterAnchorEl}
          onClose={() => setFilterAnchorEl(null)}
          anchorOrigin={{
            vertical: 'bottom',
            horizontal: 'left',
          }}
        >
          <div className={classes.filterPanel}>
            <FormControl>
              <InputLabel>{t('deviceStatus')}</InputLabel>
              <Select
                label={t('deviceStatus')}
                value={filter.statuses}
                onChange={(e) => setFilter({ ...filter, statuses: e.target.value })}
                multiple
              >
                <MenuItem value="online">{`${t('deviceStatusOnline')} (${deviceStatusCount('online')})`}</MenuItem>
                <MenuItem value="offline">{`${t('deviceStatusOffline')} (${deviceStatusCount('offline')})`}</MenuItem>
                <MenuItem value="unknown">{`${t('deviceStatusUnknown')} (${deviceStatusCount('unknown')})`}</MenuItem>
              </Select>
            </FormControl>
            <FormControl>
              <InputLabel>{t('settingsGroups')}</InputLabel>
              <Select
                label={t('settingsGroups')}
                value={filter.groups}
                onChange={(e) => setFilter({ ...filter, groups: e.target.value })}
                multiple
              >
                {Object.values(groups)
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((group) => (
                    <MenuItem key={group.id} value={group.id}>
                      {group.name}
                    </MenuItem>
                  ))}
              </Select>
            </FormControl>
            <FormControl>
              <InputLabel>{t('sharedGeofences')}</InputLabel>
              <Select
                label={t('sharedGeofences')}
                value={filter.geofences}
                onChange={(e) => setFilter({ ...filter, geofences: e.target.value })}
                multiple
              >
                {Object.values(geofences)
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((geofence) => (
                    <MenuItem key={geofence.id} value={geofence.id}>
                      {geofence.name}
                    </MenuItem>
                  ))}
              </Select>
            </FormControl>
            <FormControl>
              <InputLabel>{t('sharedSortBy')}</InputLabel>
              <Select
                label={t('sharedSortBy')}
                value={filterSort}
                onChange={(e) => setFilterSort(e.target.value)}
              >
                <MenuItem value="">{t('attributeDeviceIcon') || 'Icon'}</MenuItem>
                <MenuItem value="name">{t('sharedName')}</MenuItem>
                <MenuItem value="lastUpdate">{t('deviceLastUpdate')}</MenuItem>
              </Select>
            </FormControl>
            <FormGroup>
              <FormControlLabel
                control={
                  <Checkbox checked={filterMap} onChange={(e) => setFilterMap(e.target.checked)} />
                }
                label={t('sharedFilterMap')}
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={showPhonesAndTablets}
                    onChange={(e) => setShowPhonesAndTablets(e.target.checked)}
                  />
                }
                label={
                  phoneTabletCount > 0
                    ? `Show phones & tablets (${phoneTabletCount})`
                    : 'Show phones & tablets'
                }
              />
            </FormGroup>
          </div>
        </Popover>
        <IconButton
          size="small"
          className={classes.iconBtn}
          onClick={() => navigate('/settings/device')}
          disabled={deviceReadonly}
        >
          <Tooltip
            open={!deviceReadonly && devicesLoaded && Object.keys(devices).length === 0}
            title={t('deviceRegisterFirst')}
            arrow
          >
            <AddIcon fontSize="small" />
          </Tooltip>
        </IconButton>
      </Toolbar>

      <div className={classes.subBar}>
        <div className={classes.fleetPills}>
          <span className={classes.onlinePill}>
            <span className={classes.onlineDot} />
            {`${onlineCount} online`}
          </span>
          <span className={classes.totalPill}>{`${filteredDevices.length} shown`}</span>
        </div>
        <FormControlLabel
          className={classes.mobileToggleLabel}
          control={
            <Checkbox
              size="small"
              className={classes.mobileToggleCheckbox}
              checked={showPhonesAndTablets}
              onChange={(e) => setShowPhonesAndTablets(e.target.checked)}
            />
          }
          label={
            <>
              <DevicesOtherIcon sx={{ fontSize: 13 }} />
              <span>Phones &amp; tablets</span>
              {phoneTabletCount > 0 && (
                <span className={classes.countChip}>{phoneTabletCount}</span>
              )}
            </>
          }
        />
      </div>
    </div>
  );
};

export default MainToolbar;
