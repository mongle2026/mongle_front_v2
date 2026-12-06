import { useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { isApiConfigured } from '../../../../../../shared/api/client';
import { fetchCursorPage, flattenPages, getNextCursor } from '../../../../../../shared/api/cursorPage';

import { archiveKeys } from '../../../../api/archiveKeys';
import { hasId } from '../../../../../../shared/utils/id';

const GENRE_FEED_LIMIT = 20;
const DEFAULT_SORT = 'latest';

const fetchGenreFeedPage = ({ genre, sort, pageParam }) =>
  fetchCursorPage('/feed/me', {
    params: { genre, sort, limit: GENRE_FEED_LIMIT },
    cursor: pageParam,
  });

const isGenreFeedsConfigured = ({ userId, genre }) =>
  Boolean(isApiConfigured && hasId(userId) && genre);

const getGenreFeedsQueryOptions = ({ userId, genre, sort }) => ({
  queryKey: archiveKeys.genreFeeds(userId, genre, sort),
  initialPageParam: null,
  queryFn: ({ pageParam }) => fetchGenreFeedPage({ genre, sort, pageParam }),
  getNextPageParam: getNextCursor,
});

// 장르를 누르는 순간 첫 페이지를 불러오기 시작해서, 화면이 넘어오는 동안 받아 둔다
export const prefetchGenreFeeds = (queryClient, { userId, genre, sort = DEFAULT_SORT }) => {
  if (!isGenreFeedsConfigured({ userId, genre })) return;
  void queryClient.prefetchInfiniteQuery(getGenreFeedsQueryOptions({ userId, genre, sort }));
};

// 선택한 장르의 기록. GET /feed/me?genre=&sort=&cursor=&limit=
// 그 장르 곡을 첨부한 내 피드만 온다.
// sort: latest(최신순) / oldest(오래된순) / title(노래 제목순: 한글 → 영문 → 숫자·기호)
const useGenreFeeds = ({ userId, genre, sort = DEFAULT_SORT }) => {
  const isConfigured = isGenreFeedsConfigured({ userId, genre });

  const {
    data,
    isPending,
    isFetching,
    isError,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useInfiniteQuery({
    ...getGenreFeedsQueryOptions({ userId, genre, sort }),
    enabled: isConfigured,
  });

  const feeds = useMemo(() => flattenPages(data?.pages), [data?.pages]);

  return {
    feeds,
    // 처음 불러오는 중 (스켈레톤을 보여줄 때)
    isLoading: isConfigured && (isPending || (data === undefined && isFetching)),
    // 첫 페이지부터 실패해 보여줄 기록이 없을 때
    isError: isConfigured && isError && data === undefined && !isFetching,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
  };
};

export default useGenreFeeds;
