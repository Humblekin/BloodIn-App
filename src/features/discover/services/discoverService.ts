// Project LifeOrbit — Discover Service
// Powers the Discover screen with real network records.
//
// - People come from the privacy-aware find_nearby_users RPC (respects the
//   caller's own location + show_in_discovery + user_blocks + blood-group
//   visibility).
// - Communities and organizations come from read-only queries against their
//   tables, both of which only expose active/verified records via RLS.
import { supabase } from '@/lib/supabase/client';
import { locationService } from '@/features/location/services/locationService';

export type DiscoverItemType = 'person' | 'community' | 'organization';

const DEFAULT_DISCOVERY_RADIUS_KM = 750;

export interface DiscoverResult {
  id: string;
  type: DiscoverItemType;
  name: string;
  subtitle?: string;
  locationName?: string;
  distanceKm?: number;
  distanceIsApproximate?: boolean;
  bloodGroup?: string | null;
  memberCount?: number;
  isVerified?: boolean;
  avatarUrl?: string | null;
  donationWillingness?: string;
}

export const discoverService = {
  async searchPeople(options?: {
    bloodGroup?: string;
    radiusKm?: number;
    limit?: number;
    willingOnly?: boolean;
  }): Promise<DiscoverResult[]> {
    let users: any[] = [];
    try {
      users = (await locationService.findNearbyUsers({
        bloodGroup: options?.bloodGroup,
        radiusKm: options?.radiusKm ?? DEFAULT_DISCOVERY_RADIUS_KM,
        limit: options?.limit ?? 100,
        willingOnly: options?.willingOnly,
      })) || [];
    } catch (err) {
      console.warn('[Discover] findNearbyUsers failed:', err);
      throw err;
    }

    return (users || []).map((u) => {
      const locationName = [u.city_name, u.region_name].filter(Boolean).join(', ') || undefined;
      return {
        id: u.user_id,
        type: 'person' as const,
        name: u.display_name || 'Anonymous',
        subtitle: u.is_connected
          ? 'Connected'
          : locationName || (u.approximate_distance_km == null ? 'BloodIn member' : 'Nearby'),
        locationName,
        distanceKm: u.approximate_distance_km ?? undefined,
        bloodGroup: u.blood_group || null,
        avatarUrl: u.avatar_url,
        donationWillingness: u.donation_willingness,
      };
    });
  },

  async searchCommunities(options?: {
    limit?: number;
  }): Promise<DiscoverResult[]> {
    let data: any[] | null = null;
    let error: any = null;
    try {
      const res = await supabase
        .from('communities')
        .select('id, name, description, member_count, is_verified, logo_url')
        .eq('is_active', true)
        // Invite-only communities are not publicly discoverable.
        .neq('join_policy', 'invite_only')
        .order('member_count', { ascending: false })
        .limit(options?.limit ?? 20);
      data = res.data;
      error = res.error;
    } catch (err) {
      error = err;
    }

    if (error) throw error;
    if (!data || data.length === 0) return [];

    return (data || []).map((c) => ({
      id: c.id,
      type: 'community' as const,
      name: c.name,
      subtitle: c.member_count ? `${c.member_count} member${c.member_count === 1 ? '' : 's'}` : undefined,
      isVerified: c.is_verified,
      avatarUrl: c.logo_url,
    }));
  },

  async searchOrganizations(options?: {
    limit?: number;
  }): Promise<DiscoverResult[]> {
    let data: any[] | null = null;
    let error: any = null;
    try {
      const res = await supabase
        .from('organizations')
        .select('id, name, description, org_type, verification_level, logo_url, member_count')
        .eq('is_active', true)
        // Invite-only organizations are not publicly discoverable.
        .neq('join_policy', 'invite_only')
        .order('member_count', { ascending: false })
        .limit(options?.limit ?? 20);
      data = res.data;
      error = res.error;
    } catch (err) {
      error = err;
    }

    if (error) throw error;
    if (!data || data.length === 0) return [];

    return (data || []).map((o) => ({
      id: o.id,
      type: 'organization' as const,
      name: o.name,
      subtitle: o.org_type,
      memberCount: o.member_count,
      isVerified: o.verification_level !== 'unverified',
      avatarUrl: o.logo_url,
    }));
  },
};