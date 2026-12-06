import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import IlDialogBlock from '../../../../assets/illustrations/il_dialog_block.svg';
import IlDialogCancelletter from '../../../../assets/illustrations/il_dialog_cancelletter.svg';
import IlDialogDeleteletter from '../../../../assets/illustrations/il_dialog_deleteletter.svg';
import IlDialogDeletedletter from '../../../../assets/illustrations/il_dialog_deletedletter.svg';
import IlDialogRestricted from '../../../../assets/illustrations/il_dialog_restricted.svg';

import { Dialog } from '../../../../shared/components/feedback/Dialog';
import Menu from '../../../../shared/components/action/menu/Menu';
import { Button, BUTTON_VARIANT } from '../../../../shared/components/action/Button';
import ImageViewer from '../../../../shared/components/content/ImageViewer';
import MusicCard from '../../../../shared/components/content/MusicCard';
import Empty from '../../../../shared/components/content/Empty';
import LoadStateView from '../../../../shared/components/feedback/LoadStateView';
import { LetterDetailSkeleton } from '../../components/LetterSkeletons';
import Profile from '../../../../shared/components/content/profile/Profile';
import TopSubNavigation from '../../../../shared/components/navigation/topnavigation/TopSubNavigation';
import useCurrentUser from '../../../../shared/hooks/useCurrentUser';
import useDeletedContentDialog, { isDeletedContentError } from '../../../../shared/hooks/useDeletedContentDialog';
import useFeedMusicPlayback from '../../../../shared/hooks/useFeedMusicPlayback';
import { useDialog } from '../../../../shared/providers/DialogProvider';
import { useGlobalOverlay } from '../../../../shared/providers/GlobalOverlayProvider';
import { colors } from '../../../../shared/styles/color';
import { FONT } from '../../../../shared/styles/fontType';
import { padding } from '../../../../shared/styles/token';
import { getSenderSuffix } from '../../../../shared/utils/koreanUtils';

import ActionBar, { DATE_FORMAT } from '../../../../shared/components/content/ActionBar';
import { formatDate } from '../../../../shared/utils/dateUtils';
import { hasId, isSameId } from '../../../../shared/utils/id';

import { useLetterFormStore } from '../../../write/store/useLetterFormStore';

import LetterDetailContent from './components/LetterDetailContent';
import useLetterDetail from './hooks/useLetterDetail';
import { toImageSource } from '../../../../shared/utils/media';
import { REPORT_TARGET_TYPE } from '../../../report/constants';
import useUserBlock from '../../../block/hooks/useUserBlock';

// route.params: { letterId }
const LetterDetailScreen = ({ navigation, route }) => {
  const insets = useSafeAreaInsets();

  const letterId = route?.params?.letterId;
  const { userId } = useCurrentUser();
  const { openDialog } = useDialog();
  const { unblockUser } = useUserBlock();
  const { openOverlay, showToast, hideToast } = useGlobalOverlay();

  // 답장은 편지 작성 화면과 수신인 상태를 공유한다
  const setReceiver = useLetterFormStore(state => state.setReceiver);

  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const { letter, error, isConfigured, isLoading, refetchLetter, deleteLetter, isDeletingLetter } = useLetterDetail({
    letterId,
    userId,
    onDeleteSuccess: () => {
      navigation.goBack();
    },
  });

  // 알림 등으로 이미 삭제된 편지에 들어오면 내용 없이 안내 Dialog만 띄운다
  const isDeleted = isDeletedContentError(error);

  useDeletedContentDialog({
    navigation,
    isDeleted,
    id: 'letter-deleted-dialog',
    accessibilityLabel: '삭제된 편지 안내',
    renderContent: ({ close }) => (
      <Dialog
        illustration={IlDialogDeletedletter}
        title="이미 삭제된 편지예요."
        description="삭제된 편지는 다시 확인할 수 없어요."
        cancelText="돌아가기"
        confirmText={null}
        onCancel={() => {
          close();
          navigation.goBack();
        }}
      />
    ),
  });

  const { playingFeedId, handlePressPlayback } = useFeedMusicPlayback({
    navigation,
  });

  // 음악 재생 훅은 feedId 기준이라 편지는 prefix를 붙여 구분한다
  const playbackId = letter ? `letter-${letter.letterId}` : null;
  const previewUri = letter?.music.previewUri;

  // 나에게 쓴 편지는 받은 편지로 취급한다 (편지함 목록과 동일)
  const isSent = Boolean(letter?.isSender && !letter?.isReceiver);
  // 남이 나에게 보낸 편지면 메뉴에 신고를 함께 보여준다
  const isFromOthers = Boolean(letter?.isReceiver && !letter?.isSender);
  // 남이 보낸 편지에서 보낸 사람이 나를 차단했는지 (서버가 받은 편지에서만 true 로 준다)
  const hasSenderBlockedMe = Boolean(letter?.hasSenderBlockedMe);

  // 예약 발송해서 아직 도착 시각이 지나지 않은 편지는 상대방이 아직 받지 못했다.
  // 화면을 열어둔 사이에 도착 시각이 지나도 버튼은 그대로 남아서, 누를 때 다시 확인한다.
  const deliveryAtTime = letter?.deliveryAt ? new Date(letter.deliveryAt).getTime() : null;
  const isDelivered = deliveryAtTime === null || deliveryAtTime <= Date.now();

  // 도착 전인 보낸 편지만 전송 취소할 수 있다 (케밥 메뉴 대신 하단 버튼)
  const canCancelSend = isSent && !isDelivered;

  const handlePressClose = useCallback(() => {
    navigation.goBack();
  }, [navigation]);

  const handlePressMore = useCallback(() => {
    if (!letter) return;

    setIsMenuOpen(previous => !previous);
  }, [letter]);

  const closeMenu = useCallback(() => {
    setIsMenuOpen(false);
  }, []);

  // 사진을 누르면 피드 상세처럼 원본을 크게 보여준다
  const handlePressImage = useCallback(
    (imageSource, _index, imageSize) => {
      setIsMenuOpen(false);
      hideToast();

      openOverlay({
        id: 'letter-detail-image-viewer',
        showDim: true,
        closeOnDimPress: true,
        closeOnBackPress: true,
        accessibilityLabel: '사진 크게 보기 닫기',
        dimStyle: styles.imageViewerDim,
        contentContainerStyle: styles.imageViewerOverlay,
        renderContent: () => (
          <ImageViewer imageSource={imageSource} initialSize={imageSize} />
        ),
      });
    },
    [hideToast, openOverlay],
  );

  // 삭제는 내 편지함에서만 빠지고 상대방 편지함에는 남는다
  const handlePressDelete = useCallback(() => {
    if (isDeletingLetter) return;

    setIsMenuOpen(false);

    openDialog({
      id: 'letter-delete-dialog',
      closeOnDimPress: true,
      closeOnBackPress: true,
      accessibilityLabel: '삭제 확인 창 닫기',
      renderContent: ({ close }) => (
        <Dialog
          illustration={IlDialogDeleteletter}
          title="편지를 영구 삭제할까요?"
          description="삭제한 편지는 되돌릴 수 없습니다."
          cancelText="닫기"
          confirmText="삭제"
          onCancel={close}
          onConfirm={() => {
            close();
            deleteLetter();
          }}
        />
      ),
    });
  }, [deleteLetter, isDeletingLetter, openDialog]);

  const handlePressReport = useCallback(() => {
    setIsMenuOpen(false);

    if (!letter) return;

    navigation.navigate('Report', {
      type: REPORT_TARGET_TYPE.LETTER,
      targetId: letter.letterId,
      userCode: letter.sender.userCode,
      profileImageUrl: letter.sender.profileImageUri,
      preview: letter.text,
      // 돌아와서 뜨는 신고 결과 Toast 도 다른 Toast 처럼 하단 안전영역 위에 띄운다
      toastBottomOffset: insets.bottom,
    });
  }, [insets.bottom, letter, navigation]);

  // 버튼을 누른 시점에 이미 도착한 편지면 취소를 막고 상세를 다시 불러온다.
  // 상세를 다시 받으면 isDelivered가 바뀌면서 취소 버튼이 케밥 메뉴로 전환된다.
  const guardCancelSend = useCallback(() => {
    if (deliveryAtTime === null || deliveryAtTime > Date.now()) return true;

    showToast({
      message: '도착 시간이 지나 전송을 취소할 수 없습니다.',
      icon: 'alert',
      iconColor: colors.fgCriticalInverted,
      bottomOffset: insets.bottom,
    });

    void refetchLetter();

    return false;
  }, [deliveryAtTime, insets.bottom, refetchLetter, showToast]);

  // 도착 전에 보낸 사람이 지우면 백엔드가 양쪽 편지함에서 지워 상대방에게 도착하지 않는다
  const handlePressCancelSend = useCallback(() => {
    if (isDeletingLetter) return;
    if (!guardCancelSend()) return;

    openDialog({
      id: 'letter-cancel-send-dialog',
      closeOnDimPress: true,
      closeOnBackPress: true,
      accessibilityLabel: '전송 취소 확인 창 닫기',
      renderContent: ({ close }) => (
        <Dialog
          illustration={IlDialogCancelletter}
          title="편지 전송을 취소할까요?"
          description="전송을 취소한 편지는 삭제됩니다."
          cancelText="닫기"
          confirmText="전송 취소"
          onCancel={close}
          onConfirm={() => {
            close();

            // 다이얼로그를 열어둔 사이에 도착했을 수 있어 한 번 더 확인한다
            if (!guardCancelSend()) return;

            deleteLetter();
          }}
        />
      ),
    });
  }, [deleteLetter, guardCancelSend, isDeletingLetter, openDialog]);

  // 탈퇴한 회원에게는 답장할 수 없다
  const canReply = Boolean(letter && !letter.sender.isWithdrawn);

  // 보낸이를 수신인으로 미리 채운 채 편지 작성 화면으로 이동한다
  const handlePressReply = useCallback(() => {
    if (!letter || !canReply) return;

    setIsMenuOpen(false);

    // 내가 차단한 사람에게는 답장할 수 없어서, 작성 화면 대신 차단 해제 안내를 띄운다
    if (letter.isSenderBlocked) {
      openDialog({
        id: 'letter-reply-blocked-dialog',
        accessibilityLabel: '차단 해제 안내 닫기',
        renderContent: ({ close }) => (
          <Dialog
            illustration={IlDialogBlock}
            title={'차단한 사용자에게는\n답장할 수 없어요'}
            description={'차단을 해제하면\n다시 편지를 주고받을 수 있어요'}
            cancelText="닫기"
            confirmText="차단 해제"
            confirmVariant={BUTTON_VARIANT.CRITICAL}
            onCancel={close}
            onConfirm={() => {
              close();
              unblockUser({
                targetUserId: letter.sender.userId,
                userCode: letter.sender.userCode,
                toastBottomOffset: insets.bottom,
              });
            }}
          />
        ),
      });

      return;
    }

    // 나를 차단한 사람에게는 편지를 보낼 수 없어서, 작성 화면 대신 안내만 띄운다
    if (hasSenderBlockedMe) {
      openDialog({
        id: 'letter-reply-blocked-me-dialog',
        closeOnDimPress: true,
        closeOnBackPress: true,
        accessibilityLabel: '답장 제한 안내 닫기',
        renderContent: ({ close }) => (
          <Dialog
            illustration={IlDialogRestricted}
            title={'이 사용자에게는\n편지를 보낼 수 없어요'}
            description="받은 편지는 계속 확인할 수 있어요."
            cancelText="확인"
            confirmText={null}
            onCancel={close}
          />
        ),
      });

      return;
    }

    /*
     * 수신인 선택 BottomSheet가 저장하는 값과 같은 형태로 맞춘다.
     * (편지 상세의 profileImageUri는 이미 resolveMediaUri를 거친 값이다)
     */
    setReceiver({
      id: letter.sender.userId,
      nickname: letter.sender.nickname,
      profileImageUrl: letter.sender.profileImageUri,
      // 나에게 쓴 편지에 답장하면 수신인도 나다
      isMe: letter.isSender,
    });

    navigation.navigate('Record', { type: 'letter' });
  }, [canReply, hasSenderBlockedMe, insets.bottom, letter, navigation, openDialog, setReceiver, unblockUser]);

  const musicId = letter?.music.musicId;
  const handleMusicPlayback = useCallback(() => {
    if (!playbackId || !previewUri) return;

    handlePressPlayback({ feedId: playbackId, previewUrl: previewUri, musicId });
  }, [handlePressPlayback, musicId, playbackId, previewUri]);

  const isBlinded = Boolean(letter?.isBlinded);

  // 보낸 편지는 받는 사람, 받은 편지는 보낸 사람을 보여준다
  const counterpart = isSent ? letter?.receiver : letter?.sender;
  // 받은 편지의 보낸 사람이 나를 차단했으면 프로필 사진을 탈퇴 회원 이미지로, 닉네임을 흐린 색으로 보여준다
  const isCounterpartBlockingMe = !isSent && hasSenderBlockedMe;
  // 나에게 쓴 편지면 상대가 나라서, 탈퇴한 회원은 프로필이 없어서 프로필로 이동하지 않는다
  const canPressCounterpart =
    hasId(counterpart?.userId) && !isSameId(counterpart.userId, userId) && !counterpart.isWithdrawn;

  const handlePressCounterpart = useCallback(() => {
    navigation.navigate('UserProfile', { userId: counterpart?.userId });
  }, [counterpart?.userId, navigation]);

  // 작성 날짜와 도착 날짜가 다를 때만(예약 발송) 작성/도착을 나눠 보여준다
  const isDeliveredLater =
    Boolean(letter?.createdAt && letter?.deliveryAt) &&
    formatDate(letter.createdAt) !== formatDate(letter.deliveryAt);

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={styles.topSafeArea}>
        <View style={styles.topNavigationContainer}>
          {/* 가린 편지는 닫기(ic_x)만 보여준다 */}
          <TopSubNavigation
            showShare={false}
            showMore={!canCancelSend && !isBlinded}
            onPressClose={handlePressClose}
            onPressMore={handlePressMore}
          />

          {letter && isMenuOpen && !canCancelSend && !isBlinded && (
            <Menu
              showReport={isFromOthers}
              onPressReport={handlePressReport}
              showBlock={false}
              showEdit={false}
              deleteLabel="삭제"
              deleteAccessibilityLabel="편지 삭제"
              onPressDelete={handlePressDelete}
              deleteDisabled={isDeletingLetter}
              style={styles.menu}
            />
          )}
        </View>
      </SafeAreaView>

      {/* 삭제됐으면 캐시에 예전 편지가 남아 있어도 내용을 보여주지 않는다 */}
      {!letter && isLoading && !isDeleted ? (
        <LetterDetailSkeleton />
      ) : !letter && error && !isDeleted ? (
        <View style={styles.errorBody}>
          <Empty type="error" onButtonPress={() => refetchLetter()} />
        </View>
      ) : !letter || isDeleted ? (
        <LoadStateView isConfigured={isConfigured} />
      ) : isBlinded ? (
        // 운영자가 가린 편지는 보낸 사람 · 받는 사람 모두 내용 없이 안내만 본다
        <View style={styles.blindedBody}>
          <Empty
            type="restricted"
            title="이 편지는 볼 수 없어요"
            body="운영정책에 따라 삭제되었어요."
          />
        </View>
      ) : (
        <View style={styles.container}>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={[
              styles.contentContainer,
              // 하단 버튼이 없으면 스크롤 끝이 안드로이드 네비게이션 바에 가리지 않게 한다
              !letter.isReceiver && !canCancelSend && { paddingBottom: padding.XXL + insets.bottom },
            ]}
            showsVerticalScrollIndicator={false}
            onScrollBeginDrag={closeMenu}
          >
            <View style={styles.senderContainer}>
              <Profile
                type="Letter"
                imageUri={counterpart.profileImageUri}
                // 나를 차단한 사람도 탈퇴 회원처럼 보여주지만 닉네임은 그대로라 뒤에 붙는 말은 받침으로 정한다
                isWithdrawn={counterpart.isWithdrawn || isCounterpartBlockingMe}
                recipientName={counterpart.nickname}
                // 탈퇴한 회원 이름은 '(탈퇴한 회원)'이라 받침으로 정하지 않고 편지함처럼 '이가'로 고정한다
                nameSuffix={isSent ? '에게' : counterpart.isWithdrawn ? '이가' : getSenderSuffix(counterpart.nickname)}
                font={letter.font}
                // 나를 차단한 사람은 닉네임뿐 아니라 뒤에 붙는 말('가' / '이가')도 흐린 색으로 보여준다
                textStyle={isCounterpartBlockingMe ? styles.blockingMeProfileText : undefined}
                onPress={canPressCounterpart ? handlePressCounterpart : undefined}
              />
            </View>

            <MusicCard
              imageSource={toImageSource(letter.music.artworkUri)}
              title={letter.music.title}
              artist={letter.music.singer}
              font={letter.font}
              isPlaying={playingFeedId === playbackId}
              disabled={!previewUri}
              onPressPlayback={previewUri ? handleMusicPlayback : undefined}
            />

            <LetterDetailContent
              text={letter.text}
              imageSources={letter.imageSources}
              font={letter.font}
              onPressImage={handlePressImage}
            />

            <ActionBar
              createdAt={letter.createdAt}
              dateFormat={DATE_FORMAT.DATE}
              datePrefix={isDeliveredLater ? '작성 날짜' : undefined}
              showCommentButton={false}
              showLikeButton={false}
              showBookmarkButton={false}
            />

            {isDeliveredLater && (
              <ActionBar
                createdAt={letter.deliveryAt}
                dateFormat={DATE_FORMAT.DATE}
                datePrefix="도착 날짜"
                showCommentButton={false}
                showLikeButton={false}
                showBookmarkButton={false}
              />
            )}
          </ScrollView>

          {/* 답장은 받은 편지에서만 */}
          {letter.isReceiver && (
            <View style={[styles.buttonContainer, { paddingBottom: padding.XXL + insets.bottom }]}>
              {canReply ? (
                // 내가 차단한 사람이면 차단 해제 버튼으로 바꿔 보여준다 (누르면 똑같이 차단 해제 안내를 띄운다)
                // 나를 차단한 사람이면 글자는 그대로 두고 Weak 로 보여준다 (누르면 보낼 수 없다는 안내를 띄운다)
                <Button
                  variant={letter.isSenderBlocked || hasSenderBlockedMe ? 'Weak' : 'Solid'}
                  size="XL"
                  font={FONT.SUIT}
                  onPress={handlePressReply}
                  style={styles.bottomButton}
                >
                  {letter.isSenderBlocked ? '차단 해제' : `${letter.sender.nickname}에게 답장하기`}
                </Button>
              ) : (
                <Button
                  variant={BUTTON_VARIANT.DISABLED}
                  size="XL"
                  font={FONT.SUIT}
                  style={styles.bottomButton}
                >
                  답장하기
                </Button>
              )}
            </View>
          )}

          {/* 전송 취소는 아직 도착하지 않은 보낸 편지에서만 */}
          {canCancelSend && (
            <View style={[styles.buttonContainer, { paddingBottom: padding.XXL + insets.bottom }]}>
              <Button
                variant="Weak"
                size="XL"
                font={FONT.SUIT}
                disabled={isDeletingLetter}
                onPress={handlePressCancelSend}
                style={styles.bottomButton}
              >
                전송 취소
              </Button>
            </View>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bgSurface,
  },
  topSafeArea: {
    width: '100%',
    backgroundColor: colors.bgSurface,
    // 메뉴가 네비게이션 아래 콘텐츠 위로 겹쳐 보이게 한다
    zIndex: 20,
  },
  topNavigationContainer: {
    width: '100%',
    position: 'relative',
    zIndex: 20,
  },
  // 네비게이션 바로 밑에서 4px 겹치고, 오른쪽에서 12px 떨어진다
  menu: {
    position: 'absolute',
    top: '100%',
    marginTop: -padding.XS,
    right: padding.L,
    zIndex: 30,
  },
  // 가린 편지 안내를 화면 가운데에 둔다
  blindedBody: {
    flex: 1,
    justifyContent: 'center',
  },
  // 처음 불러오기에 실패했을 때 헤더 아래 남은 높이 가운데
  errorBody: {
    flex: 1,
    justifyContent: 'center',
  },
  container: {
    flex: 1,
    width: '100%',
    flexDirection: 'column',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  scroll: {
    flex: 1,
    alignSelf: 'stretch',
  },
  contentContainer: {
    paddingBottom: padding.XXL,
    flexDirection: 'column',
    alignItems: 'flex-start',
    alignSelf: 'stretch',
  },
  senderContainer: {
    height: 40,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    alignSelf: 'stretch',
  },
  blockingMeProfileText: {
    color: colors.fgDisabled,
  },
  buttonContainer: {
    paddingHorizontal: padding.L,
    flexDirection: 'column',
    alignItems: 'flex-start',
    alignSelf: 'stretch',
  },
  bottomButton: {
    alignSelf: 'stretch',
  },
  imageViewerDim: {
    backgroundColor: colors.bgDimmedStrong,
  },
  imageViewerOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default LetterDetailScreen;
