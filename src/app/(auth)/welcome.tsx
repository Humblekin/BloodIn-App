// BloodIn — public welcome screen
import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Text,
  View,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../../components/layout/Screen';
import { Button } from '../../components/ui/Button';
import { Colors } from '../../constants/colors';
import { FontFamily, FontSize } from '../../constants/typography';
import { Spacing } from '../../constants/spacing';
import { Branding } from '../../constants/branding';
import SocialFriends from '../../../assets/illustrations/social-friends.svg';

export default function WelcomeScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const [reduceMotion, setReduceMotion] = useState(false);
  const illustrationMotion = useRef(new Animated.Value(0)).current;
  const illustrationWidth = Math.min(
    width - 48,
    Math.max(180, (height * 0.38) / 1.35),
    340,
  );
  const illustrationHeight = illustrationWidth * (800.481 / 593.048);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) setReduceMotion(enabled);
    }).catch(() => {
      if (mounted) setReduceMotion(false);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      illustrationMotion.setValue(1);
      return;
    }

    const entrance = Animated.timing(illustrationMotion, {
      toValue: 1,
      duration: 760,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    entrance.start(({ finished }) => {
      if (!finished || Platform.OS === 'web') return;
      Animated.loop(
        Animated.sequence([
          Animated.timing(illustrationMotion, {
            toValue: 1.018,
            duration: 2200,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(illustrationMotion, {
            toValue: 1,
            duration: 2200,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      ).start();
    });

    return () => {
      illustrationMotion.stopAnimation();
    };
  }, [illustrationMotion, reduceMotion]);

  return (
    <Screen
      scrollable
      padding
      safeArea
      keyboardAvoiding={false}
      backgroundColor="#FCF8F6"
      contentContainerStyle={styles.scrollContent}
    >
      <View style={styles.container}>
        <View style={styles.brandLine}>
          <View style={styles.mark}>
            <Text style={styles.markText}>B</Text>
          </View>
          <Text style={styles.appName}>BloodIn</Text>
          <View style={styles.brandRule} />
        </View>

        <View style={styles.content}>
          <View style={styles.copy}>
            <Text style={styles.eyebrow}>CONNECTION, WHEN IT MATTERS</Text>
            <Text style={styles.headline}>BloodIn</Text>
            <Text style={styles.description}>{Branding.appDescription}</Text>
          </View>
          <View style={styles.illustrationStage}>
            <View style={styles.artHalo} />
            <Animated.View
              style={[
                styles.illustration,
                {
                  width: illustrationWidth,
                  height: illustrationHeight,
                  opacity: illustrationMotion.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, 1],
                    extrapolate: 'clamp',
                  }),
                  transform: [
                    {
                      translateY: illustrationMotion.interpolate({
                        inputRange: [0, 1, 1.018],
                        outputRange: [18, 0, -5],
                      }),
                    },
                    {
                      scale: illustrationMotion.interpolate({
                        inputRange: [0, 1, 1.018],
                        outputRange: [0.97, 1, 1.018],
                      }),
                    },
                  ],
                },
              ]}
            >
              <SocialFriends width={illustrationWidth} height={illustrationHeight} />
            </Animated.View>
            <View style={styles.artCaption}>
              <View style={styles.captionDot} />
              <Text style={styles.captionText}>People, connected by care</Text>
            </View>
          </View>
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
  scrollContent: {
    flexGrow: 1,
  },
  container: {
    flexGrow: 1,
    minHeight: '100%',
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  brandLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  mark: {
    width: 36,
    height: 36,
    borderRadius: 13,
    backgroundColor: Colors.primary.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.primary.light,
  },
  markText: {
    color: Colors.white,
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
  },
  brandRule: {
    height: 1,
    flex: 1,
    marginLeft: Spacing.sm,
    backgroundColor: '#EADBD8',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: Spacing.sm,
  },
  eyebrow: {
    color: Colors.primary.DEFAULT,
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.xs,
    letterSpacing: 1.35,
    marginBottom: Spacing.xs,
    textAlign: 'center',
  },
  headline: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize['3xl'],
    lineHeight: 44,
    letterSpacing: -1.1,
    color: Colors.dark.DEFAULT,
    marginBottom: Spacing.xs,
    textAlign: 'center',
  },
  appName: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    letterSpacing: 0.15,
    color: Colors.primary.dark,
  },
  copy: {
    width: '100%',
    maxWidth: 440,
    alignItems: 'center',
    paddingHorizontal: Spacing.xs,
  },
  description: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    lineHeight: 22,
    color: Colors.dark.secondary,
    textAlign: 'center',
    maxWidth: 390,
  },
  illustrationStage: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.sm,
    minHeight: 240,
    overflow: 'visible',
  },
  artHalo: {
    position: 'absolute',
    width: '76%',
    maxWidth: 310,
    height: 220,
    borderRadius: 140,
    backgroundColor: '#F8E9E9',
    top: '18%',
  },
  illustration: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  artCaption: {
    position: 'absolute',
    bottom: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: 20,
    backgroundColor: '#FFFEFA',
    borderWidth: 1,
    borderColor: '#F0E2DF',
  },
  captionDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.primary.DEFAULT,
  },
  captionText: {
    color: Colors.dark.secondary,
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
  },
  footer: {
    width: '100%',
    paddingTop: Spacing.md,
    gap: Spacing.xs,
    marginTop: Spacing.sm,
  },
  button: {
    marginBottom: Spacing.xs,
    borderRadius: 16,
  },
});
