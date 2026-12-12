// Project LifeOrbit — Location Picker Component
// Lets a user acquire their current verified GPS location and enrich it with the
// seeded country/region/city hierarchy so the location can be stored reliably.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MapPin } from 'lucide-react-native';

import { Card } from '../ui/Card';
import { LocationPrimer } from './LocationPrimer';
import { Colors } from '../../constants/colors';
import { FontFamily, FontSize } from '../../constants/typography';
import { Spacing } from '../../constants/spacing';

export interface PickedLocation {
  latitude: number;
  longitude: number;
  name: string;
  countryId?: number;
  regionId?: number;
  cityId?: number;
  accuracy?: number | null;
}

interface LocationPickerProps {
  currentLocationName?: string;
  onLocationSelect: (location: PickedLocation) => void;
}

export function LocationPicker({ currentLocationName, onLocationSelect }: LocationPickerProps) {
  const [showPrimer, setShowPrimer] = useState(false);
  const [chosenArea, setChosenArea] = useState(currentLocationName || '');

  return (
    <View style={styles.wrapper}>
      <Pressable
        onPress={() => setShowPrimer((visible) => !visible)}
        accessibilityRole="button"
        accessibilityLabel="Choose or enable your location"
        style={({ pressed }) => pressed && styles.wrapperPressed}
      >
        <Card variant="outlined" padding="md" style={styles.card}>
          <View style={styles.content}>
            <View style={styles.iconCircle}>
              <MapPin size={20} color={Colors.primary.DEFAULT} />
            </View>
            <View style={styles.textSection}>
              <Text style={styles.title}>{chosenArea || 'Choose a home area'}</Text>
              <Text numberOfLines={2} style={styles.subtitle}>
                Choose a home area or separately enable live GPS. A saved home area does not mean GPS is active.
              </Text>
            </View>
          </View>
        </Card>
      </Pressable>
      {showPrimer && (
        <LocationPrimer
          forceOpen={showPrimer}
          onNotNow={() => setShowPrimer(false)}
          onLocationReady={(coords, name) => {
            if (!coords) return;
            onLocationSelect({
              latitude: coords.latitude,
              longitude: coords.longitude,
              name: name || 'Current location',
              accuracy: coords.accuracy,
            });
            setChosenArea(name || 'Current location');
            setShowPrimer(false);
          }}
          onManualSaved={(name) => {
            setChosenArea(name);
            setShowPrimer(false);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginVertical: Spacing.xs,
  },
  wrapperPressed: {
    opacity: 0.85,
  },
  card: {
    borderColor: Colors.border.DEFAULT,
    backgroundColor: Colors.surface.DEFAULT,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textSection: {
    flex: 1,
  },
  title: {
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.sm,
    color: Colors.dark.DEFAULT,
    marginBottom: 2,
  },
  subtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: Colors.dark.tertiary,
    lineHeight: 16,
  },
});