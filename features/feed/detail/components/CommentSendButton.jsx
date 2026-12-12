import React, { memo, useCallback, useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

import { Button, BUTTON_SIZE, BUTTON_VARIANT } from '../../../../shared/components/action/Button';


import { colors } from '../../../../shared/styles/color';
import Icon from '../../../../shared/components/icon/Icon';

// Button Icon S 의 아이콘 크기와 같게 그린다
const ICON_SIZE = 20;

// 글을 쓰기 시작하면 버튼이 검정(Solid)으로 바뀌고 화살표가 흰색으로 서서히 바뀐다
const ENABLE_TIMING = { duration: 180, easing: Easing.out(Easing.quad) };

// 전송: 화살표가 위로 날아가며 사라지고, 아래에서 다시 올라와 제자리에 앉는다
const LAUNCH_DISTANCE = 12;
const LAUNCH_TIMING = { duration: 140, easing: Easing.in(Easing.quad) };
const RETURN_SPRING = { damping: 14, stiffness: 220 };

const playSendHaptic = () => {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {
    /* 햅틱을 지원하지 않는 환경에서도 전송은 그대로 동작한다 */
  });
};

/**
 * 댓글 입력창의 전송(↑) 버튼.
 * 비활성 ↔ 활성 색이 부드럽게 바뀌고, 누르면 화살표가 위로 날아갔다 돌아오며 전송된다.
 */
const CommentSendButton = ({
  disabled = false,
  onPress,
  accessibilityLabel = '댓글 등록',
}) => {
  const enabledProgress = useSharedValue(disabled ? 0 : 1);
  const launchY = useSharedValue(0);
  const launchOpacity = useSharedValue(1);

  useEffect(() => {
    enabledProgress.value = withTiming(disabled ? 0 : 1, ENABLE_TIMING);
  }, [disabled, enabledProgress]);

  const arrowStyle = useAnimatedStyle(() => ({
    opacity: launchOpacity.value,
    transform: [{ translateY: launchY.value }],
  }));

  // 회색 · 흰색 화살표를 겹쳐 두고 흰색 쪽 투명도만 바꿔 색이 바뀌는 것처럼 보이게 한다
  const activeArrowStyle = useAnimatedStyle(() => ({
    opacity: enabledProgress.value,
  }));

  const handlePress = useCallback(() => {
    if (disabled) return;

    playSendHaptic();

    launchY.value = withSequence(
      withTiming(-LAUNCH_DISTANCE, LAUNCH_TIMING),
      withTiming(LAUNCH_DISTANCE, { duration: 0 }),
      withSpring(0, RETURN_SPRING),
    );
    launchOpacity.value = withSequence(
      withTiming(0, LAUNCH_TIMING),
      withTiming(0, { duration: 0 }),
      withTiming(1, { duration: 200 }),
    );

    onPress?.();
  }, [disabled, launchOpacity, launchY, onPress]);

  return (
    <Button
      // Figma: 비활성 fillNeutralWeak · 활성 fillNeutralStrong
      variant={disabled ? BUTTON_VARIANT.DISABLED : BUTTON_VARIANT.SOLID}
      size={BUTTON_SIZE.S}
      icon={
        <Animated.View style={[styles.arrow, arrowStyle]}>
          <Icon
            name="arrow_up"
            size={ICON_SIZE}
            color={colors.fgDisabled}
          />

          <Animated.View style={[StyleSheet.absoluteFill, activeArrowStyle]}>
            <Icon
              name="arrow_up"
              size={ICON_SIZE}
              color={colors.fgNeutralInverted}
            />
          </Animated.View>
        </Animated.View>
      }
      onPress={handlePress}
      disabled={disabled}
      style={styles.button}
      accessibilityLabel={accessibilityLabel}
    />
  );
};

const styles = StyleSheet.create({
  // Button 기본값(alignSelf: flex-start)을 덮어, 입력이 여러 줄이 돼도 버튼은 입력 줄 맨 아래에 붙어 있게 한다
  button: {
    alignSelf: 'flex-end',
  },

  arrow: {
    width: ICON_SIZE,
    height: ICON_SIZE,
  },
});

export default memo(CommentSendButton);
