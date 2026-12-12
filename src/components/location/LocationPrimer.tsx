import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ArrowRight, MapPin, ShieldCheck } from 'lucide-react-native';
import { locationService, type CountryRow, type RegionRow, type CityRow, type ValidCoordinates } from '@/features/location/services/locationService';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { Colors } from '@/constants/colors';
import { FontFamily, FontSize } from '@/constants/typography';
import { Spacing } from '@/constants/spacing';
import { Button } from '@/components/ui/Button';
import { hasSeenLocationPrimer, markLocationPrimerSeen } from '@/features/location/locationPrimerStorage';

type Props = {
  forceOpen?: boolean;
  onNotNow: () => void;
  onLocationReady: (coordinates?: ValidCoordinates, locationName?: string) => void;
  onManualSaved: (name: string) => void;
};

export function LocationPrimer({ forceOpen = false, onNotNow, onLocationReady, onManualSaved }: Props) {
  const { user } = useAuthStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(forceOpen);
  const [manualOpen, setManualOpen] = useState(false);
  const [countries, setCountries] = useState<CountryRow[]>([]);
  const [regions, setRegions] = useState<RegionRow[]>([]);
  const [cities, setCities] = useState<CityRow[]>([]);
  const [countryId, setCountryId] = useState<number | null>(null);
  const [regionId, setRegionId] = useState<number | null>(null);
  const [loadingManual, setLoadingManual] = useState(false);
  const onNotNowRef = useRef(onNotNow);
  onNotNowRef.current = onNotNow;

  const rememberDecision = async (userId: string) => {
    try {
      await markLocationPrimerSeen(userId);
    } catch (storageError) {
      console.warn('[Location] Could not save primer preference:', storageError);
    }
  };

  useEffect(() => {
    let mounted = true;
    setReady(forceOpen);
    if (forceOpen) return () => { mounted = false; };

    if (!user?.id) {
      setReady(true);
      return () => { mounted = false; };
    }

    hasSeenLocationPrimer(user.id)
      .then((seen) => {
        if (!mounted) return;
        if (seen) onNotNowRef.current();
        else setReady(true);
      })
      .catch(() => {
        // Storage failure should not block the permission explanation.
        if (mounted) setReady(true);
      });

    return () => { mounted = false; };
  }, [forceOpen, user?.id]);

  const dismiss = async () => {
    if (user?.id) await rememberDecision(user.id);
    onNotNow();
  };

  const enable = async () => {
    if (!user?.id || busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await locationService.acquireAndSaveUserLocation(user.id);
      if (!result.success) {
        setError(result.error || 'Location could not be enabled. You can keep browsing without it.');
        return;
      }
      await rememberDecision(user.id);
      onLocationReady(result.coordinates, result.locationName);
    } catch {
      setError('Location could not be enabled. You can keep browsing without it.');
    } finally {
      setBusy(false);
    }
  };

  const openManual = async () => {
    setManualOpen(true);
    setLoadingManual(true);
    setError('');
    try {
      setCountries(await locationService.getCountries());
    } catch {
      setError('Area list is unavailable right now. Try again later.');
      setManualOpen(false);
    } finally {
      setLoadingManual(false);
    }
  };

  const chooseCountry = async (id: number) => {
    setCountryId(id);
    setRegionId(null);
    setCities([]);
    setLoadingManual(true);
    try { setRegions(await locationService.getRegions(id)); }
    catch { setError('Regions could not be loaded. Please try again.'); }
    finally { setLoadingManual(false); }
  };

  const chooseRegion = async (id: number) => {
    setRegionId(id);
    setLoadingManual(true);
    try { setCities(await locationService.getCities(id)); }
    catch { setError('Cities could not be loaded. Please try again.'); }
    finally { setLoadingManual(false); }
  };

  const saveCity = async (city: CityRow) => {
    if (!user?.id || !regionId || !countryId) return;
    setLoadingManual(true);
    try {
      await locationService.updateUserHomeArea(user.id, {
        countryId,
        regionId,
        cityId: city.id,
      });
      await rememberDecision(user.id);
      setManualOpen(false);
      onManualSaved(`${city.name}`);
    } catch {
      setError('We could not save that area. Please try again.');
    } finally { setLoadingManual(false); }
  };

  if (!ready) return null;

  return (
    <>
      <View style={styles.card}>
        <View style={styles.icon}><MapPin size={20} color={Colors.primary.DEFAULT} /></View>
        <View style={styles.copy}>
          <Text style={styles.kicker}>YOUR CHOICE, ALWAYS</Text>
          <Text style={styles.title}>Find support close to home</Text>
          <Text style={styles.body}>
            Location helps BloodIn sort nearby people by approximate distance. Your exact location is never shown on your profile. You can still browse members by blood group without distances.
          </Text>
          <View style={styles.privacy}>
            <ShieldCheck size={15} color={Colors.semantic.success.DEFAULT} />
            <Text style={styles.privacyText}>Your precise coordinates are never shown to members</Text>
          </View>
          {!!error && <Text style={styles.error}>{error}</Text>}
          {!!error && error.includes('Settings') && Platform.OS !== 'web' && (
            <Pressable
              onPress={() => { void Linking.openSettings(); }}
              style={styles.settingsButton}
              accessibilityRole="button"
            >
              <Text style={styles.secondaryText}>Open device settings</Text>
            </Pressable>
          )}
          <Button title={busy ? 'Checking location…' : error ? 'Try again' : 'Enable location'} onPress={enable} isLoading={busy} fullWidth size="md" style={styles.enable} />
          <View style={styles.secondaryRow}>
            <Pressable onPress={openManual} style={styles.secondaryButton} accessibilityRole="button">
              <Text style={styles.secondaryText}>Choose an area</Text>
              <ArrowRight size={14} color={Colors.primary.DEFAULT} />
            </Pressable>
            <Pressable onPress={() => { void dismiss(); }} style={styles.secondaryButton} accessibilityRole="button">
              <Text style={styles.mutedText}>Not now</Text>
            </Pressable>
          </View>
        </View>
      </View>
      <Modal visible={manualOpen} animationType="slide" onRequestClose={() => setManualOpen(false)}>
        <View style={styles.modal}>
          <Text style={styles.modalTitle}>Choose an approximate area</Text>
          <Text style={styles.modalBody}>
            This saves your selected area without replacing a live GPS fix. When the area has a map point, member order and distances are approximate. If it has no map point, you can still browse members without distances.
          </Text>
          {loadingManual ? <ActivityIndicator color={Colors.primary.DEFAULT} /> : (
            <ScrollView contentContainerStyle={styles.options}>
              {(countryId === null ? countries : regionId === null ? regions : cities).map((item) => (
                <Pressable
                  key={item.id}
                  style={styles.option}
                  onPress={() => {
                    if ('latitude' in item) void saveCity(item);
                    else if ('country_id' in item) void chooseRegion(item.id);
                    else void chooseCountry(item.id);
                  }}
                >
                  <Text style={styles.optionText}>{item.name}</Text>
                  <ArrowRight size={16} color={Colors.dark.tertiary} />
                </Pressable>
              ))}
            </ScrollView>
          )}
          {!!error && <Text style={styles.error}>{error}</Text>}
          <Button title="Close" variant="outline" onPress={() => setManualOpen(false)} fullWidth />
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: Spacing.md,
    backgroundColor: Colors.background.elevated,
    borderWidth: 1,
    borderColor: Colors.primary.muted,
    borderRadius: 18,
    padding: Spacing.lg,
    margin: Spacing.lg,
  },
  icon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primary.subtle },
  copy: { flex: 1, minWidth: 0 },
  kicker: { fontFamily: FontFamily.semibold, fontSize: FontSize.xs, letterSpacing: 1, color: Colors.primary.DEFAULT },
  title: { fontFamily: FontFamily.bold, fontSize: FontSize.md, lineHeight: 25, color: Colors.dark.DEFAULT, marginTop: 4 },
  body: { fontFamily: FontFamily.regular, fontSize: FontSize.sm, lineHeight: 20, color: Colors.dark.secondary, marginTop: 5 },
  privacy: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: Spacing.sm },
  privacyText: { fontFamily: FontFamily.medium, fontSize: FontSize.xs, color: Colors.semantic.success.dark },
  error: { fontFamily: FontFamily.medium, fontSize: FontSize.xs, lineHeight: 17, color: Colors.semantic.critical.DEFAULT, marginTop: 8 },
  enable: { marginTop: Spacing.md },
  secondaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 5, minHeight: 44 },
  secondaryButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 4 },
  secondaryText: { fontFamily: FontFamily.semibold, fontSize: FontSize.sm, color: Colors.primary.DEFAULT },
  settingsButton: { minHeight: 44, justifyContent: 'center', alignItems: 'center', marginTop: Spacing.xs },
  mutedText: { fontFamily: FontFamily.medium, fontSize: FontSize.sm, color: Colors.dark.tertiary },
  modal: { flex: 1, padding: Spacing.xl, paddingTop: 70, backgroundColor: Colors.background.DEFAULT },
  modalTitle: { fontFamily: FontFamily.bold, fontSize: FontSize.xl, color: Colors.dark.DEFAULT },
  modalBody: { fontFamily: FontFamily.regular, fontSize: FontSize.sm, lineHeight: 20, color: Colors.dark.secondary, marginTop: Spacing.sm, marginBottom: Spacing.lg },
  options: { gap: Spacing.xs, paddingBottom: Spacing.lg },
  option: { minHeight: 50, paddingHorizontal: Spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: Colors.background.elevated, borderRadius: 12, borderWidth: 1, borderColor: Colors.border.light },
  optionText: { fontFamily: FontFamily.medium, fontSize: FontSize.base, color: Colors.dark.DEFAULT, paddingLeft: Spacing.md },
});
