import { colors } from '@/theme/tokens';
// Original exports from Figma 87:1597 and 87:1713. QR codes remain live API data.
import friendOne from '../../assets/figma/50701.png';
import friendTwo from '../../assets/figma/9bebe.png';
import circleLarge from '../../assets/figma/2d029.svg';
import circleSmall from '../../assets/figma/cf616.svg';

export const invitationAssets = {
  scanCaption: { icon: 'scan', color: colors.muted, width: 14, height: 14 },
  copy: { icon: 'copy', color: colors.text, width: 16, height: 16 },
  share: { icon: 'share', color: colors.text, width: 14, height: 14 },
  invitationInfo: { icon: 'info', color: colors.text, width: 14, height: 14 },
  friendOne: { source: friendOne, width: 20, height: 20 },
  friendTwo: { source: friendTwo, width: 20, height: 20 },
  circleLarge: { source: circleLarge, width: 160, height: 160 },
  circleSmall: { source: circleSmall, width: 80, height: 80 },
  ledger: { icon: 'ledger', color: colors.text, width: 22, height: 22 },
  joinInfo: { icon: 'info', color: colors.text, width: 16, height: 16 },
} as const;
