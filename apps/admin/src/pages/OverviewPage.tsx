import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowRight,
  Bell,
  BookOpen,
  Image as ImageIcon,
  Receipt,
  Scale,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { fetchAdminOverview } from '@/lib/api';
import {
  CATEGORY_LABELS,
  centsToChartYuan,
  formatBytes,
  formatDateTime,
  formatMoneyCents,
} from '@/lib/format';

const CHART_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--muted-foreground)',
];

export function OverviewPage({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: fetchAdminOverview,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-32 rounded-xl" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-7">
          <Skeleton className="h-80 rounded-xl lg:col-span-4" />
          <Skeleton className="h-80 rounded-xl lg:col-span-3" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {error instanceof Error ? error.message : '加载总览数据失败'}
        </AlertDescription>
      </Alert>
    );
  }

  const dailyChartData = data.recentDailyExpenses.map((d) => ({
    date: d.date.slice(5),
    yuan: centsToChartYuan(d.amountCents),
    count: d.expenseCount,
  }));

  const categoryChartData = data.categoryBreakdown.map((c) => ({
    name: CATEGORY_LABELS[c.category],
    yuan: centsToChartYuan(c.amountCents),
    amountCents: c.amountCents,
    count: c.expenseCount,
  }));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">注册用户</CardTitle>
            <Users className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">{data.users.total}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              活跃会话 {data.users.activeSessions} · 近 7 日新增 {data.users.newLast7Days}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">共享账本</CardTitle>
            <BookOpen className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">{data.ledgers.total}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              进行中 {data.ledgers.active} · 结算中 {data.ledgers.settling} · 已结清{' '}
              {data.ledgers.settled}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              累计有效消费
            </CardTitle>
            <Receipt className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">
              {formatMoneyCents(data.expenses.totalAmountCents)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              共 {data.expenses.totalCount} 笔未删除记录
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              结算与图片存储
            </CardTitle>
            <Scale className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">
              {formatMoneyCents(data.settlements.pendingAmountCents)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              待还 {data.settlements.pendingTransferCount} 笔 / 已还{' '}
              {data.settlements.paidTransferCount} 笔 · 图片 {formatBytes(data.images.totalBytes)}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-muted p-2">
              <ImageIcon className="size-4 text-muted-foreground" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">图片资源</div>
              <div className="text-sm font-semibold">
                {data.images.totalCount} 张（可清理 {data.images.unboundCleanableCount}）
              </div>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => onNavigate('images')}>
            管理 <ArrowRight className="size-3.5" />
          </Button>
        </Card>

        <Card className="flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-muted p-2">
              <Bell className="size-4 text-muted-foreground" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">催还提醒通知</div>
              <div className="text-sm font-semibold">
                共 {data.notifications.totalCount} 条（未读 {data.notifications.unreadCount}）
              </div>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => onNavigate('settlements')}>
            查看 <ArrowRight className="size-3.5" />
          </Button>
        </Card>

        <Card className="flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-muted p-2">
              <Activity className="size-4 text-muted-foreground" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">正式结算批次</div>
              <div className="text-sm font-semibold">
                {data.settlements.batchCount} 批（已还{' '}
                {formatMoneyCents(data.settlements.paidAmountCents)}）
              </div>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => onNavigate('settlements')}>
            明细 <ArrowRight className="size-3.5" />
          </Button>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-7">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>近 14 日消费趋势</CardTitle>
            <CardDescription>按消费发生日期汇总的有效金额（单位：元）</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {dailyChartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                近 14 天暂无消费记录
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="date"
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                    stroke="var(--muted-foreground)"
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                    stroke="var(--muted-foreground)"
                    tickFormatter={(v: number) => `¥${v}`}
                  />
                  <Tooltip
                    formatter={(value) => [`¥${Number(value ?? 0).toFixed(2)}`, '消费额']}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid var(--border)',
                      backgroundColor: 'var(--card)',
                    }}
                  />
                  <Bar dataKey="yuan" fill="var(--chart-1)" radius={[6, 6, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>消费类别分布</CardTitle>
            <CardDescription>全平台有效消费按 6 大类别聚合</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {categoryChartData.length === 0 ? (
              <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">
                暂无类别统计数据
              </div>
            ) : (
              <>
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={categoryChartData}
                      layout="vertical"
                      margin={{ top: 4, right: 12, left: 8, bottom: 4 }}
                    >
                      <XAxis type="number" hide />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={44}
                        tickLine={false}
                        axisLine={false}
                        fontSize={12}
                        stroke="var(--muted-foreground)"
                      />
                      <Tooltip
                        formatter={(value) => [`¥${Number(value ?? 0).toFixed(2)}`, '总额']}
                        contentStyle={{
                          borderRadius: '8px',
                          border: '1px solid var(--border)',
                          backgroundColor: 'var(--card)',
                        }}
                      />
                      <Bar dataKey="yuan" radius={[0, 6, 6, 0]} barSize={16}>
                        {categoryChartData.map((entry, idx) => (
                          <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {categoryChartData.map((item, idx) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between rounded-md border border-border px-2.5 py-1.5"
                    >
                      <span className="flex items-center gap-1.5">
                        <span
                          className="size-2 rounded-full"
                          style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                        />
                        {item.name} ({item.count})
                      </span>
                      <span className="font-medium tabular-nums">
                        {formatMoneyCents(item.amountCents)}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>最新审计动态</CardTitle>
            <CardDescription>来自 PostgreSQL operation_logs 的实时操作记录</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => onNavigate('audit-logs')}>
            查看全部日志
          </Button>
        </CardHeader>
        <CardContent>
          {data.recentAuditLogs.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">暂无审计记录</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>时间</TableHead>
                  <TableHead>操作人</TableHead>
                  <TableHead>动作</TableHead>
                  <TableHead>目标</TableHead>
                  <TableHead>账本</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.recentAuditLogs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground tabular-nums">
                      {formatDateTime(log.createdAt)}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{log.actorName}</div>
                      <div className="text-xs text-muted-foreground">{log.actorEmail}</div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{log.action}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {log.targetType}
                    </TableCell>
                    <TableCell className="text-sm">{log.ledgerName ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
