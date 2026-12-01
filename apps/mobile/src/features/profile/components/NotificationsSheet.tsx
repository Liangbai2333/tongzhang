import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import type { NotificationItem } from '@tongzhang/contracts';
import { Button } from '@/components/Button';
import { InlineError, RequestState } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { SegmentedControl } from '@/components/SegmentedControl';
import { ui } from '@/components/Screen';
import { Sheet } from '@/components/Sheet';
import { Touch } from '@/components/Touch';
import { yuan } from '@/features/ledgers/presentation';
import { blocksContent } from '@/lib/use-online-query';
import { colors, iconSize, radius, typeScale } from '@/theme/tokens';
import { profileApi } from '../api';
import {
  applyNotificationRead,
  formatNotificationTime,
  notificationErrorFeedback,
  notificationTargetRoute,
} from '../notifications';
import { profileKeys } from '../query-keys';

type NotificationsSheetProps = {
  visible: boolean;
  userId: string;
  onClose: () => void;
};

/**
 * In-app settlement reminder list sheet (A33 / A34).
 * Supports unreadOnly filter, cursor pagination, manual retry, mark-read and deep link to settlement.
 */
export function NotificationsSheet({ visible, userId, onClose }: NotificationsSheetProps) {
  const client = useQueryClient();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [readOverrides, setReadOverrides] = useState<Record<string, string>>({});
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const activeUserIdRef = useRef(userId);
  const markingLockRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (activeUserIdRef.current === userId) return;
    activeUserIdRef.current = userId;
    markingLockRef.current = false;
    setUnreadOnly(false);
    setReadOverrides({});
    setMarkingId(null);
    setActionError(null);
  }, [userId]);

  useEffect(() => {
    if (!visible) setActionError(null);
  }, [visible]);

  const query = useInfiniteQuery({
    queryKey: profileKeys.notifications(userId, unreadOnly),
    queryFn: ({ pageParam }) =>
      profileApi.listNotifications({
        params: {},
        query: {
          unreadOnly: unreadOnly ? 'true' : 'false',
          limit: 20,
          cursor: pageParam,
        },
        body: undefined,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.page.nextCursor ?? undefined,
    enabled: visible,
    staleTime: 0,
    retry: false,
    gcTime: 0,
  });

  const loading = visible && blocksContent(query);
  const failed = query.isError && !query.isFetchNextPageError;
  const rawItems = query.data?.pages.flatMap((page) => page.data) ?? [];
  const items = rawItems
    .reduce<NotificationItem[]>((acc, item) => {
      const override = readOverrides[item.id];
      const next = override ? (applyNotificationRead([item], item.id, override)[0] ?? item) : item;
      acc.push(next);
      return acc;
    }, [])
    .filter((item) => (!unreadOnly ? true : item.readAt === null));

  async function openNotification(item: NotificationItem) {
    if (markingLockRef.current || markingId !== null) return;
    const requestUserId = userId;
    setActionError(null);
    if (item.readAt === null) {
      markingLockRef.current = true;
      setMarkingId(item.id);
      try {
        const result = await profileApi.markNotificationRead({
          params: { notificationId: item.id },
          query: {},
          body: undefined,
        });
        if (!mountedRef.current || activeUserIdRef.current !== requestUserId) return;
        setReadOverrides((prev) => ({
          ...prev,
          [result.data.notificationId]: prev[result.data.notificationId] ?? result.data.readAt,
        }));
        void client.invalidateQueries({ queryKey: ['user', requestUserId, 'notifications'] });
      } catch (cause) {
        if (mountedRef.current && activeUserIdRef.current === requestUserId) {
          setActionError(notificationErrorFeedback(cause).message);
        }
        return;
      } finally {
        if (mountedRef.current && activeUserIdRef.current === requestUserId) {
          markingLockRef.current = false;
          setMarkingId(null);
        }
      }
    }
    if (!mountedRef.current || activeUserIdRef.current !== requestUserId) return;
    onClose();
    router.push(notificationTargetRoute(item));
  }

  const listFeedback = failed ? notificationErrorFeedback(query.error) : null;
  const nextPageFeedback = query.isFetchNextPageError
    ? notificationErrorFeedback(query.error)
    : null;

  return (
    <Sheet
      visible={visible}
      title="站内提醒"
      headerAction={
        <Touch
          accessibilityRole="button"
          accessibilityLabel="刷新提醒"
          hitSlop={6}
          style={s.refresh}
          disabled={query.isFetching || markingId !== null}
          onPress={() => {
            setActionError(null);
            void query.refetch();
          }}
        >
          <Icon name="refresh" size={iconSize.inline} color={colors.muted} />
        </Touch>
      }
      onClose={() => {
        if (!markingLockRef.current && markingId === null) onClose();
      }}
    >
      <SegmentedControl
        segments={[
          { value: false, label: '全部' },
          { value: true, label: '仅看未读' },
        ]}
        value={unreadOnly}
        disabled={markingId !== null}
        onChange={(next) => {
          setActionError(null);
          setUnreadOnly(next);
        }}
      />
      <InlineError message={actionError} />
      {loading ? (
        <RequestState loading title="正在读取站内提醒" description="请稍候。" />
      ) : listFeedback ? (
        <View style={s.errorBox}>
          <InlineError message={listFeedback.message} />
          <Button
            compact
            title={listFeedback.actionLabel ?? '手动重试'}
            variant="secondary"
            onPress={() => {
              setActionError(null);
              void query.refetch();
            }}
          />
        </View>
      ) : items.length === 0 ? (
        <View style={s.empty}>
          <View style={s.emptyIcon}>
            <Icon name={unreadOnly ? 'checkCircle' : 'bell'} size={iconSize.control} />
          </View>
          <Text style={s.emptyTitle}>{unreadOnly ? '暂无未读提醒' : '暂无站内提醒'}</Text>
          <Text style={s.emptyText}>
            {unreadOnly ? '所有待还提醒都已查看。' : '有人提醒你还款时，会显示在这里。'}
          </Text>
        </View>
      ) : (
        <View style={s.list}>
          {items.map((item) => {
            const unread = item.readAt === null;
            return (
              <Touch
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`${item.ledgerName} ${item.actorName} 提醒待还 ${yuan(item.amountCents)} ${unread ? '未读' : '已读'}`}
                disabled={markingId !== null}
                style={[s.item, unread && s.itemUnread]}
                onPress={() => {
                  void openNotification(item);
                }}
              >
                <View style={[s.itemIcon, unread && s.itemIconUnread]}>
                  <Icon name="bell" size={iconSize.inline} />
                </View>
                <View style={ui.grow}>
                  <View style={ui.between}>
                    <Text numberOfLines={1} style={[ui.strong, ui.grow]}>
                      {item.ledgerName}
                    </Text>
                    <Text style={s.time}>{formatNotificationTime(item.createdAt)}</Text>
                  </View>
                  <Text style={s.itemText}>
                    {item.actorName} 提醒你处理待还转账 {yuan(item.amountCents)}
                  </Text>
                  {item.note && <Text style={ui.caption}>备注：{item.note}</Text>}
                </View>
                {markingId === item.id ? (
                  <Text style={s.time}>处理中</Text>
                ) : (
                  unread && <View accessibilityLabel="未读" style={s.dot} />
                )}
              </Touch>
            );
          })}
          {nextPageFeedback && <InlineError message={nextPageFeedback.message} />}
          {query.hasNextPage && (
            <Button
              compact
              title={query.isFetchNextPageError ? '重试加载更多' : '加载更多'}
              variant="secondary"
              loading={query.isFetchingNextPage}
              disabled={markingId !== null}
              onPress={() => {
                void query.fetchNextPage();
              }}
            />
          )}
        </View>
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  refresh: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  errorBox: { gap: 10 },
  empty: { alignItems: 'center', gap: 6, paddingVertical: 26 },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    marginBottom: 4,
  },
  emptyTitle: { ...typeScale.body, fontWeight: '600', color: colors.text },
  emptyText: { ...typeScale.caption, color: colors.muted },
  list: { backgroundColor: colors.background, borderRadius: radius.lg, overflow: 'hidden' },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    minHeight: 64,
  },
  itemUnread: { backgroundColor: colors.primarySoft },
  itemIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  itemIconUnread: { backgroundColor: colors.primary },
  itemText: { ...typeScale.body, color: colors.text },
  time: { ...typeScale.caption, color: colors.muted },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.danger },
});
