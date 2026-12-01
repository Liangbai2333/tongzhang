import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { Screen, ui } from '@/components/Screen';
import { Button } from '@/components/Button';
import { Touch } from '@/components/Touch';
import { FigmaAsset, figmaAssets } from '@/icons/FigmaAsset';
import { AuthNotice } from '../components';
import { Icon, type IconName } from '@/components/Icon';
import { colors, iconSize, radius, typeScale } from '@/theme/tokens';

const art = figmaAssets['5-2'];
const features: { icon: IconName; title: string; detail: string }[] = [
  { icon: 'users', title: '多人记账', detail: '均分、按份、按金额' },
  { icon: 'sparkle', title: 'AI 记一笔', detail: '一句话填好整笔账' },
  { icon: 'swap', title: '一键结清', detail: '自动算出最少转账' },
];
export default function WelcomeScreen() {
  const { width } = useWindowDimensions();
  // Slightly smaller than the Figma frame so the feature list and both actions fit one screen.
  const illustrationScale = Math.min(0.8, (width - 48) / 345);
  return (
    <Screen back={false} contentStyle={styles.content}>
      <AuthNotice />
      <View style={ui.between}>
        <View style={ui.row}>
          <View style={styles.logo}>
            <FigmaAsset asset={art.imgIconLedger} />
          </View>
          <View>
            <Text style={styles.brand}>同账</Text>
            <Text style={styles.wordmark}>TongZhang</Text>
          </View>
        </View>
      </View>
      <View style={styles.artSpace}>
        {/* A transform does not shrink layout, so this box takes the scaled size. */}
        <View
          style={{
            width: 345 * illustrationScale,
            height: 388 * illustrationScale,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View
            style={[styles.art, { transform: [{ scale: illustrationScale }] }]}
            accessibilityLabel="四位朋友围绕一本共同账本"
            accessible
          >
            <FigmaAsset
              asset={art.imgConnectionMember1}
              style={[styles.position, { left: 79.1, top: 81.1 }]}
            />
            <FigmaAsset
              asset={art.imgConnectionMember2}
              style={[styles.position, { left: 243.1, top: 106.1 }]}
            />
            <FigmaAsset
              asset={art.imgConnectionMember3}
              style={[styles.position, { left: 65.1, top: 240.1 }]}
            />
            <FigmaAsset
              asset={art.imgConnectionMember4}
              style={[styles.position, { left: 244.1, top: 246.1 }]}
            />
            <FigmaAsset
              asset={art.imgIllustrationBoundSharedLedger}
              style={[styles.position, { left: 86, top: 93 }]}
            />
            <FigmaAsset asset={art.imgFrame} style={[styles.position, { left: 28, top: 48 }]} />
            <FigmaAsset asset={art.imgFrame1} style={[styles.position, { left: 258, top: 76 }]} />
            <FigmaAsset asset={art.imgFrame1} style={[styles.position, { left: 25, top: 249 }]} />
            <FigmaAsset asset={art.imgFrame} style={[styles.position, { left: 257, top: 273 }]} />
            <FigmaAsset
              asset={art.imgCurrencyToken}
              style={[styles.position, { left: 229, top: 170 }]}
            />
            <Text style={styles.currency}>¥</Text>
          </View>
        </View>
      </View>
      <View style={styles.copy}>
        <Text style={styles.headline}>一起花的钱，{'\n'}一本账算清。</Text>
        <View style={styles.features}>
          {features.map((feature) => (
            <View key={feature.title} style={styles.feature}>
              <View style={styles.featureIcon}>
                <Icon name={feature.icon} size={iconSize.inline} />
              </View>
              <Text style={styles.featureText} numberOfLines={1}>
                <Text style={ui.strong}>{feature.title}</Text>
                <Text style={ui.muted}> · {feature.detail}</Text>
              </Text>
            </View>
          ))}
        </View>
      </View>
      <View style={{ gap: 10 }}>
        <Button title="开始使用" onPress={() => router.push('/register')} />
        <Touch onPress={() => router.push('/login')} style={styles.login}>
          <Text style={ui.muted}>
            已有账号？ <Text style={ui.strong}>登录</Text>
          </Text>
        </Touch>
      </View>
    </Screen>
  );
}
const styles = StyleSheet.create({
  features: { gap: 10, marginTop: 6 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  featureIcon: {
    width: 30,
    height: 30,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  featureText: { ...typeScale.caption, flex: 1 },
  content: { paddingTop: 16, gap: 16 },
  logo: {
    backgroundColor: colors.primarySoft,
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: { fontWeight: '700', fontSize: 19, lineHeight: 28, color: colors.text },
  wordmark: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  artSpace: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  art: { width: 345, height: 388 },
  position: { position: 'absolute' },
  currency: {
    position: 'absolute',
    left: 255,
    top: 185,
    fontSize: 19,
    lineHeight: 28,
    fontWeight: '700',
    color: colors.text,
  },
  copy: { gap: 10 },
  headline: { fontSize: 31, lineHeight: 45, fontWeight: '700', color: colors.text },
  login: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
});
