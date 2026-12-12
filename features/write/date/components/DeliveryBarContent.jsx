import React, { memo, useCallback, useRef } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  Button,
  BUTTON_SIZE,
  BUTTON_VARIANT,
} from '../../../../shared/components/action/Button';

import { colors } from '../../../../shared/styles/color';
import { FONT } from '../../../../shared/styles/fontType';
import { gap } from '../../../../shared/styles/token';
import { typo } from '../../../../shared/styles/typo';

// Button IconText L 아이콘 크기
const ICON_SIZE = 20;
// 20px 안의 빈 원 (Figma 16.75, 24 원본 선 1.5 → 20에서 1.25)
const EMPTY_CIRCLE_SIZE = 16.75;
const EMPTY_CIRCLE_STROKE = 1.25;

// 바 높이(44)를 꽉 채우는 글자 버튼
const BAR_HEIGHT = 44;

const EMPTY_CIRCLE = (
  <View style={{ width: ICON_SIZE, height: ICON_SIZE, alignItems: 'center', justifyContent: 'center' }}>
    <View
      style={{
        width: EMPTY_CIRCLE_SIZE,
        height: EMPTY_CIRCLE_SIZE,
        borderRadius: EMPTY_CIRCLE_SIZE / 2,
        borderWidth: EMPTY_CIRCLE_STROKE,
        borderColor: colors.fgNeutralPrimary,
      }}
    />
  </View>
);

const SELECTED_ICON = { name: 'circlecheck', variant: 'filled' };

/**
 * 즉시 · 예약 라디오 한 칸 (Figma: action/Button IconText · L · Plain)
 */
const RadioButton = ({ text, selected, onPress }) => (
  <Button
    variant={BUTTON_VARIANT.PLAIN}
    size={BUTTON_SIZE.L}
    font={FONT.SUIT}
    icon={selected ? SELECTED_ICON : EMPTY_CIRCLE}
    onPress={onPress}
    accessibilityState={{ selected }}
    accessibilityLabel={text}
  >
    {text}
  </Button>
);

/**
 * 날짜 · 시간 글자 버튼 (Figma: 여백 없이 글자만, 둘 사이 gap.M)
 */
const ValueText = ({ text, onPress, accessibilityLabel, onLayout, innerRef }) => (
  <Pressable
    ref={innerRef}
    onPress={onPress}
    onLayout={onLayout}
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel}
    style={({ pressed }) => [styles.value, pressed && styles.valuePressed]}
  >
    <Text style={styles.valueText}>
      {text}
    </Text>
  </Pressable>
);

/**
 * 하단 바 발송 설정 모드의 내용
 * (뒤로가기 · 키보드 숨기기 버튼은 BottomBar가 그립니다)
 *
 * Figma: ‹ · ○즉시 · ●예약 · 2026.12.14 21:20
 * 즉시일 때는 날짜 · 시간을 아예 보이지 않습니다.
 */
const DeliveryBarContent = ({
  setting,
  onPressDate,
  // 시간 글자의 화면 오른쪽 끝 x (시간 휠을 그 아래 끝에 맞춰 띄울 때 씀)
  onTimeRightChange,
}) => {
  const {
    isNow,
    dateLabel,
    timeLabel,
    isTimeEditable,
    handleSelectNow,
    handleSelectSchedule,
    handleToggleTime,
  } = setting;

  const timeRef = useRef(null);

  const handleTimeLayout = useCallback(() => {
    timeRef.current?.measureInWindow?.((x, _y, width) => {
      onTimeRightChange?.(x + width);
    });
  }, [onTimeRightChange]);

  return (
    <View style={styles.container}>
      <RadioButton
        text="즉시"
        selected={isNow}
        onPress={handleSelectNow}
      />

      <RadioButton
        text="예약"
        selected={!isNow}
        onPress={handleSelectSchedule}
      />

      {!isNow ? (
        <View style={styles.valueGroup}>
          <ValueText
            text={dateLabel}
            onPress={onPressDate}
            accessibilityLabel={`도착 날짜 ${dateLabel}, 바꾸기`}
          />

          {isTimeEditable ? (
            <ValueText
              innerRef={timeRef}
              text={timeLabel}
              // 바가 밀려 들어오는 중에 잰 위치는 어긋날 수 있어 누를 때 다시 잰다
              onPress={() => {
                handleTimeLayout();
                handleToggleTime();
              }}
              onLayout={handleTimeLayout}
              accessibilityLabel={`도착 시간 ${timeLabel}, 바꾸기`}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
};

export default memo(DeliveryBarContent);

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  valueGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.M,
  },

  value: {
    minHeight: BAR_HEIGHT,
    justifyContent: 'center',
  },

  valuePressed: {
    opacity: 0.6,
  },

  valueText: {
    ...typo.suitBodyLarge600,
    color: colors.fgNeutralPrimary,
  },
});
