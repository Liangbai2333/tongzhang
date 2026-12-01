import type { StyleProp, ViewStyle } from 'react-native';
import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from '@/theme/tokens';

/** Rendered stroke in px, kept equal at every icon size. */
const STROKE_PX = 1.75;

type Glyph = (fill: string) => React.ReactNode;
const p = (d: string) => <Path d={d} />;

const glyphs = {
  arrowLeft: () => p('M19 12H5M11 18l-6-6 6-6'),
  arrowRight: () => p('M5 12h14M13 6l6 6-6 6'),
  chevronLeft: () => p('M15 6l-6 6 6 6'),
  chevronRight: () => p('M9 6l6 6-6 6'),
  chevronDown: () => p('M6 9l6 6 6-6'),
  close: () => p('M6 6l12 12M18 6L6 18'),
  plus: () => p('M12 5v14M5 12h14'),
  check: () => p('M5 12.5l4.5 4.5L19 7.5'),
  checkCircle: () => (
    <>
      <Circle cx={12} cy={12} r={9} />
      {p('M8 12.2l2.7 2.8L16 9.5')}
    </>
  ),
  info: (fill) => (
    <>
      <Circle cx={12} cy={12} r={9} />
      {p('M12 11v5.5')}
      <Circle cx={12} cy={7.8} r={0.4} fill={fill} />
    </>
  ),
  more: (fill) => (
    <>
      <Circle cx={6} cy={12} r={0.6} fill={fill} />
      <Circle cx={12} cy={12} r={0.6} fill={fill} />
      <Circle cx={18} cy={12} r={0.6} fill={fill} />
    </>
  ),
  user: () => (
    <>
      <Circle cx={12} cy={8} r={4} />
      {p('M4.5 20.5c.9-3.6 3.9-5.5 7.5-5.5s6.6 1.9 7.5 5.5')}
    </>
  ),
  users: () => (
    <>
      <Circle cx={9.5} cy={8} r={3.5} />
      {p(
        'M3 20c.6-3.3 3.1-5 6.5-5s5.9 1.7 6.5 5M16 4.6a3.5 3.5 0 0 1 0 6.8M18 15.2c1.8.6 2.8 2.1 3 4.3',
      )}
    </>
  ),
  ledger: () =>
    p(
      'M5 19.5V4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5zm0 0A1.5 1.5 0 0 0 6.5 21H19v-3M9 8h6M9 11.5h4',
    ),
  bell: () => p('M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2.2 2.2 0 0 0 4 0'),
  sliders: () => (
    <>
      {p('M4 7h10M18 7h2M4 17h4M12 17h8')}
      <Circle cx={16} cy={7} r={2} />
      <Circle cx={10} cy={17} r={2} />
    </>
  ),
  refresh: () => p('M20 12a8 8 0 1 1-2.34-5.66M20 4v4.5h-4.5'),
  note: () =>
    p('M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v5h5M9 13h6M9 16.5h4'),
  lock: () => (
    <>
      <Rect x={5} y={10.5} width={14} height={10} rx={2} />
      {p('M8 10.5V8a4 4 0 0 1 8 0v2.5')}
    </>
  ),
  coin: () => (
    <>
      <Circle cx={12} cy={12} r={9} />
      {p('M9 7.5l3 4 3-4M12 11.5V17M9.5 12.5h5M9.5 15h5')}
    </>
  ),
  yen: () => p('M7 4l5 7 5-7M12 11v9M8 12h8M8 16h8'),
  equal: () => p('M5 9.5h14M5 14.5h14'),
  pie: () => (
    <>
      <Circle cx={12} cy={12} r={9} />
      {p('M12 3v9l6.4 6.4')}
    </>
  ),
  wallet: (fill) => (
    <>
      {p(
        'M4 7.5V17a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2H6.5A2.5 2.5 0 0 1 4 7.5zm0 0A2.5 2.5 0 0 1 6.5 5H17v3',
      )}
      <Circle cx={16} cy={13.5} r={0.5} fill={fill} />
    </>
  ),
  image: () => (
    <>
      <Rect x={3.5} y={4.5} width={17} height={15} rx={2.5} />
      <Circle cx={9} cy={9.5} r={1.5} />
      {p('M20.5 15.5l-5-5L5 19.5')}
    </>
  ),
  camera: () => (
    <>
      {p(
        'M4 8.5A1.5 1.5 0 0 1 5.5 7h2.3l1.4-2h5.6l1.4 2h2.3A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z',
      )}
      <Circle cx={12} cy={12.5} r={3.3} />
    </>
  ),
  swap: () => p('M4 8h14l-3.5-3.5M20 16H6l3.5 3.5'),
  pencil: () => p('M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16zM13.5 6.5l4 4'),
  eye: () => (
    <>
      {p('M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12z')}
      <Circle cx={12} cy={12} r={3} />
    </>
  ),
  eyeOff: () =>
    p(
      'M3 3l18 18M10.6 5.6c.5-.1.9-.1 1.4-.1 6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.6 3.5M6.6 6.6C3.9 8.3 2.5 12 2.5 12s3.5 6.5 9.5 6.5c1.7 0 3.2-.5 4.4-1.2M9.9 9.9a3 3 0 0 0 4.2 4.2',
    ),
  mail: () => (
    <>
      <Rect x={3.5} y={5.5} width={17} height={13} rx={2.5} />
      {p('M4 7.5l8 6 8-6')}
    </>
  ),
  copy: () => (
    <>
      <Rect x={8.5} y={8.5} width={12} height={12} rx={2.5} />
      {p('M15.5 8.5V6A2.5 2.5 0 0 0 13 3.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5')}
    </>
  ),
  share: () =>
    p('M12 15V3.5M7.5 8L12 3.5 16.5 8M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12'),
  scan: () =>
    p(
      'M4 8.5V6a2 2 0 0 1 2-2h2.5M15.5 4H18a2 2 0 0 1 2 2v2.5M20 15.5V18a2 2 0 0 1-2 2h-2.5M8.5 20H6a2 2 0 0 1-2-2v-2.5M4 12h16',
    ),
  sparkle: () =>
    p(
      'M11 3.5l1.9 5.1 5.1 1.9-5.1 1.9L11 17.5l-1.9-5.1L4 10.5l5.1-1.9zM18.5 15l.8 2 2 .7-2 .8-.8 2-.7-2-2-.8 2-.7z',
    ),
  chart: () => p('M4 20h16M7 16.5v-5M12 16.5V6M17 16.5v-8'),
  archive: () => p('M4 5.5h16v4H4zM5.5 9.5V18a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V9.5M10 13.5h4'),
} satisfies Record<string, Glyph>;

export type IconName = keyof typeof glyphs;

/** The app's only line-icon set: 24-unit grid, round joins, one visual stroke weight. */
export function Icon({
  name,
  size = 20,
  color = colors.text,
  style,
}: {
  name: IconName;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={style} accessible={false} pointerEvents="none">
      <Svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth={(STROKE_PX * 24) / size}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {glyphs[name](color)}
      </Svg>
    </View>
  );
}
