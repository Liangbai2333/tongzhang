import { colors } from '@/theme/tokens';
// Reused original Figma exports, limited to authentication and its panels.
import asset1 from '../../assets/figma/089bd.svg';
import asset2 from '../../assets/figma/11e5a.svg';
import asset3 from '../../assets/figma/14a71.svg';
import asset25 from '../../assets/figma/4fd51.svg';
import asset49 from '../../assets/figma/a0b9c.svg';
import asset58 from '../../assets/figma/c4981.svg';
import asset65 from '../../assets/figma/d024b.svg';
import asset70 from '../../assets/figma/dafab.svg';
export const figmaAssets = {
  '5-2': {
    imgIconLedger: { icon: 'ledger', color: colors.text, width: 16, height: 16 },
    imgConnectionMember1: { source: asset1, width: 32.8002, height: 71.8002 },
    imgConnectionMember2: { source: asset70, width: 39.8, height: 47.8 },
    imgConnectionMember3: { source: asset58, width: 46.8002, height: 38.8002 },
    imgConnectionMember4: { source: asset2, width: 37.8, height: 55.8 },
    imgIllustrationBoundSharedLedger: { source: asset49, width: 184, height: 232 },
    imgFrame: { source: asset3, width: 60, height: 60 },
    imgFrame1: { source: asset65, width: 60, height: 60 },
    imgCurrencyToken: { source: asset25, width: 64, height: 64 },
  },
  '5-30': {
    imgIconBack: { icon: 'arrowLeft', color: colors.text, width: 16, height: 16 },
    imgIconLedger: { icon: 'ledger', color: colors.text, width: 22, height: 22 },
    imgIconUser: { icon: 'user', color: colors.muted, width: 16, height: 16 },
    imgIconLock: { icon: 'lock', color: colors.muted, width: 16, height: 16 },
    imgIconEye: { icon: 'eye', color: colors.muted, width: 16, height: 16 },
    imgIconInfo: { icon: 'info', color: colors.text, width: 16, height: 16 },
  },
  '5-62': {
    imgIconBack: { icon: 'arrowLeft', color: colors.text, width: 16, height: 16 },
    imgIconUser: { icon: 'user', color: colors.muted, width: 16, height: 16 },
    imgMail: { icon: 'mail', color: colors.muted, width: 16, height: 16 },
    imgIconLock: { icon: 'lock', color: colors.muted, width: 16, height: 16 },
    imgIconEyeOff: { icon: 'eyeOff', color: colors.muted, width: 16, height: 16 },
    imgIconInfo: { icon: 'info', color: colors.primary, width: 16, height: 16 },
    imgIconCheck: { icon: 'check', color: colors.text, width: 14, height: 14 },
  },
  '157-990': {
    imgIconClose: { icon: 'close', color: colors.text, width: 16, height: 16 },
  },
} as const;
