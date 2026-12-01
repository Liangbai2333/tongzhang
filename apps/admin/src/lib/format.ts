import { formatYuan } from '@tongzhang/domain';
import type { Category, LedgerStatus } from '@tongzhang/contracts';

export function formatMoneyCents(cents: string): string {
  return `¥${formatYuan(BigInt(cents))}`;
}

export function formatSignedMoneyCents(cents: string): string {
  const n = BigInt(cents);
  if (n > 0n) return `+¥${formatYuan(n)}`;
  if (n < 0n) return `-¥${formatYuan(-n)}`;
  return '¥0.00';
}

export function centsToChartYuan(cents: string): number {
  const formatted = formatYuan(BigInt(cents));
  return Number.parseFloat(formatted);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

export const CATEGORY_LABELS: Record<Category, string> = {
  DINING: '餐饮',
  TRANSPORT: '交通',
  TICKET: '门票',
  LODGING: '住宿',
  SHOPPING: '购物',
  OTHER: '其他',
};

export const LEDGER_STATUS_LABELS: Record<LedgerStatus, string> = {
  ACTIVE: '进行中',
  SETTLING: '结算中',
  SETTLED: '已结清',
};

export const SPLIT_MODE_LABELS: Record<'EQUAL' | 'SHARES' | 'AMOUNT', string> = {
  EQUAL: '均分',
  SHARES: '按份',
  AMOUNT: '按金额',
};

export const IMAGE_KIND_LABELS: Record<'COVER' | 'RECEIPT' | 'AVATAR', string> = {
  COVER: '账本封面',
  RECEIPT: '消费收据',
  AVATAR: '用户头像',
};
