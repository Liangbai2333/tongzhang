import { useEffect, useRef, useState, type PropsWithChildren, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useIsFocused } from 'expo-router';
import { FigmaAsset, figmaAssets } from '@/icons/FigmaAsset';
import { colors, radius, typeScale } from '@/theme/tokens';
import { Touch } from './Touch';

export function Screen({
  title,
  children,
  footer,
  action,
  variant = 'default',
  back = true,
  backDisabled = false,
  contentStyle,
  refreshing = false,
  onRefresh,
  onBack,
  tabRoot = false,
}: PropsWithChildren<{
  title?: string;
  footer?: ReactNode;
  action?: ReactNode;
  back?: boolean;
  backDisabled?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  variant?: 'default' | 'ledger' | 'auth';
  refreshing?: boolean;
  onRefresh?: () => void;
  onBack?: () => void;
  /** A (tabs) screen: the persistent tab bar owns the bottom safe area. */
  tabRoot?: boolean;
}>) {
  const pull = usePullIndicator(refreshing, Boolean(onRefresh));
  return (
    <SafeAreaView style={styles.root} edges={tabRoot ? ['top'] : ['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {title && (
          <View style={styles.header}>
            {back && (
              <Touch
                accessibilityLabel="返回"
                hitSlop={4}
                disabled={backDisabled}
                style={[styles.back, variant !== 'default' && styles.designBackTarget]}
                onPress={
                  onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))
                }
              >
                <View style={variant !== 'default' ? styles.designBack : undefined}>
                  <FigmaAsset asset={figmaAssets['5-30'].imgIconBack} />
                </View>
              </Touch>
            )}
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            {action}
          </View>
        )}
        <ScrollView
          testID="screen-scroll"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, contentStyle]}
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={pull.visible}
                onRefresh={() => {
                  pull.start();
                  onRefresh();
                }}
                tintColor={colors.text}
              />
            ) : undefined
          }
        >
          {children}
        </ScrollView>
        {footer && (
          <View style={[styles.footer, variant === 'ledger' && styles.designFooter]}>{footer}</View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
/**
 * Pages refetch whenever they gain focus. Only a refresh the user pulled for on a focused page
 * shows the spinner; focus/tab refetches update quietly, and leaving focus clears any pull state
 * so off-screen completions never leave a stuck spinner (which can stay stuck on iOS).
 */
function usePullIndicator(refreshing: boolean, enabled: boolean) {
  const focused = useIsFocused();
  const [pulled, setPulled] = useState(false);
  const wasRefreshing = useRef(refreshing);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearTimer = () => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  };
  useEffect(() => clearTimer, []);
  useEffect(() => {
    if (!focused || !enabled) {
      clearTimer();
      setPulled(false);
    } else if (refreshing) {
      clearTimer();
    } else if (wasRefreshing.current) {
      setPulled(false);
    }
    wasRefreshing.current = refreshing;
  }, [enabled, focused, refreshing]);
  return {
    visible: pulled && refreshing && focused,
    start: () => {
      if (!focused) return;
      clearTimer();
      setPulled(true);
      // A pull that starts no fetch must not leave a pending spinner for the next focus refetch.
      timer.current = setTimeout(() => {
        timer.current = null;
        if (!wasRefreshing.current) setPulled(false);
      }, 1000);
    },
  };
}
export const ui = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  grow: { flex: 1, minWidth: 0 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 16, gap: 10 },
  bordered: { borderWidth: 1, borderColor: colors.border },
  title: { ...typeScale.title, color: colors.text },
  heading: { ...typeScale.heading, color: colors.text },
  body: { ...typeScale.body, color: colors.text },
  strong: { ...typeScale.body, color: colors.text, fontWeight: '600' },
  caption: { ...typeScale.caption, color: colors.muted },
  muted: { ...typeScale.body, color: colors.muted },
  amount: { ...typeScale.display, color: colors.text },
  divider: { height: 1, backgroundColor: colors.border },
  gap: { gap: 10 },
});
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: {
    minHeight: 56,
    paddingHorizontal: 26,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: { flex: 1, ...typeScale.heading, fontWeight: '700', color: colors.text },
  back: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderRadius: 22,
  },
  designBackTarget: { backgroundColor: 'transparent', minWidth: 42, minHeight: 44 },
  designBack: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 2px 8px rgba(0,0,0,0.06)',
  },
  designFooter: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: colors.border,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  content: { flexGrow: 1, paddingHorizontal: 26, paddingTop: 10, paddingBottom: 26, gap: 16 },
  footer: {
    paddingHorizontal: 26,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 10,
    backgroundColor: colors.background,
  },
});
