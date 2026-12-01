import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import type { EndpointOutput } from '@tongzhang/contracts';
import { Touch } from '@/components/Touch';
import { Icon, type IconName } from '@/components/Icon';
import { colors, iconSize, radius, typeScale } from '@/theme/tokens';

type Summary = EndpointOutput<'listLedgers'>['data'][number];

/** Only a UI preference ("I closed the card"), never business data. */
const dismissKey = (userId: string) => `getting-started-dismissed.${userId}`;

export type Step = { key: string; icon: IconName; title: string; hint: string; done: boolean };

/** Progress comes straight from the ledgers already on screen; nothing is stored about it. */
export function gettingStartedSteps(ledgers: readonly Summary[]): Step[] {
  return [
    {
      key: 'ledger',
      icon: 'ledger',
      title: '建一个账本',
      hint: '为一次出游或日常开销建账',
      done: ledgers.length > 0,
    },
    {
      key: 'invite',
      icon: 'users',
      title: '邀请朋友加入',
      hint: '发邀请码或二维码给同行的人',
      done: ledgers.some((l) => l.memberCount > 1),
    },
    {
      key: 'expense',
      icon: 'sparkle',
      title: '用 AI 记第一笔',
      hint: '说一句话，AI 帮你填好',
      done: ledgers.some((l) => l.expenseTotalCents !== '0'),
    },
  ];
}

/** A three-step checklist for new users; disappears once every step is done or it is closed. */
export function GettingStarted({
  userId,
  ledgers,
}: {
  userId: string;
  ledgers: readonly Summary[];
}) {
  const [dismissed, setDismissed] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    SecureStore.getItemAsync(dismissKey(userId))
      .then((value) => live && setDismissed(value === '1'))
      .catch(() => live && setDismissed(false));
    return () => {
      live = false;
    };
  }, [userId]);
  const steps = gettingStartedSteps(ledgers);
  const doneCount = steps.filter((s) => s.done).length;
  if (dismissed !== false || doneCount === steps.length) return null;
  const target = ledgers.find((l) => l.status === 'ACTIVE') ?? ledgers[0];
  const go = (key: string) => {
    if (key === 'ledger' || !target) router.push('/ledgers/create');
    else if (key === 'invite')
      router.push({ pathname: '/ledgers/[ledgerId]/invitation', params: { ledgerId: target.id } });
    else router.push({ pathname: '/ledgers/[ledgerId]', params: { ledgerId: target.id } });
  };
  const next = steps.find((s) => !s.done)!;
  return (
    <View style={s.card}>
      <View style={s.header}>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>上手同账</Text>
          <Text style={s.caption}>
            已完成 {doneCount} / {steps.length}
          </Text>
        </View>
        <Touch
          accessibilityLabel="关闭上手指引"
          hitSlop={8}
          style={s.close}
          onPress={() => {
            setDismissed(true);
            SecureStore.setItemAsync(dismissKey(userId), '1').catch(() => {});
          }}
        >
          <Icon name="close" size={iconSize.inline} color={colors.muted} />
        </Touch>
      </View>
      <View style={s.track}>
        <View style={[s.fill, { width: `${(doneCount / steps.length) * 100}%` }]} />
      </View>
      {steps.map((step) => {
        const current = step.key === next.key;
        return (
          <Touch
            key={step.key}
            accessibilityLabel={`${step.title}${step.done ? '，已完成' : ''}`}
            accessibilityState={{ disabled: step.done }}
            disabled={step.done}
            style={[s.row, current && s.rowCurrent]}
            onPress={() => go(step.key)}
          >
            <View style={[s.tile, step.done && s.tileDone, current && s.tileCurrent]}>
              <Icon
                name={step.done ? 'check' : step.icon}
                size={iconSize.inline}
                color={step.done ? colors.surface : colors.text}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.stepTitle, step.done && s.stepDone]}>{step.title}</Text>
              {!step.done && <Text style={s.caption}>{step.hint}</Text>}
            </View>
            {!step.done && <Icon name="chevronRight" size={iconSize.inline} color={colors.muted} />}
          </Touch>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: 16, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'flex-start' },
  title: { ...typeScale.heading, fontWeight: '700', color: colors.text },
  caption: { ...typeScale.caption, color: colors.muted },
  close: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  track: { height: 4, borderRadius: 2, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: colors.primary },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 10,
    borderRadius: radius.md,
  },
  rowCurrent: { backgroundColor: colors.primarySoft },
  tile: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  tileCurrent: { backgroundColor: colors.primary },
  tileDone: { backgroundColor: colors.success },
  stepTitle: { ...typeScale.body, fontWeight: '600', color: colors.text },
  stepDone: { color: colors.muted, fontWeight: '400', textDecorationLine: 'line-through' },
});
