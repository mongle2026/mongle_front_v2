import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useQueryClient } from '@tanstack/react-query';

import Empty from '../../../../shared/components/content/Empty';
import PullToRefresh from '../../../../shared/components/layout/PullToRefresh';
import Tabs, { TABS_BOTTOM_FADE_HEIGHT } from '../../../../shared/components/navigation/tabs/Tabs';
import usePullRefresh from '../../../../shared/hooks/usePullRefresh';
import { useDialog } from '../../../../shared/providers/DialogProvider';
import { gap, padding } from '../../../../shared/styles/token';

import { letterboxKeys } from '../../api/letterboxKeys';
import Card from '../../components/Card';
import EnvelopePreview from '../../components/EnvelopePreview';
import { LetterListSkeleton } from '../../components/LetterSkeletons';
import useLetterBox from './hooks/useLetterBox';
import UnreadLetterStack from './components/UnreadLetterStack';

const LETTER_FILTER = {
  UNREAD: 'unread',
  ALL: 'all',
  RECEIVED: 'received',
  SENT: 'sent',
  SELF: 'self',
};

const LETTER_FILTERS_UNREAD_FIRST = [
  { key: LETTER_FILTER.UNREAD, label: '안 읽음' },
  { key: LETTER_FILTER.ALL, label: '전체' },
  { key: LETTER_FILTER.RECEIVED, label: '받은 편지' },
  { key: LETTER_FILTER.SENT, label: '보낸 편지' },
  { key: LETTER_FILTER.SELF, label: '나에게 쓴 편지' },
];

// 안 읽은 편지가 없으면 '안 읽음' 을 맨 뒤로 보낸다
const LETTER_FILTERS_UNREAD_LAST = [
  ...LETTER_FILTERS_UNREAD_FIRST.slice(1),
  LETTER_FILTERS_UNREAD_FIRST[0],
];

/* Tabs 는 인덱스 기반이라 key 와 매핑한다 */
const LETTER_FILTER_LABELS_UNREAD_FIRST = LETTER_FILTERS_UNREAD_FIRST.map(filter => filter.label);
const LETTER_FILTER_LABELS_UNREAD_LAST = LETTER_FILTERS_UNREAD_LAST.map(filter => filter.label);

// 스크롤이 끝에서 화면 높이의 이 비율 이내로 오면 다음 페이지를 불러온다
const END_REACHED_THRESHOLD = 0.4;

// 카드(143) + 간격으로 한 화면을 채우는 정도만 처음에 그리고, 나머지는 스크롤하면서 그린다
const INITIAL_CARD_COUNT = 6;
const LIST_WINDOW_SIZE = 11;

const EMPTY_UNREAD_TITLE = '읽지 않은 편지가 없어요.';
const EMPTY_UNREAD_BODY = '도착한 편지를 모두 확인했어요.';
const EMPTY_LETTER_TITLE = '아직 주고받은 편지가 없어요.';
const EMPTY_LETTER_BODY = '전송 예정인 편지는 잘 배송되고 있어요.';

const letterKeyExtractor = letter => String(letter.letterId);

const renderLetterSeparator = () => <View style={styles.letterSeparator} />;

// 목록이 다시 그려져도 편지가 그대로면 카드(봉투 SVG)를 다시 그리지 않게 onPress 를 고정한다
const LetterCard = memo(({ letter, showType, onPressLetter, onPressEnvelope }) => {
  const handlePress = useCallback(() => onPressLetter?.(letter), [letter, onPressLetter]);
  const handlePressEnvelope = useCallback(() => onPressEnvelope?.(letter), [letter, onPressEnvelope]);
  return (
    <Card letter={letter} showType={showType} onPress={handlePress} onPressEnvelope={handlePressEnvelope} />
  );
});

const ENVELOPE_PREVIEW_DIALOG_ID = 'letterbox-envelope-preview';

// bottomInset: 목록 하단이 FAB에 가려지지 않도록 확보할 여백
// onPressLetter: 편지 카드를 누르면 letter 객체와 함께 호출
// isSignedIn 이 false 면 필터 Tabs 아래에 로그인 엠티뷰를 보여주고, 버튼을 누르면 onPressLogin 을 호출
// resetKey: 값이 바뀌면 처음 들어올 때처럼 초기화한다 (기본 필터 · 탭 순서 · 스크롤 · 편지 더미 모아짐).
//           다시 마운트하지 않고 상태만 되돌려, 필터가 그대로면 그려 둔 편지를 다시 그리지 않는다
const LetterSection = ({ userId, isSignedIn = true, bottomInset = 0, resetKey = 0, onPressLetter, onPressLogin }) => {
  const queryClient = useQueryClient();
  const letterListRef = useRef(null);
  const { openDialog } = useDialog();

  // 카드의 봉투를 누르면 딤을 깔고 봉투를 크게 보여준다. 봉투를 누르면 뒤집히고, 딤을 누르면 닫힌다
  const handlePressEnvelope = useCallback(letter => {
    openDialog({
      id: ENVELOPE_PREVIEW_DIALOG_ID,
      accessibilityLabel: '봉투 닫기',
      renderContent: () => <EnvelopePreview letter={letter} />,
    });
  }, [openDialog]);

  // 기본 필터가 정해지기 전에는 null
  const [activeFilter, setActiveFilter] = useState(null);
  // 편지 탭에 들어올 때 안 읽은 편지가 있었는지 (탭 순서를 정한다). 정해지기 전에는 null
  const [enteredWithUnread, setEnteredWithUnread] = useState(null);

  // 안 읽은 편지가 있으면 '안 읽음', 모두 읽었으면 '전체'가 기본 화면이다
  const { letters: unreadQueryLetters, isLoading: isUnreadLoading } = useLetterBox({
    userId,
    filter: LETTER_FILTER.UNREAD,
  });
  const hasUnread = unreadQueryLetters.some(letter => !letter.isRead);

  // 초기화: 기본 필터 · 탭 순서를 다시 정한다.
  // null 로 되돌리면 목록이 한 번 사라졌다 다시 마운트되므로, 정할 수 있으면 바로 정한다 (아래 첫 진입과 같은 기준)
  const [handledResetKey, setHandledResetKey] = useState(resetKey);
  if (handledResetKey !== resetKey) {
    setHandledResetKey(resetKey);
    setActiveFilter(isUnreadLoading ? null : hasUnread ? LETTER_FILTER.UNREAD : LETTER_FILTER.ALL);
    setEnteredWithUnread(isUnreadLoading ? null : hasUnread);
  }

  // 기본 필터는 편지 탭에 들어올 때 한 번만 정한다.
  // 상세에서 마지막 안 읽은 편지를 읽고 돌아와도 '전체'로 넘어가지 않고 엠티뷰를 보여준다
  if (activeFilter === null && !isUnreadLoading) {
    setActiveFilter(hasUnread ? LETTER_FILTER.UNREAD : LETTER_FILTER.ALL);
    setEnteredWithUnread(hasUnread);
  }

  // 탭 순서도 편지 탭에 들어올 때 한 번만 정해 목록을 보는 도중에 바뀌지 않게 한다
  const showsUnreadLast = enteredWithUnread === false;
  const filters = showsUnreadLast ? LETTER_FILTERS_UNREAD_LAST : LETTER_FILTERS_UNREAD_FIRST;
  const filterLabels = showsUnreadLast ? LETTER_FILTER_LABELS_UNREAD_LAST : LETTER_FILTER_LABELS_UNREAD_FIRST;

  const activeFilterIndex = filters.findIndex(filter => filter.key === activeFilter);
  // 기본 필터를 정하는 중에는 목록을 그리지 않는다 (전체 → 안 읽음으로 깜빡이지 않게)
  const isDecidingFilter = activeFilter === null;

  const { letters, isLoading, isError, isFetchingNextPage, hasNextPage, fetchNextPage, refetchLetters } = useLetterBox({
    userId,
    filter: activeFilter,
  });

  const isUnread = activeFilter === LETTER_FILTER.UNREAD;

  // 초기화: 목록을 맨 위로 올리고 (안 읽음 편지 더미는 UnreadLetterStack 이 resetKey 로 모은다),
  // 다시 마운트할 때처럼 오래된 목록은 새로 불러온다
  const prevResetKeyRef = useRef(resetKey);
  useEffect(() => {
    if (prevResetKeyRef.current === resetKey) return;
    prevResetKeyRef.current = resetKey;

    letterListRef.current?.scrollToOffset({ offset: 0, animated: false });
    void queryClient.refetchQueries({ queryKey: letterboxKeys.letters(userId), type: 'active', stale: true });
  }, [queryClient, resetKey, userId]);

  // 상세에서 읽음 처리된 편지는 안 읽음 목록에서 바로 뺀다 (useLetterDetail 이 캐시의 isRead 를 갱신)
  const unreadLetters = useMemo(() => letters.filter(letter => !letter.isRead), [letters]);
  const visibleLetters = isUnread ? unreadLetters : letters;
  const isEmpty = !isDecidingFilter && !isLoading && !isError && visibleLetters.length === 0;
  // 기본 필터를 정하는 중이거나 처음 불러오는 중이면 카드 자리를 보여준다
  const showsSkeleton = isDecidingFilter || (isLoading && visibleLetters.length === 0);

  // 위로 당기면 현재 필터의 편지 목록을 다시 불러온다
  const { isPullRefreshing, handleRefresh } = usePullRefresh({
    refetch: refetchLetters,
    errorMessage: '편지함 새로고침에 실패했습니다.',
  });

  const handleChangeFilter = useCallback(index => {
    setActiveFilter(filters[index].key);
  }, [filters]);

  const handleEndReached = useCallback(() => {
    if (!hasNextPage || isFetchingNextPage) return;
    void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  const listContentStyle = useMemo(
    () => [styles.letterContainer, { paddingTop: TABS_BOTTOM_FADE_HEIGHT, paddingBottom: bottomInset }],
    [bottomInset]
  );

  // 엠티뷰는 Tabs 와 FAB 사이 남은 공간의 가운데에 둔다
  const emptyContentStyle = useMemo(
    () => [styles.emptyContainer, { paddingBottom: bottomInset }],
    [bottomInset]
  );

  // 받은 / 보낸 / 나에게 쓴 편지 칩은 종류가 섞여 있는 '전체'에서만 보여준다
  const showsLetterType = activeFilter === LETTER_FILTER.ALL;
  const renderLetter = useCallback(
    ({ item }) => (
      <LetterCard
        letter={item}
        showType={showsLetterType}
        onPressLetter={onPressLetter}
        onPressEnvelope={handlePressEnvelope}
      />
    ),
    [handlePressEnvelope, onPressLetter, showsLetterType]
  );

  return (
    <View style={styles.container}>
      {/* Tabs 는 가벼워서 초기화할 때 다시 마운트해 가로 스크롤 · 활성 칩 위치까지 처음처럼 되돌린다 */}
      <Tabs
        key={resetKey}
        tabs={filterLabels}
        activeIndex={activeFilterIndex}
        onChange={handleChangeFilter}
        style={styles.tabs}
      />

      {!isSignedIn && (
        <View style={emptyContentStyle}>
          <Empty
            type="login"
            title="로그인이 필요해요"
            buttonLabel="로그인하러 가기"
            onButtonPress={onPressLogin}
          />
        </View>
      )}

      {/* 엠티뷰에서도 당겨서 새로고침할 수 있게 ScrollView 로 감싼다 */}
      {isSignedIn && isEmpty && (
        <PullToRefresh refreshing={isPullRefreshing} onRefresh={handleRefresh}>
          <Animated.ScrollView
            contentContainerStyle={emptyContentStyle}
            showsVerticalScrollIndicator={false}
          >
            <Empty
              type="letter"
              title={isUnread ? EMPTY_UNREAD_TITLE : EMPTY_LETTER_TITLE}
              body={isUnread ? EMPTY_UNREAD_BODY : EMPTY_LETTER_BODY}
            />
          </Animated.ScrollView>
        </PullToRefresh>
      )}

      {isSignedIn && !isDecidingFilter && isError && (
        <Animated.ScrollView
          contentContainerStyle={emptyContentStyle}
          showsVerticalScrollIndicator={false}
        >
          <Empty type="error" onButtonPress={() => refetchLetters()} />
        </Animated.ScrollView>
      )}

      {isSignedIn && showsSkeleton && <LetterListSkeleton style={styles.skeleton} />}

      {/* 목록을 Tabs 하단 그라데이션 밑으로 올려 스크롤 시 흐려지며 사라지게 한다 */}
      {isSignedIn && !showsSkeleton && !isEmpty && !isError && (
        <View style={styles.listContainer}>
          {isUnread && (
            <UnreadLetterStack
              resetKey={resetKey}
              topInset={TABS_BOTTOM_FADE_HEIGHT}
              letters={unreadLetters}
              bottomInset={bottomInset}
              onPressLetter={onPressLetter}
              onEndReached={handleEndReached}
              endReachedThreshold={END_REACHED_THRESHOLD}
              refreshing={isPullRefreshing}
              onRefresh={handleRefresh}
            />
          )}

          {/* 화면에 보이는 근처 카드만 그리고(가상화), 끝 도달은 네이티브에서 계산한다 */}
          {/* 새로고침 스피너는 Tabs 하단 그라데이션에 가리지 않게 그만큼 내린다 */}
          {!isUnread && (
            <PullToRefresh
              refreshing={isPullRefreshing}
              onRefresh={handleRefresh}
              indicatorOffset={TABS_BOTTOM_FADE_HEIGHT}
            >
              <Animated.FlatList
                ref={letterListRef}
                data={letters}
                keyExtractor={letterKeyExtractor}
                renderItem={renderLetter}
                ItemSeparatorComponent={renderLetterSeparator}
                contentContainerStyle={listContentStyle}
                initialNumToRender={INITIAL_CARD_COUNT}
                windowSize={LIST_WINDOW_SIZE}
                onEndReached={handleEndReached}
                onEndReachedThreshold={END_REACHED_THRESHOLD}
                showsVerticalScrollIndicator={false}
              />
            </PullToRefresh>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  // 상단 내비게이션 바로 아래라 Tabs 위 여백을 줄여 위아래 간격을 16으로 맞춘다
  tabs: {
    paddingTop: padding.XS,
  },
  container: {
    flex: 1,
    width: '100%',
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  listContainer: {
    flex: 1,
    marginTop: -TABS_BOTTOM_FADE_HEIGHT,
  },
  // 카드가 width 100% 라서 셀이 가로로 꽉 차야 한다 (alignItems 기본값 stretch 유지)
  letterContainer: {
    paddingHorizontal: padding.M,
  },
  // 목록 첫 카드와 같은 자리에서 시작한다 (목록은 Tabs 그라데이션만큼 올렸다 같은 만큼 내린다)
  skeleton: {
    flex: 1,
    paddingHorizontal: padding.M,
    overflow: 'hidden',
  },
  letterSeparator: {
    height: gap.M,
  },
});

export default memo(LetterSection);
