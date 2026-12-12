import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  AppState,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { ArrowUpRight } from 'lucide-react-native';
import { Colors } from '@/constants/colors';
import { FontFamily, FontSize } from '@/constants/typography';
import { Spacing } from '@/constants/spacing';

const CAMPAIGNS = [
  {
    image: require('../../../assets/images/carousel/refined-community.jpg'),
    eyebrow: 'Discover your community',
    title: 'Find community around\nyour blood group.',
  },
  {
    image: require('../../../assets/images/carousel/refined-nearby.jpg'),
    eyebrow: 'Find nearby donors',
    title: 'Discover members near\nyou, when location is on.',
  },
  {
    image: require('../../../assets/images/carousel/refined-emergency.jpg'),
    eyebrow: 'Emergency support',
    title: 'When help is needed,\npeople can come together.',
  },
  {
    image: require('../../../assets/images/carousel/refined-donation.jpg'),
    eyebrow: 'Voluntary donation',
    title: 'Choose to give, with\na care team by your side.',
  },
  {
    image: require('../../../assets/images/carousel/refined-journey.jpg'),
    eyebrow: 'Track your donor journey',
    title: 'Your donor record,\nclose at hand.',
  },
];

type Props = { onPress?: () => void; compact?: boolean };

function PaginationDot({ active, reducedMotion }: { active: boolean; reducedMotion: boolean }) {
  const progress = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    progress.value = reducedMotion
      ? (active ? 1 : 0)
      : withTiming(active ? 1 : 0, { duration: 240 });
  }, [active, progress, reducedMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    width: 5 + progress.value * 11,
    opacity: 0.55 + progress.value * 0.45,
  }));

  return <Animated.View style={[styles.dot, animatedStyle, active && styles.dotSelected]} />;
}

export function CampaignCarousel({ onPress, compact = false }: Props) {
  const { width: windowWidth } = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const width = measuredWidth || Math.max(240, windowWidth - 48);
  const height = compact ? 208 : 254;
  const scrollRef = useRef<ScrollView>(null);
  const touchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wrapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [index, setIndex] = useState(0);
  const [focused, setFocused] = useState(false);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [touching, setTouching] = useState(false);
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);

  useFocusEffect(useCallback(() => {
    setFocused(true);
    return () => setFocused(false);
  }, []));

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => { if (mounted) setReduceMotion(value); })
      .catch(() => { if (mounted) setReduceMotion(false); });
    const motionSub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    const appSub = AppState.addEventListener('change', (state) => setAppActive(state === 'active'));
    return () => {
      mounted = false;
      motionSub.remove();
      appSub.remove();
      if (touchTimer.current) clearTimeout(touchTimer.current);
      if (wrapTimer.current) clearTimeout(wrapTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!focused || !appActive || touching || reduceMotion !== false) return;
    const timer = setTimeout(() => {
      const next = index === CAMPAIGNS.length - 1 ? CAMPAIGNS.length : index + 1;
      scrollRef.current?.scrollTo({ x: next * width, animated: true });
      if (next === CAMPAIGNS.length) {
        // The duplicated first frame makes the end-to-start transition feel continuous.
        if (wrapTimer.current) clearTimeout(wrapTimer.current);
        wrapTimer.current = setTimeout(() => {
          scrollRef.current?.scrollTo({ x: 0, animated: false });
          setIndex(0);
          wrapTimer.current = null;
        }, 460);
      } else {
        setIndex(next);
      }
    }, 5000);
    return () => clearTimeout(timer);
  }, [appActive, focused, index, reduceMotion, touching, width]);

  const onScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(event.nativeEvent.contentOffset.x / width);
    if (next >= CAMPAIGNS.length) {
      if (wrapTimer.current) clearTimeout(wrapTimer.current);
      wrapTimer.current = null;
      scrollRef.current?.scrollTo({ x: 0, animated: false });
      setIndex(0);
    } else {
      setIndex(Math.max(0, next));
    }
  };

  const pauseWhileTouched = () => {
    if (touchTimer.current) clearTimeout(touchTimer.current);
    setTouching(true);
  };
  const resumeAfterTouch = () => {
    if (touchTimer.current) clearTimeout(touchTimer.current);
    touchTimer.current = setTimeout(() => setTouching(false), 900);
  };

  return (
    <View
      style={[styles.wrap, { height, width: '100%' }]}
      onLayout={(event) => {
        const next = event.nativeEvent.layout.width;
        if (next > 0 && Math.abs(next - measuredWidth) > 1) setMeasuredWidth(next);
      }}
    >
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScrollEnd}
        onTouchStart={pauseWhileTouched}
        onTouchEnd={resumeAfterTouch}
        scrollEventThrottle={32}
        accessibilityLabel="BloodIn community stories"
      >
        {[...CAMPAIGNS, CAMPAIGNS[0]].map((slide, i) => {
          const content = (
            <View style={[styles.image, { width, height }]}>
              {Math.abs(i - index) <= 1 || (index === CAMPAIGNS.length - 1 && i === CAMPAIGNS.length) ? (
                <>
                  <Image source={slide.image} resizeMode="cover" style={styles.backgroundImage} />
                  <View style={styles.tint} />
                  <View style={styles.copy}>
                    <Text style={styles.eyebrow}>{slide.eyebrow}</Text>
                    <Text style={styles.title}>
                      {slide.title}
                    </Text>
                    <View style={styles.link}>
                      <Text style={styles.linkText}>BloodIn, together</Text>
                      <ArrowUpRight size={15} color={Colors.white} />
                    </View>
                  </View>
                </>
              ) : null}
            </View>
          );
          const slideKey = `${slide.eyebrow}-${i}`;
          return onPress ? (
            <TouchableOpacity
              key={slideKey}
              activeOpacity={0.96}
              onPress={onPress}
              style={{ width, height }}
              accessibilityRole="button"
              accessibilityLabel={`${slide.eyebrow}. ${slide.title.replace('\n', ' ')}`}
            >
              {content}
            </TouchableOpacity>
          ) : (
            <View key={slideKey} style={{ width, height }}>
              {content}
            </View>
          );
        })}
      </ScrollView>
      <View
        style={styles.pagination}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 1, max: CAMPAIGNS.length, now: index + 1 }}
        accessibilityLabel={`Slide ${index + 1} of ${CAMPAIGNS.length}`}
      >
        {CAMPAIGNS.map((slide, i) => (
          <PaginationDot key={slide.eyebrow} active={i === index} reducedMotion={reduceMotion !== false} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: 18, overflow: 'hidden', backgroundColor: Colors.primary.dark },
  image: { position: 'relative', justifyContent: 'flex-end', overflow: 'hidden' },
  backgroundImage: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },
  tint: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(30, 22, 20, 0.08)' },
  copy: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: '62%',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    backgroundColor: 'rgba(34, 25, 23, 0.76)',
  },
  eyebrow: {
    color: '#F1D6A0',
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.xs,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: Spacing.xs,
  },
  title: {
    color: Colors.white,
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    lineHeight: 23,
    maxWidth: 205,
  },
  link: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: Spacing.sm },
  linkText: { color: Colors.white, fontFamily: FontFamily.medium, fontSize: FontSize.xs },
  pagination: {
    position: 'absolute',
    right: 14,
    bottom: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: 'rgba(32, 39, 36, 0.54)',
  },
  dot: { height: 5, borderRadius: 3, backgroundColor: 'rgba(255,254,250,0.58)' },
  dotSelected: { backgroundColor: '#F1D6A0' },
});
