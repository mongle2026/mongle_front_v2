import { useCallback } from 'react';
import { useNavigation } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';

import { ARCHIVE_TAB } from '../../archive/constants';
import { archiveKeys } from '../../archive/api/archiveKeys';
import { addBookmarkFeed, removeBookmarkFeed } from '../../archive/api/bookmarkCache';
import { prefetchBookmarkFeeds } from '../../archive/api/bookmarkFeedsQuery';
import { MAIN_TAB_ROUTES } from '../../../shared/components/navigation/bottomnavigation/routeNames';
import { useGlobalOverlay } from '../../../shared/providers/GlobalOverlayProvider';
import { useFloatingBottomOffset } from '../../../shared/hooks/useFloatingBottomOffset';
import { colors } from '../../../shared/styles/color';
import useLoginDialog, { LOGIN_DIALOG_DESCRIPTION } from '../../../shared/hooks/useLoginDialog';

import { findFeedItemInCache } from '../api/feedCache';
import useFeedToggleMutation from './useFeedToggleMutation';

/*
 * floatingBarOffset: 화면 하단에 CommentComposer처럼 떠 있는 바가 있으면
 * 그 바가 가리는 높이(바 위치 + 바 높이). 이 값이 있으면 SafeArea 가
 * 이미 바 높이에 포함돼 있으므로 그대로 사용하고,
 * 없으면 SafeArea 만큼만 띄운다.
 */
const useFeedActions = ({
  userId,
  floatingBarOffset = 0,
}) => {
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const { showToast } = useGlobalOverlay();
  const { requireLogin } = useLoginDialog();

  const floatingBottomOffset =
    useFloatingBottomOffset();

  const bookmarkToastBottomOffset =
    floatingBarOffset > 0
      ? floatingBarOffset
      : floatingBottomOffset;

  const showFailureToast = useCallback(
    message => {
      showToast({
        message,
        icon: 'alert',
        iconColor: colors.fgCriticalInverted,
        bottomOffset: bookmarkToastBottomOffset,
      });
    },
    [bookmarkToastBottomOffset, showToast],
  );

  const handleLikeError = useCallback(
    () => showFailureToast('좋아요 처리에 실패했습니다.'),
    [showFailureToast],
  );

  // 탭하는 즉시 보관함 북마크 목록에도 넣고 뺀다. 피드 홈/상세 캐시를 먼저 바꾼 뒤라 북마크 수도 맞춰져 있다
  const handleBookmarkOptimisticChange = useCallback(
    (feedId, isBookmarked) => {
      if (isBookmarked) {
        void addBookmarkFeed(queryClient, { userId, feed: findFeedItemInCache(queryClient, userId, feedId) });
        return;
      }

      void removeBookmarkFeed(queryClient, { userId, feedId });
    },
    [queryClient, userId],
  );

  // 서버 반영 후 보관함 북마크를 서버 값(bookmarkId 등)으로 다시 받고,
  // 북마크 탭에 처음 보이는 목록은 화면이 안 떠 있어도 미리 받아 둔다
  const handleBookmarkSynced = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: archiveKeys.bookmark(userId) });
    prefetchBookmarkFeeds(queryClient, { userId });
  }, [queryClient, userId]);

  const handleBookmarkError = useCallback(
    () => showFailureToast('북마크 처리에 실패했습니다.'),
    [showFailureToast],
  );

  const { toggle: toggleLike } = useFeedToggleMutation({
    userId,
    endpoint: 'like',
    valueKey: 'isLiked',
    countKey: 'likeCount',
    errorMessage: '좋아요 처리에 실패했습니다.',
    onError: handleLikeError,
  });

  const { toggle: toggleBookmark, flush: flushBookmark } = useFeedToggleMutation({
    userId,
    endpoint: 'bookmark',
    valueKey: 'isBookmarked',
    countKey: 'bookmarkCount',
    errorMessage: '북마크 처리에 실패했습니다.',
    onError: handleBookmarkError,
    onOptimisticChange: handleBookmarkOptimisticChange,
    onSynced: handleBookmarkSynced,
  });

  // 피드 홈(탭)·피드 상세(스택) 어디서든 MainTabs 로 돌아가 보관함의 북마크 탭을 연다
  const handlePressBookmarkToastButton =
    useCallback(() => {
      // 400ms 를 기다리지 않고 바로 서버에 보내, 북마크 목록을 받아올 때 이 글이 포함되게 한다
      flushBookmark();
      navigation.popTo('MainTabs', {
        screen: MAIN_TAB_ROUTES.ARCHIVE,
        params: { tab: ARCHIVE_TAB.BOOKMARK },
      });
    }, [flushBookmark, navigation]);

  const showBookmarkToast = useCallback(
    isAddingBookmark => {
      if (isAddingBookmark) {
        showToast({
          message: '기록을 북마크에 추가했습니다.',
          buttonText: '이동',
          onPressButton: handlePressBookmarkToastButton,
          bottomOffset: bookmarkToastBottomOffset,
        });

        return;
      }

      showToast({
        message: '기록을 북마크에서 삭제했습니다.',
        bottomOffset: bookmarkToastBottomOffset,
      });
    },
    [
      bookmarkToastBottomOffset,
      handlePressBookmarkToastButton,
      showToast,
    ],
  );

  const handlePressLike = useCallback(
    feed => {
      if (!feed?.feedId) return;
      if (!requireLogin(LOGIN_DIALOG_DESCRIPTION.LIKE)) return;

      toggleLike({
        feedId: feed.feedId,
        currentValue: feed.isLiked,
      });
    },
    [requireLogin, toggleLike],
  );

  // 서버 응답을 기다리지 않고 바로 토스트를 띄운다. 실패하면 되돌리고 실패 토스트로 바뀐다.
  const handlePressBookmark = useCallback(
    feed => {
      if (!feed?.feedId) return;
      if (!requireLogin(LOGIN_DIALOG_DESCRIPTION.BOOKMARK)) return;

      const isAddingBookmark = toggleBookmark({
        feedId: feed.feedId,
        currentValue: feed.isBookmarked,
      });

      showBookmarkToast(isAddingBookmark);
    },
    [requireLogin, showBookmarkToast, toggleBookmark],
  );

  return {
    handlePressLike,
    handlePressBookmark,
  };
};

export default useFeedActions;