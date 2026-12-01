import type { TextStyle } from 'react-native';

export const colors = {
  background: '#FAF9F6',
  surface: '#FFFFFF',
  text: '#262626',
  muted: '#6B6B6B',
  border: '#EEECE7',
  primary: '#FFC86A',
  primarySoft: '#FFF1D6',
  mint: '#DDF3E8',
  peach: '#FFE4DA',
  sky: '#DFF0FA',
  lavender: '#EEE7FA',
  danger: '#B83D40',
  success: '#236B52',
  warning: '#81551F',
} as const;
/** Golden-ratio spacing: each step is ~1.618x the previous, anchored at 16. */
export const spacing = { xxs: 4, xs: 6, sm: 10, md: 16, lg: 26, xl: 42 } as const;
/** Page gutter + card padding = 26 + 16 = 42, the next spacing step. */
export const layout = {
  gutter: spacing.lg,
  cardPadding: spacing.md,
  sectionGap: spacing.lg,
} as const;
/** Glyph sizes: inline with text, standalone controls, and the tab bar. Tiles are 42 with a 16 glyph (42/φ²). */
export const iconSize = { inline: 14, control: 16, tab: 22, tile: 42 } as const;
/** sm: chips and small tiles; md: inputs and buttons; lg: cards; xl: sheets and hero cards. */
export const radius = { sm: 12, md: 16, lg: 20, xl: 24 } as const;
export const motion = { press: 120, change: 200, sheet: 280 } as const;

/**
 * The only text sizes: a √φ (~1.272) scale from 15. Line heights are 1.45x for mixed CJK/Latin
 * text; money uses tabular figures so amounts in a column line up.
 */
export const typeScale = {
  hero: { fontSize: 39, lineHeight: 48, fontWeight: '700', fontVariant: ['tabular-nums'] },
  display: { fontSize: 31, lineHeight: 40, fontWeight: '700', fontVariant: ['tabular-nums'] },
  title: { fontSize: 24, lineHeight: 34, fontWeight: '700' },
  heading: { fontSize: 19, lineHeight: 27, fontWeight: '600' },
  body: { fontSize: 15, lineHeight: 22 },
  caption: { fontSize: 12, lineHeight: 17 },
} as const satisfies Record<string, TextStyle>;

/** Each ledger cover owns one soft surface colour, used for its card and header. */
export const coverColors = {
  mountain: colors.mint,
  dining: colors.peach,
  city: colors.sky,
  plain: colors.primarySoft,
} as const;

/** Category colours: chart segments, and later category icon tiles. */
export const categoryColors = {
  DINING: '#F4A62A',
  TRANSPORT: '#4A90B8',
  TICKET: '#236B52',
  LODGING: '#8B6BB8',
  SHOPPING: '#D96B52',
  OTHER: '#8C857B',
} as const;
