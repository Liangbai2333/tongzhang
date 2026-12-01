import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Code2, Search } from 'lucide-react';
import type { AdminAuditLogItem } from '@tongzhang/contracts';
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
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { fetchAdminAuditLogs } from '@/lib/api';
import { formatDateTime } from '@/lib/format';

export function AuditLogsPage() {
  const [page, setPage] = React.useState(1);
  const [searchInput, setSearchInput] = React.useState('');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [selectedLog, setSelectedLog] = React.useState<AdminAuditLogItem | null>(null);

  const logsQuery = useQuery({
    queryKey: ['admin', 'audit-logs', page, searchQuery],
    queryFn: () => fetchAdminAuditLogs({ page, pageSize: 25, q: searchQuery || undefined }),
  });

  function handleSearchSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>审计日志（operation_logs）</CardTitle>
            <CardDescription>
              所有与业务写入同事务提交的操作审计记录，支持按操作人、动作或 Request ID 检索
            </CardDescription>
          </div>
          <form onSubmit={handleSearchSubmit} className="flex w-full gap-2 sm:w-80">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
              <Input
                className="pl-8"
                placeholder="动作 / 操作人 / Request ID…"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>
            <Button type="submit" variant="secondary">
              检索
            </Button>
          </form>
        </CardHeader>
        <CardContent>
          {logsQuery.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Skeleton key={idx} className="h-12 w-full" />
              ))}
            </div>
          ) : logsQuery.error ? (
            <Alert variant="destructive">
              <AlertDescription>
                {logsQuery.error instanceof Error ? logsQuery.error.message : '加载审计日志失败'}
              </AlertDescription>
            </Alert>
          ) : logsQuery.data ? (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>时间</TableHead>
                    <TableHead>操作人</TableHead>
                    <TableHead>动作</TableHead>
                    <TableHead>目标类型</TableHead>
                    <TableHead>关联账本</TableHead>
                    <TableHead>Request ID</TableHead>
                    <TableHead className="text-right">载荷</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logsQuery.data.data.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                        暂无审计日志
                      </TableCell>
                    </TableRow>
                  ) : (
                    logsQuery.data.data.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground tabular-nums">
                          {formatDateTime(log.createdAt)}
                        </TableCell>
                        <TableCell>
                          <div className="text-sm font-medium">{log.actorName}</div>
                          <div className="text-xs text-muted-foreground">{log.actorEmail}</div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={log.action.startsWith('ADMIN_') ? 'default' : 'outline'}>
                            {log.action}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {log.targetType}
                        </TableCell>
                        <TableCell className="text-sm">{log.ledgerName ?? '—'}</TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {log.requestId.slice(0, 8)}…
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="outline" size="sm" onClick={() => setSelectedLog(log)}>
                            <Code2 className="size-3.5" />
                            详情
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              <PaginationBar pagination={logsQuery.data.pagination} onPageChange={setPage} />
            </>
          ) : null}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(selectedLog)}
        onOpenChange={(open) => {
          if (!open) setSelectedLog(null);
        }}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{selectedLog?.action}</DialogTitle>
            <DialogDescription>
              Request ID: {selectedLog?.requestId} ·{' '}
              {formatDateTime(selectedLog?.createdAt ?? null)}
            </DialogDescription>
          </DialogHeader>
          {selectedLog ? (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-muted/40 p-3">
                <div>
                  <span className="text-muted-foreground">操作人：</span>
                  <span className="font-medium">{selectedLog.actorName}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">目标类型：</span>
                  <span className="font-medium">{selectedLog.targetType}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-muted-foreground">目标 ID：</span>
                  <span className="font-mono">{selectedLog.targetId ?? '—'}</span>
                </div>
              </div>
              <div>
                <div className="mb-1.5 font-medium">details JSON</div>
                <pre className="max-h-72 overflow-auto rounded-lg border border-border bg-muted p-3 font-mono text-xs">
                  {JSON.stringify(selectedLog.details, null, 2)}
                </pre>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
