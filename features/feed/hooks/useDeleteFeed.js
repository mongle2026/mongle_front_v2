import { useMutation, useQueryClient } from '@tanstack/react-query';

import apiClient, { getApiErrorDetail } from '../../../shared/api/client';
import { feedDetailKeys, feedHomeKeys, removeFeedItem } from '../api/feedCache';
import { archiveKeys } from '../../archive/api/archiveKeys';

/**
 * 피드 삭제. 지우면 피드 홈 목록에서 빼고, 상세 캐시를 지우고, 보관함을 다시 받게 한다.
 * 피드 상세 · 피드 홈 카드 메뉴가 같이 쓴다.
 *
 * @param {object} params
 * @param {number} params.userId 현재 사용자
 * @param {(feedId) => void} [params.onSuccess]
 * @param {(error, feedId) => void} [params.onError]
 * @returns {{ deleteFeed: (feedId) => void, isDeletingFeed: boolean }}
 */
export default function useDeleteFeed({ userId, onSuccess, onError } = {}) {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async feedId => {
      const response = await apiClient.delete(`/feed/${feedId}`);

      return response.data;
    },

    onSuccess: (_, feedId) => {
      queryClient.setQueriesData(
        { queryKey: feedHomeKeys.user(userId) },
        currentData => removeFeedItem(currentData, feedId),
      );

      queryClient.removeQueries({ queryKey: feedDetailKeys.detail(userId, feedId) });
      queryClient.invalidateQueries({ queryKey: archiveKeys.all });
      onSuccess?.(feedId);
    },

    onError: (mutationError, feedId) => {
      console.warn(
        '피드 삭제에 실패했습니다.',
        getApiErrorDetail(mutationError),
      );

      onError?.(mutationError, feedId);
    },
  });

  return {
    deleteFeed: mutation.mutate,
    isDeletingFeed: mutation.isPending,
  };
}
