import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useInfiniteQuery } from '@tanstack/react-query';
import { blocksContent } from '@/lib/use-online-query';
import { Screen, ui } from '@/components/Screen';
import { Button } from '@/components/Button';
import { Touch } from '@/components/Touch';
import { EmptyState, InlineError, RequestState, requestErrorMessage } from '@/components/Feedback';
import { useAuth } from '@/providers/AuthProvider';
import { FigmaAsset } from '@/icons/FigmaAsset';
import { ledgerAssets } from '@/icons/ledger-assets';
import { profileAssets } from '@/icons/profile-assets';
import { colors, coverColors, radius, typeScale } from '@/theme/tokens';
import { ledgersApi } from '../api';
import { ledgersKeys } from '../query-keys';
import { LedgerCover } from '../components/LedgerCover';
import { LedgerActionsMenu } from '../components/LedgerActionsMenu';
import { NotificationsSheet } from '@/features/profile/components/NotificationsSheet';
import { netAmount, netColor, netLabel, statusLabels, yuan } from '../presentation';

export default function LedgerListScreen() {
  const { user } = useAuth();
  const { archivedNotice, view } = useLocalSearchParams<{
    archivedNotice?: string;
    /** Set by other tabs; the list stays mounted, so later values must be followed too. */
    view?: 'archived' | 'current';
  }>();
  const [menu, setMenu] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [archived, setArchived] = useState(view === 'archived');
  useEffect(() => {
    setArchived(view === 'archived');
  }, [view]);
  const selectArchived = (next: boolean) => {
    setArchived(next);
    router.setParams({ view: next ? 'archived' : 'current' });
  };
  const query = useInfiniteQuery({
    queryKey: [...ledgersKeys.root(user!.id), 'list', archived],
    queryFn: ({ pageParam }) =>
      ledgersApi.listLedgers({
        params: {},
        query: { archived: archived ? 'true' : 'false', limit: 20, cursor: pageParam },
        body: undefined,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.page.nextCursor ?? undefined,
    enabled: false,
    retry: false,
    gcTime: 0,
  });
  const { refetch } = query;
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch, archived]),
  );
  const loading = blocksContent(query);
  const failed = query.isError && !query.isFetchNextPageError;
  const ledgers = query.data?.pages.flatMap((page) => page.data) ?? [];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? '早上好' : hour < 18 ? '下午好' : '晚上好';
  // Totals only once every page is loaded, so the summary never under-reports.
  const showTotals = !archived && !loading && !failed && !query.hasNextPage && ledgers.length > 0;
  const nets = ledgers.map((ledger) => BigInt(ledger.myRemainingNetCents));
  const owedToMe = nets.reduce((sum, net) => (net > 0n ? sum + net : sum), 0n);
  const iOwe = nets.reduce((sum, net) => (net < 0n ? sum - net : sum), 0n);
  return (
    <Screen
      title="同账"
      variant="ledger"
      back={false}
      contentStyle={styles.content}
      action={
        <View style={styles.actions}>
          <Touch
            accessibilityLabel="站内提醒"
            hitSlop={4}
            style={styles.iconButton}
            onPress={() => setNotificationsOpen(true)}
          >
            <FigmaAsset asset={profileAssets.bell} />
          </Touch>
          <Touch
            accessibilityLabel="创建或加入账本"
            style={styles.add}
            onPress={() => setMenu(true)}
          >
            <FigmaAsset asset={ledgerAssets.homeAdd} />
          </Touch>
        </View>
      }
      tabRoot
      refreshing={query.isRefetching}
      onRefresh={() => {
        setMenu(false);
        void refetch();
      }}
    >
      {archivedNotice && !archived && !loading && !failed && (
        <View style={[ui.card, { backgroundColor: colors.mint }]}>
          <Text accessibilityLiveRegion="polite" style={ui.strong}>
            账本已归档
          </Text>
          <Text style={ui.caption}>已从当前列表移出，可以在历史账本中查看。</Text>
          <Button
            compact
            title="查看历史账本"
            variant="secondary"
            onPress={() => selectArchived(true)}
          />
        </View>
      )}
      {!archived && (
        <View style={styles.summary}>
          <Text style={ui.muted}>
            {greeting}，{user!.username}
          </Text>
          {showTotals ? (
            <View style={styles.totals}>
              <View style={ui.grow}>
                <Text style={ui.caption}>待收回</Text>
                <Text style={[styles.total, owedToMe > 0n && { color: colors.success }]}>
                  {yuan(owedToMe.toString())}
                </Text>
              </View>
              <View style={styles.totalsDivider} />
              <View style={ui.grow}>
                <Text style={ui.caption}>待支付</Text>
                <Text style={[styles.total, iOwe > 0n && { color: colors.danger }]}>
                  {yuan(iOwe.toString())}
                </Text>
              </View>
            </View>
          ) : (
            <Text style={ui.title}>一起花的钱，一本账算清</Text>
          )}
        </View>
      )}
      <View style={styles.segments} accessibilityRole="tablist">
        {(
          [
            [false, '当前账本'],
            [true, '已归档账本'],
          ] as const
        ).map(([value, label]) => {
          const selected = archived === value;
          return (
            <Touch
              key={label}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
              disabled={query.isFetching}
              style={[styles.segment, selected && styles.segmentSelected]}
              onPress={() => {
                if (!selected) selectArchived(value);
              }}
            >
              <Text style={[styles.segmentText, selected && styles.segmentTextSelected]}>
                {label}
              </Text>
            </Touch>
          );
        })}
      </View>
      {loading || failed ? (
        <RequestState
          loading={loading}
          title="暂时无法读取账本"
          description="请检查网络后重试。"
          error={query.error}
          onRetry={() => {
            void refetch();
          }}
        />
      ) : (
        <>
          {ledgers.length === 0 && (
            <EmptyState
              title={archived ? '还没有已归档账本' : '还没有账本'}
              description={
                archived ? '个人归档后的账本会显示在这里。' : '点击右上角 +，创建或加入共同账本。'
              }
            />
          )}
          <View style={styles.list}>
            {ledgers.map((ledger) => {
              const net = BigInt(ledger.myRemainingNetCents);
              const settled = ledger.status === 'SETTLED';
              return (
                <Touch
                  key={ledger.id}
                  accessibilityLabel={`打开账本 ${ledger.name}`}
                  style={[
                    styles.card,
                    {
                      backgroundColor: ledger.coverImageId
                        ? colors.surface
                        : coverColors[ledger.coverKey ?? 'plain'],
                    },
                  ]}
                  onPress={() =>
                    router.push({
                      pathname: '/ledgers/[ledgerId]',
                      params: { ledgerId: ledger.id },
                    })
                  }
                >
                  <View style={styles.identity}>
                    <LedgerCover
                      imageId={ledger.coverImageId}
                      coverKey={ledger.coverKey}
                      size={48}
                    />
                    <View style={ui.grow}>
                      <Text style={ui.heading} numberOfLines={1}>
                        {ledger.name}
                      </Text>
                      <Text style={ui.caption}>
                        {ledger.memberCount} 位成员 · 总支出 {yuan(ledger.expenseTotalCents)}
                      </Text>
                    </View>
                    <View style={styles.badge}>
                      <Text
                        style={[
                          styles.badgeText,
                          ledger.status === 'SETTLING' && styles.warningText,
                          settled && styles.successText,
                        ]}
                      >
                        {statusLabels[ledger.status]}
                      </Text>
                    </View>
                  </View>
                  {settled || net === 0n ? (
                    <Text style={[ui.muted, settled && styles.successText]}>
                      {settled ? '账已结清' : '已平衡，暂无待收付'}
                    </Text>
                  ) : (
                    <View style={styles.net}>
                      <Text style={ui.caption}>{netLabel(ledger.myRemainingNetCents)}</Text>
                      <Text
                        style={[styles.netAmount, { color: netColor(ledger.myRemainingNetCents) }]}
                      >
                        {netAmount(ledger.myRemainingNetCents)}
                      </Text>
                    </View>
                  )}
                </Touch>
              );
            })}
          </View>
          {query.isFetchNextPageError && <InlineError message={requestErrorMessage(query.error)} />}
          {query.hasNextPage && (
            <Button
              title={query.isFetchNextPageError ? '重试加载更多' : '加载更多'}
              variant="secondary"
              loading={query.isFetchingNextPage}
              onPress={() => {
                void query.fetchNextPage();
              }}
            />
          )}
        </>
      )}
      <LedgerActionsMenu visible={menu} onClose={() => setMenu(false)} />
      <NotificationsSheet
        visible={notificationsOpen}
        userId={user!.id}
        onClose={() => setNotificationsOpen(false)}
      />
    </Screen>
  );
}
const styles = StyleSheet.create({
  content: { paddingTop: 4, gap: 16 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  add: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  summary: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    paddingHorizontal: 20,
    paddingVertical: 18,
    gap: 12,
  },
  totals: { flexDirection: 'row', alignItems: 'stretch', gap: 16 },
  totalsDivider: { width: 1, backgroundColor: colors.border },
  total: { ...typeScale.title, color: colors.text, fontVariant: ['tabular-nums'], marginTop: 2 },
  segments: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radius.md,
    backgroundColor: colors.border,
  },
  segment: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentSelected: { backgroundColor: colors.surface },
  segmentText: { ...typeScale.subhead, color: colors.muted },
  segmentTextSelected: { color: colors.text, fontWeight: '600' },
  list: { gap: 12 },
  card: { borderRadius: radius.xl, padding: 16, gap: 16 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badge: {
    backgroundColor: 'rgba(255,255,255,0.7)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  badgeText: { ...typeScale.caption, color: colors.muted },
  warningText: { color: colors.warning },
  successText: { color: colors.success },
  net: { gap: 2 },
  netAmount: { ...typeScale.title, color: colors.text, fontVariant: ['tabular-nums'] },
});
