import { resolveDeviceIconKey } from '../../map/core/preloadImages';

const PHONE_TABLET_ICON_KEYS = new Set(['iphone', 'ipad']);

const PHONE_TABLET_CATEGORIES = new Set([
  'phone',
  'phones',
  'iphone',
  'iphones',
  'ipad',
  'ipads',
  'tablet',
  'tablets',
  'mobile',
  'smartphone',
]);

const VEHICLE_ICON_KEYS = new Set([
  'car',
  'tradieUte',
  'ewp',
  'trailer',
  'machinery',
  'truck',
  'van',
  'bus',
  'camper',
  'crane',
  'tractor',
  'boat',
  'ship',
  'plane',
  'helicopter',
  'motorcycle',
  'scooter',
  'bicycle',
  'train',
  'tram',
]);

const PHONE_TABLET_TEXT_REGEX = /\b(ipads?|iphones?|tablets?|smartphones?|phones?)\b/i;

export const isPhoneOrTabletDevice = (device, groups = {}) => {
  if (!device) {
    return false;
  }

  const iconKey = resolveDeviceIconKey(device);
  if (PHONE_TABLET_ICON_KEYS.has(iconKey)) {
    return true;
  }

  if (device.category) {
    const normalizedCategory = String(device.category).trim().toLowerCase();
    if (PHONE_TABLET_CATEGORIES.has(normalizedCategory)) {
      return true;
    }
  }

  // Check group hierarchy (e.g. "iPad" or "Phone" groups)
  let groupId = device.groupId;
  const visited = new Set();
  while (groupId && !visited.has(groupId)) {
    visited.add(groupId);
    const group = groups[groupId];
    if (group?.name && PHONE_TABLET_TEXT_REGEX.test(group.name)) {
      return true;
    }
    groupId = group?.groupId || 0;
  }

  // Fallback to model/name matching if device does not explicitly use a vehicle icon
  if (!VEHICLE_ICON_KEYS.has(iconKey)) {
    if (
      (device.model && PHONE_TABLET_TEXT_REGEX.test(device.model)) ||
      (device.name && PHONE_TABLET_TEXT_REGEX.test(device.name))
    ) {
      return true;
    }
  }

  return false;
};
