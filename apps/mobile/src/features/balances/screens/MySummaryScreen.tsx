import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { Screen, ui } from '@/components/Screen';
import { Touch } from '@/components/Touch';
import { EmptyState, RequestState } from '@/components/Feedback';
import { blocksContent, useOnlineQuery } from '@/lib/use-online-query';
import { useAuth } from '@/providers/AuthProvider';
import { CategoryIcon } from '@/features/expenses/components/CategoryIcon';
import { categoryLabel } from '@/features/expenses/presentation';
import { LedgerCover } from '@/features/ledgers/components/LedgerCover';
import { yuan } from '@/features/ledgers/presentation';
import { categoryColors, colors, radius, typeScale } from '@/theme/tokens';
import { balancesApi } from '../api';
import { balancesKeys } from '../query-keys';
import { periodFor, type PeriodMode } from '../period';

const modes: { value: PeriodMode; label: string }[] = [
  { value: 'week', label: '周' },
  { value: 'month', label: '月' },
  { value: 'year', label: '年' },
  { value: 'all', label: '全部' },
];

/** One decimal, from integer cents; never divides by zero. */
function percent(part: string, total: string) {
  const t = BigInt(total);
  if (t === 0n) return '0';
  const tenths = (BigInt(part) * 1000n + t / 2n) / t;
  return `${tenths / 10n}.${tenths % 10n}`;
}

function Chevron({ left = false, color }: { left?: boolean; color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path
        d={left ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

export default function MySummaryScreen() {
  const { user } = useAuth();
  const [mode, setMode] = useState<PeriodMode>('month');
  const [offset, setOffset] = useState(0);
  const period = periodFor(mode, offset);
  const query = useOnlineQuery(balancesKeys.mySummary(user!.id, period.from, period.to), () =>
    balancesApi.getMySummary({
      params: {},
      query: { from: period.from, to: period.to },
      body: undefined,
    }),
  );
  const loading = blocksContent(query);
  const summary = query.data?.data;
  const dailyAverage =
    summary && period.days
      ? yuan((BigInt(summary.sharedCents) / BigInt(period.days)).toString())
      : null;
  return (
    <Screen
      title="明细"
      variant="ledger"
      back={false}
      tabRoot
      refreshing={query.isRefetching}
      onRefresh={() => {
        void query.refetch();
      }}
    >
      <View style={styles.segments} accessibilityRole="tablist">
        {modes.map((m) => {
          const selected = mode === m.value;
          return (
            <Touch
              key={m.value}
              accessibilityRole="tab"
              accessibilityLabel={`按${m.label}查看`}
              accessibilityState={{ selected }}
              style={[styles.segment, selected && styles.segmentSelected]}
              onPress={() => {
                setMode(m.value);
                setOffset(0);
              }}
            >
              <Text style={[styles.segmentText, selected && styles.segmentTextSelected]}>
                {m.label}
              </Text>
            </Touch>
          );
        })}
      </View>
      {mode !== 'all' && (
        <View style={styles.period}>
          <Touch
            accessibilityLabel="上一段时间"
            hitSlop={6}
            style={styles.step}
            onPress={() => setOffset((o) => o - 1)}
          >
            <Chevron left color={colors.text} />
          </Touch>
          <Text style={styles.periodLabel}>{period.label}</Text>
          <Touch
            accessibilityLabel="下一段时间"
            hitSlop={6}
            disabled={offset === 0}
            style={styles.step}
            onPress={() => setOffset((o) => o + 1)}
          >
            <Chevron color={colors.text} />
          </Touch>
        </View>
      )}
      {loading || query.isError || !summary ? (
        <RequestState
          loading={loading}
          title="暂时无法读取明细"
          description="请检查网络后重试。"
          error={query.error}
          onRetry={() => {
            void query.refetch();
          }}
        />
      ) : (
        <>
          <View style={styles.hero}>
            <Text style={ui.caption}>我的支出</Text>
            <Text style={ui.amount}>{yuan(summary.sharedCents)}</Text>
            <View style={styles.stats}>
              <View style={ui.grow}>
                <Text style={ui.caption}>我垫付</Text>
                <Text style={styles.statValue}>{yuan(summary.paidCents)}</Text>
              </View>
              <View style={ui.grow}>
                <Text style={ui.caption}>笔数</Text>
                <Text style={styles.statValue}>{summary.expenseCount} 笔</Text>
              </View>
              {dailyAverage && (
                <View style={ui.grow}>
                  <Text style={ui.caption}>日均</Text>
                  <Text style={styles.statValue}>{dailyAverage}</Text>
                </View>
              )}
            </View>
          </View>
          {summary.expenseCount === 0 ? (
            <EmptyState title="这段时间没有消费" description="换个时间段看看。" />
          ) : (
            <>
              <View style={styles.section}>
                <Text style={ui.heading}>分类</Text>
                <View style={styles.tiles}>
                  {summary.categories.map((c) => (
                    <View
                      key={c.category}
                      style={[styles.tile, { backgroundColor: `${categoryColors[c.category]}14` }]}
                    >
                      <View style={ui.row}>
                        <CategoryIcon category={c.category} />
                        <Text style={styles.tileLabel}>{categoryLabel(c.category)}</Text>
                      </View>
                      <Text style={styles.tileAmount}>{yuan(c.sharedCents)}</Text>
                      <Text style={ui.caption}>
                        {c.expenseCount} 笔 · {percent(c.sharedCents, summary.sharedCents)}%
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
              <View style={styles.section}>
                <Text style={ui.heading}>账本</Text>
                <View style={styles.list}>
                  {summary.ledgers.map((l, i) => (
                    <Touch
                      key={l.ledgerId}
                      accessibilityLabel={`打开账本 ${l.name}`}
                      style={[styles.row, i > 0 && styles.rowBorder]}
                      onPress={() =>
                        router.push({
                          pathname: '/ledgers/[ledgerId]',
                          params: { ledgerId: l.ledgerId },
                        })
                      }
                    >
                      <View style={ui.row}>
                        <LedgerCover coverKey={l.coverKey} imageId={l.coverImageId} />
                        <View style={ui.grow}>
                          <Text style={ui.strong} numberOfLines={1}>
                            {l.name}
                          </Text>
                          <Text style={ui.caption}>
                            {l.expenseCount} 笔 · 垫付 {yuan(l.paidCents)}
                          </Text>
                        </View>
                        <Text style={styles.rowAmount}>{yuan(l.sharedCents)}</Text>
                      </View>
                    </Touch>
                  ))}
                </View>
                {summary.ledgersTruncated && (
                  <Text style={ui.caption}>只列出支出最多的 {summary.ledgers.length} 个账本。</Text>
                )}
              </View>
            </>
          )}
        </>
      )}
    </Screen>
  );
}
const styles = StyleSheet.create({
  segments: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radius.md,
    backgroundColor: colors.border,
  },
  segment: {
    flex: 1,
    minHeight: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentSelected: { backgroundColor: colors.surface },
  segmentText: { ...typeScale.subhead, color: colors.muted },
  segmentTextSelected: { color: colors.text, fontWeight: '600' },
  period: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  step: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodLabel: { ...typeScale.heading, color: colors.text, fontVariant: ['tabular-nums'] },
  hero: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.xl,
    padding: 20,
    gap: 4,
  },
  stats: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
    padding: 14,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  statValue: {
    ...typeScale.body,
    fontWeight: '600',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  section: { gap: 10 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexBasis: '45%', flexGrow: 1, borderRadius: radius.lg, padding: 14, gap: 6 },
  tileLabel: { ...typeScale.subhead, color: colors.text, fontWeight: '600' },
  tileAmount: { ...typeScale.title, color: colors.text, fontVariant: ['tabular-nums'] },
  list: { backgroundColor: colors.surface, borderRadius: radius.lg, paddingHorizontal: 16 },
  row: { minHeight: 64, paddingVertical: 12, justifyContent: 'center' },
  rowBorder: { borderTopWidth: 1, borderColor: colors.border },
  rowAmount: {
    ...typeScale.body,
    fontWeight: '600',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
});
