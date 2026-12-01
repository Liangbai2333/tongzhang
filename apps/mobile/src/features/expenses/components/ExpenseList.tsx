import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useInfiniteQuery } from '@tanstack/react-query';
import { blocksContent } from '@/lib/use-online-query';
import { expenseListQuerySchema, type EndpointInput } from '@tongzhang/contracts';
import { Button } from '@/components/Button';
import { Touch } from '@/components/Touch';
import { FadeIn, Highlight } from '@/components/Transitions';
import { takeRecentExpense } from '../recent-expense';
import { Sheet } from '@/components/Sheet';
import { EmptyState, InlineError, RequestState, requestErrorMessage } from '@/components/Feedback';
import { ui } from '@/components/Screen';
import { colors, radius, typeScale } from '@/theme/tokens';
import { yuan } from '@/features/ledgers/presentation';
import { expensesApi } from '../api';
import { expensesKeys } from '../query-keys';
import { categories, type Ledger } from '../presentation';
import { CategoryIcon } from './CategoryIcon';
import { MemberAvatar } from './ExpenseUI';
import { RangeCalendar } from './RangeCalendar';
import { periodFor, type Period } from '@/features/balances/period';
type Filter = Omit<EndpointInput<'listExpenses'>['query'], 'cursor' | 'limit'>;
/** "今天" / "昨天" / "11月28日 周六", from the expense's local calendar date. */
function dayLabel(date: string) {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const day = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((today.getTime() - day.getTime()) / 86_400_000);
  if (diff === 0) return '今天';
  if (diff === 1) return '昨天';
  const weekday = '日一二三四五六'[day.getDay()];
  const year = y === today.getFullYear() ? '' : `${y}年`;
  return `${year}${m}月${d}日 周${weekday}`;
}
export function ExpenseList({
  ledger,
  userId,
  refreshSignal = 0,
  onRefreshingChange,
}: {
  ledger: Ledger;
  userId: string;
  /** Bumped by the owning page's pull-to-refresh. */
  refreshSignal?: number;
  onRefreshingChange?: (refreshing: boolean) => void;
}) {
  const [filter, setFilter] = useState<Filter>({});
  const [draft, setDraft] = useState<Filter>({});
  const [filterOpen, setFilterOpen] = useState(false);
  const [dateMode, setDateMode] = useState<DateMode>('all');
  const [error, setError] = useState<string | null>(null);
  const query = useInfiniteQuery({
    queryKey: [...expensesKeys.ledger(userId, ledger.id), 'list', filter],
    queryFn: ({ pageParam }) =>
      expensesApi.listExpenses({
        params: { ledgerId: ledger.id },
        query: { ...filter, limit: 20, cursor: pageParam },
        body: undefined,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.page.nextCursor ?? undefined,
    enabled: false,
    retry: false,
    gcTime: 0,
  });
  const { refetch } = query;
  const identity = JSON.stringify(filter);
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch, identity]),
  );
  const lastSignal = useRef(refreshSignal);
  useEffect(() => {
    if (lastSignal.current === refreshSignal) return;
    lastSignal.current = refreshSignal;
    void refetch();
  }, [refreshSignal, refetch]);
  useEffect(() => {
    onRefreshingChange?.(query.isRefetching);
    return () => {
      onRefreshingChange?.(false);
    };
  }, [onRefreshingChange, query.isRefetching]);
  const loading = blocksContent(query);
  const failed = query.isError && !query.isFetchNextPageError;
  const rows = [
    ...new Map(
      (query.data?.pages.flatMap((page) => page.data) ?? []).map((row) => [row.id, row]),
    ).values(),
  ];
  const filtered = Object.values(filter).some(Boolean);
  // Rows arrive newest date first, so equal dates are always adjacent.
  const days: { date: string; rows: typeof rows }[] = [];
  for (const row of rows) {
    const last = days.at(-1);
    if (last?.date === row.occurredOn) last.rows.push(row);
    else days.push({ date: row.occurredOn, rows: [row] });
  }
  return (
    <View style={{ gap: 10 }}>
      <View style={ui.between}>
        <Text style={ui.heading}>消费流水</Text>
        <Touch
          accessibilityLabel={filtered ? '已筛选' : '筛选'}
          hitSlop={6}
          style={[s.filterChip, filtered && { backgroundColor: colors.primarySoft }]}
          onPress={() => {
            setDraft(filter);
            setDateMode(modeOf(filter));
            setError(null);
            setFilterOpen(true);
          }}
        >
          <Text style={s.filterText}>{filtered ? '已筛选' : '筛选'}</Text>
        </Touch>
      </View>
      {loading || failed ? (
        <RequestState
          loading={loading}
          title="暂时无法读取消费"
          description="请检查网络后重试。"
          error={query.error}
          onRetry={() => {
            void refetch();
          }}
        />
      ) : (
        <>
          {rows.length === 0 ? (
            <EmptyState
              title={filtered ? '没有匹配的消费' : '还没有消费记录'}
              description={
                filtered ? '试试调整或清除筛选条件。' : '记录付款人和参与成员，开始共同记账。'
              }
            />
          ) : (
            days.map((day, index) => (
              <FadeIn key={day.date} index={index} style={s.day}>
                <Text style={s.dayLabel}>{dayLabel(day.date)}</Text>
                <View style={s.list}>
                  {day.rows.map((expense, i) => (
                    <ExpenseRowHighlight
                      key={expense.id}
                      expenseId={expense.id}
                      first={i === 0}
                      last={i === day.rows.length - 1}
                    >
                      <Touch
                        accessibilityLabel={`查看消费 ${expense.title}`}
                        style={[s.expense, i > 0 && s.border]}
                        onPress={() =>
                          router.push({
                            pathname: '/ledgers/[ledgerId]/expenses/[expenseId]',
                            params: { ledgerId: ledger.id, expenseId: expense.id },
                          })
                        }
                      >
                        <View style={ui.row}>
                          <CategoryIcon category={expense.category} />
                          <View style={ui.grow}>
                            <Text style={ui.strong} numberOfLines={1}>
                              {expense.title}
                            </Text>
                            <Text style={ui.caption}>{expense.payerName} 付款</Text>
                          </View>
                          <Text style={s.amount}>{yuan(expense.amountCents)}</Text>
                        </View>
                      </Touch>
                    </ExpenseRowHighlight>
                  ))}
                </View>
              </FadeIn>
            ))
          )}
          {query.isFetchNextPageError && <InlineError message={requestErrorMessage(query.error)} />}
          {query.hasNextPage && (
            <Button
              title={query.isFetchNextPageError ? '重试加载更多消费' : '加载更多消费'}
              variant="secondary"
              loading={query.isFetchingNextPage}
              onPress={() => {
                void query.fetchNextPage();
              }}
            />
          )}
        </>
      )}
      <Sheet
        visible={filterOpen}
        title="筛选消费"
        variant="members"
        onClose={() => setFilterOpen(false)}
        headerAction={
          <Touch
            accessibilityLabel="清除筛选"
            hitSlop={8}
            onPress={() => {
              setFilter({});
              setFilterOpen(false);
            }}
          >
            <Text style={s.reset}>重置</Text>
          </Touch>
        }
      >
        <Text style={s.section}>日期</Text>
        <View style={s.options}>
          {datePresets.map((preset) => {
            const selected = dateMode === preset.mode;
            return (
              <Touch
                key={preset.mode}
                accessibilityRole="radio"
                accessibilityLabel={preset.mode === 'all' ? '全部日期' : preset.label}
                accessibilityState={{ selected }}
                style={[s.chip, s.dateChip, selected && s.chipOn]}
                onPress={() => {
                  setDateMode(preset.mode);
                  setError(null);
                  if (preset.mode === 'custom')
                    setDraft({ ...draft, from: undefined, to: undefined });
                  else {
                    const period = preset.period();
                    setDraft({ ...draft, from: period?.from, to: period?.to });
                  }
                }}
              >
                <Text style={[s.chipText, selected && s.chipTextOn]}>{preset.label}</Text>
              </Touch>
            );
          })}
        </View>
        {dateMode === 'custom' && (
          <RangeCalendar
            from={draft.from}
            to={draft.to}
            onChange={(next) => {
              setError(null);
              setDraft({ ...draft, ...next });
            }}
          />
        )}
        <Text style={s.section}>付款人</Text>
        <View style={s.options}>
          {[{ id: '', username: '全部付款人', avatarImageId: null }, ...ledger.members].map(
            (m, index) => {
              const selected = (draft.payerMemberId ?? '') === m.id;
              return (
                <Touch
                  key={m.id}
                  accessibilityRole="radio"
                  accessibilityLabel={m.username}
                  accessibilityState={{ selected }}
                  style={[s.chip, m.id && s.personChip, selected && s.chipOn]}
                  onPress={() => setDraft({ ...draft, payerMemberId: m.id || undefined })}
                >
                  {m.id ? (
                    <MemberAvatar
                      name={m.username}
                      index={index - 1}
                      size={24}
                      imageId={m.avatarImageId}
                    />
                  ) : null}
                  <Text style={[s.chipText, selected && s.chipTextOn]}>
                    {m.id ? m.username : '全部'}
                  </Text>
                </Touch>
              );
            },
          )}
        </View>
        <Text style={s.section}>消费类别</Text>
        <View style={s.options}>
          {[{ value: '', label: '全部类别' }, ...categories].map((c) => {
            const selected = (draft.category ?? '') === c.value;
            return (
              <Touch
                key={c.value}
                accessibilityRole="radio"
                accessibilityLabel={c.label}
                accessibilityState={{ selected }}
                style={[s.chip, selected && s.chipOn]}
                onPress={() =>
                  setDraft({ ...draft, category: (c.value || undefined) as Filter['category'] })
                }
              >
                <Text style={[s.chipText, selected && s.chipTextOn]}>
                  {c.value ? c.label : '全部'}
                </Text>
              </Touch>
            );
          })}
        </View>
        <InlineError message={error} />
        <Button
          compact
          title="应用筛选"
          onPress={() => {
            if (dateMode === 'custom' && (!draft.from || !draft.to)) {
              setError('请在日历中点选开始和结束日期');
              return;
            }
            if (!expenseListQuerySchema.safeParse(draft).success) {
              setError('日期无效，请重新选择');
              return;
            }
            setFilter(draft);
            setFilterOpen(false);
          }}
        />
      </Sheet>
    </View>
  );
}
type DateMode = 'all' | 'week' | 'month' | 'lastMonth' | 'custom';
const datePresets: { mode: DateMode; label: string; period: () => Period | null }[] = [
  { mode: 'all', label: '全部', period: () => null },
  { mode: 'week', label: '本周', period: () => periodFor('week', 0) },
  { mode: 'month', label: '本月', period: () => periodFor('month', 0) },
  { mode: 'lastMonth', label: '上月', period: () => periodFor('month', -1) },
  { mode: 'custom', label: '自定义', period: () => null },
];
/** Which chip matches an applied filter; any other range reopens as custom. */
function modeOf(filter: { from?: string; to?: string }): DateMode {
  if (!filter.from && !filter.to) return 'all';
  const hit = datePresets.find((p) => {
    const period = p.period();
    return period && period.from === filter.from && period.to === filter.to;
  });
  return hit?.mode ?? 'custom';
}

const s = StyleSheet.create({
  filterChip: {
    minHeight: 32,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  filterText: { ...typeScale.body, color: colors.text },
  day: { gap: 10 },
  highlight: { marginHorizontal: -16, paddingHorizontal: 16 },
  highlightFirst: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  highlightLast: { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  dayLabel: { ...typeScale.caption, color: colors.muted, paddingHorizontal: 4 },
  list: { backgroundColor: colors.surface, borderRadius: radius.lg, paddingHorizontal: 16 },
  expense: { minHeight: 68, paddingVertical: 16, justifyContent: 'center' },
  amount: {
    ...typeScale.body,
    fontWeight: '600',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  border: { borderTopWidth: 1, borderColor: colors.border },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  section: { ...typeScale.caption, color: colors.muted, marginTop: 6 },
  reset: { ...typeScale.body, color: colors.muted },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  personChip: { paddingLeft: 6 },
  dateChip: { paddingHorizontal: 13 },
  chipOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  chipText: { ...typeScale.body, color: colors.text },
  chipTextOn: { fontWeight: '600' },
  dateChoice: { minHeight: 52, borderRadius: 16, paddingHorizontal: 16, justifyContent: 'center' },
  payerPill: {
    flex: 1,
    flexBasis: 80,
    minHeight: 44,
    borderRadius: 16,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  pill: {
    width: '31%',
    minHeight: 44,
    borderRadius: 16,
    paddingHorizontal: 4,
    justifyContent: 'center',
  },
  pillText: { fontSize: 15, lineHeight: 22, color: colors.text, textAlign: 'center' },
});

/** Flashes the row of the expense that was just saved, once. */
function ExpenseRowHighlight({
  expenseId,
  first,
  last,
  children,
}: {
  expenseId: string;
  first: boolean;
  last: boolean;
  children: React.ReactNode;
}) {
  const [fresh, setFresh] = useState(false);
  useEffect(() => {
    if (takeRecentExpense(expenseId)) setFresh(true);
  }, [expenseId]);
  return (
    <Highlight
      active={fresh}
      style={[s.highlight, first && s.highlightFirst, last && s.highlightLast]}
    >
      {children}
    </Highlight>
  );
}
