import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '@/constants/colors';
import { Spacing } from '@/constants/spacing';

type Props = { rows?: number; inset?: boolean };

export function LoadingSkeleton({ rows = 3, inset = true }: Props) {
  return (
    <View style={[styles.list, inset && styles.inset]} accessibilityLabel="Loading content">
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} style={styles.row}>
          <View style={styles.avatar} />
          <View style={styles.copy}>
            <View style={styles.lineStrong} />
            <View style={styles.line} />
            <View style={styles.lineShort} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.sm },
  inset: { padding: Spacing.lg },
  row: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: 14,
    backgroundColor: Colors.background.elevated,
    borderWidth: 1,
    borderColor: Colors.border.light,
  },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: Colors.background.secondary },
  copy: { flex: 1, gap: 7 },
  lineStrong: { width: '48%', height: 10, borderRadius: 5, backgroundColor: Colors.background.secondary },
  line: { width: '78%', height: 8, borderRadius: 4, backgroundColor: Colors.background.secondary },
  lineShort: { width: '34%', height: 8, borderRadius: 4, backgroundColor: Colors.background.secondary },
});
