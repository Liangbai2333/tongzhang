import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { updateProfileBodySchema } from '@tongzhang/contracts';
import { Screen, ui } from '@/components/Screen';
import { Button } from '@/components/Button';
import { Sheet } from '@/components/Sheet';
import { Touch } from '@/components/Touch';
import { Icon } from '@/components/Icon';
import { InlineError, requestErrorMessage } from '@/components/Feedback';
import { useOnlineQuery } from '@/lib/use-online-query';
import { FigmaAsset } from '@/icons/FigmaAsset';
import { profileAssets } from '@/icons/profile-assets';
import { useAuth } from '@/providers/AuthProvider';
import { ledgersApi, ledgersKeys } from '@/features/ledgers';
import { colors, iconSize, radius, typeScale } from '@/theme/tokens';
import { profileApi } from '../api';
import { MemberAvatar } from '@/features/expenses/components/ExpenseUI';
import { imagesApi } from '@/features/images/api';
import { removeReceiptFile, selectReceipt } from '@/features/images/receipt-files';
import { DocumentBody } from '../components/DocumentSheet';
import { NotificationsSheet } from '../components/NotificationsSheet';
import { MenuGroup, SettingRow } from '../components/ProfileMenu';
import { readingDocuments } from '../documents';
import type { ProfilePanel } from '../model';

const countLimit = 50;

/** First page of the current or archived list; a further cursor is shown as "50+", never guessed. */
function useLedgerCount(userId: string | undefined, archived: boolean) {
  const query = useOnlineQuery(
    [...ledgersKeys.root(userId ?? ''), 'count', archived],
    () =>
      ledgersApi.listLedgers({
        params: {},
        query: { archived: archived ? 'true' : 'false', limit: countLimit },
        body: undefined,
      }),
    userId !== undefined,
  );
  const count = query.data
    ? `${query.data.data.length}${query.data.page.nextCursor ? '+' : ''}`
    : undefined;
  return { query, count, failed: query.isError };
}

const panelTitles: Record<
  Exclude<ProfilePanel['kind'], 'closed' | 'document' | 'notifications'>,
  string
> = {
  account: '账户信息',
  settings: '设置',
  'logout-confirm': '退出登录？',
};

export default function AccountScreen() {
  const { user, operation, logout, syncUser } = useAuth();
  const client = useQueryClient();
  const [panel, setPanel] = useState<ProfilePanel>({ kind: 'closed' });
  const [usernameDraft, setUsernameDraft] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSaved, setProfileSaved] = useState(false);
  const [prefSaving, setPrefSaving] = useState(false);
  const [prefError, setPrefError] = useState<string | null>(null);
  const profileLocked = useRef(false);
  const [avatarSaving, setAvatarSaving] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const nameInput = useRef<TextInput>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const prefLocked = useRef(false);
  const current = useLedgerCount(user?.id, false);
  const history = useLedgerCount(user?.id, true);
  const busy = operation !== null || profileSaving || prefSaving || avatarSaving;
  if (!user) return null;
  const close = () => {
    if (!busy) {
      setProfileError(null);
      setProfileSaved(false);
      setPrefError(null);
      setPanel({ kind: 'closed' });
    }
  };
  const openAccount = () => {
    setUsernameDraft(user.username);
    setProfileError(null);
    setProfileSaved(false);
    setPanel({ kind: 'account' });
  };
  const openSettings = () => {
    setPrefError(null);
    setPanel({ kind: 'settings' });
  };

  async function saveUsername() {
    if (!user || profileLocked.current || busy) return;
    setProfileError(null);
    setProfileSaved(false);
    const trimmed = usernameDraft.trim();
    const codePoints = Array.from(trimmed).length;
    const parsed = updateProfileBodySchema.safeParse({ username: trimmed });
    if (!parsed.success || codePoints < 2 || trimmed.includes('\0')) {
      setProfileError('用户名长度需为 2～30 个字符');
      return;
    }
    profileLocked.current = true;
    setProfileSaving(true);
    try {
      const result = await profileApi.updateProfile({
        params: {},
        query: {},
        body: parsed.data,
      });
      syncUser(result.data);
      setUsernameDraft(result.data.username);
      setProfileSaved(true);
      void client.invalidateQueries({ queryKey: ['user', user.id] });
    } catch (cause) {
      setProfileError(requestErrorMessage(cause));
    } finally {
      profileLocked.current = false;
      setProfileSaving(false);
    }
  }

  /** Pick from the album, upload as AVATAR, then bind it (A36); `null` removes the photo. */
  async function changeAvatar(remove: boolean) {
    if (!user || profileLocked.current || busy) return;
    setAvatarError(null);
    profileLocked.current = true;
    setAvatarSaving(true);
    let picked: { uri: string } | null = null;
    try {
      let imageId: string | null = null;
      if (!remove) {
        picked = await selectReceipt(false);
        if (!picked) return;
        imageId = (
          await imagesApi.upload(
            { kind: 'AVATAR' },
            { uri: picked.uri, name: 'avatar.jpg', type: 'image/jpeg' },
          )
        ).data.imageId;
      }
      const result = await profileApi.updateAvatar({ params: {}, query: {}, body: { imageId } });
      syncUser({ avatarImageId: result.data.avatarImageId });
      void client.invalidateQueries({ queryKey: ['user', user.id] });
    } catch (cause) {
      setAvatarError(requestErrorMessage(cause));
    } finally {
      if (picked) removeReceiptFile(picked.uri);
      profileLocked.current = false;
      setAvatarSaving(false);
    }
  }

  async function toggleNotification(next: boolean) {
    if (!user || prefLocked.current || busy) return;
    setPrefError(null);
    prefLocked.current = true;
    setPrefSaving(true);
    try {
      const result = await profileApi.updatePreferences({
        params: {},
        query: {},
        body: { notificationEnabled: next },
      });
      syncUser({ notificationEnabled: result.data.notificationEnabled });
      void client.invalidateQueries({ queryKey: ['user', user.id] });
    } catch (cause) {
      setPrefError(requestErrorMessage(cause));
    } finally {
      prefLocked.current = false;
      setPrefSaving(false);
    }
  }

  const countText = (entry: typeof current, format: (count: string) => string) =>
    entry.count !== undefined ? format(entry.count) : entry.failed ? '暂时无法读取' : '正在读取';
  const title =
    panel.kind === 'closed' || panel.kind === 'notifications'
      ? ''
      : panel.kind === 'document'
        ? readingDocuments[panel.document].title
        : panelTitles[panel.kind];
  const usernameChanged = usernameDraft.trim() !== user.username;
  return (
    <Screen
      title="我的"
      variant="ledger"
      back={false}
      contentStyle={styles.content}
      tabRoot
      refreshing={current.query.isRefetching || history.query.isRefetching}
      onRefresh={
        !busy && panel.kind === 'closed'
          ? () => {
              void current.query.refetch();
              void history.query.refetch();
            }
          : undefined
      }
    >
      <Touch
        accessibilityLabel="账户信息"
        accessibilityHint="查看和修改用户名"
        disabled={busy}
        onPress={openAccount}
        style={styles.profile}
      >
        <MemberAvatar
          name={user.username}
          size={68}
          color={colors.primary}
          imageId={user.avatarImageId}
        />
        <View style={ui.grow}>
          <Text numberOfLines={1} style={styles.name}>
            {user.username}
          </Text>
          <Text selectable numberOfLines={1} style={ui.caption}>
            {user.email}
          </Text>
        </View>
        <Icon name="chevronRight" size={iconSize.control} color={colors.muted} />
      </Touch>
      <View style={styles.stats}>
        {(
          [
            { key: 'current', entry: current, label: '当前账本', view: 'current' },
            { key: 'history', entry: history, label: '已归档账本', view: 'archived' },
          ] as const
        ).map((stat) => (
          <Touch
            key={stat.key}
            accessibilityLabel={`${stat.label} ${countText(stat.entry, (count) => count)}`}
            accessibilityHint={stat.view === 'archived' ? '打开已归档账本' : '打开账本列表'}
            disabled={busy}
            onPress={() => router.navigate({ pathname: '/ledgers', params: { view: stat.view } })}
            style={styles.stat}
          >
            <Text style={styles.statValue}>{stat.entry.count ?? '–'}</Text>
            <View style={styles.statLabel}>
              <Text style={ui.caption}>{stat.label}</Text>
              <Icon name="chevronRight" size={iconSize.inline} color={colors.muted} />
            </View>
          </Touch>
        ))}
      </View>
      <MenuGroup
        disabled={busy}
        items={[
          {
            key: 'notifications',
            title: '站内提醒',
            icon: profileAssets.bell,
            onPress: () => setPanel({ kind: 'notifications' }),
          },
          {
            key: 'settings',
            title: '设置',
            icon: profileAssets.settings,
            value: user.notificationEnabled ? '通知已开启' : '通知已关闭',
            onPress: openSettings,
          },
          {
            key: 'about',
            title: '关于同账',
            icon: profileAssets.about,
            onPress: () => setPanel({ kind: 'document', document: 'about' }),
          },
        ]}
      />
      <Touch
        accessibilityLabel="退出登录"
        disabled={busy}
        onPress={() => setPanel({ kind: 'logout-confirm' })}
        style={styles.logout}
      >
        <Text style={styles.logoutText}>退出登录</Text>
      </Touch>
      <Sheet
        visible={panel.kind !== 'closed' && panel.kind !== 'notifications'}
        title={title}
        contentKey={panel.kind === 'document' ? panel.document : panel.kind}
        onClose={close}
      >
        {panel.kind === 'account' && (
          <>
            <View style={styles.accountHead}>
              <Touch
                accessibilityLabel={user.avatarImageId ? '更换头像' : '上传头像'}
                disabled={busy}
                onPress={() => {
                  void changeAvatar(false);
                }}
              >
                <MemberAvatar
                  name={user.username}
                  size={88}
                  color={colors.primary}
                  imageId={user.avatarImageId}
                />
                <View style={styles.cameraBadge}>
                  <Icon name="camera" size={iconSize.inline} />
                </View>
              </Touch>
              <Text style={ui.caption}>{avatarSaving ? '正在上传…' : '头像仅同账成员可见'}</Text>
              {user.avatarImageId && !avatarSaving && (
                <Touch
                  accessibilityLabel="移除头像"
                  hitSlop={8}
                  disabled={busy}
                  onPress={() => {
                    void changeAvatar(true);
                  }}
                >
                  <Text style={styles.link}>移除头像</Text>
                </Touch>
              )}
              <InlineError message={avatarError} />
            </View>
            <View style={styles.infoCard}>
              {/* The whole row focuses the input, so tapping the label or pencil also edits. */}
              <Pressable
                accessible={false}
                style={[styles.infoRow, editingName && styles.infoRowEditing]}
                onPress={() => nameInput.current?.focus()}
              >
                <Text style={styles.infoLabel}>用户名</Text>
                <TextInput
                  ref={nameInput}
                  accessibilityLabel="用户名"
                  value={usernameDraft}
                  maxLength={30}
                  editable={!busy}
                  placeholder="2～30 个字符"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  returnKeyType="done"
                  onFocus={() => setEditingName(true)}
                  onBlur={() => setEditingName(false)}
                  onSubmitEditing={() => {
                    if (usernameChanged) void saveUsername();
                  }}
                  onChangeText={(value) => {
                    setUsernameDraft(value);
                    setProfileError(null);
                    setProfileSaved(false);
                  }}
                  style={styles.infoInput}
                />
                <Icon
                  name="pencil"
                  size={iconSize.inline}
                  color={editingName ? colors.text : colors.muted}
                />
              </Pressable>
              <View style={styles.infoDivider} />
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>邮箱</Text>
                <Text selectable numberOfLines={1} style={styles.infoValue}>
                  {user.email}
                </Text>
              </View>
            </View>
            <InlineError message={profileError} />
            {profileSaved && <Text style={styles.savedHint}>用户名已更新</Text>}
            {usernameChanged && (
              <Button
                compact
                title="保存用户名"
                loading={profileSaving}
                disabled={busy}
                onPress={() => {
                  void saveUsername();
                }}
              />
            )}
          </>
        )}
        {panel.kind === 'settings' && (
          <View>
            <View style={styles.switchRow}>
              <FigmaAsset asset={profileAssets.bell} />
              <View style={ui.grow}>
                <Text style={styles.switchLabel}>通知</Text>
                <Text style={styles.caption}>
                  {user.notificationEnabled ? '已开启站内提醒通知' : '已关闭站内提醒通知'}
                </Text>
              </View>
              <Switch
                accessibilityLabel="通知开关"
                value={user.notificationEnabled}
                disabled={busy}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor={colors.surface}
                onValueChange={(next) => {
                  void toggleNotification(next);
                }}
              />
            </View>
            <InlineError message={prefError} />
            <SettingRow icon={profileAssets.amount} label="记账货币" value="人民币 CNY" />
            <SettingRow
              icon={profileAssets.lock}
              label="隐私说明"
              value="查看"
              onPress={() => setPanel({ kind: 'document', document: 'privacy' })}
            />
            <SettingRow
              icon={profileAssets.note}
              label="用户协议"
              value="查看"
              onPress={() => setPanel({ kind: 'document', document: 'terms' })}
            />
          </View>
        )}
        {panel.kind === 'document' && <DocumentBody document={panel.document} onClose={close} />}
        {panel.kind === 'logout-confirm' && (
          <>
            <Text style={ui.body}>退出后将清除本机登录凭据。已保存的账号和账目会保留。</Text>
            <Button
              title="确认退出"
              variant="danger"
              loading={operation === 'logout'}
              onPress={() => {
                void logout();
              }}
            />
          </>
        )}
      </Sheet>
      <NotificationsSheet
        visible={panel.kind === 'notifications'}
        userId={user.id}
        onClose={close}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 4, paddingBottom: 10, gap: 16 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 10 },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.background,
  },
  link: { ...typeScale.caption, fontWeight: '600', color: colors.danger },
  infoCard: { borderRadius: radius.lg, backgroundColor: colors.background },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 16,
  },
  infoRowEditing: {
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  infoLabel: { ...typeScale.body, color: colors.muted, width: 52 },
  // No lineHeight: on iOS it pushes TextInput text below the label's baseline.
  infoInput: {
    fontSize: typeScale.body.fontSize,
    flex: 1,
    color: colors.text,
    textAlign: 'right',
    padding: 0,
  },
  infoValue: { ...typeScale.body, flex: 1, color: colors.text, textAlign: 'right' },
  infoDivider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 16 },
  name: { ...typeScale.title, color: colors.text },
  caption: { ...typeScale.caption, color: colors.muted },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, padding: 16, gap: 4, borderRadius: radius.lg, backgroundColor: colors.surface },
  statLabel: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  statValue: { ...typeScale.title, color: colors.text, fontVariant: ['tabular-nums'] },
  logout: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  logoutText: { ...typeScale.body, color: colors.danger },
  accountHead: { alignItems: 'center', gap: 6, paddingTop: 6, paddingBottom: 10 },
  field: { gap: 6 },
  fieldBox: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  savedHint: { fontSize: 12, lineHeight: 17, color: colors.success },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingVertical: 4,
  },
  switchLabel: { fontSize: 15, lineHeight: 22, color: colors.text },
});
