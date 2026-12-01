import * as React from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { fetchAdminImageBlobUrl } from '@/lib/api';
import { Alert, AlertDescription } from './ui/alert';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';

export function ImagePreviewDialog({
  imageId,
  title,
  subtitle,
  onOpenChange,
}: {
  imageId: string | null;
  title?: string;
  subtitle?: string;
  onOpenChange: (open: boolean) => void;
}) {
  const [blobUrl, setBlobUrl] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    if (!imageId) {
      setBlobUrl(null);
      setError(null);
      return;
    }
    let active = true;
    let createdUrl: string | null = null;
    setLoading(true);
    setError(null);
    fetchAdminImageBlobUrl(imageId)
      .then((url) => {
        createdUrl = url;
        if (active) setBlobUrl(url);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : '加载图片失败');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [imageId]);

  return (
    <Dialog open={Boolean(imageId)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{title ?? '图片预览'}</DialogTitle>
          <DialogDescription>{subtitle ?? imageId}</DialogDescription>
        </DialogHeader>
        <div className="flex min-h-60 items-center justify-center rounded-lg border border-border bg-muted/40 p-4">
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              正在加载受鉴权图片…
            </div>
          ) : error ? (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : blobUrl ? (
            <img
              src={blobUrl}
              alt={title ?? '图片预览'}
              className="max-h-[60vh] max-w-full rounded-md object-contain"
            />
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
