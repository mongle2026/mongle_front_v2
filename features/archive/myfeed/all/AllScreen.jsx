import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';


import SearchField, { SEARCH_FIELD_BOTTOM_FADE_HEIGHT } from '../../../../shared/components/action/SearchField';
import Empty from '../../../../shared/components/content/Empty';
import TopSubNavigation from '../../../../shared/components/navigation/topnavigation/TopSubNavigation';
import useCollapseOnScroll from '../../../../shared/hooks/useCollapseOnScroll';
import useCurrentUser from '../../../../shared/hooks/useCurrentUser';
import useDebouncedValue from '../../../../shared/hooks/useDebouncedValue';
import useFeedMusicPlayback from '../../../../shared/hooks/useFeedMusicPlayback';
import { useGlobalOverlay } from '../../../../shared/providers/GlobalOverlayProvider';
import { colors } from '../../../../shared/styles/color';
import { gap, padding } from '../../../../shared/styles/token';

import { archiveKeys } from '../../api/archiveKeys';
import ShortPostCard from '../../components/ShortPostCard';
import { PostSummaryListSkeleton } from '../../components/ArchiveSkeletons';
import { formatMonthLabel } from '../utils/formatMonthLabel';
import { toKstMonth } from '../utils/toKstMonth';
import { toShortPost } from '../../utils/postCardProps';
import MonthSelectBottomSheet from './components/MonthSelectBottomSheet';
import useAllMyFeeds, { removeAllMyFeedsWithNewerPages } from './hooks/useAllMyFeeds';
import useMyFeedMonths from './hooks/useMyFeedMonths';

const SEARCH_PLACEHOLDER = '음악 제목, 아티스트를 검색해 보세요.';
const MONTH_SELECT_OVERLAY_ID = 'archive-month-select';

// 입력을 멈추고 이 시간이 지나면 검색한다
const SEARCH_DEBOUNCE_MS = 300;

// 스크롤이 목록 끝(위/아래)에서 화면 높이의 이 비율 안으로 들어오면 다음 페이지를 불러온다
const END_REACHED_THRESHOLD = 0.5;

// 위에 더 최근 글이 붙어도 보고 있던 카드가 그 자리에 있도록
const MAINTAIN_VISIBLE_CONTENT_POSITION = { minIndexForVisible: 0 };

// 절반 이상 보이는 첫 카드의 달을 제목으로
const VIEWABILITY_CONFIG = { itemVisiblePercentThreshold: 50 };

// 글 목록 → 카드 한 장씩 (최신순, 한국 시간 기준 달).
// 달이 바뀌는 자리는 카드 아래 간격을 넓혀 달을 구분한다.
// 간격을 아래쪽에 두어야 위에 페이지가 붙을 때 보고 있던 카드의 위치가 바뀌지 않는다
const toRows = feeds => {
  const months = feeds.map(feed => toKstMonth(feed.createdAt));

  return feeds.map((feed, index) => ({
    key: String(feed.feedId),
    month: months[index],
    isLast: index === feeds.length - 1,
    isMonthEnd: index < feeds.length - 1 && months[index + 1] !== months[index],
    post: toShortPost(feed),
  }));
};

const rowKeyExtractor = row => row.key;

// 모든 기록. 최신 달부터 카드를 나열하고, 달이 바뀌는 곳은 간격을 넓혀 구분한다.
// route.params.month('YYYY-MM')로 들어오거나 BottomSheet에서 달을 고르면 중간 글을 건너뛰고 그 달부터 새로 불러온다
// 보관함 홈에서는 route.params.anchorCursor(그 달 latestFeedId + 1, 가장 최근 달이면 null)도 같이 넘겨
// 월 목록 응답을 기다리지 않고 바로 불러온다.
// (그 달이 맨 위, 위로 스크롤하면 더 최근 글, 아래로 스크롤하면 더 오래된 글).
// 제목은 화면 맨 위에 보이는 카드의 달 (전체로 들어오면 가장 최근에 글을 쓴 달). 제목을 누르면 달을 고르는 BottomSheet가 뜬다
// 검색어(노래 제목·아티스트)가 있으면 목록과 BottomSheet의 달 모두 검색어가 포함된 글 기준으로 좁힌다
const AllScreen = ({ navigation, route }) => {
  const { userId } = useCurrentUser();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const [keyword, setKeyword] = useState('');

  // 검색어가 없을 때만 아래로 스크롤하면 검색창을 접습니다.
  const {
    collapsed: isSearchFieldCollapsed,
    scrollHandler,
  } = useCollapseOnScroll({
    enabled: keyword.length === 0,
  });

  const searchKeyword = useDebouncedValue(keyword.trim(), SEARCH_DEBOUNCE_MS);

  const { months, isMonthsLoading } = useMyFeedMonths({ userId, keyword: searchKeyword });

  // 이동한 달. null 이면 가장 최근 글부터
  const [selectedMonth, setSelectedMonth] = useState(route?.params?.month ?? null);

  const routeMonth = route?.params?.month;
  const routeAnchorCursor = route?.params?.anchorCursor;

  // 목록을 시작할 달과 커서. 가장 최근 달이거나 목록에 없는 달(그 사이 글이 지워짐 등)이면 처음부터
  const anchor = useMemo(() => {
    if (!selectedMonth) return { month: null, isReady: true };

    // 보관함 홈이 넘겨준 커서. 검색어가 있으면 달 목록이 달라지므로 쓰지 않는다
    if (selectedMonth === routeMonth && routeAnchorCursor !== undefined && !searchKeyword) {
      return Number.isInteger(routeAnchorCursor)
        ? { month: selectedMonth, cursor: routeAnchorCursor, isReady: true }
        : { month: null, isReady: true };
    }

    if (isMonthsLoading) return { month: null, isReady: false };

    const index = months.findIndex(item => item.month === selectedMonth);
    const latestFeedId = months[index]?.latestFeedId;
    if (index <= 0 || !Number.isInteger(latestFeedId)) return { month: null, isReady: true };

    return { month: selectedMonth, cursor: latestFeedId + 1, isReady: true };
  }, [selectedMonth, routeMonth, routeAnchorCursor, searchKeyword, isMonthsLoading, months]);

  const {
    feeds,
    isLoading: isFeedsLoading,
    isError: isFeedsError,
    isFetchingNextPage,
    isFetchingPreviousPage,
    hasNextPage,
    hasPreviousPage,
    fetchNextPage,
    fetchPreviousPage,
    refetch: refetchFeeds,
  } = useAllMyFeeds({
    userId,
    anchorMonth: anchor.month,
    anchorCursor: anchor.cursor,
    keyword: searchKeyword,
    enabled: anchor.isReady,
  });

  const rows = useMemo(() => toRows(feeds), [feeds]);

  const listRef = useRef(null);

  // 화면 맨 위에 보이는 카드의 달
  const [visibleMonth, setVisibleMonth] = useState(null);

  // FlatList 는 onViewableItemsChanged 가 바뀌는 걸 허용하지 않아 처음 만든 함수를 계속 쓴다
  const handleViewableItemsChanged = useRef(({ viewableItems }) => {
    const topMonth = viewableItems[0]?.item?.month;
    if (topMonth) setVisibleMonth(topMonth);
  }).current;

  // 달을 새로 고를 때마다 올려서 목록을 맨 위로 돌린다
  const [jumpVersion, setJumpVersion] = useState(0);

  useEffect(() => {
    if (jumpVersion === 0) return;
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [jumpVersion]);

  // 검색어가 바뀌면 이동했던 달을 풀고 (새) 결과의 가장 최근 글부터 보여준다
  const isFirstSearchRef = useRef(true);

  useEffect(() => {
    if (isFirstSearchRef.current) {
      isFirstSearchRef.current = false;
      return;
    }

    setSelectedMonth(null);
    setVisibleMonth(null);
    setJumpVersion(version => version + 1);
  }, [searchKeyword]);

  const headerMonth = visibleMonth ?? selectedMonth ?? rows[0]?.month;
  const headerText = headerMonth ? formatMonthLabel(headerMonth) : '';

  const { openOverlay } = useGlobalOverlay();

  const handleSelectMonth = useCallback(month => {
    const nextAnchorMonth = month === months[0]?.month ? null : month;

    // 같은 달을 다시 고르면 key 가 그대로라 캐시(위로 불러온 페이지 포함)를 비우고 그 달부터 다시 불러온다
    if (nextAnchorMonth === anchor.month) {
      queryClient.resetQueries({
        queryKey: archiveKeys.allMyFeeds(userId, nextAnchorMonth ?? 'all', searchKeyword),
        exact: true,
      });
    } else {
      // 전에 봤던 달이면 캐시가 남아 있다. 위쪽 페이지까지 불러온 캐시면 버려서 그 달이 맨 위에 오게 한다
      removeAllMyFeedsWithNewerPages(queryClient, { userId, anchorMonth: nextAnchorMonth, keyword: searchKeyword });
    }

    setSelectedMonth(month);
    setVisibleMonth(null);
    setJumpVersion(version => version + 1);
  }, [months, anchor.month, queryClient, userId, searchKeyword]);

  const handlePressHeader = useCallback(() => {
    if (months.length === 0) return;

    openOverlay({
      id: MONTH_SELECT_OVERLAY_ID,
      accessibilityLabel: '달 선택 닫기',
      contentContainerStyle: styles.monthSelectOverlay,
      renderContent: ({ close }) => (
        <MonthSelectBottomSheet
          months={months.map(item => item.month)}
          onSelectMonth={month => {
            close();
            handleSelectMonth(month);
          }}
          onClose={close}
        />
      ),
    });
  }, [months, openOverlay, handleSelectMonth]);

  const { playingFeedId, handlePressPlayback } = useFeedMusicPlayback({ navigation });

  const handlePressPost = useCallback(
    feedId => navigation.navigate('FeedDetail', { feedId }),
    [navigation],
  );

  const renderRow = useCallback(({ item: row }) => {
    const { post } = row;

    return (
      <ShortPostCard
        feedId={post.feedId}
        onPress={() => handlePressPost(post.feedId)}
        music={post.music}
        isPlaying={playingFeedId === String(post.feedId)}
        onPressPlayback={handlePressPlayback}
        font={post.font}
        content={post.content}
        imageSources={post.imageSources}
        date={post.date}
        style={[styles.card, !row.isLast && (row.isMonthEnd ? styles.monthEndCard : styles.cardSpacing)]}
      />
    );
  }, [playingFeedId, handlePressPlayback, handlePressPost]);

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const handleStartReached = useCallback(() => {
    if (hasPreviousPage && !isFetchingPreviousPage) {
      fetchPreviousPage();
    }
  }, [hasPreviousPage, isFetchingPreviousPage, fetchPreviousPage]);

  const handlePressBack = useCallback(() => navigation?.goBack(), [navigation]);

  // 하단 edge는 SafeAreaView에서 빼두었으니 마지막 카드가 Android 내비게이션 바에 가리지 않게 inset만큼 더 띄운다
  const containerStyle = useMemo(
    () => [
      styles.container,
      isFeedsError && styles.errorContainer,
      { paddingBottom: padding.XXL + insets.bottom },
    ],
    [insets.bottom, isFeedsError],
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <TopSubNavigation
        type="text"
        leftIcon="chevron_left"
        leftAccessibilityLabel="뒤로가기"
        headerText={headerText}
        showChevron
        showNext={false}
        onPressClose={handlePressBack}
        onPressHeader={handlePressHeader}
        style={styles.topNavigation}
      />

      <SearchField
        value={keyword}
        onChangeText={setKeyword}
        placeholder={SEARCH_PLACEHOLDER}
        backgroundColor={colors.bgBase}
        collapsed={isSearchFieldCollapsed}
        returnKeyType="search"
        autoCorrect={false}
      />

      <Animated.FlatList
        ref={listRef}
        data={rows}
        keyExtractor={rowKeyExtractor}
        renderItem={renderRow}
        extraData={playingFeedId}
        onEndReached={handleEndReached}
        onEndReachedThreshold={END_REACHED_THRESHOLD}
        onStartReached={handleStartReached}
        onStartReachedThreshold={END_REACHED_THRESHOLD}
        maintainVisibleContentPosition={anchor.month ? MAINTAIN_VISIBLE_CONTENT_POSITION : undefined}
        onScroll={scrollHandler}
        onViewableItemsChanged={handleViewableItemsChanged}
        viewabilityConfig={VIEWABILITY_CONFIG}
        initialNumToRender={8}
        windowSize={11}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        style={styles.list}
        contentContainerStyle={containerStyle}
        // 처음 불러오는 중이거나 시작할 달을 아직 모를 때 카드 자리를 보여준다
        ListEmptyComponent={
          isFeedsLoading || !anchor.isReady ? (
            <PostSummaryListSkeleton />
          ) : isFeedsError ? (
            <Empty type="error" onButtonPress={() => refetchFeeds()} />
          ) : null
        }
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
  // BottomSheet를 화면 전체 위에 띄운다
  monthSelectOverlay: {
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
  },
  topNavigation: {
    backgroundColor: colors.bgBase,
  },
  // 목록이 검색창 하단 그라데이션 밑으로 들어가도록 그 높이만큼 끌어올린다 (패딩으로 처음 위치는 되돌림)
  list: {
    marginTop: -SEARCH_FIELD_BOTTOM_FADE_HEIGHT,
  },
  container: {
    paddingTop: SEARCH_FIELD_BOTTOM_FADE_HEIGHT + padding.L,
    paddingHorizontal: padding.L,
    paddingBottom: padding.XXL,
  },
  // 실패 화면을 검색창 아래 남은 높이 가운데에 둔다
  errorContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  card: {
    // ShortPostCard 기본 폭(320)을 풀어 화면 폭에 맞춘다
    width: 'auto',
    alignSelf: 'stretch',
  },
  // 같은 달 카드 사이
  cardSpacing: {
    marginBottom: gap.M,
  },
  // 달 구분
  monthEndCard: {
    marginBottom: gap.XXL,
  },
});

export default memo(AllScreen);
