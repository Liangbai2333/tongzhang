import { AuthorizedImage } from '@/features/images/components/ReceiptImage';
import { StyleSheet, Text, View } from 'react-native';
import { ui } from '@/components/Screen';
import { radius } from '@/theme/tokens';
import { covers, type CoverKey } from '../presentation';
import { CoverArt, coverArtBackground } from './CoverArt';

export function LedgerCover({
  coverKey,
  imageId,
  preview = false,
  size = 42,
}: {
  coverKey: CoverKey | null;
  imageId?: string | null;
  preview?: boolean;
  /** Square tile edge for list use; `preview` shows a full-width banner instead. */
  size?: 42 | 68;
}) {
  if (imageId)
    return (
      <View style={{ width: preview ? '100%' : size, borderRadius: radius.sm, overflow: 'hidden' }}>
        <AuthorizedImage imageId={imageId} label="账本封面" height={preview ? 180 : size} />
      </View>
    );
  const key = coverKey ?? 'plain';
  if (!preview)
    return (
      <View
        style={[
          styles.tile,
          { width: size, height: size, borderRadius: size === 68 ? radius.lg : radius.sm },
        ]}
      >
        <CoverArt coverKey={key} width={size} />
      </View>
    );
  return (
    <View style={[styles.banner, { backgroundColor: coverArtBackground[key] }]}>
      <View style={ui.grow}>
        <Text style={ui.heading}>{covers[key].label}</Text>
        <Text style={ui.caption}>预设封面</Text>
      </View>
      <CoverArt coverKey={key} width={128} />
    </View>
  );
}
const styles = StyleSheet.create({
  tile: { overflow: 'hidden' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
});
