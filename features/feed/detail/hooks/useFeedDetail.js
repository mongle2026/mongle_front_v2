import apiClient, { getApiErrorDetail, isApiConfigured } from '../../../../shared/api/client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  feedDetailKeys,
  feedHomeKeys,
  findFeedItemInHomeCache,
  removeFeedItem,
} from '../../api/feedCache';
import { fetchFeedDetail } from '../../api/fetchFeedDetail';
import { archiveKeys } from '../../../archive/api/archiveKeys';
import { hasId } from '../../../../shared/utils/id';

const DETAIL_STALE_TIME = 2 * 60 * 1000;
const DETAIL_GC_TIME = 30 * 60 * 1000;

export default function useFeedDetail({ feedId, userId, onDeleteSuccess, onDeleteError }) {
  const queryClient = useQueryClient();
  const isConfigured = isApiConfigured;
  const detailQueryKey = feedDetailKeys.detail(userId, feedId);

  const {
    data: feed,
    isLoading: isQueryLoading,
    isFetching,
    error,
    refetch,
  } = useQuery({
    queryKey: detailQueryKey,

    queryFn: () => fetchFeedDetail(feedId),

    // 로그인하지 않아도(userId 없음) 볼 수 있다
    enabled: isConfigured && hasId(feedId),

    placeholderData: () => findFeedItemInHomeCache(
      queryClient,
      userId,
      feedId,
    ) ?? undefined,

    staleTime: DETAIL_STALE_TIME,
    gcTime: DETAIL_GC_TIME,
  });

  const deleteFeedMutation = useMutation({
    mutationFn: async () => {
      const response = await apiClient.delete(`/feed/${feedId}`);

      return response.data;
    },

    onSuccess: () => {
      queryClient.setQueriesData(
        { queryKey: feedHomeKeys.user(userId) },
        currentData => removeFeedItem(currentData, feedId),
      );

      queryClient.removeQueries({ queryKey: detailQueryKey });
      queryClient.invalidateQueries({ queryKey: archiveKeys.all });
      onDeleteSuccess?.();
    },

    onError: mutationError => {
      console.warn(
        '피드 삭제에 실패했습니다.',
        getApiErrorDetail(mutationError),
      );

      onDeleteError?.(mutationError);
    },
  });

  // 실패 후 다시 시도하는 동안에도 스켈레톤을 보여준다
  const isLoading = isQueryLoading || (feed === undefined && isFetching);

  return {
    feed,
    isConfigured,
    isLoading,
    error,
    refetch,
    deleteFeed: deleteFeedMutation.mutate,
    isDeletingFeed: deleteFeedMutation.isPending,
  };
}