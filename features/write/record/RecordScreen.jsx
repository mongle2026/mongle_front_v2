import React, { useCallback, useEffect, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// Icons

// Shared Components & Providers
import { Button, BUTTON_SIZE, BUTTON_VARIANT } from '../../../shared/components/action/Button';
import Profile from '../../../shared/components/content/profile/Profile';
import TopSubNavigation from '../../../shared/components/navigation/topnavigation/TopSubNavigation';
import { useGlobalOverlay } from '../../../shared/providers/GlobalOverlayProvider';

// Shared Hooks & Utils
import useCurrentUser from '../../../shared/hooks/useCurrentUser';
import useLeaveConfirm from '../../../shared/hooks/useLeaveConfirm';
import { resolveMediaUri } from '../../../shared/utils/media';
import { isSameId } from '../../../shared/utils/id';
import { getApiErrorMessage } from '../../../shared/api/client';

// Shared Styles
import { colors } from '../../../shared/styles/color';
import { gap, padding } from '../../../shared/styles/token';

// Feature Components, Stores & Utils
import RecordEditorBody from './components/RecordEditorBody';
import RecipientSelectBottomSheet from '../recipient/components/RecipientSelectBottomSheet';
import DeliveryBarContent from '../date/components/DeliveryBarContent';
import DeliveryCalendarBottomSheet from '../date/components/DeliveryCalendarBottomSheet';
import TimeWheel from '../date/components/TimeWheel';
import useDeliverySetting from '../date/hooks/useDeliverySetting';
import { useRecordFormStore } from '../store/useRecordFormStore';
import { useLetterFormStore } from '../store/useLetterFormStore';
import { deliveryAtToDate, toDeliveryAt } from '../date/utils/deliveryDate';

// Hooks
import useRecordEditor from './hooks/useRecordEditor';
import useCreateFeed from './hooks/useCreateFeed';
import { useFullScreenSheet } from './hooks/useFullScreenSheet';

const RECORD_TYPE = {
  FEED: 'feed',
  LETTER: 'letter',
};

const MUSIC_SELECT_OVERLAY_ID = 'record-music-select';
const RECIPIENT_SELECT_OVERLAY_ID = 'record-recipient-select';
const DATE_SELECT_OVERLAY_ID = 'record-date-select';

const RecordScreen = ({ navigation, route }) => {
  /* 현재 로그인 사용자 */
  const { userId } = useCurrentUser();

  /* 피드 / 편지 공통 작성 상태 (음악 · 본문 · 이미지 · 폰트 · 하단 바) */
  const editor = useRecordEditor({
    navigation,
    musicSelectOverlayId: MUSIC_SELECT_OVERLAY_ID,
  });

  const {
    hasMusic,
    hasContent,
    normalizedFont,
    bottomOffset,
  } = editor;

  const resetRecordForm = useRecordFormStore(state => state.resetRecordForm);

  /* 편지 전용 작성 데이터 */
  const receiver = useLetterFormStore(state => state.receiver);
  const deliveryAt = useLetterFormStore(state => state.deliveryAt);
  const setDeliveryAt = useLetterFormStore(state => state.setDeliveryAt);
  const setReceiver = useLetterFormStore(state => state.setReceiver);
  const resetLetterForm = useLetterFormStore(state => state.resetLetterForm);

  /* feed / letter 구분 */
  const type = route?.params?.type ?? RECORD_TYPE.FEED;
  const isLetter = type === RECORD_TYPE.LETTER;

  /*
   * 다른 사람 프로필의 편지 버튼으로 들어오면 그 사람을 수신인으로 미리 정해 둔다.
   * route params: { type: 'letter', receiver: { id, nickname, profileImageUrl, isMe } }
   */
  const presetReceiver = isLetter ? route?.params?.receiver ?? null : null;
  const presetReceiverId = presetReceiver?.id;

  useEffect(() => {
    if (!presetReceiver) {
      return;
    }

    resetLetterForm();
    setReceiver(presetReceiver);
    // 들어올 때 받은 수신인으로 한 번만 정한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetReceiverId]);

  /*
   * 타인에게 보내는 편지일 때만
   * '즉시' 버튼과 오늘 날짜 선택을 허용합니다.
   * (나에게 보내는 편지는 오늘 선택 불가)
   */
  const canSelectToday =
    isLetter && Boolean(receiver) && !receiver.isMe;

  /*
   * 타인 -> 나 로 수신인을 바꾸면
   * 이미 골라둔 '오늘(즉시)' 또는 지난 날짜는 무효이므로 비웁니다.
   */
  useEffect(() => {
    if (!isLetter || canSelectToday || !deliveryAt) {
      return;
    }

    const selected = deliveryAtToDate(deliveryAt);
    if (!selected) {
      return;
    }

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    if (selected.getTime() <= todayStart.getTime()) {
      setDeliveryAt(null);
    }
  }, [isLetter, canSelectToday, deliveryAt, setDeliveryAt]);

  /* 하단 바 발송 설정 (즉시 · 예약 · 날짜 · 시간) */
  const deliverySetting = useDeliverySetting({
    deliveryAt,
    setDeliveryAt,
    allowToday: canSelectToday,
  });

  /* 다음 버튼 활성 색상 조건 (도착일이 비어 있으면 즉시 = 기본값) */
  const hasRecipient = !isLetter || Boolean(receiver);
  const hasDeliveryDate = true;
  const isNextReady = hasMusic && hasContent && hasRecipient && hasDeliveryDate;
  const nextTextColor = isNextReady ? colors.fgNeutralPrimary : colors.fgDisabled;

  /* 미리 정해 둔 수신인은 작성한 값으로 치지 않는다 */
  const hasChangedReceiver =
    Boolean(receiver) && !(presetReceiver && isSameId(receiver.id, presetReceiverId));

  /* 작성 중인 값이 하나라도 있는지 (뒤로가기 시 확인 Dialog 노출 여부) */
  const hasWrittenAnything =
    hasMusic ||
    hasContent ||
    (isLetter && (hasChangedReceiver || Boolean(deliveryAt)));

  const { showToast } = useGlobalOverlay();
  const openFullScreenSheet = useFullScreenSheet();

  /* Feed 저장 */
  const {
    createFeed,
    isCreatingFeed,
  } = useCreateFeed({
    userId,

    onSuccess: () => {
      navigation?.goBack();
    },

    onError: error => {
      showToast({
        message: getApiErrorMessage(error, '피드를 저장하지 못했습니다.'),
        bottomOffset,
      });
    },
  });

  const handlePressClose = useLeaveConfirm({
    navigation,
    hasChanges: hasWrittenAnything,
    title: '작성을 그만둘까요?',
    description: '작성한 글은 다시 되돌릴 수 없습니다.',
    cancelText: '계속 작성하기',
    onDiscard: useCallback(() => {
      resetRecordForm();
      if (isLetter) {
        resetLetterForm();
      }
    }, [isLetter, resetLetterForm, resetRecordForm]),
    /*
     * 저장 요청 중에 닫으면 화면이 먼저 사라진 뒤
     * 성공 시 goBack()이 한 번 더 호출되므로 닫기를 막습니다.
     */
    isLeaveBlocked: isCreatingFeed,
  });

  const handlePressNext =
    useCallback(() => {
      /*
       * 회색 상태에서도 실제 disabled는 하지 않고,
       * 비어 있는 항목을 화면 위에서부터 순서대로 Toast로 안내합니다.
       */
      if (!isNextReady) {
        const missingToastMessage =
          (!hasRecipient && '수신인을 선택해 주세요.') ||
          (!hasMusic && '음악을 선택해 주세요.') ||
          '메시지를 작성하거나 사진을 첨부해 주세요.';

        showToast({
          message: missingToastMessage,
          icon: 'alert',
          iconColor: colors.fgCriticalInverted,
          bottomOffset,
        });

        return;
      }

      /*
       * 네트워크 요청 중 연속 탭으로
       * 같은 피드가 여러 번 생성되는 것을 방지합니다.
       */
      if (isCreatingFeed) {
        return;
      }

      Keyboard.dismiss();

      /*
       * 편지는 저장 대신 봉투 선택 화면으로 이동합니다.
       */
      if (isLetter) {
        // 도착일을 고르지 않았으면 즉시(오늘)로 정해서 넘깁니다
        if (!deliveryAt) {
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          setDeliveryAt(toDeliveryAt(today, null));
        }

        navigation?.navigate('Envelope');
        return;
      }

      createFeed();
    }, [
      bottomOffset,
      createFeed,
      deliveryAt,
      setDeliveryAt,
      hasDeliveryDate,
      hasMusic,
      hasRecipient,
      isCreatingFeed,
      isLetter,
      isNextReady,
      navigation,
      showToast,
    ]);

  /* 수신인 선택 BottomSheet 열기 */
  const handleOpenRecipientSelect = useCallback(() => {
    openFullScreenSheet({
      id: RECIPIENT_SELECT_OVERLAY_ID,
      accessibilityLabel: '수신인 선택 닫기',
      renderContent: ({ close }) => (
        <RecipientSelectBottomSheet currentUserId={userId} onClose={close} />
      ),
    });
  }, [openFullScreenSheet, userId]);

  /* 발송 설정의 날짜 버튼: 달력 시트 */
  const {
    isNow: isDeliveryNow,
    handleSelectDate: handleSelectDeliveryDate,
    handleSelectNow: handleSelectDeliveryNow,
    handleCloseTime,
  } = deliverySetting;

  const handleOpenDateSelect = useCallback(() => {
    handleCloseTime();
    openFullScreenSheet({
      id: DATE_SELECT_OVERLAY_ID,
      accessibilityLabel: '날짜 선택 닫기',
      renderContent: ({ close }) => (
        <DeliveryCalendarBottomSheet
          selectedDate={deliveryAtToDate(deliveryAt)}
          isNow={isDeliveryNow}
          allowToday={canSelectToday}
          onSelectDate={handleSelectDeliveryDate}
          onSelectNow={handleSelectDeliveryNow}
          onClose={close}
        />
      ),
    });
  }, [openFullScreenSheet, deliveryAt, isDeliveryNow, canSelectToday, handleSelectDeliveryDate, handleSelectDeliveryNow, handleCloseTime]);

  /* 시간 휠을 시간 글자 오른쪽 끝에 맞춰 띄우기 위한 위치 */
  const { width: windowWidth } = useWindowDimensions();
  const [timeRight, setTimeRight] = useState(null);

  /* 바가 발송 설정 모드가 아니면 시간 휠도 닫습니다 */
  const isDeliveryMode = editor.bottomBarMode === 'delivery';

  useEffect(() => {
    if (!isDeliveryMode) handleCloseTime();
  }, [isDeliveryMode, handleCloseTime]);

  const deliveryContent = isLetter ? (
    <DeliveryBarContent
      setting={deliverySetting}
      onPressDate={handleOpenDateSelect}
      onTimeRightChange={setTimeRight}
    />
  ) : null;

  const timePopover =
    isLetter && isDeliveryMode && deliverySetting.isTimeOpen ? (
      <TimeWheel
        minutes={deliverySetting.minutes}
        minMinutes={deliverySetting.minMinutes}
        onChange={deliverySetting.handleSelectMinutes}
        // 하단 바 시간 버튼 바로 위에, 버튼 쪽에서 커지며 열립니다
        transformOrigin="right bottom"
        style={[
          styles.timePopover,
          timeRight != null && { right: Math.max(padding.XS, windowWidth - timeRight) },
        ]}
      />
    ) : null;

  const letterHeader = isLetter && (
    <>
      <View
        style={[
          styles.recipientAndDateContainer,
          !receiver && styles.recipientAndDateContainerBeforeSelect,
        ]}
      >
        {receiver ? (
          <Pressable
            onPress={handleOpenRecipientSelect}
            accessibilityRole="button"
            accessibilityLabel="수신인 다시 선택"
          >
            <Profile
              type="Letter"
              imageUri={receiver.profileImageUrl ? resolveMediaUri(receiver.profileImageUrl) : null}
              recipientName={`${receiver.nickname}${receiver.isMe ? '(나)' : ''}`}
              font={normalizedFont}
              style={styles.recipientProfile}
            />
          </Pressable>
        ) : (
          <Button
            variant={BUTTON_VARIANT.WEAK}
            size={BUTTON_SIZE.M}
            icon={{ name: 'profile', variant: 'filled' }}
            onPress={handleOpenRecipientSelect}
          >
            받는 사람
          </Button>
        )}

      </View>

    </>
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <TopSubNavigation
        type="text"
        headerText={isLetter ? '편지 작성하기' : '피드 작성하기'}
        nextText={isLetter ? '다음' : '게시'}
        onPressClose={handlePressClose}
        onPressNext={handlePressNext}
        isNextLoading={isCreatingFeed}
        nextTextStyle={{ color: nextTextColor }}
      />

      <RecordEditorBody
        editor={editor}
        header={letterHeader}
        deliveryContent={deliveryContent}
        deliveryScheduled={isLetter && !isDeliveryNow}
        bottomBarPopover={timePopover}
        onClosePopover={handleCloseTime}
        placeholder={
          isLetter
            ? '음악과 함께 보낼 메시지를 작성해 주세요.'
            : '음악과 함께 기록할 내용을 작성해 주세요.'
        }
      />
    </SafeAreaView>
  );
};

export default RecordScreen;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bgSurface,
  },
  recipientAndDateContainer: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  recipientAndDateContainerBeforeSelect: {
    paddingVertical: padding.S,
    paddingHorizontal: padding.L,
  },
  // 바 위쪽 끝 기준점에서 gap.M 위, 시간 버튼이 있는 오른쪽에 붙입니다
  timePopover: {
    position: 'absolute',
    bottom: gap.M,
    right: padding.XS,
  },
});
