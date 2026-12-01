import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { CoverKey } from '../presentation';

/** Background colour of each scene, for surfaces that extend a scene past its square. */
export const coverArtBackground: Record<CoverKey, string> = {
  mountain: '#CDEBDC',
  dining: '#FFD6C6',
  city: '#CFE6F5',
  plain: '#FFE5B8',
};

/** Flat scenes filling a 96-unit square, shown as square tiles. */
const scenes: Record<CoverKey, React.ReactNode> = {
  mountain: (
    <>
      <Rect width={96} height={96} fill={coverArtBackground.mountain} />
      <Circle cx={70} cy={27} r={10} fill="#FFC86A" />
      <Ellipse cx={24} cy={26} rx={11} ry={5} fill="#FFFFFF" opacity={0.85} />
      <Ellipse cx={33} cy={23} rx={8} ry={5} fill="#FFFFFF" opacity={0.85} />
      <Path d="M-4 74 30 38 50 58 68 42 100 70V96H-4Z" fill="#8CC7A8" />
      <Path d="M30 38 23.5 45 28 43.5 31 47 34.5 42.5 37 44.5Z" fill="#FFFFFF" />
      <Path d="M-4 80C18 64 40 66 58 76S88 70 100 66V96H-4Z" fill="#3F8A68" />
      <Path d="M14 84V76M14 76l-4 5h8z" stroke="#2D6B50" strokeWidth={2} fill="#2D6B50" />
    </>
  ),
  dining: (
    <>
      <Rect width={96} height={96} fill={coverArtBackground.dining} />
      <Circle cx={44} cy={58} r={28} fill="#FFFFFF" />
      <Circle cx={44} cy={58} r={20} fill="#FFEDE5" />
      <Circle cx={38} cy={56} r={7} fill="#FFFFFF" />
      <Circle cx={38} cy={56} r={3.5} fill="#FFC86A" />
      <Ellipse cx={51} cy={63} rx={7} ry={4} fill="#6FB08C" transform="rotate(-25 51 63)" />
      <Circle cx={49} cy={51} r={3} fill="#D96B52" />
      <G stroke="#C0856D" strokeWidth={4} strokeLinecap="round">
        <Path d="M74 14 64 74" />
        <Path d="M84 16 70 74" />
      </G>
      <G stroke="#FFFFFF" strokeWidth={2.5} strokeLinecap="round" fill="none" opacity={0.9}>
        <Path d="M34 26c-3-4 3-6 0-10" />
        <Path d="M44 24c-3-4 3-6 0-10" />
      </G>
    </>
  ),
  city: (
    <>
      <Rect width={96} height={96} fill={coverArtBackground.city} />
      <Circle cx={76} cy={22} r={8} fill="#FFC86A" />
      <Rect x={6} y={44} width={20} height={52} rx={2} fill="#9CC6E2" />
      <Rect x={28} y={26} width={22} height={70} rx={2} fill="#4A90B8" />
      <Rect x={52} y={50} width={16} height={46} rx={2} fill="#7FB3D6" />
      <Rect x={70} y={38} width={20} height={58} rx={2} fill="#5E9FC6" />
      <G fill="#FFFFFF" opacity={0.85}>
        {[34, 42].map((x) =>
          [33, 43, 53, 63].map((y) => (
            <Rect key={`${x}-${y}`} x={x} y={y} width={5} height={5} rx={1} />
          )),
        )}
        {[75, 83].map((x) =>
          [45, 55, 65].map((y) => (
            <Rect key={`${x}-${y}`} x={x} y={y} width={4} height={5} rx={1} />
          )),
        )}
      </G>
      <Rect y={86} width={96} height={10} fill="#3E7FA6" />
    </>
  ),
  plain: (
    <>
      <Rect width={96} height={96} fill={coverArtBackground.plain} />
      <Rect x={24} y={16} width={46} height={62} rx={6} fill="#FFFFFF" />
      <Path d="M58 16h8v20l-4-3-4 3Z" fill="#FFC86A" />
      <G stroke="#F0D49A" strokeWidth={3} strokeLinecap="round">
        <Path d="M32 44h28" />
        <Path d="M32 53h28" />
        <Path d="M32 62h18" />
      </G>
      <Circle cx={30} cy={74} r={12} fill="#FFC86A" />
      <Circle cx={30} cy={74} r={8} fill="none" stroke="#E0A93F" strokeWidth={2} />
      <Path d="M76 22v8M72 26h8" stroke="#FFFFFF" strokeWidth={2.5} strokeLinecap="round" />
    </>
  ),
};

export function CoverArt({
  coverKey,
  width,
  height,
}: {
  coverKey: CoverKey;
  width: number | `${number}%`;
  height?: number;
}) {
  return (
    <Svg
      width={width}
      height={height ?? (typeof width === 'number' ? width : 96)}
      viewBox="0 0 96 96"
      preserveAspectRatio="xMidYMid slice"
    >
      {scenes[coverKey]}
    </Svg>
  );
}
