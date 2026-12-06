import { memo, useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';


import Empty from '../../shared/components/content/Empty';
import PullToRefresh from '../../shared/components/layout/PullToRefresh';
import usePullRefresh from '../../shared/hooks/usePullRefresh';
import TopSubNavigation from '../../shared/components/navigation/topnavigation/TopSubNavigation';
import Tabs, { TABS_BOTTOM_FADE_HEIGHT } from '../../shared/components/navigation/tabs/Tabs';

import { colors } from '../../shared/styles/color';
import { gap, padding } from '../../shared/styles/token';

import InfoBanner from '../../shared/components/content/InfoBanner';
import Skeleton from '../../shared/components/feedback/Skeleton';
import { SkeletonList } from '../../shared/components/feedback/SkeletonPresets';
import { radius } from '../../shared/styles/token';
import NotificationListItem from './components/NotificationListItem';
import { NOTIFICATION_TYPE } from './constants';
import useNotifications from './hooks/useNotifications';
import useCheckNotificationsOnLeave from './hooks/useCheckNotificationsOnLeave';
import { getNotificationRoute } from './utils/getNotificationRoute';
import useCurrentUser from '../../shared/hooks/useCurrentUser';
import { useIsSignedIn } from '../../shared/auth/useAuthStore';

// type이 null이면 전체
const NOTIFICATION_FILTERS = [
  { type: null, label: '전체' },
  { type: NOTIFICATION_TYPE.FEED, label: '피드' },
  { type: NOTIFICATION_TYPE.LETTER, label: '편지' },
  { type: NOTIFICATION_TYPE.NEWS, label: '소식' },
];

/* Tabs 는 인덱스 기반이라 type 과 매핑한다 */
const NOTIFICATION_FILTER_LABELS = NOTIFICATION_FILTERS.map(filter => filter.label);

const notificationKeyExtractor = notification =>
  String(notification.notificationId);

const renderNotificationSeparator = () => (
  <View style={styles.notificationSeparator} />
);

// 필터를 바꾸면 목록이 툭 바뀌지 않고 살짝 위로 떠오르며 나타난다
const LIST_ENTERING = FadeInUp.duration(220).withInitialValues({
  opacity: 0,
  transform: [{ translateY: 8 }],
});

const EMPTY_NOTIFICATION_BODY = '아직 알림이 없어요.\n새로운 소식이 생기면 알려드릴게요!';

const NotificationScreen = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [activeFilterIndex, setActiveFilterIndex] = useState(0);
  const { userId } = useCurrentUser();
  const isSignedIn = useIsSignedIn();

  // 들어왔다 나가기만 해도 종 아이콘 레드닷을 끈다
  useCheckNotificationsOnLeave();

  // 페이지 단위로 받아서 탭마다 서버에서 걸러 받는다
  const { type } = NOTIFICATION_FILTERS[activeFilterIndex];
  const {
    notifications,
    isLoading,
    isError,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    refetch,
  } = useNotifications({ userId, type });

  // 위로 당기면 지금 탭의 알림 목록을 다시 불러온다
  const { isPullRefreshing, handleRefresh } = usePullRefresh({
    refetch,
    errorMessage: '알림 목록 새로고침에 실패했습니다.',
  });

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const renderNotification = useCallback(
    ({ item }) => {
      const route = getNotificationRoute(item);

      return (
        <NotificationListItem
          {...item}
          onPress={route ? () => navigation.navigate(route.name, route.params) : undefined}
        />
      );
    },
    [navigation]
  );

  // 처음 불러오는 동안은 알림 줄 자리를 보여준다
  const renderListEmpty = useCallback(
    () =>
      isLoading ? (
        <SkeletonList count={NOTIFICATION_SKELETON_COUNT} itemGap={gap.S} renderItem={renderNotificationSkeleton} />
      ) : (
        <View style={styles.emptyContainer}>
          {isError ? (
            <Empty type="error" onButtonPress={() => refetch()} />
          ) : (
            <Empty type="notification" body={EMPTY_NOTIFICATION_BODY} />
          )}
        </View>
      ),
    [isLoading, isError, refetch]
  );

  const listContentStyle = useMemo(
    () => [
      styles.notificationContainer,
      {
        paddingTop: TABS_BOTTOM_FADE_HEIGHT + gap.S,
        paddingBottom: insets.bottom + gap.S,
      },
    ],
    [insets.bottom]
  );

  const handlePressBack = useCallback(() => navigation?.goBack(), [navigation]);

  const handlePressLogin = useCallback(() => {
    navigation.navigate('Welcome');
  }, [navigation]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <TopSubNavigation
        type="text"
        leftIcon="chevron_left"
        leftAccessibilityLabel="뒤로가기"
        headerText="알림"
        showNext={false}
        onPressClose={handlePressBack}
      />

      <InfoBanner />

      <Tabs
        tabs={NOTIFICATION_FILTER_LABELS}
        activeIndex={activeFilterIndex}
        onChange={setActiveFilterIndex}
        backgroundColor={colors.bgSurface}
      />

      {/* 로그인하지 않았으면 필터 탭 아래에 엠티뷰만 보여준다 */}
      {isSignedIn ? (
        /* 목록을 Tabs 하단 그라데이션 밑으로 올려 스크롤 시 흐려지며 사라지게 한다 */
        <Animated.View
          key={activeFilterIndex}
          entering={LIST_ENTERING}
          style={styles.listContainer}
        >
          {/* Android 스피너는 Tabs 하단 그라데이션에 가려지지 않게 그만큼 내린다 */}
          <PullToRefresh
            refreshing={isPullRefreshing}
            onRefresh={handleRefresh}
            indicatorOffset={TABS_BOTTOM_FADE_HEIGHT}
          >
            <Animated.FlatList
              data={notifications}
              keyExtractor={notificationKeyExtractor}
              renderItem={renderNotification}
              onEndReached={handleEndReached}
              onEndReachedThreshold={0.5}
              ItemSeparatorComponent={renderNotificationSeparator}
              ListEmptyComponent={renderListEmpty}
              contentContainerStyle={listContentStyle}
              showsVerticalScrollIndicator={false}
            />
          </PullToRefresh>
        </Animated.View>
      ) : (
        <View style={[styles.loginEmpty, { paddingBottom: insets.bottom }]}>
          <Empty
            type="login"
            title="로그인이 필요해요"
            buttonLabel="로그인하러 가기"
            onButtonPress={handlePressLogin}
          />
        </View>
      )}
    </SafeAreaView>
  );
};

const NOTIFICATION_SKELETON_COUNT = 8;

// NotificationListItem 과 같은 여백: 왼쪽 24 로고, 오른쪽 제목 · 본문 · 날짜
const renderNotificationSkeleton = index => (
  <View style={styles.skeletonRow}>
    <Skeleton width={24} height={24} radius={radius.XS} />
    <View style={styles.skeletonText}>
      <Skeleton width={index % 2 === 0 ? '85%' : '65%'} height={15} />
      <Skeleton width={56} height={12} />
    </View>
  </View>
);

const styles = StyleSheet.create({
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: padding.M,
    gap: gap.M,
  },
  skeletonText: {
    flex: 1,
    gap: gap.S,
  },
  screen: {
    flex: 1,
    backgroundColor: colors.bgSurface,
  },
  listContainer: {
    flex: 1,
    marginTop: -TABS_BOTTOM_FADE_HEIGHT,
  },
  // 아이템이 width 100% 라서 셀이 가로로 꽉 차야 한다 (alignItems 기본값 stretch 유지)
  // 엠티뷰가 남은 높이 가운데에 오도록 flexGrow 로 채운다
  notificationContainer: {
    flexGrow: 1,
    paddingHorizontal: padding.XS,
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  notificationSeparator: {
    height: gap.S,
  },
  loginEmpty: {
    flex: 1,
    justifyContent: 'center',
  },
});

export default memo(NotificationScreen);
