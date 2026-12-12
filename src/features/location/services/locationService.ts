// Project LifeOrbit — Location Service
import * as Location from 'expo-location';
import { Platform } from 'react-native';
import { supabase } from '@/lib/supabase/client';
import { calculateDistanceKm } from '@/utils/geo';
import {
  canSaveBrowserLocation,
  classifyNearbyLocationSource,
  isAcceptableLocationAccuracy,
  MAX_LOCATION_ACCURACY_METERS,
  MAX_WEB_LOCATION_ACCURACY_METERS,
  type NearbyLocationSource,
} from '@/features/location/locationPolicy';

const HIGH_ACCURACY_TIMEOUT_MS = 15000;
const BALANCED_ACCURACY_TIMEOUT_MS = 10000;
const MAX_LOCATION_FIX_AGE_MS = 2 * 60 * 1000;
const MAX_FUTURE_TIMESTAMP_SKEW_MS = 30 * 1000;
const MAX_CITY_LABEL_DISTANCE_KM = 50;
const MAX_REGION_RESOLVE_DISTANCE_KM = 150;

// Automatic travel detection: refresh at most every 2 minutes when a screen
// gains focus, and re-write the stored fix if the city changed or the last
// fix is older than 15 minutes (keeps within-city distances accurate).
const AUTO_REFRESH_MIN_INTERVAL_MS = 2 * 60 * 1000;
const CURRENT_LOCATION_MAX_AGE_MS = 15 * 60 * 1000;

let lastAutoRefresh: { userId: string; at: number } | null = null;
const locationRefreshesInFlight = new Map<string, Promise<LocationRefreshResult>>();

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<T>((_, reject) => {
    timeout = setTimeout(() => reject(new Error('LOCATION_FIX_TIMEOUT')), timeoutMs);
  });

  return Promise.race([promise, deadline]).finally(() => {
    if (timeout !== undefined) clearTimeout(timeout);
  });
}

export interface CountryRow { id: number; name: string; code: string; phone_code: string | null; }
export interface RegionRow { id: number; country_id: number; name: string; }
export interface CityRow { id: number; region_id: number; name: string; latitude: number | null; longitude: number | null; }

export interface ValidCoordinates {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  timestamp: number;
}

export interface NearbyUserResult {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  blood_group: string | null;
  city_name: string | null;
  region_name: string | null;
  country_name: string | null;
  approximate_distance_km: number;
  is_available: boolean;
  is_connected: boolean;
  is_premium: boolean;
  donation_willingness?: 'willing' | 'not_willing' | 'unspecified';
}

export interface LocationPermissionResult {
  granted: boolean;
  canAskAgain: boolean;
  servicesEnabled: boolean;
  status: Location.PermissionStatus | 'services_disabled';
  message?: string;
}

export interface LocationRefreshResult {
  updated: boolean;
  cityChanged: boolean;
  locationName?: string;
  reason?: 'no_user' | 'throttled' | 'permission' | 'unavailable' | 'no_change';
}

export type { NearbyLocationSource } from '@/features/location/locationPolicy';

export const locationService = {
  // ─── Device Location Acquisition & Permissions ────────

  /**
   * Checks both device-level location services and app foreground permission.
   */
  async checkLocationPermission(): Promise<LocationPermissionResult> {
    try {
      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled) {
        return {
          granted: false,
          canAskAgain: true,
          servicesEnabled: false,
          status: 'services_disabled',
          message: 'Location services are disabled on this device. Please turn on GPS.',
        };
      }

      const permission = await Location.getForegroundPermissionsAsync();
      return {
        granted: permission.granted,
        canAskAgain: permission.canAskAgain,
        servicesEnabled: true,
        status: permission.status,
      };
    } catch (err) {
      console.warn('[Location] Permission check failed:', err);
      return {
        granted: false,
        canAskAgain: true,
        servicesEnabled: false,
        status: Location.PermissionStatus.UNDETERMINED,
        message: 'Could not check location permission.',
      };
    }
  },

  /**
   * Prompts user for foreground location permission if not already granted.
   */
  async requestLocationPermission(): Promise<LocationPermissionResult> {
    try {
      const current = await Location.getForegroundPermissionsAsync();
      const permission = current.granted || !current.canAskAgain
        ? current
        : await Location.requestForegroundPermissionsAsync();

      if (!permission.granted) {
        return {
          granted: false,
          canAskAgain: permission.canAskAgain,
          servicesEnabled: true,
          status: permission.status,
          message: Platform.OS === 'web'
            ? 'Location is blocked for this site. Allow location access in your browser site settings, then try again.'
            : permission.canAskAgain
              ? 'Location permission was denied. Allow BloodIn to use your location and try again.'
              : 'Location permission is disabled. Please enable it for BloodIn in device Settings.',
        };
      }

      let servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled && Platform.OS === 'android') {
        try {
          await Location.enableNetworkProviderAsync();
        } catch {
          // Re-check below so a dismissed system prompt produces an actionable state.
        }
        servicesEnabled = await Location.hasServicesEnabledAsync();
      }

      return {
        granted: servicesEnabled,
        canAskAgain: permission.canAskAgain,
        servicesEnabled,
        status: servicesEnabled ? permission.status : 'services_disabled',
        message: servicesEnabled
          ? undefined
          : 'Device Location is turned off. Enable Location Services in Settings, then try again.',
      };
    } catch (err) {
      console.warn('[Location] Permission request failed:', err);
      return {
        granted: false,
        canAskAgain: true,
        servicesEnabled: false,
        status: Location.PermissionStatus.DENIED,
        message: 'Unable to request location permissions.',
      };
    }
  },

  /**
   * Acquires the device's real GPS coordinates.
   * Validates numeric bounds and horizontal accuracy.
   * Never silently falls back to hardcoded city coordinates.
   */
  async acquireCurrentPosition(accuracy: Location.Accuracy = Location.Accuracy.High): Promise<ValidCoordinates> {
    let pos: Location.LocationObject;
    if (Platform.OS === 'web') {
      // Start browser geolocation synchronously from the calling button press.
      // Permission API checks and all automatic browser refreshes are avoided.
      try {
        pos = await withTimeout(
          Location.getCurrentPositionAsync({ accuracy }),
          HIGH_ACCURACY_TIMEOUT_MS,
        );
      } catch (error) {
        if (error instanceof Error && /denied|permission/i.test(error.message)) {
          throw new Error('Location permission is blocked in this browser. Allow access for this site and try again.');
        }
        throw error;
      }
    } else {
      const perm = await this.requestLocationPermission();
      if (!perm.granted) {
        throw new Error(perm.message || 'LOCATION_PERMISSION_DENIED');
      }

      try {
        pos = await withTimeout(Location.getCurrentPositionAsync({
          accuracy,
          mayShowUserSettingsDialog: Platform.OS === 'android',
        }), HIGH_ACCURACY_TIMEOUT_MS);
      } catch (error) {
        if (accuracy !== Location.Accuracy.High) throw error;
        console.warn('[Location] High-accuracy capture failed or timed out; retrying with balanced accuracy:', error);
        pos = await withTimeout(
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          BALANCED_ACCURACY_TIMEOUT_MS
        );
      }
    }

    if (!pos || !pos.coords) {
      throw new Error('LOCATION_UNAVAILABLE');
    }

    const { latitude, longitude, accuracy: horizAccuracy } = pos.coords;
    const now = Date.now();
    if (
      !Number.isFinite(pos.timestamp) ||
      now - pos.timestamp > MAX_LOCATION_FIX_AGE_MS ||
      pos.timestamp - now > MAX_FUTURE_TIMESTAMP_SKEW_MS
    ) {
      throw new Error('Location fix is stale or has an invalid timestamp. Try again with Location Services enabled.');
    }

    // Strict coordinate validation
    if (
      typeof latitude !== 'number' ||
      typeof longitude !== 'number' ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      throw new Error('INVALID_COORDINATES_RECEIVED');
    }

    const validAccuracy = typeof horizAccuracy === 'number' && Number.isFinite(horizAccuracy)
      ? horizAccuracy
      : null;
    if (validAccuracy === null) {
      throw new Error('Your device did not report location accuracy. Check Location Services and try again.');
    }
    if (!isAcceptableLocationAccuracy(validAccuracy, Platform.OS)) {
      const maxDistanceKm = (Platform.OS === 'web'
        ? MAX_WEB_LOCATION_ACCURACY_METERS
        : MAX_LOCATION_ACCURACY_METERS) / 1000;
      throw new Error(
        Platform.OS === 'web'
          ? `Browser location is too approximate to use (over ${maxDistanceKm} km accuracy). Allow precise location or keep using your last saved location.`
          : `Location accuracy is worse than ${maxDistanceKm} km. Turn on precise location and try again.`
      );
    }

    return {
      latitude,
      longitude,
      accuracy: validAccuracy,
      timestamp: pos.timestamp,
    };
  },

  /**
   * One-stop method to acquire GPS coordinates, resolve nearest city hierarchy,
   * and persist directly to the authenticated user's database record.
   */
  async acquireAndSaveUserLocation(userId: string): Promise<{
    success: boolean;
    error?: string;
    coordinates?: ValidCoordinates;
    locationName?: string;
  }> {
    try {
      const coords = await this.acquireCurrentPosition();

      if (Platform.OS === 'web') {
        const { data: savedLocation, error: savedLocationError } = await supabase
          .from('user_locations')
          .select('current_coordinates')
          .eq('user_id', userId)
          .maybeSingle();
        if (savedLocationError) throw savedLocationError;
        if (!canSaveBrowserLocation(savedLocation?.current_coordinates)) {
          return {
            success: false,
            error: 'Your last saved location is being kept. To avoid replacing it with a less accurate browser reading, update your location on an Android device.',
          };
        }
      }

      let countryId: number | undefined;
      let regionId: number | undefined;
      let cityId: number | undefined;
      let locationName = `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`;

      try {
        const resolved = await this.resolveNearestCity(coords.latitude, coords.longitude);
        if (resolved) {
          countryId = resolved.countryId;
          regionId = resolved.regionId;
          cityId = resolved.cityId;
          locationName = resolved.name;
        }
      } catch (err) {
        console.warn('[Location] Nearest city resolution warning:', err);
      }

      await this.updateUserLocation(userId, {
        countryId,
        regionId,
        cityId,
        latitude: coords.latitude,
        longitude: coords.longitude,
      });

      return {
        success: true,
        coordinates: coords,
        locationName,
      };
    } catch (err: any) {
      const message = err?.message || 'Failed to update location';
      console.warn('[Location] acquireAndSaveUserLocation failed:', message);
      return {
        success: false,
        error: message,
      };
    }
  },

  /**
   * Silently refreshes the stored *current* location so travel to another
   * city is picked up without the user re-running onboarding.
   *
   * - Never prompts for permission: if it is not already granted it no-ops.
   * - Throttled to avoid constant GPS reads; pass `force` for a manual refresh.
   * - Writes when the resolved city/region changed, when the stored fix is
   *   stale, or when forced.
   * - Never touches the user's home location.
   */
  async refreshCurrentLocation(
    userId: string,
    options?: { force?: boolean; minIntervalMs?: number }
  ): Promise<LocationRefreshResult> {
    if (!userId) return { updated: false, cityChanged: false, reason: 'no_user' };
    // Browsers require a direct user gesture for geolocation. Screen-focus and
    // app-resume refreshes are therefore native-only; browser acquisition uses
    // the explicit Enable location button instead.
    if (Platform.OS === 'web') {
      return { updated: false, cityChanged: false, reason: 'unavailable' };
    }
    const existingRefresh = locationRefreshesInFlight.get(userId);
    if (existingRefresh) return existingRefresh;

    const refresh = (async (): Promise<LocationRefreshResult> => {
      const now = Date.now();
      const minInterval = options?.minIntervalMs ?? AUTO_REFRESH_MIN_INTERVAL_MS;
      if (
        !options?.force &&
        lastAutoRefresh?.userId === userId &&
        now - lastAutoRefresh.at < minInterval
      ) {
        return { updated: false, cityChanged: false, reason: 'throttled' };
      }
      lastAutoRefresh = { userId, at: now };

      try {
        const [permission, servicesEnabled] = await Promise.all([
          Location.getForegroundPermissionsAsync(),
          Location.hasServicesEnabledAsync(),
        ]);
        if (!permission.granted || !servicesEnabled) {
          return { updated: false, cityChanged: false, reason: 'permission' };
        }

        let coords: ValidCoordinates;
        try {
          coords = await this.acquireCurrentPosition(Location.Accuracy.Balanced);
        } catch {
          // A failed background refresh is expected on some devices. Keep the
          // existing fix and avoid emitting the same warning on every focus.
          return { updated: false, cityChanged: false, reason: 'unavailable' };
        }

        let stored: any = null;
        try {
          stored = await this.getUserLocation(userId);
        } catch (err) {
          console.warn('[Location] Could not read stored location:', err);
        }

        let resolved: { countryId: number; regionId: number; cityId?: number; name: string } | null = null;
        try {
          resolved = await this.resolveNearestCity(coords.latitude, coords.longitude);
        } catch (err) {
          console.warn('[Location] Silent city resolution failed:', err);
        }

        const storedCityId: number | null = stored?.current_city_id ?? null;
        const storedRegionId: number | null = stored?.current_region_id ?? null;
        const storedUpdatedAt = stored?.coordinates_updated_at
          ? new Date(stored.coordinates_updated_at).getTime()
          : 0;
        const stale =
          !stored?.current_coordinates ||
          !storedUpdatedAt ||
          now - storedUpdatedAt > CURRENT_LOCATION_MAX_AGE_MS;

        const cityChanged =
          resolved != null &&
          (resolved.cityId != null
            ? resolved.cityId !== storedCityId
            : resolved.regionId !== storedRegionId);

        if (!options?.force && !cityChanged && !stale) {
          return { updated: false, cityChanged: false, reason: 'no_change' };
        }

        // When resolution fails transiently, keep the last known hierarchy and
        // only move the coordinates so locality labels do not get wiped.
        const hierarchy = resolved
          ? { countryId: resolved.countryId, regionId: resolved.regionId, cityId: resolved.cityId }
          : {
              countryId: stored?.current_country_id ?? undefined,
              regionId: stored?.current_region_id ?? undefined,
              cityId: stored?.current_city_id ?? undefined,
            };

        await this.updateUserLocation(userId, {
          ...hierarchy,
          latitude: coords.latitude,
          longitude: coords.longitude,
        });

        return {
          updated: true,
          cityChanged,
          locationName: resolved?.name,
        };
      } catch (err) {
        console.warn('[Location] refreshCurrentLocation failed:', err);
        return { updated: false, cityChanged: false, reason: 'unavailable' };
      }
    })();

    locationRefreshesInFlight.set(userId, refresh);
    try {
      return await refresh;
    } finally {
      if (locationRefreshesInFlight.get(userId) === refresh) {
        locationRefreshesInFlight.delete(userId);
      }
    }
  },

  // ─── Hierarchical Location Data ───────────────────────

  async getCountries(): Promise<CountryRow[]> {
    const { data, error } = await supabase
      .from('countries')
      .select('*')
      .order('name');

    if (error) throw error;
    return (data || []) as CountryRow[];
  },

  async getRegions(countryId: number): Promise<RegionRow[]> {
    const { data, error } = await supabase
      .from('regions')
      .select('*')
      .eq('country_id', countryId)
      .order('name');

    if (error) throw error;
    return (data || []) as RegionRow[];
  },

  async getCities(regionId: number): Promise<CityRow[]> {
    const { data, error } = await supabase
      .from('cities')
      .select('*')
      .eq('region_id', regionId)
      .order('name');

    if (error) throw error;
    return (data || []) as CityRow[];
  },

  // ─── User Location ───────────────────────────────────

  // Reverse-geocode a lat/lng pair to the nearest seeded Ghana city so the
  // user record can store the full hierarchy (country/region/city ids).
  async resolveNearestCity(latitude: number, longitude: number): Promise<{
    countryId: number;
    regionId: number;
    cityId?: number;
    name: string;
  } | null> {
    interface CityWithRegion {
      id: number;
      name: string;
      latitude: number;
      longitude: number;
      regions: { id: number; country_id: number; name: string } | { id: number; country_id: number; name: string }[];
    }

    const { data, error } = await supabase
      .from('cities')
      .select('id, name, latitude, longitude, regions!cities_region_id_fkey(id, country_id, name)')
      .not('latitude', 'is', null)
      .not('longitude', 'is', null);

    if (error) {
      console.warn('[Location] resolveNearestCity lookup failed:', error);
      return null;
    }

    const rows = (data || []) as CityWithRegion[];
    if (rows.length === 0) return null;

    let nearest = rows[0];
    let nearestDistKm = Number.POSITIVE_INFINITY;

    for (const row of rows) {
      const distanceKm = calculateDistanceKm(latitude, longitude, row.latitude, row.longitude);
      if (distanceKm < nearestDistKm) {
        nearest = row;
        nearestDistKm = distanceKm;
      }
    }

    if (nearestDistKm > MAX_REGION_RESOLVE_DISTANCE_KM) return null;

    const region = Array.isArray(nearest.regions) ? nearest.regions[0] : nearest.regions;
    if (!region) return null;

    const withinCity = nearestDistKm <= MAX_CITY_LABEL_DISTANCE_KM;
    let name = withinCity ? `${nearest.name}, ${region.name}` : region.name;
    let cityId: number | undefined = withinCity ? nearest.id : undefined;

    if (!withinCity && Platform.OS !== 'android') {
      try {
        const [place] = await Location.reverseGeocodeAsync({ latitude, longitude });
        const locality = place?.district || place?.subregion || place?.city || place?.name;
        if (locality) {
          name = `${locality}, ${region.name}`;
        }
      } catch (reverseErr) {
        console.warn('[Location] reverse geocoding unavailable:', reverseErr);
      }
    }

    return {
      countryId: region.country_id,
      regionId: region.id,
      cityId,
      name,
    };
  },

  async updateUserLocation(userId: string, location: {
    countryId?: number;
    regionId?: number;
    cityId?: number;
    latitude?: number;
    longitude?: number;
  }, options?: { updateHome?: boolean }): Promise<void> {
    if (location.latitude !== undefined && (location.latitude < -90 || location.latitude > 90 || !Number.isFinite(location.latitude))) {
      throw new Error('Invalid latitude');
    }
    if (location.longitude !== undefined && (location.longitude < -180 || location.longitude > 180 || !Number.isFinite(location.longitude))) {
      throw new Error('Invalid longitude');
    }

    const { error } = await supabase
      .rpc('set_user_location', {
        p_country_id: location.countryId ?? null,
        p_region_id: location.regionId ?? null,
        p_city_id: location.cityId ?? null,
        p_latitude: location.latitude ?? null,
        p_longitude: location.longitude ?? null,
        p_update_home: options?.updateHome ?? false,
      });

    if (error) throw error;
  },

  /**
   * Updates the user's home-area labels without pretending that a selected
   * city is a live GPS fix. Existing current coordinates remain untouched.
   */
  async updateUserHomeArea(userId: string, location: {
    countryId: number;
    regionId: number;
    cityId: number;
  }): Promise<void> {
    if (!userId) throw new Error('A signed-in user is required to save a home area.');

    const homeArea = {
      home_country_id: location.countryId,
      home_region_id: location.regionId,
      home_city_id: location.cityId,
      // Prevent old/manual map points from being mistaken for the newly
      // selected area. Nearby distances use a fresh GPS fix when available.
      home_coordinates: null,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('user_locations')
      .update(homeArea)
      .eq('user_id', userId)
      .select('user_id')
      .maybeSingle();

    if (error) throw error;
    if (data) return;

    const { error: insertError } = await supabase
      .from('user_locations')
      .insert({ user_id: userId, ...homeArea });

    if (!insertError) return;
    // A GPS update can create the row between the update and insert above.
    if (insertError.code === '23505') {
      const { error: retryError } = await supabase
        .from('user_locations')
        .update(homeArea)
        .eq('user_id', userId);
      if (!retryError) return;
      throw retryError;
    }
    throw insertError;
  },

  async getUserLocation(userId: string) {
    const { data, error } = await supabase
      .from('user_locations')
      .select(`
        *,
        home_country:countries!user_locations_home_country_id_fkey(name, code),
        home_region:regions!user_locations_home_region_id_fkey(name),
        home_city:cities!user_locations_home_city_id_fkey(name)
      `)
      .eq('user_id', userId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null;
      throw error;
    }
    return data;
  },

  async getNearbyLocationSource(userId: string): Promise<NearbyLocationSource> {
    const { data, error } = await supabase
      .from('user_locations')
      .select('current_coordinates, home_coordinates, coordinates_updated_at')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw error;
    return classifyNearbyLocationSource(data);
  },

  async hasCurrentLocation(userId: string): Promise<boolean> {
    return (await this.getNearbyLocationSource(userId)) !== 'none';
  },

  // ─── Discovery ────────────────────────────────────────

  async findNearbyUsers(options?: {
    bloodGroup?: string;
    radiusKm?: number;
    limit?: number;
    offset?: number;
    willingOnly?: boolean;
    forOrbit?: boolean;
  }): Promise<NearbyUserResult[]> {
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError) throw authError;
    const userId = authData.user?.id;

    if (!userId) {
      throw Object.assign(new Error('Authentication is required to discover nearby users.'), {
        code: 'AUTH_REQUIRED',
      });
    }

    const { data, error } = await supabase.rpc('find_nearby_users', {
      p_user_id: userId,
      p_blood_group: options?.bloodGroup || null,
      p_radius_km: options?.radiusKm || 25,
      p_limit: options?.limit || 20,
      p_offset: options?.offset || 0,
      p_willing_only: options?.willingOnly ?? false,
      p_for_orbit: options?.forOrbit ?? false,
    });

    if (error) throw error;
    return (data || []) as NearbyUserResult[];
  },
};
