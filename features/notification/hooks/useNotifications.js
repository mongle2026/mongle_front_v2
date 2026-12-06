import { useCallback, useMemo } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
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

/*
 * 알림 목록 조회. 최근 30일 알림만 온다. type이 null이면 전체.
 * 푸시 없이 목록에만 쌓이는 알림(야간 알림을 끈 사람의 밤 알림 등)도 보이도록
 * 화면에 돌아올 때와, 화면을 보고 있는 중에 앱이 다시 활성화될 때 다시 받는다.
 * 탭을 바꿀 때도 예전에 받아 둔 목록이 남지 않게 staleTime 을 0 으로 둔다.
 */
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
    refetch: refetchQuery,
  } = useInfiniteQuery({
    queryKey: notificationKeys.list(userId, type),
    initialPageParam: null,
    enabled: isConfigured,
    staleTime: 0,
    queryFn: ({ pageParam }) => fetchNotificationPage({ type, pageParam }),
    getNextPageParam: getNextCursor,
  });

  // refetch 는 enabled 를 무시하므로 로그인하지 않았으면 부르지 않는다
  const refetch = useCallback(
    options => (isConfigured ? refetchQuery(options) : Promise.resolve()),
    [isConfigured, refetchQuery]
  );

  // 이미 조회 중이면 새로 보내지 않는다 (처음 들어올 때 마운트 조회와 겹치지 않게)
  const refetchInBackground = useCallback(() => {
    refetch({ cancelRefetch: false });
  }, [refetch]);

  useFocusEffect(
    useCallback(() => {
      refetchInBackground();

      const subscription = AppState.addEventListener('change', nextState => {
        if (nextState === 'active') refetchInBackground();
      });

      return () => subscription.remove();
    }, [refetchInBackground])
  );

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
