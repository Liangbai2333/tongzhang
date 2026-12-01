import * as React from 'react';
import { AlertCircle, Loader2, ShieldCheck } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export function LoginPage() {
  const { login } = useAuth();
  const [account, setAccount] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!account.trim() || !password) {
      setError('请输入管理员账号与密码');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await login(account.trim(), password);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('登录失败，请检查后端服务是否已启动');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/30 p-4">
      <div className="mb-6 flex items-center gap-2.5">
        <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
          <ShieldCheck className="size-5" />
        </div>
        <div>
          <h1 className="text-lg font-semibold leading-tight">同账 · 运营管理后台</h1>
          <p className="text-xs text-muted-foreground">TongZhang Operations Console</p>
        </div>
      </div>

      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>管理员登录</CardTitle>
          <CardDescription>
            使用已加入服务端{' '}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">ADMIN_USER_IDS</code>{' '}
            白名单的真实账号登录。
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            {error ? (
              <Alert variant="destructive">
                <AlertCircle className="size-4 shrink-0" />
                <div>
                  <AlertTitle>登录受阻</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </div>
              </Alert>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="admin-account">邮箱或用户名</Label>
              <Input
                id="admin-account"
                autoComplete="username"
                placeholder="admin@example.com"
                value={account}
                onChange={(e) => setAccount(e.target.value)}
                disabled={submitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-password">密码</Label>
              <Input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                placeholder="输入账号密码"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
              />
            </div>
          </CardContent>
          <CardFooter className="flex-col gap-3">
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? <Loader2 className="size-4 animate-spin" /> : null}
              {submitting ? '正在验证管理员权限…' : '登录后台'}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              仅在线校验真实会话，非白名单账号将被服务端直接拒绝（403）。
            </p>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
