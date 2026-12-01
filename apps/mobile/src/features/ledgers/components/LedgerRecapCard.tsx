import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Rect, Text as SvgText } from 'react-native-svg';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { EndpointOutput } from '@tongzhang/contracts';
import { Touch } from '@/components/Touch';
import { Icon } from '@/components/Icon';
import { ui } from '@/components/Screen';
import { useAuth } from '@/providers/AuthProvider';
import { useOnlineQuery } from '@/lib/use-online-query';
import { balancesApi } from '@/features/balances/api';
import { balancesKeys } from '@/features/balances/query-keys';
import { categoryLabel } from '@/features/expenses/presentation';
import { categoryColors, colors, coverColors, iconSize, radius, typeScale } from '@/theme/tokens';
import { buildRecap, type LedgerRecap } from '../recap';
import { yuanText } from '../presentation';

type Ledger = EndpointOutput<'getLedger'>['data'];

/** Reads A20 statistics for the recap; a failed read simply leaves the card out. */
export function useLedgerRecap(ledger: Ledger | undefined, enabled = true) {
  const { user } = useAuth();
  const ledgerId = ledger?.id ?? '';
  const query = useOnlineQuery(
    [...balancesKeys.statistics(user!.id, ledgerId), 'recap'],
    () => balancesApi.getStatistics({ params: { ledgerId }, query: {}, body: undefined }),
    enabled && Boolean(ledger),
  );
  return query.data && ledger ? buildRecap(query.data.data, ledger.memberCount) : null;
}

type Fact = { label: string; value: string; color?: string };

function facts(recap: LedgerRecap): Fact[] {
  const list: (Fact | null)[] = [
    { label: '人均', value: yuanText(recap.perPersonCents) },
    { label: '记录', value: `${recap.days} 天 · ${recap.expenseCount} 笔` },
    recap.topCategory && {
      label: '花得最多',
      value: `${categoryLabel(recap.topCategory.category)} ${recap.topCategory.percentage}%`,
      color: categoryColors[recap.topCategory.category],
    },
    recap.topPayer && {
      label: '垫付最多',
      value: `${recap.topPayer.name} ${yuanText(recap.topPayer.paidCents)}`,
    },
  ];
  return list.filter((fact): fact is Fact => fact !== null);
}

/**
 * Exports the recap as an image and opens the share sheet. `compact` is a round icon button for
 * headers; otherwise a small labelled chip.
 */
export function RecapShareButton({
  ledger,
  recap,
  compact = false,
}: {
  ledger: Ledger;
  recap: LedgerRecap;
  compact?: boolean;
}) {
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const svg = useRef<Svg>(null);
  async function exportImage() {
    const base64 = await new Promise<string>((resolve) =>
      // Size is in points; the native side multiplies by the screen scale (1080×1350 at 3×).
      svg.current!.toDataURL(resolve, { width: SHARE_W, height: SHARE_H }),
    );
    const file = new File(Paths.cache, `ledger-recap-${ledger.id}.png`);
    if (file.exists) file.delete();
    file.write(base64, { encoding: 'base64' });
    await Sharing.shareAsync(file.uri, {
      mimeType: 'image/png',
      UTI: 'public.png',
      dialogTitle: `${ledger.name} 小结`,
    });
  }
  return (
    <View>
      <Touch
        accessibilityLabel="分享账本小结"
        hitSlop={6}
        disabled={sharing}
        style={compact ? s.shareIcon : s.share}
        onPress={() => {
          setError(null);
          setSharing(true);
        }}
      >
        <Icon name="share" size={iconSize.inline} />
        {!compact && <Text style={s.shareText}>分享</Text>}
      </Touch>
      {error && <Text style={s.error}>{error}</Text>}
      {sharing && (
        // Rendered off-screen only while exporting; the SVG is the shared image.
        <View
          pointerEvents="none"
          style={s.offscreen}
          onLayout={() => {
            exportImage()
              .catch(() => setError('生成分享图片失败'))
              .finally(() => setSharing(false));
          }}
        >
          <RecapImage ref={svg} ledger={ledger} recap={recap} />
        </View>
      )}
    </View>
  );
}

/** Headline facts of a ledger, with a share-as-image action. */
export function LedgerRecapCard({
  ledger,
  recap,
  title = '账本小结',
}: {
  ledger: Ledger;
  recap: LedgerRecap;
  title?: string;
}) {
  return (
    <View style={s.card}>
      <View style={ui.between}>
        <Text style={ui.strong}>{title}</Text>
        <RecapShareButton ledger={ledger} recap={recap} />
      </View>
      <View style={s.grid}>
        {facts(recap).map((fact) => (
          <View key={fact.label} style={s.fact}>
            <Text style={ui.caption}>{fact.label}</Text>
            <Text style={[s.value, fact.color && { color: fact.color }]} numberOfLines={1}>
              {fact.value}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const SHARE_W = 360;
const SHARE_H = 450;

function RecapImage({
  ref,
  ledger,
  recap,
}: {
  ref: React.Ref<Svg>;
  ledger: Ledger;
  recap: LedgerRecap;
}) {
  const background = coverColors[ledger.coverKey ?? 'plain'];
  const rows = facts(recap);
  return (
    <Svg ref={ref} width={SHARE_W} height={SHARE_H} viewBox={`0 0 ${SHARE_W} ${SHARE_H}`}>
      <Rect width={SHARE_W} height={SHARE_H} fill={background} />
      <Circle cx={SHARE_W - 40} cy={56} r={90} fill="#FFFFFF" opacity={0.35} />
      <SvgText x={28} y={58} fontSize={15} fill={colors.muted}>
        {ledger.memberCount} 人的账本
      </SvgText>
      <SvgText x={28} y={92} fontSize={26} fontWeight="700" fill={colors.text}>
        {ledger.name.length > 12 ? `${ledger.name.slice(0, 12)}…` : ledger.name}
      </SvgText>
      <SvgText x={28} y={138} fontSize={14} fill={colors.muted}>
        一共花了
      </SvgText>
      <SvgText x={28} y={184} fontSize={40} fontWeight="700" fill={colors.text}>
        {yuanText(recap.totalCents)}
      </SvgText>
      <Rect
        x={20}
        y={212}
        width={SHARE_W - 40}
        height={180}
        rx={20}
        fill="#FFFFFF"
        opacity={0.85}
      />
      {rows.map((fact, i) => (
        <G key={fact.label} x={40 + (i % 2) * 150} y={250 + Math.floor(i / 2) * 76}>
          <SvgText fontSize={13} fill={colors.muted}>
            {fact.label}
          </SvgText>
          <SvgText y={28} fontSize={18} fontWeight="700" fill={fact.color ?? colors.text}>
            {fact.value.length > 13 ? `${fact.value.slice(0, 13)}…` : fact.value}
          </SvgText>
        </G>
      ))}
      <SvgText x={28} y={SHARE_H - 26} fontSize={13} fontWeight="700" fill={colors.text}>
        同账 · 一起记，清楚算
      </SvgText>
    </Svg>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 16, gap: 10 },
  share: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySoft,
  },
  shareIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  shareText: { ...typeScale.caption, fontWeight: '600', color: colors.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  fact: { width: '50%', gap: 2, paddingRight: 10 },
  value: { ...typeScale.body, fontWeight: '700', color: colors.text },
  error: { ...typeScale.caption, color: colors.danger },
  offscreen: { position: 'absolute', left: -10_000, top: 0 },
});
