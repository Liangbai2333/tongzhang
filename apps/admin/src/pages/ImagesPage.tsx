import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Loader2, Trash2 } from 'lucide-react';
import { ImagePreviewDialog } from '@/components/ImagePreviewDialog';
import { PaginationBar } from '@/components/PaginationBar';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { fetchAdminImages, fetchAdminOverview, triggerAdminImageCleanup } from '@/lib/api';
import { formatBytes, formatDateTime, IMAGE_KIND_LABELS } from '@/lib/format';

export function ImagesPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = React.useState(1);
  const [kind, setKind] = React.useState<'ALL' | 'COVER' | 'RECEIPT' | 'AVATAR'>('ALL');
  const [bound, setBound] = React.useState<'ALL' | 'BOUND' | 'UNBOUND'>('ALL');
  const [previewId, setPreviewId] = React.useState<string | null>(null);
  const [cleanupResult, setCleanupResult] = React.useState<string | null>(null);

  const overviewQuery = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: fetchAdminOverview,
  });

  const imagesQuery = useQuery({
    queryKey: ['admin', 'images', page, kind, bound],
    queryFn: () => fetchAdminImages({ page, pageSize: 20, kind, bound }),
  });

  const cleanupMutation = useMutation({
    mutationFn: triggerAdminImageCleanup,
    onSuccess: (res) => {
      setCleanupResult(`清理完成：共删除 ${res.deletedCount} 张超过 24 小时未绑定的临时图片。`);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'images'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] });
    },
  });

  const stats = overviewQuery.data?.images;

  return (
    <div className="space-y-4">
      {stats ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="p-4">
            <div className="text-xs text-muted-foreground">图片总数 / 总体积</div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {stats.totalCount} 张 · {formatBytes(stats.totalBytes)}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-muted-foreground">分类统计</div>
            <div className="mt-1 text-sm font-medium">
              封面 {stats.coverCount} · 收据 {stats.receiptCount} · 头像 {stats.avatarCount}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-muted-foreground">未绑定临时图片</div>
            <div className="mt-1 text-xl font-bold tabular-nums">{stats.unboundCount} 张</div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-muted-foreground">可立即清理（&gt; 24h 未绑定）</div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {stats.unboundCleanableCount} 张
            </div>
          </Card>
        </div>
      ) : null}

      <Card>
        <CardHeader className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle>图片资源与临时文件清理</CardTitle>
            <CardDescription>
              所有图片以 bytea 独立存储，列表不返回二进制内容，支持受鉴权预览与一键清理
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={kind}
              onValueChange={(value) => {
                setPage(1);
                setKind(value as 'ALL' | 'COVER' | 'RECEIPT' | 'AVATAR');
              }}
            >
              <SelectTrigger className="w-32">
                <SelectValue placeholder="用途" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">全部用途</SelectItem>
                <SelectItem value="COVER">账本封面</SelectItem>
                <SelectItem value="RECEIPT">消费收据</SelectItem>
                <SelectItem value="AVATAR">用户头像</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={bound}
              onValueChange={(value) => {
                setPage(1);
                setBound(value as 'ALL' | 'BOUND' | 'UNBOUND');
              }}
            >
              <SelectTrigger className="w-32">
                <SelectValue placeholder="绑定状态" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">全部状态</SelectItem>
                <SelectItem value="BOUND">已绑定</SelectItem>
                <SelectItem value="UNBOUND">未绑定</SelectItem>
              </SelectContent>
            </Select>

            <Button
              variant="destructive"
              size="sm"
              disabled={cleanupMutation.isPending}
              onClick={() => {
                setCleanupResult(null);
                cleanupMutation.mutate();
              }}
            >
              {cleanupMutation.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Trash2 className="size-4" />
              )}
              清理过期临时图片
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {cleanupResult ? (
            <Alert variant="success">
              <AlertDescription>{cleanupResult}</AlertDescription>
            </Alert>
          ) : null}
          {cleanupMutation.error ? (
            <Alert variant="destructive">
              <AlertDescription>
                {cleanupMutation.error instanceof Error
                  ? cleanupMutation.error.message
                  : '执行清理失败'}
              </AlertDescription>
            </Alert>
          ) : null}

          {imagesQuery.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, idx) => (
                <Skeleton key={idx} className="h-12 w-full" />
              ))}
            </div>
          ) : imagesQuery.error ? (
            <Alert variant="destructive">
              <AlertDescription>
                {imagesQuery.error instanceof Error
                  ? imagesQuery.error.message
                  : '加载图片列表失败'}
              </AlertDescription>
            </Alert>
          ) : imagesQuery.data ? (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>用途</TableHead>
                    <TableHead>格式 / 尺寸</TableHead>
                    <TableHead>体积</TableHead>
                    <TableHead>绑定状态</TableHead>
                    <TableHead>所属账本 / 上传者</TableHead>
                    <TableHead>上传时间</TableHead>
                    <TableHead className="text-right">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {imagesQuery.data.data.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                        暂无图片资源
                      </TableCell>
                    </TableRow>
                  ) : (
                    imagesQuery.data.data.map((img) => (
                      <TableRow key={img.id}>
                        <TableCell>
                          <Badge variant="outline">{IMAGE_KIND_LABELS[img.kind]}</Badge>
                        </TableCell>
                        <TableCell className="text-xs tabular-nums">
                          <div>{img.mimeType}</div>
                          <div className="text-muted-foreground">
                            {img.width} × {img.height}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs tabular-nums">
                          {formatBytes(img.byteSize)}
                        </TableCell>
                        <TableCell>
                          {img.isBound ? (
                            <Badge variant="success">已绑定</Badge>
                          ) : img.isCleanable ? (
                            <Badge variant="destructive">可清理</Badge>
                          ) : (
                            <Badge variant="warning">临时未绑定</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          <div>{img.ledgerName ?? '未归属账本'}</div>
                          <div className="text-muted-foreground">上传：{img.uploaderName}</div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground tabular-nums">
                          {formatDateTime(img.createdAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="outline" size="sm" onClick={() => setPreviewId(img.id)}>
                            <Eye className="size-3.5" />
                            预览
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              <PaginationBar pagination={imagesQuery.data.pagination} onPageChange={setPage} />
            </>
          ) : null}
        </CardContent>
      </Card>

      <ImagePreviewDialog
        imageId={previewId}
        title="图片资源预览"
        onOpenChange={(open) => {
          if (!open) setPreviewId(null);
        }}
      />
    </div>
  );
}
