import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  FileClock,
  Image as ImageIcon,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Moon,
  Receipt,
  RefreshCw,
  Scale,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { fetchHealthReady } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { AuditLogsPage } from '@/pages/AuditLogsPage';
import { ExpensesPage } from '@/pages/ExpensesPage';
import { ImagesPage } from '@/pages/ImagesPage';
import { LedgersPage } from '@/pages/LedgersPage';
import { LoginPage } from '@/pages/LoginPage';
import { OverviewPage } from '@/pages/OverviewPage';
import { SettlementsPage } from '@/pages/SettlementsPage';
import { UsersPage } from '@/pages/UsersPage';

const NAV_ITEMS = [
  { id: 'overview', label: '运营总览', icon: LayoutDashboard },
  { id: 'users', label: '用户与会话', icon: Users },
  { id: 'ledgers', label: '账本管理', icon: BookOpen },
  { id: 'expenses', label: '消费流水', icon: Receipt },
  { id: 'settlements', label: '结算与还款', icon: Scale },
  { id: 'images', label: '图片与清理', icon: ImageIcon },
  { id: 'audit-logs', label: '审计日志', icon: FileClock },
] as const;

type NavId = (typeof NAV_ITEMS)[number]['id'];

export function App() {
  const { admin, status, logout } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = React.useState<NavId>('overview');
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const [dark, setDark] = React.useState(false);

  const healthQuery = useQuery({
    queryKey: ['health', 'ready'],
    queryFn: fetchHealthReady,
    refetchInterval: 30_000,
    enabled: status === 'authenticated',
  });

  React.useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  if (status === 'checking') {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        正在在线核验管理员会话…
      </div>
    );
  }

  if (status === 'unauthenticated' || !admin) {
    return <LoginPage />;
  }

  const activeNav = NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0];

  function handleNavigate(tab: string) {
    if (NAV_ITEMS.some((item) => item.id === tab)) {
      setActiveTab(tab as NavId);
      setMobileNavOpen(false);
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center gap-2.5 px-4">
        <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <ShieldCheck className="size-4" />
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">同账后台管理</div>
          <div className="truncate text-[11px] text-muted-foreground">Operations Console</div>
        </div>
      </div>
      <Separator />
      <nav className="flex-1 space-y-1 p-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors cursor-pointer',
                isActive
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
      <Separator />
      <div className="p-3">
        <div className="flex items-center gap-2.5 rounded-lg border border-border bg-muted/40 p-2.5">
          <Avatar>
            <AvatarFallback>{admin.user.username.slice(0, 2)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-medium">{admin.user.username}</div>
            <div className="truncate text-[11px] text-muted-foreground">{admin.user.email}</div>
          </div>
          <Button variant="ghost" size="icon" title="退出登录" onClick={() => void logout()}>
            <LogOut className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-border bg-card md:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile drawer sidebar */}
      {mobileNavOpen ? (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative z-10 w-64 bg-card shadow-lg">
            <Button
              variant="ghost"
              size="icon"
              className="absolute top-2.5 right-2.5"
              onClick={() => setMobileNavOpen(false)}
            >
              <X className="size-4" />
            </Button>
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-border bg-background/90 px-4 backdrop-blur-sm lg:px-6">
          <div className="flex items-center gap-2.5">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setMobileNavOpen(true)}
            >
              <Menu className="size-5" />
            </Button>
            <h1 className="text-base font-semibold">{activeNav.label}</h1>
          </div>

          <div className="flex items-center gap-2">
            <Badge
              variant={healthQuery.data?.ok ? 'success' : 'destructive'}
              className="hidden sm:inline-flex"
            >
              {healthQuery.data?.ok ? 'API & DB 正常' : 'DB 状态异常'}
            </Badge>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void queryClient.invalidateQueries({ queryKey: ['admin'] })}
            >
              <RefreshCw className="size-3.5" />
              <span className="hidden sm:inline">刷新</span>
            </Button>
            <Button
              variant="outline"
              size="icon"
              title="切换深浅主题"
              onClick={() => setDark((prev) => !prev)}
            >
              {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 lg:p-6">
          {activeTab === 'overview' ? <OverviewPage onNavigate={handleNavigate} /> : null}
          {activeTab === 'users' ? <UsersPage /> : null}
          {activeTab === 'ledgers' ? <LedgersPage /> : null}
          {activeTab === 'expenses' ? <ExpensesPage /> : null}
          {activeTab === 'settlements' ? <SettlementsPage /> : null}
          {activeTab === 'images' ? <ImagesPage /> : null}
          {activeTab === 'audit-logs' ? <AuditLogsPage /> : null}
        </main>
      </div>
    </div>
  );
}
