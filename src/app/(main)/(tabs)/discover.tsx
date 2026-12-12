// Project LifeOrbit — Discover Screen
// Discover relevant people, communities, and organizations in the BloodIn
// network. People results come from the privacy-aware find_nearby_users RPC;
// communities and organizations come from live Supabase queries (RLS-protected).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Keyboard, ScrollView, Platform } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Search, MapPin, Users, Building2, Droplet } from 'lucide-react-native';
import { Screen } from '@/components/layout/Screen';
import { Header } from '@/components/layout/Header';
import { Input } from '@/components/ui/Input';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { LocationPrimer } from '@/components/location/LocationPrimer';
import { LoadingSkeleton } from '@/components/feedback/LoadingSkeleton';
import { OrbitProfileModal } from '@/features/orbit/components/OrbitProfileModal';
import { discoverService, type DiscoverResult, type DiscoverItemType } from '@/features/discover/services/discoverService';
import { locationService } from '@/features/location/services/locationService';
import type { NearbyLocationSource } from '@/features/location/services/locationService';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { Colors } from '@/constants/colors';
import { BLOOD_GROUPS } from '@/constants/bloodGroups';
import { FontFamily, FontSize } from '@/constants/typography';
import { Spacing } from '@/constants/spacing';
import type { OrbitNode } from '@/features/orbit/components/OrbitCanvas';

type FilterType = 'people' | 'communities' | 'organizations';
type LoadResultsOptions = {
  refreshLocation?: boolean;
  preserveResults?: boolean;
};

interface FilterOption {
  id: FilterType;
  label: string;
}

const FILTERS: FilterOption[] = [
  { id: 'people', label: 'People' },
  { id: 'communities', label: 'Communities' },
  { id: 'organizations', label: 'Organizations' },
];

export default function DiscoverScreen() {
  const router = useRouter();
  const { search } = useLocalSearchParams<{ search?: string }>();
  const { user } = useAuthStore();
  const [searchQuery, setSearchQuery] = useState(search || '');
  const [activeFilter, setActiveFilter] = useState<FilterType>('people');
  const [willingOnly, setWillingOnly] = useState(false);
  const [selectedBloodGroup, setSelectedBloodGroup] = useState<string | undefined>();
  const [results, setResults] = useState<DiscoverResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [locationRequired, setLocationRequired] = useState(false);
  const [locationDismissed, setLocationDismissed] = useState(false);
  const [forceLocationPrimer, setForceLocationPrimer] = useState(false);
  const [manualArea, setManualArea] = useState<string | null>(null);
  const [locationSource, setLocationSource] = useState<NearbyLocationSource>('none');
  const [error, setError] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<OrbitNode | null>(null);
  const loadResultsRef = useRef<((options?: LoadResultsOptions) => Promise<void>) | null>(null);

  useEffect(() => {
    setSearchQuery(search || '');
  }, [search]);

  const loadResults = useCallback(async (options?: LoadResultsOptions): Promise<void> => {
    if (!options?.preserveResults) setLoading(true);
    setError(null);
    try {
      if (activeFilter === 'people') {
        const source = user ? await locationService.getNearbyLocationSource(user.id) : 'none';
        setLocationSource(source);
        setLocationRequired(source === 'none');
        const people = await discoverService.searchPeople({
          limit: 100,
          willingOnly,
          bloodGroup: selectedBloodGroup,
        });
        setResults(people.map((person) => ({
          ...person,
          distanceIsApproximate: source === 'home' && person.distanceKm != null,
        })));

        // Show results from stored coordinates immediately. A native GPS
        // refresh runs afterward and reloads only when it actually updates.
        if (
          source !== 'none' &&
          options?.refreshLocation !== false &&
          user?.id &&
          Platform.OS !== 'web'
        ) {
          void locationService.refreshCurrentLocation(user.id).then((refresh) => {
            if (refresh.updated) {
              void loadResultsRef.current?.({ refreshLocation: false, preserveResults: true });
            }
          }).catch((refreshError) => {
            console.warn('[Discover] Current-location refresh failed:', refreshError);
          });
        }
      } else if (activeFilter === 'communities') {
        setLocationSource('none');
        setLocationRequired(false);
        const communities = await discoverService.searchCommunities();
        setResults(communities);
      } else {
        setLocationSource('none');
        setLocationRequired(false);
        const organizations = await discoverService.searchOrganizations();
        setResults(organizations);
      }
    } catch (err) {
      console.warn('[Discover] Failed to load:', err);
      setError('Could not load results right now.');
      setResults([]);
    } finally {
      if (!options?.preserveResults) setLoading(false);
    }
  }, [activeFilter, user?.id, willingOnly, selectedBloodGroup]);

  useEffect(() => {
    loadResultsRef.current = loadResults;
    return () => {
      if (loadResultsRef.current === loadResults) loadResultsRef.current = null;
    };
  }, [loadResults]);

  useFocusEffect(
    useCallback(() => {
      void loadResults();
    }, [loadResults])
  );

  const filteredResults = searchQuery.trim()
    ? results.filter((r) => [r.name, r.bloodGroup, r.subtitle]
      .filter(Boolean)
      .some((value) => value!.toLowerCase().includes(searchQuery.trim().toLowerCase())))
    : results;
  const locationOriginMessage = locationSource === 'home'
    ? 'Approximate distances use your selected home area.'
    : locationSource === 'saved'
      ? 'Using your last saved location. Nearby distances may be out of date.'
      : manualArea
        ? `${manualArea} is saved. Browsing without distances until coordinates are available.`
        : 'Browsing blood group members without location-based distances.';

  const renderFilterPill = (option: FilterOption) => (
    <TouchableOpacity
      style={[styles.filterPill, activeFilter === option.id && styles.filterPillActive]}
      onPress={() => setActiveFilter(option.id)}
      activeOpacity={0.7}
    >
      <Text style={[styles.filterText, activeFilter === option.id && styles.filterTextActive]}>
        {option.label}
      </Text>
    </TouchableOpacity>
  );

  const handleItemPress = (item: DiscoverResult) => {
    if (item.type === 'person') {
      setSelectedNode({
        id: item.id,
        type: 'user',
        distance: item.distanceKm ?? null,
        angle: 0,
        active: true,
        displayName: item.name,
        bloodGroup: item.bloodGroup || undefined,
        locationName: item.locationName,
        distanceIsApproximate: item.distanceIsApproximate,
        avatarUrl: item.avatarUrl,
        donationWillingness: item.donationWillingness as any,
      });
    } else if (item.type === 'community') {
      router.push(`/(main)/community/${item.id}`);
    } else {
      router.push(`/(main)/organization/${item.id}`);
    }
  };

  const renderResult = ({ item }: { item: DiscoverResult }) => {
    const isPerson = item.type === 'person';
    const formattedDistance =
      item.distanceKm != null && Number.isFinite(item.distanceKm)
        ? `${item.distanceIsApproximate ? 'Approx. ' : ''}${
            item.distanceKm < 1
              ? `${Math.round(item.distanceKm * 1000)} m`
              : `${item.distanceKm.toFixed(1)} km`
          }`
        : null;

    return (
      <TouchableOpacity style={styles.card} onPress={() => handleItemPress(item)} activeOpacity={0.75}>
        <Avatar name={item.name} url={item.avatarUrl} size="md" />
        <View style={styles.cardContent}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardName}>{item.name}</Text>
            {isPerson && item.bloodGroup ? (
              <Badge label={item.bloodGroup} variant="info" />
            ) : item.isVerified ? (
              <Badge label="Verified" variant="success" />
            ) : null}
          </View>

          <View style={styles.cardMeta}>
            {isPerson ? (
              <>
                {item.subtitle === 'Connected' ? (
                  <Badge label="Connected" variant="outline" />
                ) : item.locationName || formattedDistance ? (
                  <MapPin size={12} color={Colors.dark.tertiary} />
                ) : null}
                {formattedDistance != null && (
                  <Text style={styles.metaText}>{formattedDistance}</Text>
                )}
                {item.subtitle !== 'Connected' && item.subtitle ? (
                  <Text style={styles.metaText} numberOfLines={1}>{item.subtitle}</Text>
                ) : null}
              </>
            ) : item.type === 'community' ? (
              <>
                <Users size={12} color={Colors.dark.tertiary} />
                <Text style={styles.metaText}>{item.subtitle || 'Community'}</Text>
              </>
            ) : (
              <>
                <Building2 size={12} color={Colors.dark.tertiary} />
                <Text style={styles.metaText}>{item.subtitle || 'Organization'}</Text>
              </>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <Header title="Discover" variant="brand" />

      <View style={styles.searchSection}>
        <Input
          placeholder="Search people, communities..."
          leftIcon={<Search size={20} color={Colors.dark.tertiary} />}
          rightIcon={
            <TouchableOpacity onPress={() => Keyboard.dismiss()}>
              <Search size={20} color={Colors.primary.DEFAULT} />
            </TouchableOpacity>
          }
          value={searchQuery}
          onChangeText={setSearchQuery}
          returnKeyType="search"
          containerStyle={styles.searchInput}
        />

        <View style={styles.filtersScroll}>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={FILTERS}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => renderFilterPill(item)}
            contentContainerStyle={styles.filtersContainer}
            style={styles.filtersList}
          />
          {activeFilter === 'people' && (
            <TouchableOpacity
              style={[styles.willingToggle, willingOnly && styles.willingToggleActive]}
              onPress={() => setWillingOnly((value) => !value)}
              activeOpacity={0.7}
              accessibilityLabel="Show only willing blood donors"
            >
              <Droplet size={14} color={willingOnly ? Colors.white : Colors.primary.DEFAULT} />
              <Text style={[styles.willingToggleText, willingOnly && styles.willingToggleTextActive]}>
                Willing only
              </Text>
            </TouchableOpacity>
          )}
        </View>
        {activeFilter === 'people' && (
          <View style={styles.bloodFilterWrap}>
            <Text style={styles.bloodFilterLabel}>Blood group</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bloodFilterList}>
              <TouchableOpacity
                style={[styles.bloodPill, !selectedBloodGroup && styles.bloodPillActive]}
                onPress={() => setSelectedBloodGroup(undefined)}
                accessibilityRole="button"
                accessibilityLabel="Show all blood groups"
              >
                <Text style={[styles.bloodPillText, !selectedBloodGroup && styles.bloodPillTextActive]}>All</Text>
              </TouchableOpacity>
              {BLOOD_GROUPS.map((group) => (
                <TouchableOpacity
                  key={group}
                  style={[styles.bloodPill, selectedBloodGroup === group && styles.bloodPillActive]}
                  onPress={() => setSelectedBloodGroup(selectedBloodGroup === group ? undefined : group)}
                  accessibilityRole="button"
                  accessibilityLabel={`Filter by blood group ${group}`}
                  accessibilityState={{ selected: selectedBloodGroup === group }}
                >
                  <Text style={[styles.bloodPillText, selectedBloodGroup === group && styles.bloodPillTextActive]}>{group}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}
        {activeFilter === 'people' && locationOriginMessage && (
          <View style={styles.locationOriginNotice}>
            <MapPin size={14} color={Colors.semantic.info.dark} />
            <Text style={styles.locationOriginText}>{locationOriginMessage}</Text>
            <TouchableOpacity
              style={styles.locationOriginAction}
              onPress={() => {
                setForceLocationPrimer(true);
                setLocationRequired(true);
                setLocationDismissed(false);
              }}
              accessibilityRole="button"
              accessibilityLabel={locationSource === 'none' ? 'Set location' : 'Update location'}
            >
              <Text style={styles.locationOriginActionText}>
                {locationSource === 'none' ? 'Set location' : 'Update'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <Screen padding={false}>
        {loading ? (
          <LoadingSkeleton rows={5} />
        ) : (
          <FlatList
            data={filteredResults}
            keyExtractor={(item) => item.id}
            renderItem={renderResult}
            ListHeaderComponent={
              activeFilter === 'people' && locationRequired && !locationDismissed ? (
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
                    void loadResults({ refreshLocation: false });
                  }}
                  onManualSaved={(name) => {
                    setManualArea(name);
                    setForceLocationPrimer(false);
                    setLocationDismissed(true);
                    setError('');
                    void loadResults({ refreshLocation: false });
                  }}
                />
              ) : null
            }
            contentContainerStyle={[
              styles.listContent,
              filteredResults.length === 0 && { flexGrow: 1 },
            ]}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.centerState}>
                <Text style={styles.stateText}>
                  {error || `No ${activeFilter} found${searchQuery.trim() ? ' matching your search' : ''}.`}
                </Text>
              </View>
            }
          />
        )}
      </Screen>

      <OrbitProfileModal node={selectedNode} onClose={() => setSelectedNode(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  searchSection: {
    backgroundColor: Colors.background.elevated,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
    paddingTop: Spacing.md,
    paddingBottom: 2,
  },
  searchInput: {
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  filtersScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  filtersList: {
    flex: 1,
  },
  filtersContainer: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  willingToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginRight: Spacing.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.primary.DEFAULT,
  },
  willingToggleActive: {
    backgroundColor: Colors.primary.DEFAULT,
  },
  willingToggleText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: Colors.primary.DEFAULT,
  },
  willingToggleTextActive: {
    color: Colors.white,
  },
  filterPill: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: 20,
    backgroundColor: Colors.background.secondary,
    borderWidth: 1,
    borderColor: Colors.border.DEFAULT,
  },
  filterPillActive: {
    backgroundColor: Colors.primary.DEFAULT,
    borderColor: Colors.primary.DEFAULT,
  },
  filterText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: Colors.dark.secondary,
  },
  filterTextActive: {
    color: Colors.white,
  },
  bloodFilterWrap: { paddingBottom: Spacing.md },
  bloodFilterLabel: { fontFamily: FontFamily.medium, fontSize: FontSize.xs, color: Colors.dark.tertiary, paddingHorizontal: Spacing.lg, marginBottom: 6 },
  bloodFilterList: { paddingHorizontal: Spacing.lg, gap: 7 },
  bloodPill: { minWidth: 42, minHeight: 34, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', borderRadius: 18, borderWidth: 1, borderColor: Colors.border.DEFAULT, backgroundColor: Colors.background.DEFAULT },
  bloodPillActive: { backgroundColor: Colors.primary.dark, borderColor: Colors.primary.dark },
  bloodPillText: { fontFamily: FontFamily.semibold, fontSize: FontSize.xs, color: Colors.dark.secondary },
  bloodPillTextActive: { color: Colors.white },
  locationOriginNotice: { flexDirection: 'row', alignItems: 'center', gap: 6, marginHorizontal: Spacing.lg, marginBottom: Spacing.sm, paddingHorizontal: Spacing.sm, paddingVertical: Spacing.xs, minHeight: 42, borderRadius: 10, backgroundColor: Colors.semantic.info.light },
  locationOriginText: { flex: 1, fontFamily: FontFamily.medium, fontSize: FontSize.xs, color: Colors.semantic.info.dark },
  locationOriginAction: { minHeight: 34, justifyContent: 'center', paddingHorizontal: Spacing.sm, borderRadius: 9, backgroundColor: Colors.background.elevated },
  locationOriginActionText: { fontFamily: FontFamily.semibold, fontSize: FontSize.xs, color: Colors.primary.dark },
  listContent: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface.DEFAULT,
    padding: Spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.DEFAULT,
  },
  cardContent: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing['2xs'],
  },
  cardName: {
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.base,
    color: Colors.dark.DEFAULT,
    flex: 1,
    marginRight: Spacing.xs,
  },
  cardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: Colors.dark.tertiary,
  },
  centerState: {
    paddingVertical: Spacing['3xl'],
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationState: { flex: 1, justifyContent: 'center' },
  stateTitle: { fontFamily: FontFamily.semibold, fontSize: FontSize.md, color: Colors.dark.DEFAULT, marginTop: Spacing.sm, marginBottom: 4, textAlign: 'center' },
  locationOptions: { minHeight: 48, paddingHorizontal: Spacing.lg, justifyContent: 'center', marginTop: Spacing.md, borderRadius: 24, backgroundColor: Colors.primary.subtle },
  locationOptionsText: { fontFamily: FontFamily.semibold, fontSize: FontSize.sm, color: Colors.primary.dark },
  stateText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: Colors.dark.secondary,
    textAlign: 'center',
    lineHeight: 20,
  },
});