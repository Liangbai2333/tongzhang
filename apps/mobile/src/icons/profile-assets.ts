import { colors } from '@/theme/tokens';
// Original Figma exports: list glyphs from Screen 5:358 (09.01), panel icons from Icons 121:17.

export const profileAssets = {
  user: { icon: 'user', color: colors.text, width: 16, height: 16 },
  settings: { icon: 'sliders', color: colors.text, width: 16, height: 16 },
  about: { icon: 'info', color: colors.text, width: 16, height: 16 },
  chevron: { icon: 'chevronRight', color: colors.muted, width: 14, height: 14 },
  refresh: { icon: 'refresh', color: colors.text, width: 16, height: 16 },
  bell: { icon: 'bell', color: colors.text, width: 16, height: 16 },
  amount: { icon: 'coin', color: colors.text, width: 16, height: 16 },
  lock: { icon: 'lock', color: colors.text, width: 16, height: 16 },
  note: { icon: 'note', color: colors.text, width: 16, height: 16 },
} as const;
