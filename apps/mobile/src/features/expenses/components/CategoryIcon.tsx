import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { Category } from '@tongzhang/contracts';
import { categoryColors, radius } from '@/theme/tokens';

/** 24×24 line glyphs drawn in the category colour, at the shared Icon stroke weight. */
function Glyph({
  category,
  color,
  strokeWidth,
}: {
  category: Category;
  color: string;
  strokeWidth: number;
}) {
  const line = {
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    fill: 'none',
  } as const;
  switch (category) {
    case 'DINING':
      return (
        <>
          <Path d="M7 3v8M4.5 3v5a2.5 2.5 0 0 0 5 0V3M7 11v10" {...line} />
          <Path d="M17 21V3c-2 1.5-3 4-3 7v3h3" {...line} />
        </>
      );
    case 'TRANSPORT':
      return (
        <>
          <Path d="M5 16V11l2-5h10l2 5v5" {...line} />
          <Rect x={3.5} y={11} width={17} height={6} rx={2} {...line} />
          <Path d="M6.5 17v2M17.5 17v2" {...line} />
          <Circle cx={7.5} cy={14} r={0.6} fill={color} stroke={color} />
          <Circle cx={16.5} cy={14} r={0.6} fill={color} stroke={color} />
        </>
      );
    case 'TICKET':
      return (
        <>
          <Path
            d="M3.5 8a1.5 1.5 0 0 1 1.5-1.5h14A1.5 1.5 0 0 1 20.5 8v2a2 2 0 0 0 0 4v2a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 16v-2a2 2 0 0 0 0-4Z"
            {...line}
          />
          <Path d="M14 7v2M14 11v2M14 15v2" {...line} />
        </>
      );
    case 'LODGING':
      return (
        <>
          <Path d="M3 19V6M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-7v6" {...line} />
          <Circle cx={7} cy={11.5} r={1.8} {...line} />
        </>
      );
    case 'SHOPPING':
      return (
        <>
          <Path d="M5 8h14l-1 12H6Z" {...line} />
          <Path d="M9 10V7a3 3 0 0 1 6 0v3" {...line} />
        </>
      );
    case 'OTHER':
      return (
        <>
          <Rect x={4} y={4} width={16} height={16} rx={4} {...line} />
          <Circle cx={8.5} cy={12} r={0.9} fill={color} stroke={color} />
          <Circle cx={12} cy={12} r={0.9} fill={color} stroke={color} />
          <Circle cx={15.5} cy={12} r={0.9} fill={color} stroke={color} />
        </>
      );
  }
}

/** Category tile: the category colour on a 12% tint of itself. */
/** Tile edge 42 holds a 16 glyph (42/φ²); 68 holds 26. */
export function CategoryIcon({ category, size = 42 }: { category: Category; size?: 42 | 68 }) {
  const color = categoryColors[category];
  const glyph = size === 68 ? 26 : 16;
  return (
    <View style={[styles.tile, { width: size, height: size, backgroundColor: `${color}1F` }]}>
      <Svg width={glyph} height={glyph} viewBox="0 0 24 24">
        <Glyph category={category} color={color} strokeWidth={(1.75 * 24) / glyph} />
      </Svg>
    </View>
  );
}
const styles = StyleSheet.create({
  tile: { borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
});
