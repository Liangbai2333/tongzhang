import { AuthorizedImage } from '@/features/images/components/ReceiptImage';
import { StyleSheet, View } from 'react-native';
import { radius } from '@/theme/tokens';
import type { CoverKey } from '../presentation';
import { CoverArt } from './CoverArt';

export function LedgerCover({
  coverKey,
  imageId,
  size = 42,
}: {
  coverKey: CoverKey | null;
  imageId?: string | null;
  /** Square tile edge. */
  size?: 42 | 68;
}) {
  if (imageId)
    return (
      <View style={{ width: size, borderRadius: radius.sm, overflow: 'hidden' }}>
        <AuthorizedImage imageId={imageId} label="账本封面" height={size} />
      </View>
    );
  return (
    <View
      style={[
        styles.tile,
        { width: size, height: size, borderRadius: size === 68 ? radius.lg : radius.sm },
      ]}
    >
      <CoverArt coverKey={coverKey ?? 'plain'} width={size} />
    </View>
  );
}
const styles = StyleSheet.create({
  tile: { overflow: 'hidden' },
});
