import { useEffect, useRef, useState } from 'react';
import { useTheme } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import { createRoot } from 'react-dom/client';
import { map } from '../core/MapView';

const PITCH_3D = 52;

const useStyles = makeStyles()((theme) => ({
  button: {
    '&&': {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: theme.typography.fontFamily,
      fontSize: '11px',
      fontWeight: 800,
      letterSpacing: '0.02em',
      color: theme.palette.mode === 'dark' ? '#f5f5f5' : '#1a1a1a',
      transition: 'background-color 150ms ease, color 150ms ease',
    },
  },
  active: {
    '&&': {
      backgroundColor: '#cc7722 !important',
      color: '#ffffff !important',
      '&:hover': {
        backgroundColor: '#b5651a !important',
      },
    },
  },
}));

const Map3DControl = () => {
  const theme = useTheme();
  const { classes, cx } = useStyles();
  const [is3D, setIs3D] = useState(() => map.getPitch() > 10);
  const buttonRef = useRef(null);

  useEffect(() => {
    const syncPitch = () => {
      setIs3D(map.getPitch() > 10);
    };
    map.on('pitch', syncPitch);
    return () => map.off('pitch', syncPitch);
  }, []);

  useEffect(() => {
    let element;
    let iconRoot;
    const control = {
      onAdd: () => {
        element = document.createElement('div');
        element.className = 'maplibregl-ctrl maplibregl-ctrl-group';
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.map3dBtn = 'true';
        button.className = cx('maplibregl-ctrl-icon', classes.button);
        button.onclick = () => {
          const currently3D = map.getPitch() > 10;
          map.easeTo({
            pitch: currently3D ? 0 : PITCH_3D,
            ...(currently3D ? { bearing: 0 } : {}),
            duration: 550,
          });
        };
        buttonRef.current = button;
        element.appendChild(button);
        iconRoot = createRoot(button);
        iconRoot.render(<span>3D</span>);
        return element;
      },
      onRemove: () => {
        buttonRef.current = null;
        queueMicrotask(() => iconRoot.unmount());
        element.remove();
      },
    };
    map.addControl(control, theme.direction === 'rtl' ? 'top-left' : 'top-right');
    return () => map.removeControl(control);
  }, [theme.direction, classes.button, cx]);

  useEffect(() => {
    const button = buttonRef.current;
    if (!button) return;
    button.className = cx('maplibregl-ctrl-icon', classes.button, is3D && classes.active);
    button.dataset.map3dActive = is3D ? 'true' : 'false';
    button.title = is3D ? 'Switch to 2D overhead view' : 'Switch to 3D tilted view';
    button.setAttribute('aria-label', button.title);
  }, [is3D, classes.button, classes.active, cx]);

  return null;
};

export default Map3DControl;
