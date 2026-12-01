import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, motion, radius, typeScale } from '@/theme/tokens';
import { Icon } from './Icon';
import { useReducedMotion } from './motion';

const ToastContext = createContext<(message: string) => void>(() => {});

/** Confirms a finished write. Screens without the provider (tests) get a no-op. */
export const useToast = () => useContext(ToastContext);

const VISIBLE_MS = 1800;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const fade = useCallback(
    (to: number, done?: () => void) =>
      Animated.timing(opacity, {
        toValue: to,
        duration: reduced ? 0 : motion.change,
        useNativeDriver: true,
      }).start(done),
    [opacity, reduced],
  );
  const show = useCallback(
    (next: string) => {
      if (timer.current) clearTimeout(timer.current);
      setMessage(next);
      fade(1);
      timer.current = setTimeout(() => fade(0, () => setMessage(null)), VISIBLE_MS);
    },
    [fade],
  );
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return (
    <ToastContext.Provider value={show}>
      {children}
      {message !== null && (
        <View pointerEvents="none" style={[styles.host, { top: insets.top + 66 }]}>
          <Animated.View
            style={[
              styles.toast,
              {
                opacity,
                transform: [
                  { translateY: opacity.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) },
                ],
              },
            ]}
          >
            <Icon name="checkCircle" size={16} color={colors.surface} />
            <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.text}>
              {message}
            </Text>
          </Animated.View>
        </View>
      )}
    </ToastContext.Provider>
  );
}
const styles = StyleSheet.create({
  host: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.lg,
    backgroundColor: colors.text,
  },
  text: { ...typeScale.body, fontWeight: '600', color: colors.surface },
});
