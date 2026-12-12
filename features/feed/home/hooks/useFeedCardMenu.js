import React, { useCallback, useEffect, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';

import { Dialog } from '../../../../shared/components/feedback/Dialog';
import { useDialog } from '../../../../shared/providers/DialogProvider';
import { useGlobalOverlay } from '../../../../shared/providers/GlobalOverlayProvider';
import useLoginDialog, { LOGIN_DIALOG_DESCRIPTION } from '../../../../shared/hooks/useLoginDialog';
import { colors } from '../../../../shared/styles/color';
import { isSameId } from '../../../../shared/utils/id';
import { resolveMediaUri } from '../../../../shared/utils/media';

import useBlockDialog from '../../../block/hooks/useBlockDialog';
import { REPORT_TARGET_TYPE } from '../../../report/constants';
import useDeleteFeed from '../../hooks/useDeleteFeed';

/**
 * 피드 홈 카드의 케밥 메뉴. 피드 상세 더보기 메뉴와 같은 항목 · 동작이다.
 * 내 피드는 수정 / 삭제, 남의 피드는 신고 / 차단.
 *
 * 메뉴는 목록 밖(화면 위)에 띄우므로, 카드가 케밥 버튼의 화면 위치를 재는 함수(measureAnchor)를 넘긴다.
 *
 * @returns menu { feed, isMine, anchor } | null, 열고 닫기, 항목별 핸들러
 */
const useFeedCardMenu = ({ navigation, userId }) => {
  const { openDialog } = useDialog();
  const { showToast } = useGlobalOverlay();
  const { requireLogin } = useLoginDialog();
  const { openBlockDialog } = useBlockDialog();
  const isFocused = useIsFocused();

  const [menu, setMenu] = useState(null);

  const closeMenu = useCallback(() => {
    setMenu(null);
  }, []);

  // 다른 화면으로 넘어가면(하단 탭 등) 메뉴를 닫는다
  useEffect(() => {
    if (!isFocused) setMenu(null);
  }, [isFocused]);

  // 같은 카드의 케밥을 다시 누르면 닫는다
  const openMenu = useCallback((feed, measureAnchor) => {
    if (!feed || !measureAnchor) return;

    measureAnchor(anchor => {
      setMenu(previous => {
        if (previous && isSameId(previous.feed.feedId, feed.feedId)) return null;

        return {
          feed,
          isMine: isSameId(feed.user?.userId, userId),
          anchor,
        };
      });
    });
  }, [userId]);

  const { deleteFeed, isDeletingFeed } = useDeleteFeed({
    userId,
    onError: () => {
      showToast({
        message: '기록을 삭제하지 못했습니다.',
        icon: 'alert',
        iconColor: colors.fgCriticalInverted,
      });
    },
  });

  const handlePressEdit = useCallback(() => {
    const feedId = menu?.feed?.feedId;
    setMenu(null);

    if (feedId == null) return;

    navigation.navigate('RecordEdit', { feedId });
  }, [menu, navigation]);

  const handlePressDelete = useCallback(() => {
    const feedId = menu?.feed?.feedId;
    if (feedId == null || isDeletingFeed) return;

    setMenu(null);

    openDialog({
      id: 'feed-delete-dialog',
      closeOnDimPress: true,
      closeOnBackPress: true,
      accessibilityLabel: '삭제 확인 창 닫기',
      renderContent: ({ close }) => (
        <Dialog
          title="기록을 삭제하시겠어요?"
          description="삭제한 기록은 다시 복구할 수 없어요."
          cancelText="닫기"
          confirmText="삭제"
          onCancel={close}
          onConfirm={() => {
            close();
            deleteFeed(feedId);
          }}
        />
      ),
    });
  }, [deleteFeed, isDeletingFeed, menu, openDialog]);

  const handlePressReport = useCallback(() => {
    const feed = menu?.feed;
    setMenu(null);

    if (!feed) return;

    // 신고 화면은 로그인해야 들어갈 수 있다
    if (!requireLogin(LOGIN_DIALOG_DESCRIPTION.REPORT)) return;

    navigation.navigate('Report', {
      type: REPORT_TARGET_TYPE.FEED,
      targetId: feed.feedId,
      userCode: feed.user?.userCode,
      profileImageUrl: resolveMediaUri(feed.user?.profileImageUrl),
      preview: feed.record?.text,
    });
  }, [menu, navigation, requireLogin]);

  const handlePressBlock = useCallback(() => {
    const feed = menu?.feed;
    setMenu(null);

    if (!feed) return;

    openBlockDialog({
      targetUserId: feed.user?.userId,
      userCode: feed.user?.userCode,
    });
  }, [menu, openBlockDialog]);

  return {
    menu,
    openMenu,
    closeMenu,
    isDeletingFeed,
    handlePressEdit,
    handlePressDelete,
    handlePressReport,
    handlePressBlock,
  };
};

export default useFeedCardMenu;
