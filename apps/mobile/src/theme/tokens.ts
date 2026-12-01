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
export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
/** sm: chips and small tiles; md: inputs and buttons; lg: cards; xl: sheets and hero cards. */
export const radius = { sm: 12, md: 16, lg: 20, xl: 24 } as const;
export const motion = { press: 120, change: 200, sheet: 280 } as const;

/**
 * The only text sizes in the app. Line heights are ~1.4x for mixed CJK/Latin text; money uses
 * tabular figures so amounts in a column line up.
 */
export const typeScale = {
  display: { fontSize: 32, lineHeight: 40, fontWeight: '700', fontVariant: ['tabular-nums'] },
  title: { fontSize: 22, lineHeight: 30, fontWeight: '700' },
  heading: { fontSize: 17, lineHeight: 24, fontWeight: '600' },
  body: { fontSize: 15, lineHeight: 22 },
  subhead: { fontSize: 14, lineHeight: 20 },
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
