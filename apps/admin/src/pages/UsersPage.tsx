import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Loader2, LogOut, Search, Shield } from 'lucide-react';
import type { AdminUserItem } from '@tongzhang/contracts';
import { PaginationBar } from '@/components/PaginationBar';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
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
import {
  fetchAdminUsers,
  fetchAdminUserSessions,
  revokeAdminSession,
  revokeAllUserSessions,
} from '@/lib/api';
import { formatDateTime } from '@/lib/format';

export function UsersPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = React.useState(1);
  const [searchInput, setSearchInput] = React.useState('');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [selectedUser, setSelectedUser] = React.useState<AdminUserItem | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: ['admin', 'users', page, searchQuery],
    queryFn: () => fetchAdminUsers({ page, pageSize: 20, q: searchQuery || undefined }),
  });

  const sessionsQuery = useQuery({
    queryKey: ['admin', 'user-sessions', selectedUser?.id],
    queryFn: () => fetchAdminUserSessions(selectedUser!.id),
    enabled: Boolean(selectedUser),
  });

  const revokeOneMutation = useMutation({
    mutationFn: revokeAdminSession,
    onSuccess: () => {
      setFeedback('已撤销该会话，对应令牌将立即失效。');
      void queryClient.invalidateQueries({
        queryKey: ['admin', 'user-sessions', selectedUser?.id],
      });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
  });

  const revokeAllMutation = useMutation({
    mutationFn: revokeAllUserSessions,
    onSuccess: (res) => {
      setFeedback(`已强制下线该用户的 ${res.revokedCount} 个活跃会话。`);
      void queryClient.invalidateQueries({
        queryKey: ['admin', 'user-sessions', selectedUser?.id],
      });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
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
            <CardTitle>用户与会话管理</CardTitle>
            <CardDescription>
              查看注册账号、管理员身份、活跃会话数，并支持即时强制下线
            </CardDescription>
          </div>
          <form onSubmit={handleSearchSubmit} className="flex w-full gap-2 sm:w-80">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
              <Input
                className="pl-8"
                placeholder="搜索用户名或邮箱…"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>
            <Button type="submit" variant="secondary">
              搜索
            </Button>
          </form>
        </CardHeader>
        <CardContent>
          {usersQuery.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Skeleton key={idx} className="h-12 w-full" />
              ))}
            </div>
          ) : usersQuery.error ? (
            <Alert variant="destructive">
              <AlertDescription>
                {usersQuery.error instanceof Error ? usersQuery.error.message : '加载用户失败'}
              </AlertDescription>
            </Alert>
          ) : usersQuery.data ? (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>用户</TableHead>
                    <TableHead>角色</TableHead>
                    <TableHead>参与账本</TableHead>
                    <TableHead>活跃会话</TableHead>
                    <TableHead>通知偏好</TableHead>
                    <TableHead>注册时间</TableHead>
                    <TableHead className="text-right">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {usersQuery.data.data.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                        未找到匹配的用户
                      </TableCell>
                    </TableRow>
                  ) : (
                    usersQuery.data.data.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <Avatar>
                              <AvatarFallback>{user.username.slice(0, 2)}</AvatarFallback>
                            </Avatar>
                            <div>
                              <div className="font-medium">{user.username}</div>
                              <div className="text-xs text-muted-foreground">{user.email}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {user.isAdmin ? (
                            <Badge variant="default" className="gap-1">
                              <Shield className="size-3" />
                              管理员
                            </Badge>
                          ) : (
                            <Badge variant="secondary">普通用户</Badge>
                          )}
                        </TableCell>
                        <TableCell className="tabular-nums">{user.ledgerCount}</TableCell>
                        <TableCell>
                          <Badge variant={user.activeSessionCount > 0 ? 'success' : 'outline'}>
                            {user.activeSessionCount} 活跃
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {user.notificationEnabled ? '已开启' : '已关闭'}
                          </Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground tabular-nums">
                          {formatDateTime(user.createdAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setFeedback(null);
                              setSelectedUser(user);
                            }}
                          >
                            <KeyRound className="size-3.5" />
                            会话管理
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              <PaginationBar pagination={usersQuery.data.pagination} onPageChange={setPage} />
            </>
          ) : null}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(selectedUser)}
        onOpenChange={(open) => {
          if (!open) setSelectedUser(null);
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>会话管理 · {selectedUser?.username}</DialogTitle>
            <DialogDescription>{selectedUser?.email}</DialogDescription>
          </DialogHeader>

          {feedback ? (
            <Alert variant="success">
              <AlertDescription>{feedback}</AlertDescription>
            </Alert>
          ) : null}

          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              撤销操作会立即写入数据库并记录审计日志（ADMIN_SESSION_REVOKE）。
            </span>
            <Button
              variant="destructive"
              size="sm"
              disabled={revokeAllMutation.isPending || !selectedUser}
              onClick={() => {
                if (selectedUser) revokeAllMutation.mutate(selectedUser.id);
              }}
            >
              {revokeAllMutation.isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <LogOut className="size-3.5" />
              )}
              全部强制下线
            </Button>
          </div>

          {sessionsQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : sessionsQuery.error ? (
            <Alert variant="destructive">
              <AlertDescription>
                {sessionsQuery.error instanceof Error
                  ? sessionsQuery.error.message
                  : '加载会话失败'}
              </AlertDescription>
            </Alert>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>状态</TableHead>
                  <TableHead>创建时间</TableHead>
                  <TableHead>到期时间</TableHead>
                  <TableHead className="text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!sessionsQuery.data || sessionsQuery.data.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-6 text-center text-muted-foreground">
                      暂无会话记录
                    </TableCell>
                  </TableRow>
                ) : (
                  sessionsQuery.data.map((session) => (
                    <TableRow key={session.id}>
                      <TableCell>
                        <Badge
                          variant={
                            session.status === 'ACTIVE'
                              ? 'success'
                              : session.status === 'REVOKED'
                                ? 'destructive'
                                : 'outline'
                          }
                        >
                          {session.status === 'ACTIVE'
                            ? '活跃'
                            : session.status === 'REVOKED'
                              ? '已撤销'
                              : '已过期'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs tabular-nums">
                        {formatDateTime(session.createdAt)}
                      </TableCell>
                      <TableCell className="text-xs tabular-nums">
                        {formatDateTime(session.expiresAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        {session.status === 'ACTIVE' ? (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={revokeOneMutation.isPending}
                            onClick={() => revokeOneMutation.mutate(session.id)}
                          >
                            撤销
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {session.revokedAt ? formatDateTime(session.revokedAt) : '—'}
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
