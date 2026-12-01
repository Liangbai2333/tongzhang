import { ArchiveLedgerSheet } from '../components/ArchiveLedgerSheet';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { uuidSchema } from '@tongzhang/contracts';
import { Screen, ui } from '@/components/Screen';
import { ValueText } from '@/components/Transitions';
import { Button } from '@/components/Button';
import { Touch } from '@/components/Touch';
import { FigmaAsset } from '@/icons/FigmaAsset';
import { ledgerAssets } from '@/icons/ledger-assets';
import { colors, coverColors, iconSize, radius, typeScale } from '@/theme/tokens';
import { Icon } from '@/components/Icon';
import { ExpenseList } from '@/features/expenses/components/ExpenseList';
import { expenseAssets } from '@/icons/expense-assets';
import { LedgerMembersSheet } from '../components/LedgerMembersSheet';
import { AiExpenseEntry } from '@/features/expenses/components/AiExpenseEntry';
import { RequestState } from '@/components/Feedback';
import { useAuth } from '@/providers/AuthProvider';
import { blocksContent, useOnlineQuery } from '@/lib/use-online-query';
import { ledgersApi } from '../api';
import { ledgersKeys } from '../query-keys';
import { EmptyLedger } from '../components/EmptyLedger';
import { LedgerCover } from '../components/LedgerCover';
import { RecapShareButton, useLedgerRecap } from '../components/LedgerRecapCard';
import { netAmount, netColor, netLabel, statusLabels, yuan, yuanText } from '../presentation';

export default function LedgerDetailScreen() {
  const { ledgerId } = useLocalSearchParams<{ ledgerId: string }>();
  return <LedgerPage key={ledgerId} ledgerId={ledgerId} />;
}

function LedgerPage({ ledgerId }: { ledgerId: string }) {
  const { user } = useAuth();
  const valid = uuidSchema.safeParse(ledgerId).success;
  const query = useOnlineQuery(
    ledgersKeys.ledger(user!.id, ledgerId),
    () => ledgersApi.getLedger({ params: { ledgerId }, query: {}, body: undefined }),
    valid,
  );
  const [archiving, setArchiving] = useState(false);
  const [members, setMembers] = useState(false);
  const [aiEntry, setAiEntry] = useState(false);
  // Pull-to-refresh rereads the ledger and its expense list together.
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [expensesRefreshing, setExpensesRefreshing] = useState(false);
  const ledger = query.data?.data;
  // Keep the page (and the expense list's filter) mounted during a pull-to-refresh.
  const loading = valid && blocksContent(query);
  const ready = valid && !loading && !query.isError && ledger;
  const empty = ready && ledger.status === 'ACTIVE' && ledger.expenseTotalCents === '0';
  const settled = ready && ledger.status === 'SETTLED';
  const recap = useLedgerRecap(ledger, Boolean(ready) && !empty);
  const invite = () =>
    router.push({ pathname: '/ledgers/[ledgerId]/invitation', params: { ledgerId } });
  return (
    <Screen
      backDisabled={archiving}
      title={ready ? ledger.name : '账本详情'}
      variant="ledger"
      contentStyle={{ paddingTop: 16 }}
      onRefresh={
        valid && !archiving
          ? () => {
              setMembers(false);
              setRefreshSignal((n) => n + 1);
              void query.refetch();
            }
          : undefined
      }
      refreshing={query.isRefetching || (Boolean(ready && !empty) && expensesRefreshing)}
      action={
        ready ? (
          <Touch
            accessibilityLabel={`查看成员 · ${ledger.memberCount} / 12`}
            style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
            onPress={() => setMembers(true)}
          >
            <View
              style={{
                width: 42,
                height: 42,
                borderRadius: 21,
                backgroundColor: colors.surface,
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0px 2px 8px rgba(0,0,0,0.06)',
              }}
            >
              <FigmaAsset asset={ledgerAssets.more} />
            </View>
          </Touch>
        ) : undefined
      }
      footer={
        ready && ledger.status === 'ACTIVE' ? (
          <View style={styles.entry}>
            <Button
              style={ui.grow}
              title={empty ? 'AI 记第一笔' : 'AI 记一笔'}
              icon={<Icon name="sparkle" size={iconSize.control} />}
              onPress={() => setAiEntry(true)}
            />
            <Button
              title="手动"
              variant="secondary"
              icon={<Icon name="pencil" size={iconSize.control} />}
              onPress={() =>
                router.push({
                  pathname: '/ledgers/[ledgerId]/expenses/create',
                  params: { ledgerId },
                })
              }
            />
          </View>
        ) : undefined
      }
    >
      <Stack.Screen options={{ gestureEnabled: !archiving }} />
      {!ready ? (
        <RequestState
          loading={loading}
          title={valid ? '暂时无法读取账本' : '账本地址无效'}
          description="请核对账本地址或返回列表。"
          error={query.error}
          onRetry={
            valid
              ? () => {
                  void query.refetch();
                }
              : undefined
          }
        >
          <Button
            title="返回账本列表"
            variant="secondary"
            onPress={() => router.dismissTo('/ledgers')}
          />
        </RequestState>
      ) : (
        <>
          {ledger.status !== 'ACTIVE' && (
            <View style={styles.readonly}>
              <Text style={ui.caption}>
                {ledger.archivedAt
                  ? '已归档，仅供查看'
                  : ledger.status === 'SETTLING'
                    ? '消费已冻结，不能再记账'
                    : '账本已结清，仅供查看'}
              </Text>
              {ledger.status === 'SETTLED' && !ledger.archivedAt && (
                <Button
                  compact
                  title="归档"
                  variant="secondary"
                  style={styles.archive}
                  onPress={() => setArchiving(true)}
                />
              )}
            </View>
          )}
          {empty ? (
            <EmptyLedger
              ledger={ledger}
              onInvite={ledger.creatorUserId === user!.id ? invite : undefined}
            />
          ) : (
            <View
              style={[
                styles.hero,
                {
                  backgroundColor: ledger.coverImageId
                    ? colors.surface
                    : coverColors[ledger.coverKey ?? 'plain'],
                },
              ]}
            >
              <View style={ui.between}>
                <Touch
                  accessibilityLabel="打开账本成员"
                  style={styles.membersPill}
                  onPress={() => setMembers(true)}
                >
                  <View style={styles.pillRow}>
                    <FigmaAsset asset={expenseAssets.members} />
                    <Text style={styles.pillText}>{ledger.memberCount} 位成员</Text>
                    <FigmaAsset asset={expenseAssets.memberChevron} />
                  </View>
                </Touch>
                <View style={styles.heroActions}>
                  {/* A plain label, not a pill, so it never reads as a second button. */}
                  <View style={styles.status}>
                    <View
                      style={[styles.statusDot, { backgroundColor: statusDot[ledger.status] }]}
                    />
                    <Text style={styles.statusText}>{statusLabels[ledger.status]}</Text>
                  </View>
                  {recap && <RecapShareButton compact ledger={ledger} recap={recap} />}
                </View>
              </View>
              <View style={styles.netRow}>
                {settled ? (
                  // Once settled there is nothing left to pay; lead with what the trip cost.
                  <View style={styles.net}>
                    <Text style={ui.caption}>一共花了</Text>
                    <ValueText style={ui.amount} value={yuan(ledger.expenseTotalCents)} />
                    {recap && (
                      <Text style={ui.caption}>
                        {recap.expenseCount} 笔 · {recap.days} 天
                      </Text>
                    )}
                  </View>
                ) : (
                  <View style={styles.net}>
                    <Text style={ui.caption}>{netLabel(ledger.myRemainingNetCents)}</Text>
                    <ValueText
                      style={[
                        ui.amount,
                        BigInt(ledger.myRemainingNetCents) !== 0n && {
                          color: netColor(ledger.myRemainingNetCents),
                        },
                      ]}
                      value={netAmount(ledger.myRemainingNetCents)}
                    />
                  </View>
                )}
                <LedgerCover coverKey={ledger.coverKey} imageId={ledger.coverImageId} size={68} />
              </View>
              <View style={styles.stats}>
                {(
                  [
                    settled
                      ? ['人均', recap ? yuanText(recap.perPersonCents) : '—']
                      : ['总支出', yuan(ledger.expenseTotalCents)],
                    ['我垫付', yuan(ledger.myPaidCents)],
                    ['我应摊', yuan(ledger.mySharedCents)],
                  ] as const
                ).map(([label, value]) => (
                  <View key={label} style={ui.grow}>
                    <Text style={ui.caption}>{label}</Text>
                    <ValueText style={styles.statValue} value={value} />
                  </View>
                ))}
              </View>
            </View>
          )}
          {!empty && (
            <View style={styles.actions}>
              <Button
                compact
                labelStyle={{ fontSize: 15 }}
                style={ui.grow}
                title="余额明细"
                variant="secondary"
                icon={<FigmaAsset asset={expenseAssets.balance} />}
                onPress={() =>
                  router.push({ pathname: '/ledgers/[ledgerId]/balances', params: { ledgerId } })
                }
              />
              <Button
                compact
                labelStyle={{ fontSize: 15 }}
                style={ui.grow}
                title="支出统计"
                variant="secondary"
                icon={<Icon name="chart" size={iconSize.inline} />}
                onPress={() =>
                  router.push({ pathname: '/ledgers/[ledgerId]/statistics', params: { ledgerId } })
                }
              />
              <Button
                compact
                labelStyle={{ fontSize: 15 }}
                style={ui.grow}
                title={ledger.status === 'ACTIVE' ? '结算' : '结算记录'}
                variant="secondary"
                icon={<FigmaAsset asset={expenseAssets.settle} />}
                onPress={() =>
                  router.push({
                    pathname:
                      ledger.status === 'ACTIVE'
                        ? '/ledgers/[ledgerId]/settlement-preview'
                        : '/ledgers/[ledgerId]/settlement',
                    params: { ledgerId },
                  })
                }
              />
            </View>
          )}
          {!empty && (
            <ExpenseList
              ledger={ledger}
              userId={user!.id}
              refreshSignal={refreshSignal}
              onRefreshingChange={setExpensesRefreshing}
            />
          )}
          {ledger.status === 'ACTIVE' && (
            <AiExpenseEntry
              ledger={ledger}
              visible={aiEntry}
              onClose={() => setAiEntry(false)}
              onRefreshLedger={() => {
                void query.refetch();
              }}
            />
          )}
          <LedgerMembersSheet
            visible={members}
            ledger={ledger}
            userId={user!.id}
            onClose={() => setMembers(false)}
            onInvite={invite}
            refreshing={query.isFetching}
            onRefresh={() => {
              void query.refetch();
            }}
          />
        </>
      )}
      {archiving && ledger && (
        <ArchiveLedgerSheet
          ledger={ledger}
          userId={user!.id}
          onCancel={() => setArchiving(false)}
        />
      )}
    </Screen>
  );
}
const statusDot = {
  ACTIVE: colors.success,
  SETTLING: colors.warning,
  SETTLED: colors.muted,
} as const;

const styles = StyleSheet.create({
  readonly: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  archive: { marginLeft: 'auto', minHeight: 36 },
  hero: { borderRadius: radius.xl, padding: 16, gap: 16 },
  pillRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  membersPill: {
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { ...typeScale.caption, fontWeight: '600', color: colors.text },
  pillText: { ...typeScale.body, color: colors.text },
  netRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  net: { flex: 1, gap: 2, paddingHorizontal: 4 },
  stats: {
    flexDirection: 'row',
    gap: 10,
    padding: 16,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  statValue: {
    ...typeScale.body,
    fontWeight: '600',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  actions: { flexDirection: 'row', gap: 10 },
  heroActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  entry: { flexDirection: 'row', gap: 10 },
});
