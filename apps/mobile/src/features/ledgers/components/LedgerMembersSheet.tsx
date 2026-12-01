import { MemberAvatar } from '@/features/expenses/components/ExpenseUI';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import type { EndpointOutput } from '@tongzhang/contracts';
import { Sheet } from '@/components/Sheet';
import { Button } from '@/components/Button';
import { Touch } from '@/components/Touch';
import { colors, iconSize, radius, typeScale } from '@/theme/tokens';
import { Icon } from '@/components/Icon';

type Ledger = EndpointOutput<'getLedger'>['data'];
/** Who is in the ledger, plus the way to invite more. Invitation codes are managed on the invite page. */
export function LedgerMembersSheet({
  visible,
  ledger,
  userId,
  onClose,
  onRefresh,
  refreshing = false,
  onInvite,
}: {
  visible: boolean;
  ledger: Ledger;
  userId: string;
  onClose: () => void;
  /** Rereads the ledger in place; the sheet stays open and shows the new members. */
  onRefresh: () => void;
  refreshing?: boolean;
  onInvite: () => void;
}) {
  const canManage = ledger.creatorUserId === userId && ledger.status === 'ACTIVE';
  return (
    <Sheet
      visible={visible}
      variant="members"
      title={`账本成员 · ${ledger.memberCount} / 12`}
      onClose={onClose}
      headerAction={
        <Touch
          accessibilityLabel="刷新成员"
          accessibilityState={{ busy: refreshing }}
          hitSlop={6}
          disabled={refreshing}
          style={styles.refresh}
          onPress={onRefresh}
        >
          {refreshing ? (
            <ActivityIndicator size="small" color={colors.muted} />
          ) : (
            <Icon name="refresh" size={iconSize.inline} color={colors.muted} />
          )}
        </Touch>
      }
    >
      <View style={styles.list}>
        {ledger.members.map((member, index) => (
          <View key={member.id}>
            {index > 0 && <View style={styles.divider} />}
            <View style={styles.row}>
              <MemberAvatar
                name={member.username}
                index={index}
                size={36}
                imageId={member.avatarImageId}
              />
              <Text style={styles.name} numberOfLines={1}>
                {member.username}
                {member.userId === userId ? '（我）' : ''}
              </Text>
              {member.role === 'CREATOR' && <Text style={styles.creator}>创建者</Text>}
            </View>
          </View>
        ))}
      </View>
      {canManage && (
        <>
          <Button
            compact
            title="邀请成员"
            icon={<Icon name="plus" size={iconSize.control} />}
            onPress={() => {
              onClose();
              onInvite();
            }}
          />
          <Text style={styles.hint}>还可以邀请 {12 - ledger.memberCount} 人</Text>
        </>
      )}
    </Sheet>
  );
}
const styles = StyleSheet.create({
  list: { backgroundColor: colors.background, borderRadius: radius.lg, overflow: 'hidden' },
  row: {
    minHeight: 56,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 62 },
  name: { ...typeScale.body, flex: 1, color: colors.text },
  creator: {
    ...typeScale.caption,
    fontWeight: '600',
    color: colors.warning,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  refresh: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  hint: { ...typeScale.caption, color: colors.muted, textAlign: 'center', marginTop: -6 },
});
