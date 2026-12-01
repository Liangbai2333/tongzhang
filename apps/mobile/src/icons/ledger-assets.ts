import { colors } from '@/theme/tokens';
// Original Figma exports from Screens 3:2, 5:100, 5:417 and 293:2718.
import dots from '../../assets/figma/8fa16.svg';

export const ledgerAssets = {
  ledger: { icon: 'ledger', color: colors.text, width: 16, height: 16 },
  user: { icon: 'user', color: colors.text, width: 16, height: 16 },
  more: { icon: 'more', color: colors.text, width: 16, height: 16 },
  chevron: { icon: 'chevronRight', color: colors.text, width: 16, height: 16 },
  check: { icon: 'check', color: colors.text, width: 14, height: 14 },
  add: { icon: 'plus', color: colors.muted, width: 14, height: 14 },
  info: { icon: 'info', color: colors.muted, width: 14, height: 14 },
  dots: { source: dots, width: 23, height: 5 },
  payer: { icon: 'wallet', color: colors.text, width: 16, height: 16 },
  members: { icon: 'users', color: colors.text, width: 16, height: 16 },
  inviteBack: { icon: 'chevronLeft', color: colors.muted, width: 14, height: 14 },
  entryAdd: { icon: 'plus', color: colors.text, width: 16, height: 16 },
  menuChevron: { icon: 'chevronRight', color: colors.text, width: 16, height: 16 },
} as const;
