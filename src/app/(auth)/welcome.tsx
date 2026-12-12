// Project LifeOrbit — Welcome Screen
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../../components/layout/Screen';
import { Button } from '../../components/ui/Button';
import { Colors } from '../../constants/colors';
import { FontFamily, FontSize, LineHeight } from '../../constants/typography';
import { Spacing } from '../../constants/spacing';
import { Branding } from '../../constants/branding';
import { CampaignCarousel } from '../../components/ui/CampaignCarousel';

export default function WelcomeScreen() {
  const router = useRouter();
  return (
    <Screen scrollable padding safeArea="bottom" keyboardAvoiding={false}>
      <View style={styles.container}>
        <View style={styles.brandLine}>
          <View style={styles.mark}><Text style={styles.markText}>B</Text></View>
          <Text style={styles.appName}>{Branding.appName}</Text>
        </View>

        <View style={styles.content}>
          <Text style={styles.eyebrow}>A PEOPLE-POWERED NETWORK</Text>
          <Text style={styles.headline}>When one of us{'\n'}needs help, we show up.</Text>
          <Text style={styles.description}>
            Find nearby support, connect with your community, and keep your verified donor journey in one place.
          </Text>
          <CampaignCarousel compact />
          <View style={styles.tricolor}>
            <View style={{ backgroundColor: Colors.primary.DEFAULT }} />
            <View style={{ backgroundColor: '#A56E22' }} />
            <View style={{ backgroundColor: '#28745B' }} />
          </View>
          <Text style={styles.note}>Built around care, community and choice.</Text>
        </View>

        <View style={styles.footer}>
          <Button
            title="Create an account"
            onPress={() => router.push('/(auth)/register')}
            size="lg"
            fullWidth
            style={styles.button}
          />
          <Button
            title="Log in"
            onPress={() => router.push('/(auth)/login')}
            variant="outline"
            size="lg"
            fullWidth
            style={styles.button}
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.lg,
  },
  brandLine: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.xl },
  mark: { width: 34, height: 34, borderRadius: 12, backgroundColor: Colors.primary.dark, alignItems: 'center', justifyContent: 'center' },
  markText: { color: Colors.white, fontFamily: FontFamily.bold, fontSize: FontSize.md },
  content: {
    flex: 1,
  },
  eyebrow: {
    color: Colors.primary.DEFAULT,
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.xs,
    letterSpacing: 1.1,
    marginBottom: Spacing.sm,
  },
  headline: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize['2xl'],
    lineHeight: 37,
    letterSpacing: -0.5,
    color: Colors.dark.DEFAULT,
    marginBottom: Spacing.sm,
  },
  appName: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: Colors.dark.DEFAULT,
  },
  description: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    lineHeight: LineHeight.md,
    color: Colors.dark.secondary,
    marginBottom: Spacing.lg,
  },
  tricolor: { flexDirection: 'row', width: 60, height: 3, borderRadius: 2, overflow: 'hidden', marginTop: Spacing.md },
  tricolorChild: { flex: 1 },
  note: { fontFamily: FontFamily.medium, fontSize: FontSize.xs, color: Colors.dark.tertiary, marginTop: Spacing.xs },
  footer: {
    width: '100%',
    paddingTop: Spacing.xl,
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  button: {
    marginBottom: Spacing.xs,
  },
});
