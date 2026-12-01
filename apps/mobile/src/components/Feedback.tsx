import { useEffect, useRef, type PropsWithChildren } from 'react';
import { ActivityIndicator, Animated, StyleSheet, Text, View } from 'react-native';
import { ApiError } from '@/lib/api-error';
import { colors, motion } from '@/theme/tokens';
import { useReducedMotion } from './motion';
import { Button } from './Button';
import { ui } from './Screen';

export function InlineError({ message }: { message?: string | null }) {
  return message ? (
    <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
      {message}
    </Text>
  ) : null;
}

/** Unknown exceptions use a safe fallback; API errors carry a user-facing server message. */
export function requestErrorMessage(error: unknown, fallback = '请求暂时失败，请稍后重试') {
  return error instanceof ApiError ? error.message : fallback;
}

/** A state inside the current container. Retrying only happens on an explicit press. */
/** Loads shorter than this never show anything, so quick page switches do not flash. */
const LOADING_DELAY = 300;

/**
 * A quiet loading state: present at once for accessibility, but transparent until the load has
 * taken LOADING_DELAY, then faded in. Plain page loads show only a spinner; callers that pass
 * their own copy (e.g. session verification) keep the title and description.
 */
function DelayedLoading({ title, description }: { title: string; description?: string }) {
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = Animated.timing(opacity, {
      toValue: 1,
      delay: LOADING_DELAY,
      duration: reduced ? 0 : motion.change,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [opacity, reduced]);
  return (
    <Animated.View style={[styles.loading, { opacity }]}>
      <ActivityIndicator
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={title}
        color={colors.muted}
        size={description ? 'large' : 'small'}
      />
      {description && (
        <>
          <Text accessibilityRole="header" style={ui.title}>
            {title}
          </Text>
          <Text accessibilityLiveRegion="polite" style={ui.muted}>
            {description}
          </Text>
        </>
      )}
    </Animated.View>
  );
}

export function RequestState({
  loading,
  title,
  loadingTitle = '正在加载',
  description,
  loadingDescription,
  error,
  onRetry,
  retryLabel = '重试',
  children,
}: PropsWithChildren<{
  loading: boolean;
  title: string;
  loadingTitle?: string;
  description: string;
  loadingDescription?: string;
  error?: unknown;
  onRetry?: () => void;
  retryLabel?: string;
}>) {
  if (loading) return <DelayedLoading title={loadingTitle} description={loadingDescription} />;
  return (
    <View style={styles.state}>
      <Text accessibilityRole="header" style={ui.title}>
        {title}
      </Text>
      <Text accessibilityLiveRegion="polite" style={ui.muted}>
        {requestErrorMessage(error, description)}
      </Text>
      {onRetry && <Button title={retryLabel} onPress={onRetry} />}
      {children}
    </View>
  );
}

/** The caller supplies the actual empty/unavailable state; no fabricated business values. */
export function EmptyState({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  /** Next-step actions shown under the description. */
  children?: React.ReactNode;
}) {
  return (
    <View style={ui.card}>
      <Text accessibilityRole="header" style={ui.heading}>
        {title}
      </Text>
      <Text style={ui.muted}>{description}</Text>
      {children}
    </View>
  );
}
const styles = StyleSheet.create({
  error: { color: colors.danger, fontSize: 12, lineHeight: 17 },
  state: { flex: 1, justifyContent: 'center', gap: 16 },
  loading: { flex: 1, minHeight: 120, alignItems: 'center', justifyContent: 'center', gap: 16 },
});
