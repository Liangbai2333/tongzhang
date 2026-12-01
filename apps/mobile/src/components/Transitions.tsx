import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { colors, motion } from '@/theme/tokens';
import { useReducedMotion } from './motion';

/**
 * Text that fades and rises slightly whenever its value changes, so an updated amount is noticed.
 * The first render is static: only a change animates.
 */
export function ValueText({
  value,
  style,
  ...props
}: Omit<TextProps, 'children' | 'style'> & { value: string; style?: StyleProp<TextStyle> }) {
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(1)).current;
  const previous = useRef(value);
  useEffect(() => {
    if (previous.current === value) return;
    previous.current = value;
    if (reduced) return;
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: motion.change,
      useNativeDriver: true,
    }).start();
  }, [progress, reduced, value]);
  return (
    <Animated.Text
      {...props}
      style={[
        style,
        {
          opacity: progress,
          transform: [
            { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [4, 0] }) },
          ],
        },
      ]}
    >
      {value}
    </Animated.Text>
  );
}

/** Staggered fade-up when an item first mounts; refetches keep the same item and do not replay. */
export function FadeIn({
  index = 0,
  style,
  children,
}: {
  index?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: reduced ? 0 : motion.change,
      // Cap the stagger so long lists never wait noticeably.
      delay: reduced ? 0 : Math.min(index, 8) * 30,
      useNativeDriver: true,
    }).start();
  }, [index, progress, reduced]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [
            { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Washes its area in the primary tint, then fades it out once, to point at something new. */
export function Highlight({
  active,
  style,
  children,
}: {
  active: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(active ? 1 : 0)).current;
  const [running, setRunning] = useState(active);
  useEffect(() => {
    if (!active) return;
    setRunning(true);
    progress.setValue(1);
    Animated.timing(progress, {
      toValue: 0,
      duration: reduced ? motion.change : 1200,
      delay: reduced ? 0 : motion.sheet,
      // Colour cannot run on the native driver.
      useNativeDriver: false,
    }).start(() => setRunning(false));
  }, [active, progress, reduced]);
  if (!running) return <>{children}</>;
  return (
    <Animated.View
      style={[
        style,
        {
          backgroundColor: progress.interpolate({
            inputRange: [0, 1],
            outputRange: ['rgba(255,241,214,0)', colors.primarySoft],
          }),
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
