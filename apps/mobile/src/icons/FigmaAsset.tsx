import { Image } from 'expo-image';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '@/components/Icon';
import { figmaAssets } from './figma-assets';

export { figmaAssets };
/** A bitmap/vector illustration, or a line glyph drawn by the shared Icon set. */
export type DesignAsset =
  | { source: number; width: number; height: number }
  | { icon: IconName; color: string; width: number; height: number };

export function FigmaAsset({ asset, style }: { asset: DesignAsset; style?: StyleProp<ViewStyle> }) {
  if ('icon' in asset)
    return <Icon name={asset.icon} size={asset.width} color={asset.color} style={style} />;
  return (
    <View style={style} accessible={false} pointerEvents="none">
      <Image
        source={asset.source}
        contentFit="contain"
        // Bundled icons never need a disk cache; a poisoned one kept rendering blank strokes.
        cachePolicy="memory"
        style={{ width: asset.width, height: asset.height }}
      />
    </View>
  );
}
