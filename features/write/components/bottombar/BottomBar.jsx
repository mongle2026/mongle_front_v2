import React, { memo, useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInLeft,
  FadeInRight,
  FadeOut,
  FadeOutLeft,
  FadeOutRight,
  LayoutAnimationConfig,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';


import { Button, BUTTON_SIZE, BUTTON_VARIANT } from '../../../../shared/components/action/Button';
import Item from './Item';

import { colors } from '../../../../shared/styles/color';
import { padding } from '../../../../shared/styles/token';
import { FONT, normalizeFont, } from '../../../../shared/styles/fontType';

// 모든 모드(기본 · 폰트 · 발송 설정) 높이 44 (Button Icon L 기준).
// 모드 높이를 같게 고정해 전환할 때 바와 그 위 내용이 들썩이지 않게 한다
const BAR_HEIGHT = 44;

// 모드 전환: 폰트 선택은 오른쪽에서, 기본 아이콘은 왼쪽에서 살짝 밀려 들어온다
const MODE_ENTER_DURATION = 220;
const MODE_EXIT_DURATION = 140;

const FONT_MODE_ENTERING = FadeInRight.duration(MODE_ENTER_DURATION).easing(Easing.out(Easing.cubic));
const FONT_MODE_EXITING = FadeOutRight.duration(MODE_EXIT_DURATION);
const ACTIONS_MODE_ENTERING = FadeInLeft.duration(MODE_ENTER_DURATION).easing(Easing.out(Easing.cubic));
const ACTIONS_MODE_EXITING = FadeOutLeft.duration(MODE_EXIT_DURATION);

// 키보드 숨기기 버튼은 키보드가 오르내릴 때 툭 나타나지 않게 페이드
const HIDE_KEYBOARD_ENTERING = FadeIn.duration(150);
const HIDE_KEYBOARD_EXITING = FadeOut.duration(120);

const FONT_OPTIONS = [
  { font: FONT.KYOBO, text: '손글씨' },
  { font: FONT.SUIT, text: '고딕체' },
];

const playSelectionHaptic = () => {
  void Haptics.selectionAsync().catch(() => {
    /* 햅틱을 지원하지 않는 환경에서도 폰트 선택은 그대로 동작한다 */
  });
};

const BottomBarActions = ({
  onPressCamera,
  onPressImage,
  onPressFont,
  onPressDelivery,
  deliveryScheduled = false,
  onPressHideKeyboard,
  imageDisabled = false,
  keyboardVisible = false,
  showLeftActions = true,
}) => {
  return (
    <>
      {/* 왼쪽 아이콘을 숨겨도 빈 자리를 남겨서 키보드 숨기기 버튼이 오른쪽에 붙게 한다 */}
      <View style={styles.container}>
        {showLeftActions && (
          <>
            <Button
              variant={BUTTON_VARIANT.PLAIN}
              size={BUTTON_SIZE.L}
              icon="camera"
              onPress={onPressCamera}
              disabled={imageDisabled}
              accessibilityLabel="사진 촬영"
            />

            <Button
              variant={BUTTON_VARIANT.PLAIN}
              size={BUTTON_SIZE.L}
              icon="image"
              onPress={onPressImage}
              disabled={imageDisabled}
              accessibilityLabel="이미지 추가"
            />

            <Button
              variant={BUTTON_VARIANT.PLAIN}
              size={BUTTON_SIZE.L}
              icon="font"
              onPress={onPressFont}
              accessibilityLabel="폰트 선택"
            />

            {/* 편지일 때만: 발송 설정 (즉시 · 예약 · 날짜 · 시간) */}
            {onPressDelivery ? (
              <Button
                variant={BUTTON_VARIANT.PLAIN}
                size={BUTTON_SIZE.L}
                // 예약 날짜가 정해져 있으면 채운 달력으로 바꿔 '설정됨'을 보여 준다
                icon={{ name: 'calendar', variant: deliveryScheduled ? 'filled' : 'outlined' }}
                onPress={onPressDelivery}
                accessibilityLabel={deliveryScheduled ? '발송 설정, 예약됨' : '발송 설정'}
              />
            ) : null}
          </>
        )}
      </View>

      {keyboardVisible && (
        <Animated.View
          entering={HIDE_KEYBOARD_ENTERING}
          exiting={HIDE_KEYBOARD_EXITING}
        >
          <Button
            variant={BUTTON_VARIANT.PLAIN}
            size={BUTTON_SIZE.L}
            icon="keyboard_hide"
            onPress={onPressHideKeyboard}
            accessibilityLabel="키보드 숨기기"
          />
        </Animated.View>
      )}
    </>
  );
};

const FontSelector = ({
  selectedFont,
  onPressBack,
  onSelectFont,
}) => {
  const normalizedFont =
    normalizeFont(selectedFont);

  const handleSelectFont = useCallback(
    font => {
      if (font !== normalizedFont) playSelectionHaptic();
      onSelectFont?.(font);
    },
    [normalizedFont, onSelectFont],
  );

  return (
    <>
      <Button
        variant={BUTTON_VARIANT.PLAIN}
        size={BUTTON_SIZE.L}
        icon="chevron_left"
        onPress={onPressBack}
        accessibilityLabel="폰트 선택 닫기"
      />

      {FONT_OPTIONS.map(option => (
        <Item
          key={option.font}
          text={option.text}
          font={option.font}
          selected={normalizedFont === option.font}
          onPress={() => handleSelectFont(option.font)}
        />
      ))}
    </>
  );
};

const BottomBar = ({
  mode = 'actions',

  selectedFont,

  imageDisabled = false,
  keyboardVisible = false,
  // false면 왼쪽 카메라 · 이미지 · 폰트 아이콘을 숨긴다 (mode = actions)
  showLeftActions = true,

  onPressCamera,
  onPressImage,
  onPressFont,
  // 있으면 달력 버튼을 보여 주고, 누르면 mode = delivery 로 바꾸는 쪽(부모)이 처리한다
  onPressDelivery,
  // 예약 날짜가 정해져 있으면 true (달력 아이콘을 채움으로)
  deliveryScheduled = false,
  onPressHideKeyboard,
  onPressBack,
  onSelectFont,

  // mode = delivery 일 때 뒤로가기 버튼 오른쪽에 그릴 내용
  deliveryContent = null,

  style,
}) => {
  return (
    <View
      style={[styles.bar, style]}
    >
      {/* 화면이 처음 열릴 때는 그냥 보이고, Tt · 뒤로가기로 모드를 바꿀 때만 전환 애니메이션을 준다 */}
      <LayoutAnimationConfig skipEntering>
        {mode === 'actions' ? (
          <Animated.View
            key="actions"
            style={[styles.mode, styles.modeActions]}
            entering={ACTIONS_MODE_ENTERING}
            exiting={ACTIONS_MODE_EXITING}
          >
            <BottomBarActions
              onPressCamera={onPressCamera}
              onPressImage={onPressImage}
              onPressFont={onPressFont}
              onPressDelivery={onPressDelivery}
              deliveryScheduled={deliveryScheduled}
              onPressHideKeyboard={onPressHideKeyboard}
              imageDisabled={imageDisabled}
              keyboardVisible={keyboardVisible}
              showLeftActions={showLeftActions}
            />
          </Animated.View>
        ) : mode === 'delivery' ? (
          <Animated.View
            key="delivery"
            style={[styles.mode, styles.modeDelivery]}
            entering={FONT_MODE_ENTERING}
            exiting={FONT_MODE_EXITING}
          >
            <View style={styles.deliveryLeft}>
              <Button
                variant={BUTTON_VARIANT.PLAIN}
                size={BUTTON_SIZE.L}
                icon="chevron_left"
                onPress={onPressBack}
                accessibilityLabel="발송 설정 닫기"
              />

              {deliveryContent}
            </View>

            {keyboardVisible && (
              <Animated.View
                entering={HIDE_KEYBOARD_ENTERING}
                exiting={HIDE_KEYBOARD_EXITING}
              >
                <Button
                  variant={BUTTON_VARIANT.PLAIN}
                  size={BUTTON_SIZE.L}
                  icon="keyboard_hide"
                  onPress={onPressHideKeyboard}
                  accessibilityLabel="키보드 숨기기"
                />
              </Animated.View>
            )}
          </Animated.View>
        ) : (
          <Animated.View
            key="font"
            style={styles.mode}
            entering={FONT_MODE_ENTERING}
            exiting={FONT_MODE_EXITING}
          >
            <FontSelector
              selectedFont={selectedFont}
              onPressBack={onPressBack}
              onSelectFont={onSelectFont}
            />
          </Animated.View>
        )}
      </LayoutAnimationConfig>
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    width: '100%',
    minHeight: BAR_HEIGHT,
    paddingHorizontal: padding.XS,
    overflow: 'hidden',

    flexDirection: 'row',
    alignItems: 'center',

    borderTopWidth: 0.5,
    borderTopColor:
      colors.strokeNeutralTertiary,

    backgroundColor:
      colors.bgSurface,
  },

  // 두 모드가 같은 자리에 겹쳐 전환되도록 바 안을 꽉 채운다
  mode: {
    flex: 1,
    minHeight: BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
  },

  modeActions: {
    justifyContent: 'space-between',
  },

  modeDelivery: {
    justifyContent: 'space-between',
  },

  deliveryLeft: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },


  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});

export default memo(BottomBar);