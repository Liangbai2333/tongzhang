import { StyleSheet, Text, View } from 'react-native';
import type { EndpointOutput } from '@tongzhang/contracts';
import { ui } from '@/components/Screen';
import { colors, radius, typeScale } from '@/theme/tokens';
import { yuan } from '@/features/ledgers/presentation';
import { MemberAvatar } from '@/features/expenses/components/ExpenseUI';

type Transfer = EndpointOutput<'getSettlement'>['data']['transfers'][number];
type Member = EndpointOutput<'getLedger'>['data']['members'][number];

/** `12月1日 05:26` in local time, for registration stamps. */
export function formatRegisteredAt(iso: string) {
  const at = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${at.getMonth() + 1}月${at.getDate()}日 ${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

/** Settled transfers as one compact list; the viewer's own transfers come first, tinted. */
export function SettledTransferList({
  transfers,
  members,
  myMemberId,
  name,
}: {
  transfers: readonly Transfer[];
  members: readonly Member[];
  myMemberId: string;
  name: (id: string) => string;
}) {
  const mine = (t: Transfer) => t.payerMemberId === myMemberId || t.payeeMemberId === myMemberId;
  const label = (id: string) => (id === myMemberId ? '你' : name(id));
  const avatar = (id: string) => {
    const index = Math.max(
      0,
      members.findIndex((m) => m.id === id),
    );
    return (
      <MemberAvatar
        name={name(id)}
        index={index}
        size={32}
        imageId={members[index]?.id === id ? members[index]!.avatarImageId : null}
      />
    );
  };
  const ordered = [...transfers.filter(mine), ...transfers.filter((t) => !mine(t))];
  return (
    <View style={s.list}>
      {ordered.map((t, index) => (
        <View key={t.id}>
          {index > 0 && <View style={s.divider} />}
          <View style={[s.row, mine(t) && s.rowMine]}>
            <View style={s.pair}>
              {avatar(t.payerMemberId)}
              <View style={[s.second, mine(t) && s.secondMine]}>{avatar(t.payeeMemberId)}</View>
            </View>
            <View style={ui.grow}>
              <Text style={s.title} numberOfLines={1}>
                <Text accessibilityLabel={`付款人：${name(t.payerMemberId)}`}>
                  {label(t.payerMemberId)}
                </Text>
                {' → '}
                <Text accessibilityLabel={`收款人：${name(t.payeeMemberId)}`}>
                  {label(t.payeeMemberId)}
                </Text>
              </Text>
              <Text style={ui.caption} numberOfLines={1}>
                {t.registeredAt
                  ? `已登记 · ${formatRegisteredAt(t.registeredAt)}${
                      t.registeredByMemberId ? ` · ${label(t.registeredByMemberId)}` : ''
                    }`
                  : '已结清'}
              </Text>
              {t.registrationNote && (
                <Text style={ui.caption} numberOfLines={2}>
                  备注：{t.registrationNote}
                </Text>
              )}
            </View>
            <Text style={s.amount}>{yuan(t.amountCents)}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}
const s = StyleSheet.create({
  list: { backgroundColor: colors.surface, borderRadius: radius.xl, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  rowMine: { backgroundColor: colors.primarySoft },
  pair: { flexDirection: 'row', alignItems: 'center' },
  second: { marginLeft: -10, padding: 2, borderRadius: 18, backgroundColor: colors.surface },
  secondMine: { backgroundColor: colors.primarySoft },
  title: { ...typeScale.body, fontWeight: '600', color: colors.text },
  amount: {
    ...typeScale.heading,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 16 },
});
