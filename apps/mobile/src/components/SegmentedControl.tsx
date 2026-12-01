import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, motion, radius, typeScale } from '@/theme/tokens';
import { useReducedMotion } from './motion';

export type Segment<T> = { value: T; label: string; accessibilityLabel?: string };

/** Tabs whose white indicator slides to the selected segment instead of jumping. */
export function SegmentedControl<T extends string | boolean>({
  segments,
  value,
  onChange,
  disabled = false,
}: {
  segments: readonly Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const index = Math.max(
    0,
    segments.findIndex((segment) => segment.value === value),
  );
  const position = useRef(new Animated.Value(index)).current;
  useEffect(() => {
    Animated.timing(position, {
      toValue: index,
      duration: reduced ? 0 : motion.change,
      useNativeDriver: true,
    }).start();
  }, [index, position, reduced]);
  const segmentWidth = width / segments.length;
  return (
    <View
      style={styles.track}
      accessibilityRole="tablist"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width - TRACK_PADDING * 2)}
    >
      {width > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.indicator,
            {
              width: segmentWidth,
              transform: [{ translateX: Animated.multiply(position, segmentWidth) }],
            },
          ]}
        />
      )}
      {segments.map((segment) => {
        const selected = segment.value === value;
        return (
          <Pressable
            key={String(segment.value)}
            accessibilityRole="tab"
            accessibilityLabel={segment.accessibilityLabel ?? segment.label}
            accessibilityState={{ selected, disabled }}
            disabled={disabled}
            style={styles.segment}
            onPress={() => {
              if (!selected) onChange(segment.value);
            }}
          >
            <Text style={[styles.text, selected && styles.selectedText]}>{segment.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
const TRACK_PADDING = 4;
const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: TRACK_PADDING,
    borderRadius: radius.md,
    backgroundColor: colors.border,
  },
  indicator: {
    position: 'absolute',
    top: TRACK_PADDING,
    bottom: TRACK_PADDING,
    left: TRACK_PADDING,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
  },
  segment: { flex: 1, minHeight: 36, alignItems: 'center', justifyContent: 'center' },
  text: { ...typeScale.body, color: colors.muted },
  selectedText: { color: colors.text, fontWeight: '600' },
});
