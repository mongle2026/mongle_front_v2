import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import apiClient, { isApiConfigured } from '../../../../../shared/api/client';
import { resolveMediaUri, toImageSource } from '../../../../../shared/utils/media';

import { archiveKeys } from '../../../api/archiveKeys';
import { SESSION_COVER_SEED } from '../../utils/sessionCover';
import { hasId } from '../../../../../shared/utils/id';

// 모든 기록의 월 목록. GET /feed/me/months?limit=&coverSeed=&keyword=
// keyword 가 있으면 노래 제목 또는 아티스트에 검색어가 포함된 글이 있는 달만 온다.
// 글을 쓴 달만 최신 달부터 온다(month: 한국 시간 'YYYY-MM').
// 커버는 서버가 그 달 글들의 앨범 커버 중 하나를 골라 준다(앱 실행 동안 고정).
// latestFeedId: 그 달의 가장 최신 글. 모든 기록에서 그 달부터 목록을 시작할 때 커서로 쓴다.
const useMyFeedMonths = ({ userId, limit, keyword = '' }) => {
  const isConfigured = Boolean(isApiConfigured && hasId(userId));

  const { data, isPending, isFetching, isError, refetch } = useQuery({
    queryKey: archiveKeys.myFeedMonths(userId, limit, keyword),
    enabled: isConfigured,
    queryFn: async () => {
      const response = await apiClient.get('/feed/me/months', {
        params: { limit, coverSeed: SESSION_COVER_SEED, keyword: keyword || undefined },
      });
      return Array.isArray(response.data?.items) ? response.data.items : [];
    },
  });

  const months = useMemo(
    () => (data ?? []).map(item => {
      const coverUri = resolveMediaUri(item.artwork);

      return {
        month: item.month,
        feedCount: item.feedCount,
        latestFeedId: item.latestFeedId,
        imageSource: toImageSource(coverUri),
      };
    }),
    [data],
  );

  return {
    months,
    // 실패 후 다시 시도하는 동안에도 스켈레톤을 보여준다
    isMonthsLoading: isConfigured && (isPending || (data === undefined && isFetching)),
    // 처음 불러오기에 실패해 보여줄 목록이 없을 때
    isMonthsError: isConfigured && isError && data === undefined && !isFetching,
    refetchMonths: refetch,
  };
};

export default useMyFeedMonths;
