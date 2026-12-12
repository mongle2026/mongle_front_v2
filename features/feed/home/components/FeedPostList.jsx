import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue, withTiming } from 'react-native-reanimated';

import Empty from '../../../../shared/components/content/Empty';
import PullToRefresh from '../../../../shared/components/layout/PullToRefresh';
import usePullRefresh from '../../../../shared/hooks/usePullRefresh';
import { gap, padding } from '../../../../shared/styles/token';

import FeedListState from './FeedListState';
import PostCard from './PostCard';
import Skeleton from '../../../../shared/components/feedback/Skeleton';
import { Divider, DIVIDER_TYPE } from '../../../../shared/components/atomic/Divider';

const VIEWABILITY_CONFIG = {
  viewAreaCoveragePercentThreshold: 50,
  minimumViewTime: 100,
};

const keyExtractor = item => String(item.feedId);

// 손을 뗀 뒤 상단 네비가 반쯤 접혀 있으면 가까운 쪽(펼침 · 접힘)으로 마저 움직이는 시간
const NAV_SNAP_TIMING = { duration: 200 };
// 위로 스크롤하면 상단 네비를 이 시간 동안 한 번에 다 편다
const NAV_REVEAL_TIMING = { duration: 220 };
// 위로 이어서 이만큼 넘게 올려야 위로 올린 것으로 본다 (손 떨림 · 튕김 무시).
// 스크롤 이벤트는 프레임마다 와서 한 번에 움직이는 거리는 몇 px 뿐이라, 위로 움직인 거리를 모아서 본다
const NAV_REVEAL_THRESHOLD = 8;

/**
 * 피드 홈의 목록 하나 (추천 또는 팔로잉).
 * 탭을 바꿔도 지우지 않고 숨겨만 두어서, 돌아오면 보던 위치 · 카드가 그대로 남아 있다
 *
 * @param {object} feed useFeedHome 이 돌려주는 목록 하나 (posts, isLoading, refetchFeed ...)
 * @param {boolean} isActive 지금 보이는 탭인지. 숨겨진 목록은 터치 · 스크린리더 · 재생 처리에서 빠진다
 * @param {React.ReactElement} emptyComponent 다 받았는데 글이 없을 때 보여 줄 화면
 * @param {(feedId) => void} onVisibleFeedChange 보이는 게시물이 바뀌었을 때 (보이는 탭일 때만 부른다)
 * @param {() => void} onBeforeRefresh 당겨서 새로고침을 시작하기 직전에 할 일
 * @param {SharedValue<number>} navCollapse 상단 네비가 접힌 높이 (0 = 펼침, navCollapseRange = 다 접힘). 보이는 탭의 스크롤로 바꾼다
 * @param {SharedValue<number>} navCollapseRange 상단 네비 높이
 * @param ref { scrollToTop, scrollToPost(index) }
 */
const FeedPostList = forwardRef(
  (
    {
      feed,
      isActive,
      isConfigured,
      emptyComponent,
      renderItem,
      extraData,
      skeletonHeight,
      paddingTop,
      paddingBottom,
      onLayout,
      onVisibleFeedChange,
      onBeforeRefresh,
      navCollapse,
      navCollapseRange,
    },
    ref
  ) => {
    const { posts, pageCount, error, isLoading, isFetchingNextPage, hasNextPage, fetchNextPage, refetchFeed } = feed;

    const listRef = useRef(null);

    useImperativeHandle(
      ref,
      () => ({
        scrollToTop: () => listRef.current?.scrollToOffset({ offset: 0, animated: true }),
        // index 번째 게시물의 위쪽이 목록 위 여백 자리에 오도록 스크롤한다
        scrollToPost: index =>
          listRef.current?.scrollToIndex({ index, viewOffset: paddingTop, animated: true }),
      }),
      [paddingTop]
    );

    // 카드 높이가 제각각이라 아직 그리지 않은 게시물이면 실패한다. 근처까지 내려 그리게 한 뒤 다시 시도한다
    const handleScrollToIndexFailed = useCallback(({ index, averageItemLength }) => {
      listRef.current?.scrollToOffset({ offset: index * averageItemLength, animated: false });
      requestAnimationFrame(() => {
        listRef.current?.scrollToIndex({ index, viewOffset: paddingTop, animated: true });
      });
    }, [paddingTop]);

    const { isPullRefreshing, handleRefresh } = usePullRefresh({
      refetch: refetchFeed,
      onBeforeRefresh,
      errorMessage: '피드 새로고침에 실패했습니다.',
    });

    // FlatList 는 onViewableItemsChanged 를 중간에 바꿀 수 없어서, 바뀌는 값은 ref 로 읽는다
    const isActiveRef = useRef(isActive);
    const onVisibleFeedChangeRef = useRef(onVisibleFeedChange);

    useEffect(() => {
      isActiveRef.current = isActive;
      onVisibleFeedChangeRef.current = onVisibleFeedChange;
    }, [isActive, onVisibleFeedChange]);

    // 숨겨진 목록이 뒤에서 다시 받아져도 보이는 탭의 재생을 멈추지 않게 한다
    const handleViewableItemsChanged = useCallback(({ viewableItems }) => {
      if (!isActiveRef.current) return;

      const currentItem = viewableItems.find(
        ({ isViewable, item }) => isViewable && item?.feedId != null
      )?.item;

      if (currentItem) {
        onVisibleFeedChangeRef.current?.(currentItem.feedId);
      }
    }, []);

    /*
     * 상단 네비 접기: 아래로 스크롤한 만큼 접고, 위로 스크롤하면 바로 다 편다.
     * 맨 위에서는 항상 펴 두고, 맨 아래에서 튕길 때는 움직이지 않는다
     */
    const isActiveShared = useSharedValue(isActive);
    const lastScrollY = useSharedValue(0);
    const isNavRevealing = useSharedValue(false);
    const upwardDistance = useSharedValue(0);

    useEffect(() => {
      isActiveShared.value = isActive;
    }, [isActive, isActiveShared]);

    const snapNav = () => {
      'worklet';
      if (!navCollapse || !navCollapseRange || isNavRevealing.value) return;
      const range = navCollapseRange.value;
      if (navCollapse.value <= 0 || navCollapse.value >= range) return;
      navCollapse.value = withTiming(navCollapse.value > range / 2 ? range : 0, NAV_SNAP_TIMING);
    };

    const scrollHandler = useAnimatedScrollHandler({
      onScroll: event => {
        const y = event.contentOffset.y;
        const dy = y - lastScrollY.value;
        lastScrollY.value = y;

        if (!isActiveShared.value || !navCollapse || !navCollapseRange) return;

        if (y <= 0) {
          navCollapse.value = 0;
          return;
        }

        const maxY = event.contentSize.height - event.layoutMeasurement.height;
        if (y >= maxY) return;

        // 위로 올리면 남은 만큼을 기다리지 않고 한 번에 편다
        if (dy < 0) {
          upwardDistance.value -= dy;
          if (
            upwardDistance.value > NAV_REVEAL_THRESHOLD &&
            !isNavRevealing.value &&
            navCollapse.value > 0
          ) {
            isNavRevealing.value = true;
            navCollapse.value = withTiming(0, NAV_REVEAL_TIMING, () => {
              isNavRevealing.value = false;
            });
          }
          return;
        }

        // 아래로 내리면 내린 만큼 접는다 (펴지던 중이면 거기서 이어서 접는다)
        if (dy > 0) {
          upwardDistance.value = 0;
          isNavRevealing.value = false;
          navCollapse.value = Math.min(navCollapse.value + dy, navCollapseRange.value);
        }
      },
      onEndDrag: event => {
        // 손을 떼고 더 미끄러지지 않을 때만. 미끄러지면 멈춘 뒤(onMomentumEnd) 맞춘다
        if (!isActiveShared.value || Math.abs(event.velocity?.y ?? 0) > 0.1) return;
        snapNav();
      },
      onMomentumEnd: () => {
        if (!isActiveShared.value) return;
        snapNav();
      },
    });

    const handleEndReached = useCallback(() => {
      if (!hasNextPage || isFetchingNextPage) return;
      void fetchNextPage();
    }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

    const contentContainerStyle = useMemo(
      () => [
        styles.postList,
        posts.length > 0 && { paddingTop, paddingBottom },
        posts.length === 0 && styles.emptyPostList,
      ],
      [paddingBottom, paddingTop, posts.length]
    );

    // 카드 사이는 화면 끝까지 닿는 회색 면 디바이더로 나눈다
    const renderPostSeparator = useCallback(
      () => (
        <View style={styles.postSeparator}>
          <Divider type={DIVIDER_TYPE.FILL} />
        </View>
      ),
      []
    );

    const renderListFooter = useCallback(() => {
      if (!isFetchingNextPage) return null;

      return (
        <View style={styles.footerLoading}>
          <ActivityIndicator />
        </View>
      );
    }, [isFetchingNextPage]);

    const renderListEmpty = useCallback(() => {
      if (!isConfigured) return <FeedListState message="EXPO_PUBLIC_API_BASE_URL을 확인해 주세요." />;
      // 처음 불러오는 동안 카드 자리를 미리 보여준다. 다음 카드가 살짝 보이도록 실제 목록과 같은 여백 · 간격을 둔다
      if (isLoading) {
        return (
          <Skeleton.Group style={[styles.skeleton, { paddingTop, paddingBottom }]}>
            <PostCard.Skeleton height={skeletonHeight} />
            <PostCard.Skeleton height={skeletonHeight} />
          </Skeleton.Group>
        );
      }
      // 받아 둔 페이지가 없을 때만. 새로고침이 실패한 거면 받아 둔 목록(빈 목록 포함)을 그대로 둔다
      if (error && pageCount === 0) return <Empty type="error" onButtonPress={() => refetchFeed()} />;

      return emptyComponent;
    }, [emptyComponent, error, isConfigured, isLoading, pageCount, paddingBottom, paddingTop, refetchFeed, skeletonHeight]);

    return (
      <View
        style={[styles.layer, !isActive && styles.hiddenLayer]}
        pointerEvents={isActive ? 'auto' : 'none'}
        accessibilityElementsHidden={!isActive}
        importantForAccessibility={isActive ? 'auto' : 'no-hide-descendants'}
      >
        <PullToRefresh refreshing={isPullRefreshing} onRefresh={handleRefresh}>
          <Animated.FlatList
            ref={listRef}
            data={posts}
            extraData={extraData}
            keyExtractor={keyExtractor}
            renderItem={renderItem}
            ItemSeparatorComponent={renderPostSeparator}
            contentContainerStyle={contentContainerStyle}
            onLayout={onLayout}
            onScroll={scrollHandler}
            scrollEventThrottle={16}
            onViewableItemsChanged={handleViewableItemsChanged}
            viewabilityConfig={VIEWABILITY_CONFIG}
            onScrollToIndexFailed={handleScrollToIndexFailed}
            showsVerticalScrollIndicator={false}
            removeClippedSubviews={Platform.OS === 'android'}
            initialNumToRender={3}
            maxToRenderPerBatch={3}
            windowSize={5}
            updateCellsBatchingPeriod={50}
            onEndReached={handleEndReached}
            onEndReachedThreshold={0.4}
            ListEmptyComponent={renderListEmpty}
            ListFooterComponent={renderListFooter}
          />
        </PullToRefresh>
      </View>
    );
  }
);

FeedPostList.displayName = 'FeedPostList';

const styles = StyleSheet.create({
  // 추천 · 팔로잉 목록을 같은 자리에 겹쳐 두고, 보이는 탭만 드러낸다.
  // display: 'none' 은 네이티브 뷰를 내려서 스크롤 위치가 사라지므로 투명하게만 숨기고, 터치는 pointerEvents 로 막는다
  layer: {
    ...StyleSheet.absoluteFill,
  },
  hiddenLayer: {
    opacity: 0,
  },
  postList: {
    flexGrow: 1,
    paddingHorizontal: padding.M,
  },
  emptyPostList: {
    justifyContent: 'center',
  },
  // 목록 좌우 여백을 넘어 화면 끝까지 닿게 한다
  postSeparator: {
    marginHorizontal: -padding.M,
  },
  // 카드 두 장 중 둘째는 화면 아래로 넘쳐 잘린다
  skeleton: {
    flex: 1,
    gap: gap.L,
    overflow: 'hidden',
  },
  footerLoading: {
    width: '100%',
    paddingVertical: padding.XL,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default FeedPostList;
