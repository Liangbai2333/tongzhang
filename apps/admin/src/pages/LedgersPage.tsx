import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Eye, Image as ImageIcon, Search, Ticket } from 'lucide-react';
import type { LedgerStatus } from '@tongzhang/contracts';
import { ImagePreviewDialog } from '@/components/ImagePreviewDialog';
import { PaginationBar } from '@/components/PaginationBar';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { fetchAdminLedgerDetail, fetchAdminLedgers } from '@/lib/api';
import {
  CATEGORY_LABELS,
  formatDateTime,
  formatMoneyCents,
  formatSignedMoneyCents,
  LEDGER_STATUS_LABELS,
  SPLIT_MODE_LABELS,
} from '@/lib/format';

function statusBadgeVariant(status: LedgerStatus): 'info' | 'warning' | 'success' {
  if (status === 'ACTIVE') return 'info';
  if (status === 'SETTLING') return 'warning';
  return 'success';
}

export function LedgersPage() {
  const [page, setPage] = React.useState(1);
  const [status, setStatus] = React.useState<'ALL' | LedgerStatus>('ALL');
  const [searchInput, setSearchInput] = React.useState('');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [selectedLedgerId, setSelectedLedgerId] = React.useState<string | null>(null);
  const [previewImageId, setPreviewImageId] = React.useState<string | null>(null);

  const ledgersQuery = useQuery({
    queryKey: ['admin', 'ledgers', page, status, searchQuery],
    queryFn: () => fetchAdminLedgers({ page, pageSize: 20, status, q: searchQuery || undefined }),
  });

  const detailQuery = useQuery({
    queryKey: ['admin', 'ledger-detail', selectedLedgerId],
    queryFn: () => fetchAdminLedgerDetail(selectedLedgerId!),
    enabled: Boolean(selectedLedgerId),
  });

  function handleSearchSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle>全局账本管理</CardTitle>
            <CardDescription>
              监控所有多人共享账本的状态流转、成员人数与精确消费总额
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={status}
              onValueChange={(value) => {
                setPage(1);
                setStatus(value as 'ALL' | LedgerStatus);
              }}
            >
              <SelectTrigger className="w-36">
                <SelectValue placeholder="账本状态" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">全部状态</SelectItem>
                <SelectItem value="ACTIVE">进行中</SelectItem>
                <SelectItem value="SETTLING">结算中</SelectItem>
                <SelectItem value="SETTLED">已结清</SelectItem>
              </SelectContent>
            </Select>
            <form onSubmit={handleSearchSubmit} className="flex gap-2">
              <div className="relative w-60">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                <Input
                  className="pl-8"
                  placeholder="搜索账本名或创建者…"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
              </div>
              <Button type="submit" variant="secondary">
                筛选
              </Button>
            </form>
          </div>
        </CardHeader>
        <CardContent>
          {ledgersQuery.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Skeleton key={idx} className="h-12 w-full" />
              ))}
            </div>
          ) : ledgersQuery.error ? (
            <Alert variant="destructive">
              <AlertDescription>
                {ledgersQuery.error instanceof Error ? ledgersQuery.error.message : '加载账本失败'}
              </AlertDescription>
            </Alert>
          ) : ledgersQuery.data ? (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>账本名称</TableHead>
                    <TableHead>状态</TableHead>
                    <TableHead>创建者</TableHead>
                    <TableHead>成员</TableHead>
                    <TableHead>消费笔数</TableHead>
                    <TableHead>总消费</TableHead>
                    <TableHead>更新时间</TableHead>
                    <TableHead className="text-right">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ledgersQuery.data.data.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                        暂无符合条件的账本
                      </TableCell>
                    </TableRow>
                  ) : (
                    ledgersQuery.data.data.map((ledger) => (
                      <TableRow key={ledger.id}>
                        <TableCell>
                          <div className="font-medium">{ledger.name}</div>
                          <div className="text-xs text-muted-foreground">v{ledger.version}</div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusBadgeVariant(ledger.status)}>
                            {LEDGER_STATUS_LABELS[ledger.status]}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">{ledger.creatorName}</div>
                          <div className="text-xs text-muted-foreground">{ledger.creatorEmail}</div>
                        </TableCell>
                        <TableCell className="tabular-nums">{ledger.memberCount} / 12</TableCell>
                        <TableCell className="tabular-nums">{ledger.expenseCount}</TableCell>
                        <TableCell className="font-medium tabular-nums">
                          {formatMoneyCents(ledger.expenseTotalCents)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground tabular-nums">
                          {formatDateTime(ledger.updatedAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedLedgerId(ledger.id)}
                          >
                            <Eye className="size-3.5" />
                            详情
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              <PaginationBar pagination={ledgersQuery.data.pagination} onPageChange={setPage} />
            </>
          ) : null}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(selectedLedgerId)}
        onOpenChange={(open) => {
          if (!open) setSelectedLedgerId(null);
        }}
      >
        <DialogContent className="max-w-4xl">
          {detailQuery.isLoading || !detailQuery.data ? (
            <div className="space-y-3 py-4">
              <Skeleton className="h-7 w-48" />
              <Skeleton className="h-44 w-full" />
            </div>
          ) : (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <DialogTitle>{detailQuery.data.ledger.name}</DialogTitle>
                  <Badge variant={statusBadgeVariant(detailQuery.data.ledger.status)}>
                    {LEDGER_STATUS_LABELS[detailQuery.data.ledger.status]}
                  </Badge>
                  <Badge variant="outline">版本 v{detailQuery.data.ledger.version}</Badge>
                </div>
                <DialogDescription>
                  创建者：{detailQuery.data.ledger.creatorName}（
                  {detailQuery.data.ledger.creatorEmail}） · 累计消费{' '}
                  {formatMoneyCents(detailQuery.data.ledger.expenseTotalCents)}（
                  {detailQuery.data.ledger.expenseCount} 笔）
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                {detailQuery.data.invitation ? (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2.5 py-1">
                    <Ticket className="size-3.5" />
                    当前邀请码：
                    <strong className="font-mono text-foreground">
                      {detailQuery.data.invitation.code}
                    </strong>
                    {detailQuery.data.invitation.expired ? '（已过期）' : ''}
                  </span>
                ) : (
                  <span>无活跃邀请码</span>
                )}
                {detailQuery.data.ledger.coverImageId ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPreviewImageId(detailQuery.data.ledger.coverImageId)}
                  >
                    <ImageIcon className="size-3.5" />
                    查看自定义封面
                  </Button>
                ) : null}
              </div>

              <Separator />

              <Tabs defaultValue="members">
                <TabsList>
                  <TabsTrigger value="members">
                    成员与余额 ({detailQuery.data.members.length})
                  </TabsTrigger>
                  <TabsTrigger value="expenses">
                    近期消费 ({detailQuery.data.recentExpenses.length})
                  </TabsTrigger>
                  <TabsTrigger value="settlement">
                    结算方案 ({detailQuery.data.settlement?.transferCount ?? 0})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="members">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>成员</TableHead>
                        <TableHead>已付</TableHead>
                        <TableHead>应摊</TableHead>
                        <TableHead>净额</TableHead>
                        <TableHead>归档状态</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {detailQuery.data.members.map((m) => {
                        const net = BigInt(m.netCents);
                        return (
                          <TableRow key={m.memberId}>
                            <TableCell>
                              <div className="flex items-center gap-1.5">
                                <span className="font-medium">{m.username}</span>
                                {m.isCreator ? <Badge variant="secondary">创建者</Badge> : null}
                              </div>
                              <div className="text-xs text-muted-foreground">{m.email}</div>
                            </TableCell>
                            <TableCell className="tabular-nums">
                              {formatMoneyCents(m.paidCents)}
                            </TableCell>
                            <TableCell className="tabular-nums">
                              {formatMoneyCents(m.sharedCents)}
                            </TableCell>
                            <TableCell
                              className={`font-medium tabular-nums ${
                                net > 0n
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : net < 0n
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-muted-foreground'
                              }`}
                            >
                              {formatSignedMoneyCents(m.netCents)}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {m.archivedAt ? `已归档 (${formatDateTime(m.archivedAt)})` : '未归档'}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TabsContent>

                <TabsContent value="expenses">
                  {detailQuery.data.recentExpenses.length === 0 ? (
                    <p className="py-6 text-center text-sm text-muted-foreground">暂无消费记录</p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>日期</TableHead>
                          <TableHead>标题</TableHead>
                          <TableHead>类别</TableHead>
                          <TableHead>分摊</TableHead>
                          <TableHead>付款人</TableHead>
                          <TableHead className="text-right">金额</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detailQuery.data.recentExpenses.map((e) => (
                          <TableRow key={e.id}>
                            <TableCell className="text-xs tabular-nums">{e.occurredOn}</TableCell>
                            <TableCell className="font-medium">
                              <div className="flex items-center gap-1.5">
                                {e.title}
                                {e.receiptImageId ? (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-6 px-1.5"
                                    onClick={() => setPreviewImageId(e.receiptImageId)}
                                  >
                                    <ImageIcon className="size-3.5" />
                                  </Button>
                                ) : null}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">{CATEGORY_LABELS[e.category]}</Badge>
                            </TableCell>
                            <TableCell className="text-xs">
                              {SPLIT_MODE_LABELS[e.splitMode]}
                            </TableCell>
                            <TableCell className="text-sm">{e.payerName}</TableCell>
                            <TableCell className="text-right font-medium tabular-nums">
                              {formatMoneyCents(e.amountCents)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </TabsContent>

                <TabsContent value="settlement">
                  {!detailQuery.data.settlement ? (
                    <p className="py-6 text-center text-sm text-muted-foreground">
                      该账本尚未发起正式结算。
                    </p>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                        <span>算法：{detailQuery.data.settlement.algorithmVersion}</span>
                        <span>
                          转账总额：
                          {formatMoneyCents(detailQuery.data.settlement.transferTotalCents)}
                        </span>
                        <span>
                          进度：{detailQuery.data.settlement.paidCount} /{' '}
                          {detailQuery.data.settlement.transferCount} 笔已还
                        </span>
                      </div>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>#</TableHead>
                            <TableHead>付款方 → 收款方</TableHead>
                            <TableHead>金额</TableHead>
                            <TableHead>状态</TableHead>
                            <TableHead>登记信息</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {detailQuery.data.settlement.transfers.map((t) => (
                            <TableRow key={t.id}>
                              <TableCell className="tabular-nums">{t.sequence}</TableCell>
                              <TableCell className="font-medium">
                                {t.payerName} → {t.payeeName}
                              </TableCell>
                              <TableCell className="tabular-nums">
                                {formatMoneyCents(t.amountCents)}
                              </TableCell>
                              <TableCell>
                                <Badge variant={t.status === 'PAID' ? 'success' : 'warning'}>
                                  {t.status === 'PAID' ? '已还' : '待还'}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground">
                                {t.registeredAt
                                  ? `${t.registeredByName ?? ''} · ${formatDateTime(t.registeredAt)}`
                                  : '—'}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ImagePreviewDialog
        imageId={previewImageId}
        title="账本关联图片"
        onOpenChange={(open) => {
          if (!open) setPreviewImageId(null);
        }}
      />
    </div>
  );
}
