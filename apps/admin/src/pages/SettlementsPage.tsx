import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Clock, Search } from 'lucide-react';
import { PaginationBar } from '@/components/PaginationBar';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { fetchAdminSettlements } from '@/lib/api';
import { formatDateTime, formatMoneyCents, LEDGER_STATUS_LABELS } from '@/lib/format';

export function SettlementsPage() {
  const [page, setPage] = React.useState(1);
  const [status, setStatus] = React.useState<'ALL' | 'SETTLING' | 'SETTLED'>('ALL');
  const [searchInput, setSearchInput] = React.useState('');
  const [searchQuery, setSearchQuery] = React.useState('');

  const settlementsQuery = useQuery({
    queryKey: ['admin', 'settlements', page, status, searchQuery],
    queryFn: () =>
      fetchAdminSettlements({ page, pageSize: 10, status, q: searchQuery || undefined }),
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
            <CardTitle>正式结算与还款监控</CardTitle>
            <CardDescription>
              查看所有冻结后的最少笔数结算方案、人工已还登记进度与整本结清状态
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={status}
              onValueChange={(value) => {
                setPage(1);
                setStatus(value as 'ALL' | 'SETTLING' | 'SETTLED');
              }}
            >
              <SelectTrigger className="w-36">
                <SelectValue placeholder="结算状态" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">全部状态</SelectItem>
                <SelectItem value="SETTLING">结算中</SelectItem>
                <SelectItem value="SETTLED">已结清</SelectItem>
              </SelectContent>
            </Select>
            <form onSubmit={handleSearchSubmit} className="flex gap-2">
              <div className="relative w-56">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                <Input
                  className="pl-8"
                  placeholder="搜索账本名称…"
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
        <CardContent className="space-y-4">
          {settlementsQuery.isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <Skeleton key={idx} className="h-44 w-full rounded-xl" />
              ))}
            </div>
          ) : settlementsQuery.error ? (
            <Alert variant="destructive">
              <AlertDescription>
                {settlementsQuery.error instanceof Error
                  ? settlementsQuery.error.message
                  : '加载结算数据失败'}
              </AlertDescription>
            </Alert>
          ) : settlementsQuery.data ? (
            <>
              {settlementsQuery.data.data.length === 0 ? (
                <p className="py-12 text-center text-sm text-muted-foreground">暂无正式结算批次</p>
              ) : (
                settlementsQuery.data.data.map((batch) => {
                  const percent =
                    batch.transferCount === 0
                      ? 100
                      : Math.round((batch.paidCount / batch.transferCount) * 100);
                  return (
                    <Card key={batch.id} className="shadow-none">
                      <CardHeader className="pb-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <CardTitle className="text-base">{batch.ledgerName}</CardTitle>
                            <Badge
                              variant={batch.ledgerStatus === 'SETTLED' ? 'success' : 'warning'}
                            >
                              {LEDGER_STATUS_LABELS[batch.ledgerStatus]}
                            </Badge>
                            <Badge variant="outline">{batch.algorithmVersion}</Badge>
                          </div>
                          <div className="text-xs text-muted-foreground tabular-nums">
                            发起人：{batch.createdByName} · 冻结于 {formatDateTime(batch.createdAt)}
                          </div>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                          <span>
                            总消费：
                            <strong className="font-medium text-foreground tabular-nums">
                              {formatMoneyCents(batch.expenseTotalCents)}
                            </strong>
                          </span>
                          <span>
                            应转总额：
                            <strong className="font-medium text-foreground tabular-nums">
                              {formatMoneyCents(batch.transferTotalCents)}
                            </strong>
                          </span>
                          <span>
                            还款进度：
                            <strong className="font-medium text-foreground tabular-nums">
                              {batch.paidCount} / {batch.transferCount}（{percent}%）
                            </strong>
                          </span>
                          {batch.settledAt ? (
                            <span>结清于：{formatDateTime(batch.settledAt)}</span>
                          ) : null}
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </CardHeader>
                      <CardContent>
                        {batch.transfers.length === 0 ? (
                          <p className="text-xs text-muted-foreground">
                            各成员净额均为零，无需产生转账。
                          </p>
                        ) : (
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>#</TableHead>
                                <TableHead>转账路径</TableHead>
                                <TableHead>金额</TableHead>
                                <TableHead>状态</TableHead>
                                <TableHead>登记人 / 时间</TableHead>
                                <TableHead>备注</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {batch.transfers.map((t) => (
                                <TableRow key={t.id}>
                                  <TableCell className="tabular-nums">{t.sequence}</TableCell>
                                  <TableCell className="font-medium">
                                    {t.payerName} → {t.payeeName}
                                  </TableCell>
                                  <TableCell className="font-medium tabular-nums">
                                    {formatMoneyCents(t.amountCents)}
                                  </TableCell>
                                  <TableCell>
                                    {t.status === 'PAID' ? (
                                      <Badge variant="success" className="gap-1">
                                        <CheckCircle2 className="size-3" />
                                        已还
                                      </Badge>
                                    ) : (
                                      <Badge variant="warning" className="gap-1">
                                        <Clock className="size-3" />
                                        待还
                                      </Badge>
                                    )}
                                  </TableCell>
                                  <TableCell className="text-xs text-muted-foreground">
                                    {t.registeredAt
                                      ? `${t.registeredByName ?? ''} · ${formatDateTime(t.registeredAt)}`
                                      : '—'}
                                  </TableCell>
                                  <TableCell className="text-xs text-muted-foreground">
                                    {t.registrationNote ?? '—'}
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        )}
                      </CardContent>
                    </Card>
                  );
                })
              )}
              <PaginationBar pagination={settlementsQuery.data.pagination} onPageChange={setPage} />
            </>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
