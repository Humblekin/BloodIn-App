// Project LifeOrbit — Orbit Canvas component
// A map-inspired local network view. The centre is the viewer; profile nodes
// follow softly revolving distance bands. Ring position is never a compass bearing.
//
// Self-measuring (onLayout) for proper phone fit, with enforced large gaps
// between ring paths so nodes never feel cramped.
import React, { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, View, StyleSheet, TouchableOpacity, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { Droplet, Users } from 'lucide-react-native';
import Animated, {
  useSharedValue,
  withRepeat,
  withTiming,
  Easing,
  useAnimatedStyle,
  cancelAnimation,
  type SharedValue,
} from 'react-native-reanimated';
import { Avatar } from '../../../components/ui/Avatar';
import { Colors } from '../../../constants/colors';
import Svg, { Circle, Path } from 'react-native-svg';

export interface OrbitNode {
  id: string;
  type: 'user' | 'community' | 'request';
  distance?: number | null;
  distanceIsApproximate?: boolean;
  angle: number;
  active?: boolean;
  displayName?: string;
  bio?: string;
  bloodGroup?: string;
  locationName?: string;
  avatarUrl?: string | null;
  communityName?: string;
  hospitalName?: string;
  isPremium?: boolean;
  donationWillingness?: 'willing' | 'not_willing' | 'unspecified';
  isConnected?: boolean;
  isAvailable?: boolean;
}

interface OrbitCanvasProps {
  nodes?: OrbitNode[];
  centerUser?: { displayName: string; avatarUrl: string | null } | null;
  onNodePress?: (node: OrbitNode) => void;
  active?: boolean;
}

const NODE_SIZE = 54;
const MIN_NODE_SIZE = 46;
const CENTER_SIZE = 78;

// One full revolution every 90 seconds — very slow, meditative motion
const REVOLUTION_DURATION_MS = 90000;

// Shell ring colours — every orbit uses the single brand colour so the shells
// read as one cohesive atom (like path lines in a Bohr model diagram).
const RING_COLORS = [
  Colors.orbit.ringStrong,
  Colors.orbit.ringStrong,
  Colors.orbit.ringStrong,
];

// Soft outer glow underneath each ring to lift it off the background
const RING_GLOW_COLORS = [
  Colors.orbit.glow,
  Colors.orbit.glow,
  Colors.orbit.glow,
];

const nodeColor = (type: OrbitNode['type']) => {
  if (type === 'user') return Colors.orbit.nodeBorder;
  if (type === 'request') return Colors.semantic.critical.DEFAULT;
  return Colors.semantic.warning.DEFAULT;
};

export function orbitNodeColor(type: OrbitNode['type']): string {
  return nodeColor(type);
}

const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);

interface NodeCircleProps {
  node: OrbitNode;
  center: number;
  nodeSize: number;
  ringRadius: number;
  revolution: SharedValue<number>;
  onNodePress?: (node: OrbitNode) => void;
}

function NodeCircle({ node, center, nodeSize, ringRadius, revolution, onNodePress }: NodeCircleProps) {
  const color = nodeColor(node.type);

  const haloStyle = useAnimatedStyle(() => {
    const theta = ((node.angle + revolution.value) * Math.PI) / 180;
    const haloSize = nodeSize * 1.42;
    return {
      left: center + ringRadius * Math.cos(theta) - haloSize / 2,
      top: center + ringRadius * Math.sin(theta) - haloSize / 2,
    };
  });

  const nodeStyle = useAnimatedStyle(() => {
    const theta = ((node.angle + revolution.value) * Math.PI) / 180;
    const x = center + ringRadius * Math.cos(theta);
    const y = center + ringRadius * Math.sin(theta);
    return { left: x - nodeSize / 2, top: y - nodeSize / 2 };
  });

  return (
    <>
      {node.active && (
        <Animated.View
          style={[
            styles.nodeGlow,
            { width: nodeSize * 1.42, height: nodeSize * 1.42, backgroundColor: color, opacity: 0.12 },
            haloStyle,
          ]}
        />
      )}

      <AnimatedTouchable
        activeOpacity={0.85}
        onPress={() => onNodePress?.(node)}
        accessibilityRole="button"
        accessibilityLabel={[
          node.displayName || node.communityName || node.hospitalName || 'Nearby member',
          node.bloodGroup ? `blood group ${node.bloodGroup}` : '',
          typeof node.distance === 'number' && Number.isFinite(node.distance)
            ? `${node.distanceIsApproximate ? 'approximately ' : ''}${node.distance.toFixed(1)} kilometres away`
            : '',
          node.isAvailable ? 'available to donate' : '',
        ].filter(Boolean).join(', ')}
        style={[
          styles.node,
          { width: nodeSize, height: nodeSize, borderColor: color },
          nodeStyle,
        ]}
      >
        {node.type === 'user' ? (
          <View style={styles.avatarWrap}>
            <Avatar url={node.avatarUrl} name={node.displayName} size="md" />
            {node.isAvailable && <View style={styles.availabilityDot} />}
          </View>
        ) : (
          <View style={[styles.nodeIcon, { backgroundColor: color, width: nodeSize - 8, height: nodeSize - 8 }]}>
            {node.type === 'request' ? (
              <Droplet size={nodeSize * 0.4} color={Colors.white} />
            ) : (
              <Users size={nodeSize * 0.4} color={Colors.white} />
            )}
          </View>
        )}
      </AnimatedTouchable>
    </>
  );
}

export function OrbitCanvas({ nodes = [], centerUser, onNodePress, active = true }: OrbitCanvasProps) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

  const [contentSize, setContentSize] = useState({
    width: Math.min(windowWidth - 20, 340),
    height: Math.max(280, windowHeight - 170),
  });

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setContentSize({ width, height });
    }
  };

  // Use nearly the full available width so the structure reads larger on screen,
  // while keeping modest insets so it never crowds the edges or the UI chrome.
  const size = Math.max(0, Math.min(contentSize.width, contentSize.height));
  const center = size / 2;

  const revolution = useSharedValue(0);
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => { if (mounted) setReduceMotion(value); })
      .catch(() => { if (mounted) setReduceMotion(false); });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    cancelAnimation(revolution);
    if (!active || reduceMotion !== false) {
      revolution.value = 0;
      return;
    }
    revolution.value = withRepeat(
      withTiming(360, {
        duration: REVOLUTION_DURATION_MS,
        easing: Easing.linear,
      }),
      -1,
      false
    );
    return () => cancelAnimation(revolution);
  }, [active, reduceMotion, revolution]);

  // ── Shrink nodes on smaller canvases so rings stay clear ──
  const nodeSize = size >= 320 ? NODE_SIZE : MIN_NODE_SIZE;

  // ── Number of orbit rings: adapt to screen size and available space, max 3 ──
  const maxByScreen = size >= 300 ? 3 : size >= 220 ? 2 : 1;

  // ── Ring gap: larger space between ring paths (proportional to node size) ──
  const usableRadius = center - nodeSize / 2 - 6;
  const innerRadius = CENTER_SIZE / 2 + nodeSize / 2 + 8;
  const radialSpan = Math.max(0, usableRadius - innerRadius);
  const minimumRingGap = nodeSize * 0.75;
  const maxBySpace = Math.max(1, Math.floor(radialSpan / minimumRingGap) + 1);
  const effectiveRingCount = Math.min(maxByScreen, maxBySpace);

  // ── Ring configuration ──
  // Relevance-tiered: the service returns nodes ordered most-relevant first
  // (connected → available → nearest). We split that order across the rings so
  // the inner ring holds the most relevant members and the outer ring the
  // broader local network.
  const systemConfig = useMemo(() => {
    const ringStagger = 120 / Math.max(1, effectiveRingCount);

    const groups: OrbitNode[][] = Array.from({ length: effectiveRingCount }, () => []);
    nodes.forEach((node, idx) => {
      const ringIndex = effectiveRingCount === 1
        ? 0
        : Math.min(effectiveRingCount - 1, Math.floor((idx / Math.max(1, nodes.length)) * effectiveRingCount));
      groups[ringIndex].push(node);
    });

    return groups.map((ringNodes, ringIndex) =>
      ringNodes.map((node, i) => ({
        ...node,
        angle: ringNodes.length === 1 ? 0 : (360 / ringNodes.length) * i + ringIndex * ringStagger,
      }))
    );
  }, [nodes, effectiveRingCount]);

  // ── Ring radii — fill the measured radial span without overflowing ──
  const ringRadii = useMemo(() => {
    const count = systemConfig.length;

    return Array.from({ length: count }, (_, i) => {
      if (count === 1) return innerRadius + radialSpan / 2;
      return innerRadius + (radialSpan * i) / (count - 1);
    });
  }, [systemConfig, innerRadius, usableRadius, radialSpan]);

  return (
    <View style={styles.container} onLayout={onLayout}>
      {size > 0 && (
        <View style={{ width: size, height: size }}>
          <Svg
            width={size}
            height={size}
            viewBox="0 0 400 400"
            style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}
          >
            <Path d="M-30 112 C26 62 57 72 94 104 S165 154 217 111 S316 66 430 106" stroke="#9CA99F" strokeWidth="1" opacity=".44" fill="none" />
            <Path d="M-34 139 C23 91 61 99 99 128 S166 176 224 137 S328 94 432 130" stroke="#9CA99F" strokeWidth="1" opacity=".34" fill="none" />
            <Path d="M-28 168 C28 122 66 127 108 155 S171 202 233 164 S336 124 430 157" stroke={Colors.primary.DEFAULT} strokeWidth="1" opacity=".18" fill="none" />
            <Path d="M-24 228 C28 190 75 186 119 215 S185 265 245 226 S344 188 430 220" stroke="#9CA99F" strokeWidth="1" opacity=".32" fill="none" />
            <Path d="M-30 258 C31 219 81 217 124 245 S192 294 253 258 S349 216 432 250" stroke="#9CA99F" strokeWidth="1" opacity=".4" fill="none" />
            <Path d="M-34 288 C30 253 86 249 131 277 S199 325 266 287 S355 247 432 280" stroke={Colors.primary.DEFAULT} strokeWidth="1" opacity=".17" fill="none" />
            <Circle cx="72" cy="91" r="2.4" fill="#A56E22" opacity=".7" />
            <Circle cx="316" cy="306" r="2.4" fill="#28745B" opacity=".7" />
          </Svg>
          {/* Geographic distance bands: placement indicates proximity, not direction. */}
          {ringRadii.map((r, i) => (
            <React.Fragment key={i}>
              {/* Soft glow under each shell to separate layers */}
              <View
                style={[
                  styles.ringGlow,
                  {
                    width: r * 2,
                    height: r * 2,
                    left: center - r,
                    top: center - r,
                    borderColor: RING_GLOW_COLORS[i],
                  },
                ]}
              />
              {/* Clear visible path line */}
              <View
                style={[
                  styles.ring,
                  {
                    width: r * 2,
                    height: r * 2,
                    left: center - r,
                    top: center - r,
                    borderColor: RING_COLORS[i],
                  },
                ]}
              />
            </React.Fragment>
          ))}

          {/* Center node ring — nucleus boundary */}
          <View
            style={[
              styles.nucleusRing,
              {
                width: CENTER_SIZE + 24,
                height: CENTER_SIZE + 24,
                left: center - (CENTER_SIZE + 24) / 2,
                top: center - (CENTER_SIZE + 24) / 2,
              },
            ]}
          />

          {/* Center user glow — the nucleus halo */}
          {centerUser && (
            <View
              style={[
                styles.centerGlow,
                {
                  width: CENTER_SIZE * 1.7,
                  height: CENTER_SIZE * 1.7,
                  left: center - (CENTER_SIZE * 1.7) / 2,
                  top: center - (CENTER_SIZE * 1.7) / 2,
                },
              ]}
            />
          )}

          {/* Center user node — the nucleus */}
          {centerUser && (
            <View
              style={[
                styles.centerNode,
                {
                  width: CENTER_SIZE,
                  height: CENTER_SIZE,
                  left: center - CENTER_SIZE / 2,
                  top: center - CENTER_SIZE / 2,
                },
              ]}
            >
              <Avatar
                url={centerUser.avatarUrl}
                name={centerUser.displayName}
                size="lg"
                showBorder
                style={styles.centerAvatar}
              />
            </View>
          )}

          {/* Revolving profile nodes — one per shell, moving around the nucleus */}
          {systemConfig.map((ringNodes, i) =>
            ringNodes.map((node) => (
              <NodeCircle
                key={node.id}
                node={node}
                center={center}
                nodeSize={nodeSize}
                ringRadius={ringRadii[i]}
                revolution={revolution}
                onNodePress={onNodePress}
              />
            ))
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.orbit.background,
  },
  ring: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 0.5,
    pointerEvents: 'none',
  },
  ringGlow: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 5,
    opacity: 1,
    pointerEvents: 'none',
  },
  nucleusRing: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 2,
    pointerEvents: 'none',
    borderColor: 'rgba(122, 31, 43, 0.55)',
  },
  node: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 2,
    backgroundColor: Colors.surface.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
  nodeGlow: {
    position: 'absolute',
    borderRadius: 999,
    pointerEvents: 'none',
  },
  avatarWrap: { position: 'relative' },
  availabilityDot: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.background.elevated,
    backgroundColor: Colors.semantic.success.DEFAULT,
  },
  nodeIcon: {
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerNode: {
    position: 'absolute',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  centerAvatar: {
    borderColor: Colors.surface.DEFAULT,
    borderWidth: 3,
  },
  centerGlow: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 2,
    pointerEvents: 'none',
    borderColor: Colors.orbit.centerRing,
    opacity: 0.18,
  },
});