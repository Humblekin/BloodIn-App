// Project LifeOrbit — Orbit Screen
// Radar-style visualization of the user's nearby network (real profiles from
// find_nearby_users). Tapping a node opens a LinkedIn-style profile sheet.
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity, AppState, Platform, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Activity, MapPin, RefreshCw, Droplet } from 'lucide-react-native';
import { OrbitCanvas, OrbitNode } from '@/features/orbit/components/OrbitCanvas';
import { OrbitProfileModal } from '@/features/orbit/components/OrbitProfileModal';
import { orbitService } from '@/features/orbit/services/orbitService';
import { locationService } from '@/features/location/services/locationService';
import type { NearbyLocationSource } from '@/features/location/services/locationService';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { LocationPrimer } from '@/components/location/LocationPrimer';
import { Colors } from '@/constants/colors';
import { BLOOD_GROUPS } from '@/constants/bloodGroups';
import { FontFamily, FontSize, LetterSpacing } from '@/constants/typography';
import { Spacing } from '@/constants/spacing';

function LiveIndicator() {
  return (
    <View style={styles.livePill}>
      <View style={styles.liveDotSlot}>
        <View style={styles.liveDot} />
      </View>
      <Text style={styles.liveText}>NEARBY</Text>
    </View>
  );
}

export default function OrbitScreen() {
  const { user, profile } = useAuthStore();
  const insets = useSafeAreaInsets();
  const [selectedNode, setSelectedNode] = useState<OrbitNode | null>(null);
  const [nodes, setNodes] = useState<OrbitNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [locationRequired, setLocationRequired] = useState(false);
  const [locationDismissed, setLocationDismissed] = useState(false);
  const [forceLocationPrimer, setForceLocationPrimer] = useState(false);
  const [manualArea, setManualArea] = useState<string | null>(null);
  const [locationSource, setLocationSource] = useState<NearbyLocationSource>('none');
  const [willingOnly, setWillingOnly] = useState(false);
  const [selectedBloodGroup, setSelectedBloodGroup] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');

  const loadNetwork = useCallback(async (
    isWilling: boolean,
    bloodGroup?: string,
  ): Promise<NearbyLocationSource> => {
    setLoading(true);
    setError(null);
    try {
      const nearby = await orbitService.getNearbyNodes({
        willingOnly: isWilling,
        bloodGroup,
      });
      setNodes(nearby.nodes);
      setLocationSource(nearby.locationSource);
      setLocationRequired(false);
      return nearby.locationSource;
    } catch (err: any) {
      setNodes([]);
      if (err instanceof Error && err.message === 'LOCATION_REQUIRED') {
        setLocationSource('none');
        setLocationRequired(true);
      } else {
        setLocationRequired(false);
        console.warn('[Orbit] Failed to load network:', err);
        setError('Could not load your network right now.');
      }
      return 'none';
    } finally {
      setLoading(false);
    }
  }, []);

  // Silently refresh the stored current location when the screen gains focus
  // so travelling to another city updates the orbit origin automatically.
  const refreshAndLoad = useCallback(
    async (isWilling: boolean, bloodGroup?: string, force = false) => {
      if (force) setRefreshing(true);
      try {
        const source = await loadNetwork(isWilling, bloodGroup);
        if (!user?.id || source === 'none') return;

        try {
          const refresh = await locationService.refreshCurrentLocation(user.id, { force });
          if (refresh.updated) {
            await loadNetwork(isWilling, bloodGroup);
          }
        } catch (err) {
          console.warn('[Orbit] Current-location refresh failed:', err);
        }
      } finally {
        if (force) setRefreshing(false);
      }
    },
    [user?.id, loadNetwork]
  );

  const focusedRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      focusedRef.current = true;
      setFocused(true);
      void refreshAndLoad(willingOnly, selectedBloodGroup);
      return () => {
        focusedRef.current = false;
        setFocused(false);
      };
    }, [refreshAndLoad, willingOnly, selectedBloodGroup])
  );

  // Returning to the app after travelling should also refresh the origin.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      setAppActive(state === 'active');
      if (state === 'active' && focusedRef.current) {
        void refreshAndLoad(willingOnly, selectedBloodGroup);
      }
    });
    return () => subscription.remove();
  }, [refreshAndLoad, willingOnly, selectedBloodGroup]);

  const handleToggleWilling = () => {
    const next = !willingOnly;
    setWillingOnly(next);
  };

  const statusText = locationRequired
    ? 'Location is needed for nearby distances; your precise coordinates stay private'
    : error
      ? error
      : loading
        ? 'Scanning your nearby radius…'
        : locationSource === 'saved'
          ? 'Using your last saved location; distances may be out of date'
        : locationSource === 'home'
          ? 'Approximate distances use your saved home area, not live GPS'
        : nodes.length > 0
          ? `Showing ${nodes.length} nearest ${nodes.length === 1 ? 'member' : 'members'} (closest in center)`
          : willingOnly
            ? 'No willing blood donors found in this radius'
            : 'No nearby network members found in this radius';

  return (
    <View style={styles.screen}>
      {/* Top HUD */}
      <View style={[styles.hud, { paddingTop: insets.top + Spacing.sm }]}>
        <View style={styles.hudTopRow}>
          <View style={styles.brandRow}>
            <Activity size={13} color="rgba(255,255,255,0.5)" />
            <Text style={styles.eyebrow}>BLOODIN NETWORK</Text>
          </View>
          <View style={styles.topRightActions}>
            {!locationRequired && (
              <TouchableOpacity
                onPress={() => void refreshAndLoad(willingOnly, selectedBloodGroup, true)}
                disabled={loading || refreshing}
                style={styles.refreshIconBtn}
                accessibilityLabel={Platform.OS === 'web' ? 'Refresh nearby members' : 'Refresh Orbit and update location'}
              >
                {refreshing ? (
                  <ActivityIndicator size="small" color="rgba(255,255,255,0.6)" />
                ) : (
                  <RefreshCw size={13} color="rgba(255,255,255,0.6)" />
                )}
              </TouchableOpacity>
            )}
            <LiveIndicator />
          </View>
        </View>

        <View style={styles.titleFilterRow}>
          <Text style={styles.title}>Network Orbit</Text>
          {!locationRequired && (
            <TouchableOpacity
              onPress={handleToggleWilling}
              style={[styles.filterToggle, willingOnly && styles.filterToggleActive]}
              activeOpacity={0.8}
            >
              <Droplet size={12} color={willingOnly ? Colors.white : Colors.primary.DEFAULT} />
              <Text style={[styles.filterToggleText, willingOnly && styles.filterToggleTextActive]}>
                {willingOnly ? 'Willing Only' : 'All Nearby'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <Text style={styles.status}>{statusText}</Text>
        {!locationRequired && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.groupFilters}>
            {['All', ...BLOOD_GROUPS].map((group) => {
              const selected = group === 'All' ? !selectedBloodGroup : selectedBloodGroup === group;
              return (
                <TouchableOpacity
                  key={group}
                  style={[styles.groupFilter, selected && styles.groupFilterActive]}
                  onPress={() => {
                    const next = group === 'All' || selectedBloodGroup === group ? undefined : group;
                    setSelectedBloodGroup(next);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={group === 'All' ? 'All blood groups' : `Filter by ${group}`}
                >
                  <Text style={[styles.groupFilterText, selected && styles.groupFilterTextActive]}>{group}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* Orbit Visualization or Location Onboarding */}
      <View style={styles.canvas}>
        {loading ? (
          <View style={styles.loadingOrbit}>
            <OrbitCanvas
              nodes={[]}
              active={false}
              centerUser={profile ? { displayName: profile.display_name, avatarUrl: profile.avatar_url } : { displayName: 'You', avatarUrl: null }}
            />
            <View style={styles.loadingOrbitLabel}>
              <View style={styles.loadingBar} />
              <Text style={styles.loadingLabelText}>Refreshing your nearby network</Text>
            </View>
          </View>
        ) : locationRequired && !locationDismissed ? (
          <View style={styles.locationRequiredContainer}>
            <LocationPrimer
              forceOpen={forceLocationPrimer}
              onNotNow={() => {
                setForceLocationPrimer(false);
                setLocationDismissed(true);
              }}
              onLocationReady={() => {
                setForceLocationPrimer(false);
                setLocationDismissed(false);
                setManualArea(null);
                setLocationRequired(false);
                void loadNetwork(willingOnly, selectedBloodGroup);
              }}
              onManualSaved={(name) => {
                setManualArea(name);
                setForceLocationPrimer(false);
                setLocationDismissed(true);
                void loadNetwork(willingOnly, selectedBloodGroup);
              }}
            />
          </View>
        ) : locationRequired ? (
          <View style={styles.locationRequiredContainer}>
            <View style={styles.locationIconRing}><MapPin size={30} color={Colors.primary.DEFAULT} /></View>
            <Text style={styles.locationRequiredTitle}>{manualArea ? `${manualArea} saved` : 'Orbit is ready when you are'}</Text>
            <Text style={styles.locationRequiredText}>
              {manualArea
                ? 'Your home area is saved. To see members sorted by approximate distance, enable device location whenever it suits you.'
                : 'Nearby profiles need a location to calculate distance. You can explore other parts of BloodIn without enabling it.'}
            </Text>
            <TouchableOpacity
              style={styles.locationOptions}
              onPress={() => {
                setForceLocationPrimer(true);
                setLocationDismissed(false);
              }}
              accessibilityRole="button"
            >
              <Text style={styles.locationOptionsText}>Location options</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <OrbitCanvas
            nodes={nodes}
            active={focused && appActive}
            centerUser={
              profile
                ? { displayName: profile.display_name, avatarUrl: profile.avatar_url }
                : { displayName: 'You', avatarUrl: null }
            }
            onNodePress={setSelectedNode}
          />
        )}
      </View>

      <OrbitProfileModal node={selectedNode} onClose={() => setSelectedNode(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.orbit.background,
  },
  hud: {
    backgroundColor: Colors.primary.dark,
    paddingHorizontal: Spacing['2xl'],
    paddingBottom: Spacing.sm,
  },
  hudTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  eyebrow: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    letterSpacing: LetterSpacing.wider,
    color: 'rgba(255,255,255,0.45)',
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  refreshIconBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(209, 90, 105, 0.52)',
    backgroundColor: 'rgba(209, 90, 105, 0.15)',
  },
  liveDotSlot: {
    width: 10,
    height: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Colors.primary.light,
  },
  liveText: {
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.xs,
    letterSpacing: LetterSpacing.wider,
    color: '#F2C4CA',
  },
  titleFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize['2xl'],
    color: Colors.white,
    letterSpacing: LetterSpacing.tight,
  },
  filterToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  filterToggleActive: {
    backgroundColor: Colors.primary.DEFAULT,
    borderColor: Colors.primary.DEFAULT,
  },
  filterToggleText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: 'rgba(255,255,255,0.8)',
  },
  filterToggleTextActive: {
    color: Colors.white,
    fontFamily: FontFamily.semibold,
  },
  status: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: 'rgba(255,255,255,0.72)',
    marginTop: Spacing.xs,
  },
  groupFilters: { gap: 6, paddingTop: Spacing.sm, paddingBottom: 2 },
  groupFilter: { minWidth: 38, height: 30, paddingHorizontal: 9, alignItems: 'center', justifyContent: 'center', borderRadius: 15, borderWidth: 1, borderColor: 'rgba(255,254,250,0.24)', backgroundColor: 'rgba(255,254,250,0.06)' },
  groupFilterActive: { backgroundColor: '#F1D6A0', borderColor: '#F1D6A0' },
  groupFilterText: { color: 'rgba(255,254,250,0.8)', fontFamily: FontFamily.semibold, fontSize: FontSize.xs },
  groupFilterTextActive: { color: Colors.primary.dark },
  canvas: {
    flex: 1,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingOrbit: { flex: 1 },
  loadingOrbitLabel: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    bottom: Spacing.xl,
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderRadius: 14,
    backgroundColor: Colors.background.elevated,
    borderWidth: 1,
    borderColor: Colors.border.light,
  },
  loadingBar: { width: 28, height: 28, borderRadius: 14, backgroundColor: Colors.primary.subtle },
  loadingLabelText: { fontFamily: FontFamily.medium, fontSize: FontSize.sm, color: Colors.dark.secondary },
  locationRequiredContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  locationIconRing: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.primary.subtle,
    borderWidth: 1,
    borderColor: Colors.primary.muted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xl,
  },
  locationRequiredTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xl,
    color: Colors.dark.DEFAULT,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  locationRequiredText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: Colors.dark.secondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: Spacing['2xl'],
  },
  locationOptions: { minHeight: 46, paddingHorizontal: Spacing.lg, justifyContent: 'center', borderRadius: 24, backgroundColor: Colors.primary.subtle },
  locationOptionsText: { fontFamily: FontFamily.semibold, fontSize: FontSize.sm, color: Colors.primary.dark },
});