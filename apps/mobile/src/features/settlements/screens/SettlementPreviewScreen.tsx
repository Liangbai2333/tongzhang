import { useEffect, useRef, useState } from 'react';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { uuidSchema, type EndpointOutput } from '@tongzhang/contracts';
import { ledgersApi } from '@/features/ledgers/api';
import { ledgersKeys } from '@/features/ledgers/query-keys';
import { Sheet } from '@/components/Sheet';
import { ApiError } from '@/lib/api-error';
import { useIdempotentWrite } from '@/lib/use-idempotent-write';
import SettlementRecordScreen from './SettlementRecordScreen';
import { Screen, ui } from '@/components/Screen';
import { Button } from '@/components/Button';
import { InlineError, RequestState, requestErrorMessage } from '@/components/Feedback';
import { blocksContent, useOnlineQuery } from '@/lib/use-online-query';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/components/Toast';
import { yuan } from '@/features/ledgers/presentation';
import { MemberAvatar } from '@/features/expenses/components/ExpenseUI';
import { FigmaAsset } from '@/icons/FigmaAsset';
import { Icon } from '@/components/Icon';
import { Touch } from '@/components/Touch';
import { expenseAssets } from '@/icons/expense-assets';
import { colors, iconSize, radius, typeScale } from '@/theme/tokens';
import { settlementsApi } from '../api';
import { settlementsKeys } from '../query-keys';
type Ledger = EndpointOutput<'getLedger'>['data'];
type Settlement = EndpointOutput<'startSettlement'>['data']['batch'];

export default function SettlementPreviewScreen() {
  const { ledgerId } = useLocalSearchParams<{ ledgerId: string }>();
  return <SettlementPage key={ledgerId} ledgerId={ledgerId} />;
}

function SettlementPage({ ledgerId }: { ledgerId: string }) {
  const { user } = useAuth();
  const valid = uuidSchema.safeParse(ledgerId).success;
  const [started, setStarted] = useState<Settlement | null>(null);
  const ledgerQuery = useOnlineQuery(
    ledgersKeys.ledger(user!.id, ledgerId),
    () => ledgersApi.getLedger({ params: { ledgerId }, query: {}, body: undefined }),
    valid,
  );
  const ledger = ledgerQuery.data?.data;
  if (!valid || blocksContent(ledgerQuery) || ledgerQuery.isError || !ledger)
    return (
      <Screen
        title="结算"
        variant="ledger"
        onRefresh={
          valid
            ? () => {
                void ledgerQuery.refetch();
              }
            : undefined
        }
        refreshing={ledgerQuery.isRefetching}
      >
        <RequestState
          loading={valid && blocksContent(ledgerQuery)}
          title={valid ? '暂时无法读取账本' : '账本地址无效'}
          description="请检查网络后重试。"
          error={ledgerQuery.error}
          onRetry={
            valid
              ? () => {
                  void ledgerQuery.refetch();
                }
              : undefined
          }
        />
      </Screen>
    );
  if (started || ledger.status !== 'ACTIVE')
    return <SettlementRecordScreen ledger={ledger} initial={started ?? undefined} />;
  return (
    <Preview
      ledger={ledger}
      ledgerRefreshing={ledgerQuery.isRefetching}
      ledgerFetching={ledgerQuery.isFetching}
      onStarted={setStarted}
      onRefreshLedger={() => {
        void ledgerQuery.refetch();
      }}
    />
  );
}

function Preview({
  ledger,
  ledgerRefreshing,
  ledgerFetching,
  onStarted,
  onRefreshLedger,
}: {
  ledger: Ledger;
  ledgerRefreshing: boolean;
  ledgerFetching: boolean;
  onStarted: (settlement: Settlement) => void;
  onRefreshLedger: () => void;
}) {
  const ledgerId = ledger.id;
  const { user } = useAuth();
  const client = useQueryClient();
  const write = useIdempotentWrite();
  const [confirmation, setConfirmation] = useState<{ expectedVersion: number } | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const checkLock = useRef(false);
  const query = useOnlineQuery([...settlementsKeys.ledger(user!.id, ledgerId), 'preview'], () =>
    settlementsApi.previewSettlement({ params: { ledgerId }, query: {}, body: undefined }),
  );
  const [copying, setCopying] = useState(false);
  const locked = useRef(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loading = blocksContent(query);
  const plan = query.data?.data;
  const ready = !loading && !query.isError && plan;
  const busy = write.busy || checking;
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => busy || write.uncertain,
    );
    return () => subscription.remove();
  }, [busy, write.uncertain]);
  const blocked =
    write.error instanceof ApiError &&
    ['VERSION_CONFLICT', 'LEDGER_FROZEN', 'LEDGER_STATE_INVALID', 'FORBIDDEN'].includes(
      write.error.code,
    );
  const canFreeze = ready && ledger.creatorUserId === user!.id && !blocked;
  const toast = useToast();
  async function freeze() {
    if (!confirmation || !canFreeze || checking) return;
    const result = await write.submit(confirmation, (key) =>
      settlementsApi.startSettlement(
        { params: { ledgerId }, query: {}, body: confirmation },
        { idempotencyKey: key },
      ),
    );
    if (result) {
      void client.invalidateQueries({ queryKey: ['user', user!.id] });
      toast('已发起结算，账本已冻结');
      onStarted(result.data.batch);
    }
  }
  async function checkResult() {
    if (write.busy || checkLock.current) return;
    checkLock.current = true;
    setChecking(true);
    setCheckError(null);
    try {
      const result = await settlementsApi.getSettlement({
        params: { ledgerId },
        query: {},
        body: undefined,
      });
      onStarted(result.data);
    } catch (cause) {
      setCheckError(
        cause instanceof ApiError && cause.code === 'SETTLEMENT_NOT_FOUND'
          ? '还没有查到结算记录，可以重试提交。'
          : requestErrorMessage(cause),
      );
    } finally {
      checkLock.current = false;
      setChecking(false);
    }
  }
  const member = (id: string) => plan?.members.find((m) => m.memberId === id);
  async function copy() {
    if (!ready || locked.current) return;
    locked.current = true;
    setCopying(true);
    setNotice(null);
    setError(null);
    try {
      const text = [
        `同账结算预览 · 版本 ${plan.ledgerVersion}`,
        `账本总支出 ${yuan(plan.expenseTotalCents)}，待转账 ${yuan(plan.transferTotalCents)}，共 ${plan.transferCount} 笔`,
        ...plan.transfers.map(
          (t) =>
            `${member(t.payerMemberId)?.username ?? t.payerMemberId} → ${member(t.payeeMemberId)?.username ?? t.payeeMemberId} ${yuan(t.amountCents)}`,
        ),
        '仅为预览，未冻结账本，未登记任何转账。',
      ].join('\n');
      if (!(await Clipboard.setStringAsync(text))) throw new Error('copy failed');
      setNotice('结算方案已复制');
    } catch {
      setError('复制失败，请稍后重试');
    } finally {
      locked.current = false;
      setCopying(false);
    }
  }
  function reload() {
    write.reset();
    setConfirmation(null);
    setCheckError(null);
    setNotice(null);
    setError(null);
    onRefreshLedger();
    void query.refetch();
  }
  return (
    <>
      <Stack.Screen options={{ gestureEnabled: false }} />
      <Screen
        backDisabled={busy || write.uncertain}
        title="结算预览"
        variant="ledger"
        action={
          ready ? (
            <Touch
              accessibilityLabel="复制完整方案"
              hitSlop={4}
              disabled={busy || copying}
              style={s.iconButton}
              onPress={() => {
                void copy();
              }}
            >
              <Icon name="copy" size={iconSize.control} />
            </Touch>
          ) : undefined
        }
        contentStyle={{ paddingTop: 10, gap: 16 }}
        onRefresh={!busy && !write.uncertain && !confirmation ? reload : undefined}
        refreshing={ledgerRefreshing || query.isRefetching}
        footer={
          ready ? (
            <>
              <InlineError message={error} />
              {notice && (
                <Text accessibilityLiveRegion="polite" style={ui.caption}>
                  {notice}
                </Text>
              )}
              {canFreeze && !confirmation && (
                <Text style={s.footnote}>
                  发起后账本冻结，不能再记账或加入成员；转账在应用外完成。
                </Text>
              )}
              {canFreeze && !confirmation && (
                <Button
                  title="正式发起结算"
                  icon={<FigmaAsset asset={expenseAssets.preview} />}
                  // The plan stays visible while refreshing; confirm only the latest version.
                  disabled={busy || ledgerFetching || query.isFetching}
                  onPress={() => setConfirmation({ expectedVersion: plan.ledgerVersion })}
                />
              )}
              {blocked && (
                <>
                  <InlineError message="账本内容有变化，请刷新后再结算。" />
                  <Button title="刷新预览" onPress={reload} />
                </>
              )}
              {ledger.creatorUserId !== user!.id && (
                <Text style={s.footnote}>只有账本创建者可以发起结算。</Text>
              )}
            </>
          ) : undefined
        }
      >
        {!ready ? (
          <RequestState
            loading={loading}
            title="暂时无法读取结算预览"
            description="请检查网络后重试。"
            error={query.error}
            onRetry={() => {
              void query.refetch();
            }}
          />
        ) : (
          <>
            <MyShare plan={plan} myMemberId={ledger.myMemberId} />
            <View style={s.sectionHeader}>
              <Text style={ui.strong}>转账明细</Text>
              <Text style={ui.caption}>
                {plan.transferCount} 笔 · 共 {yuan(plan.transferTotalCents)}
              </Text>
            </View>
            {plan.transferCount > 0 && (
              <Text style={s.explain}>
                同账已把大家的欠款合并抵消，只需 {plan.transferCount} 笔转账就能全部结清。
              </Text>
            )}
            <View style={s.list}>
              {plan.transfers.length === 0 && (
                <View style={s.empty}>
                  <Text style={ui.heading}>无需转账</Text>
                  <Text style={ui.caption}>大家的收支已经平衡。</Text>
                </View>
              )}
              {[
                ...plan.transfers.filter((t) => involves(t, ledger.myMemberId)),
                ...plan.transfers.filter((t) => !involves(t, ledger.myMemberId)),
              ].map((t, index) => {
                const payer = member(t.payerMemberId);
                const payee = member(t.payeeMemberId);
                const mine = involves(t, ledger.myMemberId);
                const label = (id: string, name: string | undefined) =>
                  id === ledger.myMemberId ? '你' : (name ?? '未知成员');
                const avatar = (id: string, name: string | undefined) => (
                  <MemberAvatar
                    name={name ?? '?'}
                    index={Math.max(
                      0,
                      plan.members.findIndex((m) => m.memberId === id),
                    )}
                    size={32}
                    imageId={ledger.members.find((m) => m.id === id)?.avatarImageId}
                  />
                );
                return (
                  <View key={t.sequence}>
                    {index > 0 && <View style={s.divider} />}
                    <View
                      style={[s.row, mine && s.rowMine]}
                      accessible
                      accessibilityLabel={`${label(t.payerMemberId, payer?.username)}转给${label(t.payeeMemberId, payee?.username)} ${yuan(t.amountCents)}`}
                    >
                      <View style={s.pair}>
                        {avatar(t.payerMemberId, payer?.username)}
                        <View style={[s.second, mine && s.secondMine]}>
                          {avatar(t.payeeMemberId, payee?.username)}
                        </View>
                      </View>
                      <View style={s.rowText}>
                        <Text style={s.rowTitle} numberOfLines={1}>
                          {label(t.payerMemberId, payer?.username)} →{' '}
                          {label(t.payeeMemberId, payee?.username)}
                        </Text>
                        {mine && (
                          <Text style={ui.caption}>
                            {t.payeeMemberId === ledger.myMemberId ? '待你收款' : '待你付款'}
                          </Text>
                        )}
                      </View>
                      <Text style={s.rowAmount}>{yuan(t.amountCents)}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
            <Text style={s.total}>账本总支出 {yuan(plan.expenseTotalCents)}</Text>
          </>
        )}
      </Screen>
      <Sheet
        visible={confirmation !== null}
        title="冻结账单，开始结算？"
        hideClose
        variant="join"
        onClose={() => {
          if (!busy && !write.uncertain) setConfirmation(null);
        }}
      >
        <View style={s.summary}>
          <Text style={ui.strong}>
            {ledger.name} · 总支出 {plan ? yuan(plan.expenseTotalCents) : ''}
          </Text>
          <Text style={ui.caption}>
            需要 {plan?.transferCount} 笔转账，共 {plan ? yuan(plan.transferTotalCents) : ''}
          </Text>
        </View>
        <Text style={[ui.muted, { fontSize: 12, lineHeight: 17 }]}>
          {plan?.transferCount === 0
            ? '无需转账，确认后账本将直接结清，且无法撤销。'
            : '冻结后不能再记账或加入成员，且无法撤销。'}
        </Text>
        <InlineError message={write.error ? requestErrorMessage(write.error) : null} />
        <InlineError message={checkError} />
        {write.uncertain && (
          <Text style={ui.body}>
            网络中断，结果未确认。重试不会重复结算，也可以先查询结算记录。
          </Text>
        )}
        {blocked ? (
          <Button title="刷新预览" onPress={reload} />
        ) : (
          <Button
            compact
            title={write.uncertain ? '重试' : '确认冻结并结算'}
            loading={write.busy}
            disabled={checking}
            onPress={() => {
              void freeze();
            }}
          />
        )}
        {write.uncertain && (
          <Button
            title="查询结算记录"
            variant="secondary"
            loading={checking}
            disabled={write.busy}
            onPress={() => {
              void checkResult();
            }}
          />
        )}
        <Button
          title="返回检查"
          variant="outlined"
          compact
          disabled={busy || write.uncertain}
          onPress={() => setConfirmation(null)}
        />
      </Sheet>
    </>
  );
}
type Plan = EndpointOutput<'previewSettlement'>['data'];
const involves = (t: Plan['transfers'][number], memberId: string) =>
  t.payerMemberId === memberId || t.payeeMemberId === memberId;

/** The one number each member opens this page for: what they pay or get back. */
function MyShare({ plan, myMemberId }: { plan: Plan; myMemberId: string }) {
  const name = (id: string) => plan.members.find((m) => m.memberId === id)?.username ?? '未知成员';
  const outgoing = plan.transfers.filter((t) => t.payerMemberId === myMemberId);
  const incoming = plan.transfers.filter((t) => t.payeeMemberId === myMemberId);
  const sum = (list: typeof plan.transfers) =>
    list.reduce((total, t) => total + BigInt(t.amountCents), 0n).toString();
  const [title, amount, color, detail] =
    outgoing.length > 0
      ? [
          '你需要转出',
          sum(outgoing),
          colors.danger,
          `转给 ${outgoing.map((t) => name(t.payeeMemberId)).join('、')}`,
        ]
      : incoming.length > 0
        ? [
            '你将收到',
            sum(incoming),
            colors.success,
            `来自 ${incoming.map((t) => name(t.payerMemberId)).join('、')}`,
          ]
        : ['你不用收付款', '0', colors.text, '你的收支已经平衡'];
  return (
    <View style={s.hero}>
      <Text style={ui.caption}>{title}</Text>
      <Text style={[s.heroAmount, { color }]}>{yuan(amount)}</Text>
      <Text style={ui.muted}>{detail}</Text>
    </View>
  );
}
const s = StyleSheet.create({
  summary: { backgroundColor: colors.background, borderRadius: 12, padding: 16, gap: 10 },
  hero: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: 16, gap: 4 },
  heroAmount: { ...typeScale.hero, fontWeight: '700', fontVariant: ['tabular-nums'] },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  list: { backgroundColor: colors.surface, borderRadius: radius.xl, overflow: 'hidden' },
  empty: { padding: 16, gap: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 64,
    paddingHorizontal: 16,
  },
  rowMine: { backgroundColor: colors.primarySoft },
  pair: { flexDirection: 'row', alignItems: 'center' },
  second: {
    marginLeft: -10,
    padding: 2,
    borderRadius: 18,
    backgroundColor: colors.surface,
  },
  secondMine: { backgroundColor: colors.primarySoft },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { ...typeScale.body, fontWeight: '600', color: colors.text },
  rowAmount: {
    ...typeScale.heading,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 16 },
  explain: { ...typeScale.caption, color: colors.muted, marginTop: -6 },
  total: { ...typeScale.caption, color: colors.muted, textAlign: 'center' },
  footnote: { ...typeScale.caption, color: colors.muted, textAlign: 'center' },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
});
