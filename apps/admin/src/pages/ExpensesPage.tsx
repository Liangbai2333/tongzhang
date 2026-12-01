import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Image as ImageIcon, Search } from 'lucide-react';
import type { Category } from '@tongzhang/contracts';
import { ImagePreviewDialog } from '@/components/ImagePreviewDialog';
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
import { fetchAdminExpenses } from '@/lib/api';
import { CATEGORY_LABELS, formatMoneyCents, SPLIT_MODE_LABELS } from '@/lib/format';

export function ExpensesPage() {
  const [page, setPage] = React.useState(1);
  const [category, setCategory] = React.useState<'ALL' | Category>('ALL');
  const [splitMode, setSplitMode] = React.useState<'ALL' | 'EQUAL' | 'SHARES' | 'AMOUNT'>('ALL');
  const [includeDeleted, setIncludeDeleted] = React.useState<'false' | 'true'>('false');
  const [searchInput, setSearchInput] = React.useState('');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [previewImage, setPreviewImage] = React.useState<{ id: string; title: string } | null>(
    null,
  );

  const expensesQuery = useQuery({
    queryKey: ['admin', 'expenses', page, category, splitMode, includeDeleted, searchQuery],
    queryFn: () =>
      fetchAdminExpenses({
        page,
        pageSize: 20,
        category,
        splitMode,
        includeDeleted,
        q: searchQuery || undefined,
      }),
  });

  function handleSearchSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>全局消费流水监控</CardTitle>
              <CardDescription>
                跨账本检索消费明细、分摊模式、软删除状态与收据凭证（精确分格式化）
              </CardDescription>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={category}
              onValueChange={(value) => {
                setPage(1);
                setCategory(value as 'ALL' | Category);
              }}
            >
              <SelectTrigger className="w-32">
                <SelectValue placeholder="类别" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">全部类别</SelectItem>
                {(Object.keys(CATEGORY_LABELS) as Category[]).map((key) => (
                  <SelectItem key={key} value={key}>
                    {CATEGORY_LABELS[key]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={splitMode}
              onValueChange={(value) => {
                setPage(1);
                setSplitMode(value as 'ALL' | 'EQUAL' | 'SHARES' | 'AMOUNT');
              }}
            >
              <SelectTrigger className="w-32">
                <SelectValue placeholder="分摊方式" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">全部分摊</SelectItem>
                <SelectItem value="EQUAL">均分</SelectItem>
                <SelectItem value="SHARES">按份</SelectItem>
                <SelectItem value="AMOUNT">按金额</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={includeDeleted}
              onValueChange={(value) => {
                setPage(1);
                setIncludeDeleted(value as 'false' | 'true');
              }}
            >
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="false">仅有效记录</SelectItem>
                <SelectItem value="true">含已删除记录</SelectItem>
              </SelectContent>
            </Select>

            <form onSubmit={handleSearchSubmit} className="flex flex-1 gap-2 sm:max-w-sm">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                <Input
                  className="pl-8"
                  placeholder="搜索标题、备注或账本名…"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
              </div>
              <Button type="submit" variant="secondary">
                搜索
              </Button>
            </form>
          </div>
        </CardHeader>
        <CardContent>
          {expensesQuery.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Skeleton key={idx} className="h-12 w-full" />
              ))}
            </div>
          ) : expensesQuery.error ? (
            <Alert variant="destructive">
              <AlertDescription>
                {expensesQuery.error instanceof Error
                  ? expensesQuery.error.message
                  : '加载消费流水失败'}
              </AlertDescription>
            </Alert>
          ) : expensesQuery.data ? (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>日期</TableHead>
                    <TableHead>消费标题</TableHead>
                    <TableHead>所属账本</TableHead>
                    <TableHead>类别 / 分摊</TableHead>
                    <TableHead>付款人 / 记录人</TableHead>
                    <TableHead>收据</TableHead>
                    <TableHead className="text-right">金额</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {expensesQuery.data.data.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                        暂无匹配的消费记录
                      </TableCell>
                    </TableRow>
                  ) : (
                    expensesQuery.data.data.map((expense) => (
                      <TableRow key={expense.id} className={expense.deletedAt ? 'opacity-60' : ''}>
                        <TableCell className="whitespace-nowrap text-xs tabular-nums">
                          {expense.occurredOn}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <span className="font-medium">{expense.title}</span>
                            {expense.deletedAt ? <Badge variant="destructive">已删除</Badge> : null}
                          </div>
                          {expense.note ? (
                            <p className="max-w-xs truncate text-xs text-muted-foreground">
                              {expense.note}
                            </p>
                          ) : null}
                        </TableCell>
                        <TableCell className="text-sm">{expense.ledgerName}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <Badge variant="outline">{CATEGORY_LABELS[expense.category]}</Badge>
                            <Badge variant="secondary">
                              {SPLIT_MODE_LABELS[expense.splitMode]}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs">
                          <div>付：{expense.payerName}</div>
                          <div className="text-muted-foreground">记：{expense.recorderName}</div>
                        </TableCell>
                        <TableCell>
                          {expense.receiptImageId ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setPreviewImage({
                                  id: expense.receiptImageId!,
                                  title: `收据 · ${expense.title}`,
                                })
                              }
                            >
                              <ImageIcon className="size-3.5" />
                              查看
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">无</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {formatMoneyCents(expense.amountCents)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              <PaginationBar pagination={expensesQuery.data.pagination} onPageChange={setPage} />
            </>
          ) : null}
        </CardContent>
      </Card>

      <ImagePreviewDialog
        imageId={previewImage?.id ?? null}
        title={previewImage?.title}
        onOpenChange={(open) => {
          if (!open) setPreviewImage(null);
        }}
      />
    </div>
  );
}
