import { ArchiveLedgerSheet } from '../components/ArchiveLedgerSheet';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { uuidSchema } from '@tongzhang/contracts';
import { Screen, ui } from '@/components/Screen';
import { Button } from '@/components/Button';
import { Touch } from '@/components/Touch';
import { FigmaAsset } from '@/icons/FigmaAsset';
import { ledgerAssets } from '@/icons/ledger-assets';
import { colors, coverColors, radius, typeScale } from '@/theme/tokens';
import Svg, { Path } from 'react-native-svg';
import { ExpenseList } from '@/features/expenses/components/ExpenseList';
import { expenseAssets } from '@/icons/expense-assets';
import { LedgerMembersSheet } from '../components/LedgerMembersSheet';
import { RequestState } from '@/components/Feedback';
import { useAuth } from '@/providers/AuthProvider';
import { blocksContent, useOnlineQuery } from '@/lib/use-online-query';
import { ledgersApi } from '../api';
import { ledgersKeys } from '../query-keys';
import { EmptyLedger } from '../components/EmptyLedger';
import { netAmount, netColor, netLabel, statusLabels, yuan } from '../presentation';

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
  // Pull-to-refresh rereads the ledger and its expense list together.
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [expensesRefreshing, setExpensesRefreshing] = useState(false);
  const ledger = query.data?.data;
  // Keep the page (and the expense list's filter) mounted during a pull-to-refresh.
  const loading = valid && blocksContent(query);
  const ready = valid && !loading && !query.isError && ledger;
  const empty = ready && ledger.status === 'ACTIVE' && ledger.expenseTotalCents === '0';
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
                width: 36,
                height: 36,
                borderRadius: 18,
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
          <Button
            title={empty ? '记第一笔' : '记一笔'}
            icon={<FigmaAsset asset={ledgerAssets.entryAdd} />}
            onPress={() =>
              router.push({ pathname: '/ledgers/[ledgerId]/expenses/create', params: { ledgerId } })
            }
          />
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
              totalCents={ledger.expenseTotalCents}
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
                <View style={styles.statusChip}>
                  <Text style={styles.pillText}>{statusLabels[ledger.status]}</Text>
                </View>
              </View>
              <View style={styles.net}>
                <Text style={ui.caption}>
                  {BigInt(ledger.myRemainingNetCents) === 0n
                    ? '我的账目'
                    : netLabel(ledger.myRemainingNetCents)}
                </Text>
                <Text
                  style={[
                    ui.amount,
                    BigInt(ledger.myRemainingNetCents) !== 0n && {
                      color: netColor(ledger.myRemainingNetCents),
                    },
                  ]}
                >
                  {netAmount(ledger.myRemainingNetCents)}
                </Text>
              </View>
              <View style={styles.stats}>
                {(
                  [
                    ['总支出', ledger.expenseTotalCents],
                    ['我付了', ledger.myPaidCents],
                    ['我应摊', ledger.mySharedCents],
                  ] as const
                ).map(([label, cents]) => (
                  <View key={label} style={ui.grow}>
                    <Text style={ui.caption}>{label}</Text>
                    <Text style={styles.statValue}>{yuan(cents)}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
          <View style={styles.actions}>
            <Button
              compact
              labelStyle={{ fontSize: 14 }}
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
              labelStyle={{ fontSize: 14 }}
              style={ui.grow}
              title="支出统计"
              variant="secondary"
              icon={<StatsGlyph />}
              onPress={() =>
                router.push({ pathname: '/ledgers/[ledgerId]/statistics', params: { ledgerId } })
              }
            />
            <Button
              compact
              labelStyle={{ fontSize: 14 }}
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
          {!empty && (
            <ExpenseList
              ledger={ledger}
              userId={user!.id}
              refreshSignal={refreshSignal}
              onRefreshingChange={setExpensesRefreshing}
            />
          )}
          <LedgerMembersSheet
            visible={members}
            ledger={ledger}
            userId={user!.id}
            onClose={() => setMembers(false)}
            onInvite={invite}
            onRefresh={() => {
              setMembers(false);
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
const styles = StyleSheet.create({
  readonly: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  statusChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  pillText: { ...typeScale.subhead, color: colors.text },
  net: { gap: 2, paddingHorizontal: 4 },
  stats: {
    flexDirection: 'row',
    gap: 12,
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
  actions: { flexDirection: 'row', gap: 8 },
});
/** Bar-chart glyph matching the 16px Figma action icons. */
function StatsGlyph() {
  return (
    <Svg width={16} height={16} viewBox="0 0 16 16">
      <Path
        d="M2.5 13.5h11M4.5 11V8M8 11V4.5M11.5 11V6.5"
        stroke={colors.text}
        strokeWidth={1.5}
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}
