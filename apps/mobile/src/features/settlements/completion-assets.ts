import { colors } from '@/theme/tokens';
import transferDot from '../../../assets/figma/settlement-completion/3c54c.svg';
import memberDot from '../../../assets/figma/settlement-completion/5bf98.svg';
export const completionAssets = {
  check: { icon: 'check', color: colors.surface, width: 22, height: 22 },
  transferDot: { source: transferDot, width: 7, height: 7 },
  memberDot: { source: memberDot, width: 7, height: 7 },
  arrow: { icon: 'arrowLeft', color: colors.text, width: 16, height: 16 },
  ledger: { icon: 'ledger', color: colors.text, width: 16, height: 16 },
  chevron: { icon: 'chevronRight', color: colors.muted, width: 14, height: 14 },
  archive: { icon: 'archive', color: colors.text, width: 16, height: 16 },
  archiveButton: { icon: 'archive', color: colors.text, width: 16, height: 16 },
} as const;
