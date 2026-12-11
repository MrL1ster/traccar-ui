import dayjs from 'dayjs';

export const HISTORY_RANGES = [
  { key: '1h', label: '1H' },
  { key: 'today', label: 'Today' },
  { key: '24h', label: '24H' },
  { key: '7d', label: '7D' },
];

export const getHistoryRangeBounds = (rangeKey = 'today') => {
  const now = dayjs();
  let start;
  switch (rangeKey) {
    case '1h':
      start = now.subtract(1, 'hour');
      break;
    case '24h':
      start = now.subtract(24, 'hour');
      break;
    case '7d':
      start = now.subtract(7, 'day').startOf('day');
      break;
    case 'today':
    default:
      start = now.startOf('day');
      break;
  }
  return {
    from: start.toISOString(),
    to: now.toISOString(),
    startMs: start.valueOf(),
    endMs: now.valueOf(),
  };
};
