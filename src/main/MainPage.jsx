import { lazy, Suspense, useState, useCallback, useEffect } from 'react';
import { Paper } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useDispatch, useSelector } from 'react-redux';
import DeviceList from './DeviceList';
import BottomMenu from '../common/components/BottomMenu';
import StatusCard from '../common/components/StatusCard';
import { devicesActions } from '../store';
import usePersistedState from '../common/util/usePersistedState';
import EventsDrawer from './EventsDrawer';
import useFilter from './useFilter';
import MainToolbar from './MainToolbar';
import { useAttributePreference } from '../common/util/preferences';
import { isPhoneOrTabletDevice } from '../common/util/deviceVisibility';
import { map } from '../map/core/MapView';
import { toMapCoordinates } from '../map/core/mapUtil';

const MainMap = lazy(() => import('./MainMap'));

const useStyles = makeStyles()((theme, { devicesOpen }) => {
  const isDark = theme.palette.mode === 'dark';
  const glassBg = isDark ? 'rgba(22, 22, 22, 0.9)' : 'rgba(255, 255, 255, 0.94)';
  const glassBorder = isDark ? 'rgba(188, 188, 188, 0.16)' : 'rgba(26, 26, 26, 0.1)';
  const glassShadow = isDark
    ? '0 20px 44px -12px rgba(0, 0, 0, 0.7)'
    : '0 20px 44px -12px rgba(0, 0, 0, 0.18), 0 4px 12px -4px rgba(0, 0, 0, 0.06)';

  return {
    root: {
      height: '100%',
    },
    sidebar: {
      pointerEvents: 'none',
      display: 'flex',
      flexDirection: 'column',
      [theme.breakpoints.up('md')]: {
        position: 'fixed',
        left: 0,
        top: 0,
        height: devicesOpen ? `calc(100% - ${theme.spacing(3)})` : 'auto',
        width: theme.dimensions.drawerWidthDesktop,
        margin: theme.spacing(1.5),
        zIndex: 3,
        borderRadius: 16,
        overflow: 'hidden',
        border: `1px solid ${glassBorder}`,
        boxShadow: glassShadow,
        backgroundColor: glassBg,
        backdropFilter: 'blur(18px)',
        '&::before': {
          content: '""',
          display: 'block',
          height: 3,
          width: '100%',
          flexShrink: 0,
          background: 'linear-gradient(90deg, #cc7722 0%, #e08328 52%, #bb2222 100%)',
        },
      },
      [theme.breakpoints.down('md')]: {
        height: '100%',
        width: '100%',
        '&::before': {
          content: '""',
          display: 'block',
          height: 3,
          width: '100%',
          flexShrink: 0,
          background: 'linear-gradient(90deg, #cc7722 0%, #e08328 52%, #bb2222 100%)',
        },
      },
    },
    header: {
      pointerEvents: 'auto',
      zIndex: 6,
      flexShrink: 0,
      backgroundColor: 'transparent',
      backgroundImage: 'none',
      [theme.breakpoints.up('md')]: {
        borderBottom: devicesOpen ? `1px solid ${theme.palette.divider}` : 'none',
      },
      [theme.breakpoints.down('md')]: {
        backgroundColor: theme.palette.background.paper,
        borderBottom: `1px solid ${theme.palette.divider}`,
      },
    },
    footer: {
      pointerEvents: 'auto',
      zIndex: 5,
      flexShrink: 0,
      borderTop: `1px solid ${theme.palette.divider}`,
    },
    middle: {
      flex: 1,
      display: 'grid',
      gridTemplateRows: 'minmax(0, 1fr)',
      minHeight: 0,
      overflow: 'hidden',
    },
    contentMap: {
      pointerEvents: 'auto',
      gridArea: '1 / 1',
      minHeight: 0,
    },
    contentList: {
      pointerEvents: 'auto',
      gridArea: '1 / 1',
      zIndex: 4,
      display: 'flex',
      height: '100%',
      minHeight: 0,
      overflow: 'hidden',
      backgroundColor: 'transparent',
      backgroundImage: 'none',
      [theme.breakpoints.down('md')]: {
        backgroundColor: theme.palette.background.paper,
      },
    },
  };
});

const MainPage = () => {
  const dispatch = useDispatch();
  const theme = useTheme();

  const desktop = useMediaQuery(theme.breakpoints.up('md'));

  const mapOnSelect = useAttributePreference('mapOnSelect', true);

  const selectedDeviceId = useSelector((state) => state.devices.selectedId);
  const devices = useSelector((state) => state.devices.items);
  const groups = useSelector((state) => state.groups.items);
  const positions = useSelector((state) => state.session.positions);
  const [filteredPositions, setFilteredPositions] = useState([]);
  const selectedPosition = filteredPositions.find(
    (position) => selectedDeviceId && position.deviceId === selectedDeviceId,
  );

  const [filteredDevices, setFilteredDevices] = useState([]);

  const [keyword, setKeyword] = useState('');
  const [filter, setFilter] = usePersistedState('deviceFilter', {
    statuses: [],
    groups: [],
    geofences: [],
  });
  const [filterSort, setFilterSort] = usePersistedState('filterSort', '');
  const [filterMap, setFilterMap] = usePersistedState('filterMap', false);
  const [showPhonesAndTablets, setShowPhonesAndTablets] = usePersistedState(
    'showPhonesAndTablets',
    false,
  );
  const [historyRange, setHistoryRange] = usePersistedState('vehicleHistoryRange', 'today');
  const [fitRouteTrigger, setFitRouteTrigger] = useState(0);

  const [devicesOpen, setDevicesOpen] = useState(desktop);
  const [eventsOpen, setEventsOpen] = useState(false);

  const { classes } = useStyles({ devicesOpen });

  const onEventsClick = useCallback(() => setEventsOpen(true), [setEventsOpen]);

  const onFitRoute = useCallback(() => {
    setFitRouteTrigger((prev) => prev + 1);
  }, []);

  const onFocusLocation = useCallback((latitude, longitude) => {
    if (latitude == null || longitude == null) return;
    map.easeTo({
      center: toMapCoordinates(longitude, latitude),
      zoom: Math.max(map.getZoom(), 15),
      duration: 600,
    });
  }, []);

  useEffect(() => {
    if (!desktop && mapOnSelect && selectedDeviceId) {
      setDevicesOpen(false);
    }
  }, [desktop, mapOnSelect, selectedDeviceId]);

  useEffect(() => {
    if (
      !showPhonesAndTablets &&
      selectedDeviceId &&
      isPhoneOrTabletDevice(devices[selectedDeviceId], groups)
    ) {
      dispatch(devicesActions.selectId(null));
    }
  }, [showPhonesAndTablets, selectedDeviceId, devices, groups, dispatch]);

  useFilter(
    keyword,
    filter,
    filterSort,
    filterMap,
    showPhonesAndTablets,
    positions,
    setFilteredDevices,
    setFilteredPositions,
  );

  return (
    <div className={classes.root}>
      {desktop && (
        <Suspense fallback={null}>
          <MainMap
            filteredPositions={filteredPositions}
            selectedPosition={selectedPosition}
            onEventsClick={onEventsClick}
            historyRange={historyRange}
            fitRouteTrigger={fitRouteTrigger}
          />
        </Suspense>
      )}
      <div className={classes.sidebar}>
        <Paper square elevation={0} className={classes.header}>
          <MainToolbar
            filteredDevices={filteredDevices}
            devicesOpen={devicesOpen}
            setDevicesOpen={setDevicesOpen}
            keyword={keyword}
            setKeyword={setKeyword}
            filter={filter}
            setFilter={setFilter}
            filterSort={filterSort}
            setFilterSort={setFilterSort}
            filterMap={filterMap}
            setFilterMap={setFilterMap}
            showPhonesAndTablets={showPhonesAndTablets}
            setShowPhonesAndTablets={setShowPhonesAndTablets}
          />
        </Paper>
        {(devicesOpen || !desktop) && (
          <div className={classes.middle}>
            {!desktop && (
              <div className={classes.contentMap}>
                <Suspense fallback={null}>
                  <MainMap
                    filteredPositions={filteredPositions}
                    selectedPosition={selectedPosition}
                    onEventsClick={onEventsClick}
                    historyRange={historyRange}
                    fitRouteTrigger={fitRouteTrigger}
                  />
                </Suspense>
              </div>
            )}
            <Paper
              square
              elevation={0}
              className={classes.contentList}
              style={devicesOpen ? {} : { visibility: 'hidden' }}
            >
              <DeviceList devices={filteredDevices} />
            </Paper>
          </div>
        )}
        {desktop && (
          <div className={classes.footer}>
            <BottomMenu embedded />
          </div>
        )}
      </div>
      <EventsDrawer open={eventsOpen} onClose={() => setEventsOpen(false)} />
      {selectedDeviceId && (desktop || !devicesOpen) && (
        <StatusCard
          deviceId={selectedDeviceId}
          position={selectedPosition}
          onClose={() => dispatch(devicesActions.selectId(null))}
          desktopPadding={theme.dimensions.drawerWidthDesktop}
          historyRange={historyRange}
          onHistoryRangeChange={setHistoryRange}
          onFitRoute={onFitRoute}
          onFocusLocation={onFocusLocation}
        />
      )}
    </div>
  );
};

export default MainPage;
