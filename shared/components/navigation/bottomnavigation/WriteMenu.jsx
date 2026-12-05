import React, { memo, useCallback, useEffect, useId, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { Pressable as GesturePressable } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaFrame } from 'react-native-safe-area-context';

import Coachmark from '../../feedback/Coachmark';
import usePressAnimation from '../../../hooks/usePressAnimation';
import useLoginDialog, { LOGIN_DIALOG_DESCRIPTION } from '../../../hooks/useLoginDialog';
import { useGlobalOverlay } from '../../../providers/GlobalOverlayProvider';
import { colors } from '../../../styles/color';
import { gap, radius } from '../../../styles/token';
import Icon from '../../icon/Icon';
import {
  useBottomNavigationHeight,
  useBottomNavigationWindowTop,
} from './bottomNavigationMetrics';

// Figma navigation/BottomNavigation: 가운데 글쓰기 버튼(Button / Icon / XL / Solid, 원형)과
// Open=true 일 때 그 위에 뜨는 WriteMenu(피드 · 편지).
export const WRITE_BUTTON_SIZE = 52;
const WRITE_ICON_SIZE = 32;

// 글쓰기 버튼은 탭 윗변보다 18 위로 올라온다. 아래 끝은 윗변에서 34 아래
export const WRITE_BUTTON_TOP = -18;
const WRITE_BUTTON_BOTTOM_FROM_NAV_TOP = WRITE_BUTTON_TOP + WRITE_BUTTON_SIZE;

// WriteMenu 는 글쓰기 버튼 윗변에서 gap.S 위에 놓인다 (Figma top -74)
const MENU_BOTTOM_FROM_NAV_TOP = WRITE_BUTTON_TOP - gap.S;

export const WRITE_MENU_DURATION = 240;
const OPEN_EASING = Easing.out(Easing.cubic);
const CLOSE_EASING = Easing.inOut(Easing.cubic);

// 메뉴 버튼은 글쓰기 버튼 뒤에서 위로 올라오며 커진다. 두 버튼은 살짝 시간차를 둔다
const MENU_HIDDEN_SHIFT = WRITE_BUTTON_SIZE + gap.S;
const MENU_STAGGER = 0.15;

// Figma drop shadow: X0 Y5 Blur 9.3 · #000 10%
const BUTTON_SHADOW = '0px 5px 9.3px 0px rgba(0, 0, 0, 0.1)';

/* 원형 아이콘 버튼 (52 · padding 10 · 아이콘 32) */
const CircleButton = ({
  icon,
  backgroundColor,
  iconColor,
  onPress,
  accessibilityLabel,
  disabled = false,
}) => {
  const { animatedStyle, pressHandlers } = usePressAnimation({ onPress });

  // gesture-handler Pressable 은 실제 네이티브 뷰 위치로 판정한다
  return (
    <Animated.View style={animatedStyle}>
      <GesturePressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        disabled={disabled}
        {...pressHandlers}
        style={[styles.circleButton, { backgroundColor }]}
      >
        <Icon name={icon.name} variant={icon.variant} size={WRITE_ICON_SIZE} color={iconColor} />
      </GesturePressable>
    </Animated.View>
  );
};

/* 탭 가운데 글쓰기 버튼 */
export const WriteButton = memo(({ onPress, disabled }) => (
  <CircleButton
    icon={{ name: 'plus', variant: 'outlined' }}
    backgroundColor={colors.fillNeutralStrong}
    iconColor={colors.fgNeutralInverted}
    onPress={onPress}
    disabled={disabled}
    accessibilityLabel="글쓰기 메뉴 열기"
  />
));

WriteButton.displayName = 'WriteButton';

const MenuButton = ({ progress, index, ...buttonProps }) => {
  const animatedStyle = useAnimatedStyle(() => {
    const start = index * MENU_STAGGER;
    const local = interpolate(progress.value, [start, start + (1 - MENU_STAGGER)], [0, 1], 'clamp');

    return {
      opacity: local,
      transform: [
        { translateY: (1 - local) * MENU_HIDDEN_SHIFT },
        { scale: 0.6 + local * 0.4 },
      ],
    };
  });

  return (
    <Animated.View style={animatedStyle}>
      <CircleButton
        backgroundColor={colors.fillSurface}
        iconColor={colors.fgNeutralPrimary}
        {...buttonProps}
      />
    </Animated.View>
  );
};

/**
 * 오버레이(Dim 위)에 그리는 글쓰기 버튼과 WriteMenu.
 * 탭 쪽 글쓰기 버튼과 같은 자리에 겹쳐 그려, Dim 이 탭까지 덮어도 버튼과 메뉴만 위에 남는다.
 *
 * coachmarks 를 넘기면 누르는 대신 단계별 안내를 보여 준다. 단계의 open 이 true 면 메뉴를 펼친다.
 */
const WriteMenuOverlayContent = memo(({
  bottomInset,
  coachmarks,
  onCloseStart,
  onClosed,
  onFeedPress,
  onLetterPress,
}) => {
  const isCoachmark = Boolean(coachmarks?.length);
  const [stepIndex, setStepIndex] = useState(0);
  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef(null);

  const step = isCoachmark ? coachmarks[stepIndex] : null;
  const isOpen = !isClosing && (isCoachmark ? step.open : true);

  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(isOpen ? 1 : 0, {
      duration: WRITE_MENU_DURATION,
      easing: isOpen ? OPEN_EASING : CLOSE_EASING,
    });
  }, [isOpen, progress]);

  useEffect(() => () => clearTimeout(closeTimerRef.current), []);

  // 메뉴가 버튼 뒤로 들어가는 동안 Dim 도 같이 걷고, 끝나면 오버레이를 뗀다
  const requestClose = useCallback(() => {
    if (closeTimerRef.current) return;

    setIsClosing(true);
    onCloseStart?.();
    closeTimerRef.current = setTimeout(onClosed, WRITE_MENU_DURATION);
  }, [onCloseStart, onClosed]);

  const handleBackgroundPress = useCallback(() => {
    if (isCoachmark && stepIndex < coachmarks.length - 1) {
      setStepIndex(stepIndex + 1);
      return;
    }

    requestClose();
  }, [coachmarks, isCoachmark, requestClose, stepIndex]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBackgroundPress();
      return true;
    });

    return () => subscription.remove();
  }, [handleBackgroundPress]);

  // 펼쳤으면 메뉴 윗변, 아니면 글쓰기 버튼 윗변에서 gap.M 위에 안내를 띄운다
  const coachmarkBottom = bottomInset - (step?.open ? MENU_BOTTOM_FROM_NAV_TOP - WRITE_BUTTON_SIZE : WRITE_BUTTON_TOP) + gap.M;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isCoachmark ? '다음 안내 보기' : '글쓰기 메뉴 닫기'}
        onPress={handleBackgroundPress}
        style={StyleSheet.absoluteFill}
      />

      {/* 안내 중에는 버튼이 눌리지 않고 뒤의 Pressable 로 터치가 넘어간다 */}
      <View
        pointerEvents={isCoachmark ? 'none' : 'box-none'}
        style={[styles.menuRow, { bottom: bottomInset - MENU_BOTTOM_FROM_NAV_TOP }]}
      >
        <MenuButton
          progress={progress}
          index={0}
          icon={{ name: 'feed', variant: 'outlined' }}
          onPress={onFeedPress}
          disabled={!isOpen}
          accessibilityLabel="피드 작성"
        />
        <MenuButton
          progress={progress}
          index={1}
          icon={{ name: 'letter', variant: 'outlined' }}
          onPress={onLetterPress}
          disabled={!isOpen}
          accessibilityLabel="편지 작성"
        />
      </View>

      <View
        pointerEvents={isCoachmark ? 'none' : 'box-none'}
        style={[styles.buttonRow, { bottom: bottomInset - WRITE_BUTTON_BOTTOM_FROM_NAV_TOP }]}
      >
        <WriteButton onPress={requestClose} />
      </View>

      {isCoachmark && !isClosing && (
        <View pointerEvents="none" style={[styles.coachmark, { bottom: coachmarkBottom }]}>
          <Coachmark
            title={step.title}
            body={step.body}
            arrowPosition="bottom"
            arrowAlign="center"
          />
        </View>
      )}
    </>
  );
});

WriteMenuOverlayContent.displayName = 'WriteMenuOverlayContent';

/*
 * 오버레이는 루트 전체 기준이라, 그 아래 끝에서 탭 윗변까지의 거리를 구해 버튼을 탭 쪽 버튼과 같은 자리에 둔다.
 * (Android 는 시스템 내비게이션 바만큼 창 좌표와 어긋나서 frame 기준으로 잰다)
 * 측정 전(첫 프레임)에는 탭 높이로 대신한다.
 */
const useOverlayBottomInset = () => {
  const bottomNavigationHeight = useBottomNavigationHeight();
  const bottomNavigationWindowTop = useBottomNavigationWindowTop();
  const frame = useSafeAreaFrame();

  return bottomNavigationWindowTop > 0
    ? Math.max(0, frame.y + frame.height - bottomNavigationWindowTop)
    : bottomNavigationHeight;
};

const overlayContentStyle = {
  top: 0,
  left: 0,
  width: '100%',
  height: '100%',
};

/**
 * 글쓰기 버튼을 눌렀을 때 Dim 과 WriteMenu 를 띄운다.
 * 로그인하지 않았으면 메뉴를 닫고 작성 화면 대신 로그인 안내 Dialog 를 띄운다.
 */
export const useWriteMenu = ({ navigation }) => {
  const overlayId = `write-menu-${useId()}`;
  const bottomInset = useOverlayBottomInset();
  const { openOverlay, closeOverlay } = useGlobalOverlay();
  const { requireLogin } = useLoginDialog();

  useEffect(() => () => closeOverlay(overlayId), [closeOverlay, overlayId]);

  const handleClosed = useCallback(() => closeOverlay(overlayId), [closeOverlay, overlayId]);

  const navigateToRecord = useCallback(type => {
    closeOverlay(overlayId);

    const description = type === 'letter'
      ? LOGIN_DIALOG_DESCRIPTION.WRITE_LETTER
      : LOGIN_DIALOG_DESCRIPTION.WRITE_FEED;
    if (!requireLogin(description)) return;

    navigation.navigate('Record', { type });
  }, [closeOverlay, navigation, overlayId, requireLogin]);

  const handleFeedPress = useCallback(() => navigateToRecord('feed'), [navigateToRecord]);
  const handleLetterPress = useCallback(() => navigateToRecord('letter'), [navigateToRecord]);

  return useCallback(() => {
    openOverlay({
      id: overlayId,
      accessibilityLabel: '글쓰기 메뉴 닫기',
      // Dim · 뒤로가기로 닫을 때도 메뉴가 들어가는 애니메이션을 보이도록 오버레이 안에서 직접 닫는다
      closeOnDimPress: false,
      closeOnBackPress: false,
      contentContainerStyle: overlayContentStyle,
      renderContent: ({ hideDim }) => (
        <WriteMenuOverlayContent
          bottomInset={bottomInset}
          onCloseStart={hideDim}
          onClosed={handleClosed}
          onFeedPress={handleFeedPress}
          onLetterPress={handleLetterPress}
        />
      ),
    });
  }, [bottomInset, handleClosed, handleFeedPress, handleLetterPress, openOverlay, overlayId]);
};

/**
 * 글쓰기 버튼 위에 단계별 안내(코치마크)를 띄운다. 마운트된 동안 한 번만 띄운다.
 * 탭 위치가 측정된 뒤에 띄워야 오버레이 쪽 버튼이 탭 쪽 버튼 자리에 정확히 온다.
 *
 * @param {{ title: string, body: string, open: boolean }[]} [coachmarks] 없거나 비면 띄우지 않는다
 * @param {() => void} [onEnd] 끝까지 봤거나, 다른 오버레이가 덮었거나, 화면이 사라질 때
 */
export const useWriteButtonCoachmark = ({ coachmarks, onEnd }) => {
  const overlayId = `write-coachmark-${useId()}`;
  const bottomInset = useOverlayBottomInset();
  const bottomNavigationWindowTop = useBottomNavigationWindowTop();
  const { openOverlay, closeOverlay } = useGlobalOverlay();
  const hasShownRef = useRef(false);

  const onEndRef = useRef(onEnd);
  useEffect(() => {
    onEndRef.current = onEnd;
  });

  useEffect(() => () => closeOverlay(overlayId), [closeOverlay, overlayId]);

  const canShow = Boolean(coachmarks?.length) && bottomNavigationWindowTop > 0;

  useEffect(() => {
    if (!canShow || hasShownRef.current) return;
    hasShownRef.current = true;

    openOverlay({
      id: overlayId,
      accessibilityLabel: '안내 닫기',
      closeOnDimPress: false,
      closeOnBackPress: false,
      contentContainerStyle: overlayContentStyle,
      onClose: () => onEndRef.current?.(),
      renderContent: ({ hideDim }) => (
        <WriteMenuOverlayContent
          bottomInset={bottomInset}
          coachmarks={coachmarks}
          onCloseStart={hideDim}
          onClosed={() => closeOverlay(overlayId)}
        />
      ),
    });
  }, [bottomInset, canShow, closeOverlay, coachmarks, openOverlay, overlayId]);
};

const styles = StyleSheet.create({
  circleButton: {
    width: WRITE_BUTTON_SIZE,
    height: WRITE_BUTTON_SIZE,
    borderRadius: radius[999],
    justifyContent: 'center',
    alignItems: 'center',
    boxShadow: BUTTON_SHADOW,
  },

  buttonRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },

  menuRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: gap.S,
  },

  coachmark: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
});
