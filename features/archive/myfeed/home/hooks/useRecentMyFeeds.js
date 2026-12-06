import { useQuery } from '@tanstack/react-query';
import apiClient, { isApiConfigured } from '../../../../../shared/api/client';

import { archiveKeys } from '../../../api/archiveKeys';
import { hasId } from '../../../../../shared/utils/id';

// 보관함 최근 기록. GET /feed/me?limit=
// 편지는 들어가지 않고 내가 쓴 피드만 최신순으로 온다.
const useRecentMyFeeds = ({ userId, limit }) => {
  const isConfigured = Boolean(isApiConfigured && hasId(userId));

  const { data, isPending, isFetching, isError, refetch } = useQuery({
    queryKey: archiveKeys.recentMyFeeds(userId, limit),
    enabled: isConfigured,
    queryFn: async () => {
      const response = await apiClient.get('/feed/me', { params: { limit } });
      return Array.isArray(response.data?.items) ? response.data.items : [];
    },
  });

  return {
    recentFeeds: data ?? [],
    // 실패 후 다시 시도하는 동안에도 스켈레톤을 보여준다
    isRecentFeedsLoading: isConfigured && (isPending || (data === undefined && isFetching)),
    // 처음 불러오기에 실패해 보여줄 목록이 없을 때
    isRecentFeedsError: isConfigured && isError && data === undefined && !isFetching,
    refetchRecentFeeds: refetch,
  };
};

export default useRecentMyFeeds;
