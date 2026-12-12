import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';

import { BOTTOM_NAVIGATION_OVERFLOW } from '../../../shared/components/navigation/bottomnavigation/BottomNavigation';
import { useWriteButtonCoachmark } from '../../../shared/components/navigation/bottomnavigation/WriteMenu';
import Empty from '../../../shared/components/content/Empty';
import TopNavigation from '../../../shared/components/navigation/topnavigation/TopNavigation';
import TabSwipeArea from '../../../shared/components/navigation/tabswipe/TabSwipeArea';
import { FEED_TAB, FEED_TOP_NAVIGATION_TABS } from '../constants';
import useFeedMusicPlayback from '../../../shared/hooks/useFeedMusicPlayback';
import useCurrentUser from '../../../shared/hooks/useCurrentUser';
import { useIsSignedIn } from '../../../shared/auth/useAuthStore';
import { colors } from '../../../shared/styles/color';

import FeedPostItem from './components/FeedPostItem';
import FeedCardMenuOverlay from './components/FeedCardMenuOverlay';
import FeedPostList from './components/FeedPostList';
import useFeedActions from '../hooks/useFeedActions';
import useFeedHome from './hooks/useFeedHome';
import useFeedCardMenu from './hooks/useFeedCardMenu';
import useFeedListLayout from './hooks/useFeedListLayout';
import useNotificationDeniedToast from './hooks/useNotificationDeniedToast';
import useBrowseNotificationPermission from './hooks/useBrowseNotificationPermission';
import useHasUnreadNotification from '../../notification/hooks/useHasUnreadNotification';
import { useCreatedFeedStore } from '../store/useCreatedFeedStore';
import { useFeedCoachmarkStore } from '../store/useFeedCoachmarkStore';
import { useReportedFeedStore } from '../store/useReportedFeedStore';
import { hasId, isSameId } from '../../../shared/utils/id';

// 탭(추천 · 최신 · 팔로잉)을 바꾸면 피드가 탭 방향에서 살짝 밀려 들어오며 나타난다
const TAB_SWITCH_OFFSET = 24;
const TAB_SWITCH_TIMING = { duration: 280, easing: Easing.out(Easing.cubic) };
const getTabIndex = tab => FEED_TOP_NAVIGATION_TABS.findIndex(item => item.key === tab);
const FEED_TAB_KEYS = FEED_TOP_NAVIGATION_TABS.map(item => item.key);

// 신고 후 피드 상세가 닫히는 전환(ios_from_right)이 끝난 뒤에 다음 글로 스크롤한다
const REPORTED_FEED_SCROLL_DELAY = 350;

// 앱을 처음 깔고 들어왔을 때 하단 탭 글쓰기 버튼 위에 띄우는 안내. 두 번째 단계는 글쓰기 메뉴를 펼쳐서 보여 준다
const FEED_COACHMARKS = [
  {
    title: '기록은 여기서 시작해요',
    body: '음악과 함께 피드를 남기거나\n원하는 날 도착할 편지를 쓸 수 있어요.',
    open: false,
  },
  {
    title: '무엇을 남겨 볼까요?',
    body: '피드는 모두와 나누는 오늘의 기록,\n편지는 정한 날 도착하는 마음이에요.',
    open: true,
  },
];

const FeedHomeScreen = ({ navigation, route }) => {
  const [activeTab, setActiveTab] = useState(FEED_TAB.RECOMMENDED);
  const { userId } = useCurrentUser();
  const isSignedIn = useIsSignedIn();
  const hasUnreadNotification = useHasUnreadNotification();
  const isFollowing = activeTab === FEED_TAB.FOLLOWING;
  // 최신 · 팔로잉 목록은 처음 열 때 그리고, 그 뒤로는 탭을 바꿔도 지우지 않는다
  const [hasOpenedLatest, setHasOpenedLatest] = useState(false);
  const [hasOpenedFollowing, setHasOpenedFollowing] = useState(false);

  // 하단 탭의 볼록한 부분이 화면 아래를 이만큼 가린다. 로그인 엠티뷰를 이만큼 올려 가운데에 둔다
  const fabHeight = BOTTOM_NAVIGATION_OVERFLOW;

  const {
    playingFeedId,
    handlePressPlayback: handlePressMusicPlayback,
    handleVisibleFeedChange,
    handOffPlayback,
    resetPlayback,
  } = useFeedMusicPlayback({ navigation });

  const {
    recommended,
    latest,
    following,
    isConfigured,
  } = useFeedHome({ userId, loadLatest: hasOpenedLatest, loadFollowing: hasOpenedFollowing });

  const {
    handlePressLike,
    handlePressBookmark,
  } = useFeedActions({ userId });

  // 카드 케밥 메뉴 (피드 상세 더보기 메뉴와 같은 항목)
  const {
    menu: cardMenu,
    openMenu: handlePressMenu,
    closeMenu: closeCardMenu,
    isDeletingFeed,
    handlePressEdit,
    handlePressDelete,
    handlePressReport,
    handlePressBlock,
  } = useFeedCardMenu({ navigation, userId });

  const isFocused = useIsFocused();
  const isCoachmarkRestored = useFeedCoachmarkStore(state => state.isRestored);
  const isCoachmarkCompleted = useFeedCoachmarkStore(state => state.isCompleted);
  const restoreCoachmark = useFeedCoachmarkStore(state => state.restore);
  const completeCoachmark = useFeedCoachmarkStore(state => state.complete);
  // 온보딩에서 로그인 없이 들어왔으면 알림 권한 창 → 코치마크 → 알림 거절 안내 Toast 순으로 띄운다
  const isRequestingNotificationPermission = useBrowseNotificationPermission({ navigation, route });
  const isCoachmarkPending =
    isCoachmarkRestored && !isCoachmarkCompleted && !isRequestingNotificationPermission;

  useWriteButtonCoachmark({
    coachmarks: isFocused && isCoachmarkPending ? FEED_COACHMARKS : undefined,
    onEnd: completeCoachmark,
  });

  useEffect(() => {
    void restoreCoachmark();
  }, [restoreCoachmark]);

  // 알림 거절 안내 Toast 는 코치마크가 끝난 뒤에 띄운다
  useNotificationDeniedToast({
    enabled: isCoachmarkRestored && isCoachmarkCompleted && !isRequestingNotificationPermission,
  });

  const {
    skeletonHeight,
    paddingTop,
    paddingBottom,
    handleListLayout,
  } = useFeedListLayout();

  const recommendedListRef = useRef(null);
  const latestListRef = useRef(null);
  const followingListRef = useRef(null);

  const getListRef = useCallback(tab => {
    if (tab === FEED_TAB.LATEST) return latestListRef;
    if (tab === FEED_TAB.FOLLOWING) return followingListRef;
    return recommendedListRef;
  }, []);

  const scrollToTop = useCallback(() => {
    getListRef(activeTab).current?.scrollToTop();
  }, [activeTab, getListRef]);

  // 탭을 바꾸면 보던 목록은 숨겨 두기만 하고, 돌아오면 보던 위치 그대로 보인다
  const refetchRecommendedIfInvalidated = recommended.refetchIfInvalidated;
  const refetchLatestIfInvalidated = latest.refetchIfInvalidated;
  const refetchFollowingIfInvalidated = following.refetchIfInvalidated;

  const handleChangeTab = useCallback(
    nextTab => {
      if (nextTab === activeTab) return;

      resetPlayback();

      if (nextTab === FEED_TAB.FOLLOWING) {
        setHasOpenedFollowing(true);
        refetchFollowingIfInvalidated();
      } else if (nextTab === FEED_TAB.LATEST) {
        setHasOpenedLatest(true);
        refetchLatestIfInvalidated();
      } else {
        refetchRecommendedIfInvalidated();
      }

      setActiveTab(nextTab);
    },
    [
      activeTab,
      refetchFollowingIfInvalidated,
      refetchLatestIfInvalidated,
      refetchRecommendedIfInvalidated,
      resetPlayback,
    ]
  );

  // 피드 탭에 있는 상태에서 하단 피드 버튼을 다시 누르면 새로고침 없이 맨 위로만 올린다
  useEffect(() => {
    const unsubscribe = navigation.addListener('tabPress', () => {
      if (navigation.isFocused()) scrollToTop();
    });

    return unsubscribe;
  }, [navigation, scrollToTop]);

  // 피드를 작성하고 돌아오면 새 글이 맨 위에 온 뒤에 스크롤을 올린다
  // 추천 · 팔로잉 피드에는 내 글이 없어서 최신 탭으로 옮긴다 (새 글은 useCreateFeed 가 최신 목록 맨 앞에 넣는다)
  const createdFeedId = useCreatedFeedStore(state => state.createdFeedId);
  const clearCreatedFeedId = useCreatedFeedStore(state => state.clearCreatedFeedId);
  const firstLatestFeedId = latest.posts[0]?.feedId;

  useEffect(() => {
    if (createdFeedId == null) return;

    if (activeTab !== FEED_TAB.LATEST) {
      resetPlayback();
      setHasOpenedLatest(true);
      setActiveTab(FEED_TAB.LATEST);
      return;
    }

    if (String(firstLatestFeedId) !== String(createdFeedId)) return;

    latestListRef.current?.scrollToTop();
    clearCreatedFeedId();
  }, [activeTab, clearCreatedFeedId, createdFeedId, firstLatestFeedId, resetPlayback]);

  // 피드 상세에서 신고하고 돌아오면, 상세가 닫히는 전환이 끝난 뒤
  // 신고한 글을 위로 넘기고 바로 아래 글을 올려 보여준다
  const reportedFeedId = useReportedFeedStore(state => state.reportedFeedId);
  const clearReportedFeedId = useReportedFeedStore(state => state.clearReportedFeedId);
  const activePosts = isFollowing
    ? following.posts
    : activeTab === FEED_TAB.LATEST
      ? latest.posts
      : recommended.posts;

  useEffect(() => {
    if (reportedFeedId == null || !isFocused) return undefined;

    const reportedIndex = activePosts.findIndex(post => isSameId(post?.feedId, reportedFeedId));
    const nextIndex = reportedIndex + 1;
    const listRef = getListRef(activeTab);

    // 보던 목록에 없거나 마지막 글이면 넘길 글이 없다
    if (reportedIndex < 0 || nextIndex >= activePosts.length) {
      clearReportedFeedId();
      return undefined;
    }

    // 여기서 바로 비우면 effect 가 다시 돌면서 타이머가 취소되므로 스크롤한 뒤에 비운다
    const timer = setTimeout(() => {
      listRef.current?.scrollToPost(nextIndex);
      clearReportedFeedId();
    }, REPORTED_FEED_SCROLL_DELAY);

    return () => clearTimeout(timer);
  }, [activePosts, activeTab, clearReportedFeedId, getListRef, isFocused, reportedFeedId]);

  /*
   * 탭 전환: 투명한 상태에서 시작해,
   * 지금보다 오른쪽 탭이면 오른쪽에서 · 왼쪽 탭이면 왼쪽에서 들어온다
   */
  const tabSwitchProgress = useSharedValue(1);
  const tabSwitchDirection = useSharedValue(0);
  const prevTabRef = useRef(activeTab);

  useEffect(() => {
    const prevTab = prevTabRef.current;
    if (prevTab === activeTab) return;
    prevTabRef.current = activeTab;

    tabSwitchDirection.value = Math.sign(getTabIndex(activeTab) - getTabIndex(prevTab));
    tabSwitchProgress.value = 0;
    tabSwitchProgress.value = withTiming(1, TAB_SWITCH_TIMING);
  }, [activeTab, tabSwitchDirection, tabSwitchProgress]);

  /*
   * 상단 네비 접기: 목록을 아래로 내리면 접히고 위로 올리면 펴진다 (FeedPostList 가 navCollapse 를 바꾼다).
   * 높이를 줄이면서 위로 밀어 올려, 목록이 접힌 만큼 위로 넓어진다. 상태 표시줄 영역은 그대로 둔다
   */
  const navCollapse = useSharedValue(0);
  const navHeight = useSharedValue(0);

  // 네비 원래 높이. 접히는 동안 안쪽 뷰가 같이 줄어 작은 값이 다시 들어올 수 있어서 가장 큰 값만 쓴다.
  // (작은 값이 들어오면 펼 높이가 줄어들어, 접히기만 하고 다시 안 펴진다)
  const handleNavLayout = useCallback(
    event => {
      const nextHeight = event.nativeEvent.layout.height;
      if (nextHeight > navHeight.value) navHeight.value = nextHeight;
    },
    [navHeight]
  );

  // 탭을 바꾸면 새 목록 위치와 상관없이 네비를 펴 둔다
  useEffect(() => {
    navCollapse.value = withTiming(0, TAB_SWITCH_TIMING);
  }, [activeTab, navCollapse]);

  const navContainerStyle = useAnimatedStyle(() =>
    navHeight.value > 0 ? { height: navHeight.value - navCollapse.value } : {}
  );

  const navContentStyle = useAnimatedStyle(() => ({
    opacity: navHeight.value > 0 ? 1 - navCollapse.value / navHeight.value : 1,
    transform: [{ translateY: -navCollapse.value }],
  }));

  const tabSwitchStyle = useAnimatedStyle(() => ({
    opacity: tabSwitchProgress.value,
    transform: [
      {
        translateX: (1 - tabSwitchProgress.value) * TAB_SWITCH_OFFSET * tabSwitchDirection.value,
      },
    ],
  }));

  const feedExtraData = useMemo(
    () => ({ playingFeedId }),
    [playingFeedId]
  );

  const handlePressPost = useCallback(
    item => {
      const feedId = item?.feedId;
      if (!hasId(feedId)) return;

      // 이 피드를 재생 중이었으면 상세에서 노래가 이어서 나온다
      handOffPlayback(feedId);
      navigation.navigate('FeedDetail', { feedId });
    },
    [handOffPlayback, navigation]
  );

  const handlePressProfile = useCallback(
    item => {
      const targetUserId = item?.user?.userId;
      if (!hasId(targetUserId)) return;

      navigation.navigate('UserProfile', { userId: targetUserId });
    },
    [navigation]
  );

  const handlePressComment = useCallback(
    item => {
      const feedId = item?.feedId;
      if (!hasId(feedId)) return;

      handOffPlayback(feedId);
      navigation.navigate('FeedDetail', { feedId, scrollToComment: true });
    },
    [handOffPlayback, navigation]
  );

  const renderPost = useCallback(
    ({ item }) => {
      const feedId = String(item.feedId);
      const isMusicPlaying = playingFeedId === feedId;

      return (
        <FeedPostItem
          item={item}
          userId={userId}
          isMusicPlaying={isMusicPlaying}
          onPressPost={handlePressPost}
          onPressProfile={handlePressProfile}
          onPressComment={handlePressComment}
          onPressLike={handlePressLike}
          onPressBookmark={handlePressBookmark}
          onPressMenu={handlePressMenu}
          onPressMusicPlayback={handlePressMusicPlayback}
        />
      );
    },
    [
      handlePressBookmark,
      handlePressComment,
      handlePressLike,
      handlePressMenu,
      handlePressMusicPlayback,
      handlePressPost,
      handlePressProfile,
      playingFeedId,
      userId,
    ]
  );

  // 다 받았는데 글이 없을 때 (추천 · 최신). 로딩 · 오류 화면은 FeedPostList 가 띄운다
  // 다른 엠티뷰와 같은 글자 스타일을 쓰도록 Empty 로 그린다 (일러스트 없이 제목만)
  const recommendedEmpty = useMemo(
    () => <Empty title="아직 표시할 게시물이 없습니다." />,
    []
  );

  const followingEmpty = useMemo(
    () => (
      <Empty
        type="followingFeed"
        title="아직 아무도 팔로우하지 않았어요."
        body="팔로우하고 음악과 기록을 만나보세요."
      />
    ),
    []
  );

  const handlePressBell = useCallback(() => {
    navigation.navigate('Notification');
  }, [navigation]);

  const handlePressLogin = useCallback(() => {
    navigation.navigate('Welcome');
  }, [navigation]);

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={styles.topSafeArea}>
        <Animated.View style={[styles.navContainer, navContainerStyle]}>
          <Animated.View onLayout={handleNavLayout} style={[styles.navContent, navContentStyle]}>
            <TopNavigation
              tabs={FEED_TOP_NAVIGATION_TABS}
              activeTab={activeTab}
              onChangeTab={handleChangeTab}
              onPressButton={handlePressBell}
              showDot={hasUnreadNotification}
              style={styles.topNavigation}
            />
          </Animated.View>
        </Animated.View>
      </SafeAreaView>

      {/* 본문을 좌우로 밀면 옆 탭으로 넘어간다 */}
      <TabSwipeArea
        tabKeys={FEED_TAB_KEYS}
        activeTab={activeTab}
        onChangeTab={handleChangeTab}
        style={styles.listTransition}
      >
      <Animated.View style={[styles.listTransition, tabSwitchStyle]}>
        <FeedPostList
          ref={recommendedListRef}
          feed={recommended}
          isActive={activeTab === FEED_TAB.RECOMMENDED}
          isConfigured={isConfigured}
          emptyComponent={recommendedEmpty}
          renderItem={renderPost}
          extraData={feedExtraData}
          skeletonHeight={skeletonHeight}
          paddingTop={paddingTop}
          paddingBottom={paddingBottom}
          onLayout={handleListLayout}
          onVisibleFeedChange={handleVisibleFeedChange}
          onBeforeRefresh={resetPlayback}
          navCollapse={navCollapse}
          navCollapseRange={navHeight}
        />

        {hasOpenedLatest && (
          <FeedPostList
            ref={latestListRef}
            feed={latest}
            isActive={activeTab === FEED_TAB.LATEST}
            isConfigured={isConfigured}
            emptyComponent={recommendedEmpty}
            renderItem={renderPost}
            extraData={feedExtraData}
            skeletonHeight={skeletonHeight}
            paddingTop={paddingTop}
            paddingBottom={paddingBottom}
            onLayout={handleListLayout}
            onVisibleFeedChange={handleVisibleFeedChange}
            onBeforeRefresh={resetPlayback}
            navCollapse={navCollapse}
            navCollapseRange={navHeight}
          />
        )}

        {hasOpenedFollowing && (
          <FeedPostList
            ref={followingListRef}
            feed={following}
            isActive={isFollowing}
            isConfigured={isConfigured}
            emptyComponent={followingEmpty}
            renderItem={renderPost}
            extraData={feedExtraData}
            skeletonHeight={skeletonHeight}
            paddingTop={paddingTop}
            paddingBottom={paddingBottom}
            onLayout={handleListLayout}
            onVisibleFeedChange={handleVisibleFeedChange}
            onBeforeRefresh={resetPlayback}
            navCollapse={navCollapse}
            navCollapseRange={navHeight}
          />
        )}

        {/* 로그인하지 않았으면 팔로잉 목록 대신 엠티뷰로 덮는다 */}
        {isFollowing && !isSignedIn && (
          <View style={[styles.loginEmpty, { paddingBottom: fabHeight }]}>
            <Empty
              type="login"
              title="로그인이 필요해요"
              buttonLabel="로그인하러 가기"
              onButtonPress={handlePressLogin}
            />
          </View>
        )}
      </Animated.View>
      </TabSwipeArea>

      {cardMenu && (
        <FeedCardMenuOverlay
          // 다른 카드의 메뉴를 열면 위치를 처음부터 다시 잰다
          key={String(cardMenu.feed.feedId)}
          menu={cardMenu}
          bottomInset={fabHeight}
          onClose={closeCardMenu}
          onPressEdit={handlePressEdit}
          onPressDelete={handlePressDelete}
          deleteDisabled={isDeletingFeed}
          onPressReport={handlePressReport}
          onPressBlock={handlePressBlock}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    position: 'relative',
    backgroundColor: colors.bgSurface,
  },
  topSafeArea: {
    width: '100%',
    zIndex: 10,
    backgroundColor: colors.bgSurface,
  },
  // 공용 TopNavigation 은 bgBase 라서 피드 홈에서만 흰색으로 덮는다
  topNavigation: {
    backgroundColor: colors.bgSurface,
  },
  // 접히는 동안 높이를 줄여 아래로 넘친 부분을 잘라낸다
  navContainer: {
    overflow: 'hidden',
  },
  // 바깥 높이가 줄어도 안쪽은 원래 높이를 지킨다 (넘친 부분은 navContainer 가 잘라낸다)
  navContent: {
    flexShrink: 0,
  },
  listTransition: {
    flex: 1,
  },
  // 하단 탭에 가려지는 높이(paddingBottom)를 빼고 가운데에 둔다
  loginEmpty: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    backgroundColor: colors.bgSurface,
  },
});

export default FeedHomeScreen;
