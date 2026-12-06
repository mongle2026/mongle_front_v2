import { memo, useCallback } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import Empty from '../../../../shared/components/content/Empty';
import useFeedMusicPlayback from '../../../../shared/hooks/useFeedMusicPlayback';
import { gap, padding } from '../../../../shared/styles/token';

import useMyFeedGenres from '../genre/hooks/useMyFeedGenres';
import useMyFeedMonths from '../all/hooks/useMyFeedMonths';
import useRecentMyFeeds from './hooks/useRecentMyFeeds';
import AllFeedPreview from './components/AllFeedPreview';
import GenrePreview from './components/GenrePreview';
import RecentFeedList from './components/RecentFeedList';
import { MyFeedHomeSkeleton } from '../../components/ArchiveSkeletons';

const MAX_RECENT_FEEDS = 5;
const MAX_GENRES = 8;
// 모든 기록은 월 카드 6칸 (2열 × 3줄)
const MAX_MONTHS = 6;

// 보관함 - 내 기록. 편지는 들어가지 않고 내가 쓴 피드만 보여준다.
const MyFeedSection = ({ navigation, userId, onPressWriteFeed, onPressGenreMore, onPressGenre, onPressAllFeed }) => {
  const {
    recentFeeds,
    isRecentFeedsLoading,
    isRecentFeedsError,
    refetchRecentFeeds,
  } = useRecentMyFeeds({ userId, limit: MAX_RECENT_FEEDS });
  const { genres, isError: isGenresError, refetch: refetchGenres } = useMyFeedGenres({ userId, limit: MAX_GENRES });
  const { months, isMonthsError, refetchMonths } = useMyFeedMonths({ userId, limit: MAX_MONTHS });
  const { playingFeedId, handlePressPlayback } = useFeedMusicPlayback({ navigation });

  const handlePressFeed = useCallback(
    feedId => navigation.navigate('FeedDetail', { feedId }),
    [navigation],
  );

  // 달 카드면 그 달부터 시작할 커서(latestFeedId + 1)를 같이 넘겨 모든 기록이 월 목록을 기다리지 않게 한다.
  // 가장 최근 달은 처음부터 보여주므로 null
  const handlePressAllFeed = useCallback(month => {
    if (!month) {
      onPressAllFeed?.();
      return;
    }

    const index = months.findIndex(item => item.month === month);
    const latestFeedId = months[index]?.latestFeedId;
    const anchorCursor = index > 0 && Number.isInteger(latestFeedId) ? latestFeedId + 1 : null;

    onPressAllFeed?.(month, anchorCursor);
  }, [months, onPressAllFeed]);

  // 세 묶음 중 처음 불러오기에 실패한 것만 다시 불러온다
  const isError = isRecentFeedsError || isGenresError || isMonthsError;

  const handleRetry = useCallback(() => {
    if (isRecentFeedsError) refetchRecentFeeds();
    if (isGenresError) refetchGenres();
    if (isMonthsError) refetchMonths();
  }, [isRecentFeedsError, isGenresError, isMonthsError, refetchRecentFeeds, refetchGenres, refetchMonths]);

  // 불러오는 중에는 빈 화면 안내 대신 세 묶음 자리를 보여준다
  if (isRecentFeedsLoading) return <MyFeedHomeSkeleton />;

  const isEmpty = recentFeeds.length === 0;

  return (
    <ScrollView contentContainerStyle={[styles.container, (isEmpty || isError) && styles.emptyContainer]}>
      {isError ? (
        <Empty type="error" onButtonPress={handleRetry} />
      ) : isEmpty ? (
        <Empty
          type="archive"
          title="보관하고 있는 기록이 없어요."
          body="피드에 기록을 작성해 보세요."
          buttonLabel="피드 작성"
          onButtonPress={onPressWriteFeed}
        />
      ) : (
        <>
          <RecentFeedList
            feeds={recentFeeds}
            playingFeedId={playingFeedId}
            onPressPlayback={handlePressPlayback}
            onPressFeed={handlePressFeed}
          />
          <GenrePreview genres={genres} onPressMore={onPressGenreMore} onPressGenre={onPressGenre} />
          <AllFeedPreview months={months} onPressCard={handlePressAllFeed} />
        </>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    paddingTop: padding.M,
    paddingBottom: padding.XXL,
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    // 최근 기록 · 장르 · 모든 기록 섹션 사이
    gap: gap.L,
  },
  emptyContainer: {
    flexGrow: 1,
  },
});

export default memo(MyFeedSection);
