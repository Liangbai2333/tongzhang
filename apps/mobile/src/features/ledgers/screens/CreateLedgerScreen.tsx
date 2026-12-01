import { useEffect, useRef, useState } from 'react';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useImageSelection } from '@/features/images/use-receipt';
import { router, Stack } from 'expo-router';
import { createLedgerBodySchema } from '@tongzhang/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { Screen, ui } from '@/components/Screen';
import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Touch } from '@/components/Touch';
import { Icon } from '@/components/Icon';
import { InlineError, requestErrorMessage } from '@/components/Feedback';
import { useAuth } from '@/providers/AuthProvider';
import { useIdempotentWrite } from '@/lib/use-idempotent-write';
import { colors, iconSize, radius, typeScale } from '@/theme/tokens';
import { ledgersApi } from '../api';
import { ledgersKeys } from '../query-keys';
import { covers, type CoverKey } from '../presentation';
import { CoverArt, coverArtBackground } from '../components/CoverArt';

export default function CreateLedgerScreen() {
  const { user } = useAuth();
  const client = useQueryClient();
  const [name, setName] = useState('');
  const [coverKey, setCoverKey] = useState<CoverKey>('mountain');
  const [fieldError, setFieldError] = useState<string>();
  const write = useIdempotentWrite();
  const cover = useImageSelection('COVER');
  const submitLock = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const busy = submitting || write.busy || cover.busy;
  const locked = busy || write.uncertain;
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => locked);
    return () => subscription.remove();
  }, [locked]);
  async function create() {
    if (submitLock.current || cover.busy) return;
    if (!name.trim() || name.trim().length > 40) {
      setFieldError('请输入 1–40 个字符的账本名称');
      return;
    }
    setFieldError(undefined);
    submitLock.current = true;
    setSubmitting(true);
    try {
      const imageId = await cover.upload();
      if (imageId === undefined) return;
      const body = createLedgerBodySchema.parse({
        name,
        ...(imageId ? { coverImageId: imageId } : { coverKey }),
      });
      const result = await write.submit(body, (key) =>
        ledgersApi.createLedger({ params: {}, query: {}, body }, { idempotencyKey: key }),
      );
      if (result) {
        void client.invalidateQueries({ queryKey: ledgersKeys.root(user!.id) });
        router.replace({
          pathname: '/ledgers/[ledgerId]/invitation',
          params: { ledgerId: result.data.ledger.id },
        });
      }
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }
  return (
    <>
      <Stack.Screen options={{ gestureEnabled: !locked }} />
      <Screen
        title="创建账本"
        variant="ledger"
        contentStyle={{ paddingTop: 10 }}
        backDisabled={locked}
        footer={
          <>
            <InlineError message={cover.error} />
            <InlineError message={write.error ? requestErrorMessage(write.error) : null} />
            {write.uncertain && (
              <Text style={ui.muted}>网络中断，结果未确认。重试不会重复创建。</Text>
            )}
            <Button
              title={write.uncertain ? '重试创建' : '创建并邀请成员'}
              loading={busy}
              onPress={() => {
                void create();
              }}
            />
            {write.uncertain && (
              <Button
                title="回到账本列表查看"
                variant="secondary"
                disabled={busy}
                onPress={() => router.dismissTo('/ledgers')}
              />
            )}
          </>
        }
      >
        <View
          style={[
            styles.hero,
            { backgroundColor: cover.value ? colors.text : coverArtBackground[coverKey] },
          ]}
        >
          {cover.value ? (
            <Image
              accessibilityLabel="自定义封面预览"
              source={{ uri: cover.value.uri }}
              cachePolicy="none"
              contentFit="cover"
              style={StyleSheet.absoluteFill}
            />
          ) : (
            <View style={styles.heroArt}>
              <CoverArt coverKey={coverKey} width={160} height={168} />
            </View>
          )}
          <View style={[styles.heroText, cover.value && styles.heroTextOnImage]}>
            <Text numberOfLines={2} style={[styles.heroName, !name.trim() && styles.heroEmpty]}>
              {name.trim() || '账本名称'}
            </Text>
            <Text style={ui.caption}>
              {cover.value ? '自定义封面' : covers[coverKey].label} · 创建后邀请朋友
            </Text>
          </View>
        </View>
        <Field
          label="账本名称"
          placeholder="例如：鼓山一日"
          value={name}
          maxLength={40}
          editable={!locked}
          error={fieldError}
          onChangeText={(value) => {
            setName(value);
            setFieldError(undefined);
          }}
        />
        <View style={styles.section}>
          <Text style={ui.caption}>封面</Text>
          <View style={styles.choices}>
            {(Object.keys(covers) as CoverKey[]).map((key) => {
              const selected = !cover.value && key === coverKey;
              return (
                <Touch
                  key={key}
                  accessibilityRole="radio"
                  accessibilityLabel={covers[key].label}
                  accessibilityState={{ selected, disabled: locked }}
                  disabled={locked}
                  onPress={() => {
                    cover.remove();
                    setCoverKey(key);
                  }}
                  style={styles.choice}
                >
                  <View style={[styles.choiceArt, selected && styles.choiceSelected]}>
                    <CoverArt coverKey={key} width={52} />
                  </View>
                  <Text style={[styles.choiceText, selected && styles.selectedText]}>
                    {shortCoverLabels[key]}
                  </Text>
                </Touch>
              );
            })}
            <Touch
              accessibilityRole="button"
              accessibilityLabel="从相册选择自定义封面"
              disabled={locked}
              onPress={() => {
                void cover.select(false);
              }}
              style={styles.choice}
            >
              <View style={[styles.choiceArt, styles.photo, cover.value && styles.choiceSelected]}>
                <Icon name="image" size={iconSize.control} color={colors.muted} />
              </View>
              <Text style={[styles.choiceText, cover.value && styles.selectedText]}>
                {cover.busy ? '处理中' : '相册'}
              </Text>
            </Touch>
          </View>
        </View>
        <Touch
          accessibilityLabel="有邀请码？加入账本"
          disabled={locked}
          style={styles.join}
          onPress={() => router.replace('/invitations/join')}
        >
          <View style={styles.joinIcon}>
            <Icon name="users" size={iconSize.control} />
          </View>
          <View style={ui.grow}>
            <Text style={styles.joinTitle}>有邀请码？</Text>
            <Text style={ui.caption}>加入朋友已经建好的账本</Text>
          </View>
          <Icon name="chevronRight" size={iconSize.control} color={colors.muted} />
        </Touch>
      </Screen>
    </>
  );
}
const shortCoverLabels: Record<CoverKey, string> = {
  mountain: '山野',
  dining: '聚餐',
  city: '城市',
  plain: '日常',
};
const styles = StyleSheet.create({
  hero: {
    height: 168,
    borderRadius: radius.xl,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  heroArt: { position: 'absolute', top: 0, right: 0 },
  heroText: { padding: 16, paddingRight: 160, gap: 4 },
  heroTextOnImage: {
    margin: 10,
    paddingRight: 16,
    alignSelf: 'flex-start',
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.9)',
  },
  heroName: { ...typeScale.title, fontWeight: '700', color: colors.text },
  heroEmpty: { color: colors.muted },
  section: { gap: 8 },
  choices: { flexDirection: 'row', justifyContent: 'space-between' },
  choice: { alignItems: 'center', gap: 6 },
  choiceArt: {
    width: 58,
    height: 58,
    borderRadius: radius.md,
    borderWidth: 3,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  choiceSelected: { borderColor: colors.primary },
  photo: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
  choiceText: { ...typeScale.caption, color: colors.muted },
  selectedText: { fontWeight: '700', color: colors.text },
  join: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 64,
    marginTop: 16,
    paddingHorizontal: 16,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  joinIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  joinTitle: { ...typeScale.body, fontWeight: '600', color: colors.text },
});
