import { formatYuan } from '@tongzhang/domain';
import { colors, coverColors } from '@/theme/tokens';

export const covers = {
  mountain: { label: '山野出游', color: coverColors.mountain },
  dining: { label: '好友聚餐', color: coverColors.dining },
  city: { label: '城市漫步', color: coverColors.city },
  plain: { label: '简约日常', color: coverColors.plain },
} as const;
export type CoverKey = keyof typeof covers;
export const statusLabels = { ACTIVE: '进行中', SETTLING: '结算中', SETTLED: '已结清' } as const;
/** Display only: groups the integer part (¥2,491.33). Inputs keep plain formatYuan, which parses back. */
export const yuanText = (cents: bigint) =>
  `¥${formatYuan(cents).replace(/\d+(?=\.)/, (whole) => whole.replace(/\B(?=(\d{3})+$)/g, ','))}`;
export const yuan = (cents: string) => yuanText(BigInt(cents));
/** Remaining net from the viewer's side: positive is owed to them, negative is what they owe. */
export const netLabel = (cents: string) =>
  BigInt(cents) > 0n ? '待收回' : BigInt(cents) < 0n ? '待支付' : '我的账目';
export const netAmount = (cents: string) => {
  const value = BigInt(cents);
  return value === 0n ? '已平衡' : yuan((value < 0n ? -value : value).toString());
};
export const netColor = (cents: string) =>
  BigInt(cents) > 0n ? colors.success : BigInt(cents) < 0n ? colors.danger : colors.muted;
