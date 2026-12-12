export type NearbyLocationSource = 'gps' | 'saved' | 'home' | 'none';

export interface LocationRecordForDiscovery {
  current_coordinates?: unknown | null;
  home_coordinates?: unknown | null;
  coordinates_updated_at?: string | number | null;
}

const CURRENT_LOCATION_MAX_AGE_MS = 15 * 60 * 1000;
const MAX_FUTURE_TIMESTAMP_SKEW_MS = 30 * 1000;

export const MAX_LOCATION_ACCURACY_METERS = 5000;
export const MAX_WEB_LOCATION_ACCURACY_METERS = 25000;

/**
 * Keep any valid saved point available for nearby queries. Timestamp metadata
 * only determines whether the point is fresh GPS or an older saved location.
 */
export function classifyNearbyLocationSource(
  record: LocationRecordForDiscovery | null | undefined,
  now = Date.now(),
): NearbyLocationSource {
  if (record?.current_coordinates != null) {
    const rawTimestamp = record.coordinates_updated_at;
    const timestamp = typeof rawTimestamp === 'number'
      ? rawTimestamp
      : typeof rawTimestamp === 'string' && rawTimestamp.trim()
        ? Date.parse(rawTimestamp)
        : Number.NaN;
    const age = now - timestamp;

    if (
      Number.isFinite(timestamp) &&
      age >= -MAX_FUTURE_TIMESTAMP_SKEW_MS &&
      age <= CURRENT_LOCATION_MAX_AGE_MS
    ) {
      return 'gps';
    }
    return 'saved';
  }

  return record?.home_coordinates != null ? 'home' : 'none';
}

export function isAcceptableLocationAccuracy(accuracy: unknown, platform: string): accuracy is number {
  const maximumAccuracy = platform === 'web'
    ? MAX_WEB_LOCATION_ACCURACY_METERS
    : MAX_LOCATION_ACCURACY_METERS;
  return typeof accuracy === 'number' &&
    Number.isFinite(accuracy) &&
    accuracy >= 0 &&
    accuracy <= maximumAccuracy;
}

/**
 * A browser cannot compare its reading with a prior mobile fix because the
 * database does not store fix accuracy or acquisition platform. Fail closed.
 */
export function canSaveBrowserLocation(existingCurrentCoordinates: unknown): boolean {
  return existingCurrentCoordinates == null;
}
