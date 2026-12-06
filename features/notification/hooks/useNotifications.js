import { useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { isApiConfigured } from '../../../shared/api/client';
import { fetchCursorPage, flattenPages, getNextCursor } from '../../../shared/api/cursorPage';

import { notificationKeys } from '../api/notificationKeys';
import { hasId } from '../../../shared/utils/id';

const NOTIFICATION_LIMIT = 20;

const fetchNotificationPage = ({ type, pageParam }) =>
  fetchCursorPage('/notification', {
    params: { limit: NOTIFICATION_LIMIT, ...(type ? { type } : {}) },
    cursor: pageParam,
  });

// 알림 목록 조회. 최근 30일 알림만 온다. type이 null이면 전체.
const useNotifications = ({ userId, type = null } = {}) => {
  const isConfigured = Boolean(isApiConfigured && hasId(userId));

  const {
    data,
    isLoading,
    isFetching,
    isError,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useInfiniteQuery({
    queryKey: notificationKeys.list(userId, type),
    initialPageParam: null,
    enabled: isConfigured,
    queryFn: ({ pageParam }) => fetchNotificationPage({ type, pageParam }),
    getNextPageParam: getNextCursor,
  });

  const notifications = useMemo(() => flattenPages(data?.pages), [data?.pages]);

  return {
    notifications,
    // 실패 후 다시 시도하는 동안에도 스켈레톤을 보여준다
    isLoading: isLoading || (isConfigured && data === undefined && isFetching),
    // 첫 페이지부터 실패해 보여줄 알림이 없을 때
    isError: isConfigured && isError && data === undefined && !isFetching,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
  };
};

export default useNotifications;
