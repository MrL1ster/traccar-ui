import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { LngLatBounds } from 'maplibre-gl';
import useMapLayer from '../core/useMapLayer';
import { map } from '../core/MapView';
import getSpeedColor from '../../common/util/colors';
import { useAttributePreference } from '../../common/util/preferences';
import { toMapCoordinates } from '../core/mapUtil';
import fetchOrThrow from '../../common/util/fetchOrThrow';
import { getHistoryRangeBounds } from '../../common/util/historyRange';

const MAX_RENDER_POINTS = 1200;

const downsamplePositions = (positions) => {
  if (positions.length <= MAX_RENDER_POINTS) {
    return positions;
  }
  const stride = Math.ceil(positions.length / MAX_RENDER_POINTS);
  const result = [];
  for (let i = 0; i < positions.length; i += stride) {
    result.push(positions[i]);
  }
  const last = positions.at(-1);
  if (result.at(-1) !== last) {
    result.push(last);
  }
  return result;
};

const MapSelectedDeviceRoute = ({ historyRange = 'today', fitRouteTrigger = 0 }) => {
  const selectedDeviceId = useSelector((state) => state.devices.selectedId);
  const livePosition = useSelector((state) =>
    selectedDeviceId ? state.session.positions[selectedDeviceId] : null,
  );

  const mapLineWidth = useAttributePreference('mapLineWidth', 4);
  const mapLineOpacity = useAttributePreference('mapLineOpacity', 0.92);

  const [routePositions, setRoutePositions] = useState([]);

  useEffect(() => {
    if (!selectedDeviceId) {
      setRoutePositions([]);
      return undefined;
    }

    const controller = new AbortController();
    const { from, to } = getHistoryRangeBounds(historyRange);
    const query = new URLSearchParams({
      deviceId: selectedDeviceId,
      from,
      to,
    });

    fetchOrThrow(`/api/positions?${query.toString()}`, { signal: controller.signal })
      .then((response) => response.json())
      .then((data) => {
        if (!controller.signal.aborted) {
          setRoutePositions(Array.isArray(data) ? data : []);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setRoutePositions([]);
        }
      });

    return () => controller.abort();
  }, [selectedDeviceId, historyRange]);

  useEffect(() => {
    if (!selectedDeviceId || !livePosition || livePosition.deviceId !== selectedDeviceId) {
      return;
    }
    setRoutePositions((prev) => {
      const { startMs } = getHistoryRangeBounds(historyRange);
      const filtered = prev.filter((p) => {
        const time = p.fixTime ? new Date(p.fixTime).getTime() : Date.now();
        return time >= startMs;
      });
      const last = filtered.at(-1);
      if (
        !last ||
        last.id !== livePosition.id ||
        last.latitude !== livePosition.latitude ||
        last.longitude !== livePosition.longitude
      ) {
        return [...filtered, livePosition];
      }
      return filtered;
    });
  }, [selectedDeviceId, livePosition, historyRange]);

  const sampledPositions = useMemo(() => downsamplePositions(routePositions), [routePositions]);

  useEffect(() => {
    if (!fitRouteTrigger || sampledPositions.length < 2) {
      return;
    }
    const coords = sampledPositions.map((p) => toMapCoordinates(p.longitude, p.latitude));
    const bounds = coords.reduce(
      (b, coord) => b.extend(coord),
      new LngLatBounds(coords[0], coords[0]),
    );
    map.fitBounds(bounds, {
      padding: { top: 80, bottom: 260, left: 60, right: 60 },
      maxZoom: 16,
      duration: 650,
    });
  }, [fitRouteTrigger, sampledPositions]);

  const { lineFeatures, startFeatures } = useMemo(() => {
    if (sampledPositions.length < 2) {
      return { lineFeatures: [], startFeatures: [] };
    }
    const rawMinSpeed = sampledPositions
      .map((p) => p.speed ?? 0)
      .reduce((a, b) => Math.min(a, b), Infinity);
    const rawMaxSpeed = sampledPositions
      .map((p) => p.speed ?? 0)
      .reduce((a, b) => Math.max(a, b), -Infinity);
    const minSpeed = Number.isFinite(rawMinSpeed) ? rawMinSpeed : 0;
    const maxSpeed =
      Number.isFinite(rawMaxSpeed) && rawMaxSpeed > minSpeed ? rawMaxSpeed : minSpeed + 1;

    const lines = [];
    const lineWidth = Math.max(mapLineWidth, 4);
    for (let i = 0; i < sampledPositions.length - 1; i += 1) {
      const segmentSpeed = sampledPositions[i + 1].speed ?? 0;
      lines.push({
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: [
            toMapCoordinates(sampledPositions[i].longitude, sampledPositions[i].latitude),
            toMapCoordinates(sampledPositions[i + 1].longitude, sampledPositions[i + 1].latitude),
          ],
        },
        properties: {
          color: getSpeedColor(segmentSpeed, minSpeed, maxSpeed),
          width: lineWidth,
          opacity: mapLineOpacity,
        },
      });
    }

    const first = sampledPositions[0];
    const starts = first
      ? [
          {
            type: 'Feature',
            geometry: {
              type: 'Point',
              coordinates: toMapCoordinates(first.longitude, first.latitude),
            },
            properties: {},
          },
        ]
      : [];

    return { lineFeatures: lines, startFeatures: starts };
  }, [sampledPositions, mapLineWidth, mapLineOpacity]);

  useMapLayer({
    layers: [
      {
        key: 'selected-device-route-casing',
        type: 'line',
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': 'rgba(15, 23, 42, 0.6)',
          'line-width': ['+', ['get', 'width'], 3],
          'line-opacity': ['*', ['get', 'opacity'], 0.8],
        },
      },
      {
        key: 'selected-device-route-line',
        type: 'line',
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['get', 'width'],
          'line-opacity': ['get', 'opacity'],
        },
      },
    ],
    layersDeps: [],
    data: {
      type: 'FeatureCollection',
      features: lineFeatures,
    },
    dataDeps: [lineFeatures],
  });

  useMapLayer({
    layers: [
      {
        key: 'selected-device-route-start',
        type: 'circle',
        paint: {
          'circle-radius': 5.5,
          'circle-color': '#10b981',
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#ffffff',
        },
      },
    ],
    layersDeps: [],
    data: {
      type: 'FeatureCollection',
      features: startFeatures,
    },
    dataDeps: [startFeatures],
  });

  return null;
};

export default MapSelectedDeviceRoute;
