import { StyleSheet, Text, View } from 'react-native';
import { ui } from '@/components/Screen';
import { Touch } from '@/components/Touch';
import { Icon } from '@/components/Icon';
import { colors, coverColors, iconSize, radius, typeScale } from '@/theme/tokens';
import type { EndpointOutput } from '@tongzhang/contracts';
import { LedgerCover } from './LedgerCover';

/** A ledger with no expenses yet: the same cover header as a busy ledger, plus the next step. */
export function EmptyLedger({
  ledger,
  onInvite,
}: {
  ledger: EndpointOutput<'getLedger'>['data'];
  onInvite?: () => void;
}) {
  return (
    <>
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
        <View style={styles.heroRow}>
          <View style={ui.grow}>
            <Text style={styles.title} accessibilityLabel="你们的故事，从第一笔开始。">
              你们的故事，{'\n'}从第一笔开始。
            </Text>
            <Text style={ui.caption}>{ledger.memberCount} 人 · 还没有消费</Text>
          </View>
          <LedgerCover coverKey={ledger.coverKey} imageId={ledger.coverImageId} size={68} />
        </View>
        <Text style={styles.hint}>说一句话，AI 会帮你把这笔账填好。</Text>
      </View>
      {onInvite && (
        <Touch accessibilityLabel="邀请成员一起记账" style={styles.invite} onPress={onInvite}>
          <Icon name="users" size={iconSize.control} />
          <View style={ui.grow}>
            <Text style={ui.body}>邀请成员一起记账</Text>
            <Text style={ui.caption}>现在 {ledger.memberCount} 人，最多 12 人</Text>
          </View>
          <Icon name="chevronRight" size={iconSize.control} color={colors.muted} />
        </Touch>
      )}
    </>
  );
}
const styles = StyleSheet.create({
  hero: { borderRadius: radius.xl, padding: 16, gap: 16 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  title: { ...typeScale.heading, fontWeight: '700', color: colors.text, marginBottom: 4 },
  hint: {
    ...typeScale.body,
    color: colors.text,
    padding: 16,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  invite: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 64,
    paddingHorizontal: 16,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
});
