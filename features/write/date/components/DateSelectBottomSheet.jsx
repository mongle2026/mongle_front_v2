import React, {
  useCallback,
  useState,
} from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import BottomSheet from '../../../../shared/components/overlay/BottomSheet';

import {
  Button,
  BUTTON_SIZE,
  BUTTON_VARIANT,
} from '../../../../shared/components/action/Button';
import Icon from '../../../../shared/components/icon/Icon';

import Calendar from '../../components/calendar/Calendar';
import TimeWheel from './TimeWheel';

import { colors } from '../../../../shared/styles/color';
import { FONT } from '../../../../shared/styles/fontType';
import {
  gap,
  padding,
} from '../../../../shared/styles/token';
import { typo } from '../../../../shared/styles/typo';

import useDateSelect from '../hooks/useDateSelect';

// 줄 앞 아이콘 크기 (Figma: 16 원본을 20으로)
const ROW_ICON_SIZE = 20;

/**
 * 아이콘 + 이름 + 값 버튼 한 줄 (날짜 선택 · 시간 선택)
 */
const SelectRow = ({
  icon,
  label,
  value,
  onPress,
  disabled = false,
  accessibilityLabel,
  onLayout,
}) => (
  <View
    style={styles.row}
    onLayout={onLayout}
  >
    <View style={styles.rowLabel}>
      <Icon
        name={icon}
        size={ROW_ICON_SIZE}
        color={colors.fgNeutralPrimary}
      />
      <Text style={styles.rowLabelText}>
        {label}
      </Text>
    </View>

    <Button
      variant={
        disabled
          ? BUTTON_VARIANT.DISABLED
          : BUTTON_VARIANT.INFO_WEAK
      }
      size={BUTTON_SIZE.M}
      font={FONT.SUIT}
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      style={styles.rowButton}
    >
      {value}
    </Button>
  </View>
);

const DateSelectBottomSheet = ({
  initialDate = null,
  /**
   * 처음 선택해 둘 도착 시간 (하루 중 몇 분째, 0~1439)
   */
  initialMinutes = null,
  onClose,
  onConfirm,
  /**
   * 오늘 날짜 / '지금'(즉시) 선택 허용 여부
   * (타인에게 보내는 편지일 때만 true)
   */
  allowToday = false,
}) => {
  const {
    selectedDate,
    selectedMinutes,
    wheelMinutes,
    minMinutes,
    canSelectTime,
    copy,

    handleSelectDate,
    handleSelectMinutes,
    handleStartSelectTime,
  } = useDateSelect({
    initialDate,
    initialMinutes,
    allowToday,
  });

  // 날짜 버튼을 누르면 날짜 줄 아래에 달력이 펼쳐집니다
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  // 시간 버튼을 누르면 버튼 위에 시간 휠이 뜹니다
  const [isTimePopoverOpen, setIsTimePopoverOpen] = useState(false);

  const handleToggleCalendar = useCallback(() => {
    setIsTimePopoverOpen(false);
    setIsCalendarOpen(previous => !previous);
  }, []);

  // 달력에서 날짜를 고르면 달력을 접습니다
  const handlePressCalendarDate = useCallback(
    date => {
      handleSelectDate(date);
      setIsCalendarOpen(false);
    },
    [handleSelectDate],
  );

  const handleToggleTimePopover = useCallback(() => {
    if (!isTimePopoverOpen) {
      handleStartSelectTime();
      setIsCalendarOpen(false);
    }

    setIsTimePopoverOpen(previous => !previous);
  }, [handleStartSelectTime, isTimePopoverOpen]);

  const handleCloseTimePopover = useCallback(() => {
    setIsTimePopoverOpen(false);
  }, []);

  /**
   * 팝오버를 시간 버튼 바로 위에 붙이기 위한 위치
   *
   * 팝오버는 시트 콘텐츠 전체를 기준으로 띄웁니다.
   * (시간 줄 안에 두면 Android에서 줄 밖으로 나간 부분은 터치가 안 됩니다)
   */
  const [contentHeight, setContentHeight] = useState(0);
  const [optionTop, setOptionTop] = useState(0);
  const [timeRowTop, setTimeRowTop] = useState(0);

  const popoverBottom =
    contentHeight - (optionTop + timeRowTop) + gap.M;

  const handleConfirm =
    useCallback(() => {
      // selectedMinutes가 null이면 '지금'(즉시)입니다
      onConfirm?.(selectedDate, selectedMinutes);
      onClose?.();
    }, [
      selectedDate,
      selectedMinutes,
      onConfirm,
      onClose,
    ]);

  return (
    <BottomSheet
      fitContent
      onClose={onClose}
      // Calendar가 좌우 스와이프로 달을 넘기므로, 세로로
      // 충분히 움직였을 때만 시트 닫기 제스처가 선점하도록
      // 방향 임계값을 둡니다.
      activeOffsetY={[-10, 10]}
      failOffsetX={[-10, 10]}
      // 시간 휠을 세로로 굴리는 동안 시트가 같이 끌려 내려가지 않게 합니다
      enableContentPanningGesture={!isTimePopoverOpen}
    >
      <View
        style={styles.content}
        onLayout={event =>
          setContentHeight(event.nativeEvent.layout.height)
        }
      >
        {/* 날짜 · 시간 선택 */}
        <View
          style={styles.optionContainer}
          onLayout={event =>
            setOptionTop(event.nativeEvent.layout.y)
          }
        >
          <SelectRow
            icon="calendar"
            label="날짜 선택"
            value={copy.dateLabel}
            onPress={handleToggleCalendar}
            accessibilityLabel={`날짜 선택 ${copy.dateLabel}, ${isCalendarOpen ? '달력 닫기' : '달력 열기'}`}
          />

          {isCalendarOpen ? (
            <Calendar
              selectedDate={selectedDate}
              onSelectDate={handlePressCalendarDate}
              allowToday={allowToday}
            />
          ) : null}

          <SelectRow
            icon="clock"
            label="시간 선택"
            value={copy.timeLabel}
            onPress={handleToggleTimePopover}
            disabled={!canSelectTime}
            accessibilityLabel={`시간 선택 ${copy.timeLabel}, ${isTimePopoverOpen ? '닫기' : '바꾸기'}`}
            onLayout={event =>
              setTimeRowTop(event.nativeEvent.layout.y)
            }
          />
        </View>

        {/* 결과 + 적용 */}
        <View style={styles.bottomContainer}>
          <Text style={styles.summary}>
            {copy.summary}
          </Text>

          <View style={styles.buttonContainer}>
            <Button
              variant={BUTTON_VARIANT.SOLID}
              size={BUTTON_SIZE.XL}
              font={FONT.SUIT}
              onPress={handleConfirm}
              style={styles.confirmButton}
            >
              {copy.confirmLabel}
            </Button>
          </View>
        </View>

        {/*
          시간 휠 팝오버. 바깥(시간 버튼 포함)을 누르면 닫힙니다.
        */}
        {isTimePopoverOpen ? (
          <>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={handleCloseTimePopover}
              accessibilityLabel="시간 선택 닫기"
            />
            <TimeWheel
              minutes={wheelMinutes}
              minMinutes={minMinutes}
              onChange={handleSelectMinutes}
              // 시간 버튼 오른쪽 위에 붙어, 버튼 쪽에서 커지며 열립니다
              transformOrigin="right bottom"
              style={[
                styles.timePopover,
                { bottom: popoverBottom },
              ]}
            />
          </>
        ) : null}
      </View>
    </BottomSheet>
  );
};

export default DateSelectBottomSheet;

const styles = StyleSheet.create({
  content: {
    width: '100%',
    paddingTop: padding.XL,
    gap: gap.XL,
  },

  timePopover: {
    position: 'absolute',
    right: padding.XL,
  },

  // 날짜 줄 · (달력) · 시간 줄
  optionContainer: {
    width: '100%',

    paddingTop: padding.M,
    paddingBottom: padding.XL,

    flexDirection: 'column',
    gap: gap.L,
  },

  row: {
    paddingHorizontal: padding.XL,

    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.XL,
  },

  rowLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.S,
  },

  rowLabelText: {
    ...typo.suitBodyMedium600,
    color: colors.fgNeutralPrimary,
  },

  rowButton: {
    flex: 1,
  },

  // 결과 문장 + 적용 버튼
  bottomContainer: {
    width: '100%',
  },

  summary: {
    ...typo.suitBodySmall600,
    color: colors.fgNeutralPrimary,
    textAlign: 'center',
    paddingHorizontal: padding.XL,
  },

  buttonContainer: {
    width: '100%',

    paddingVertical: padding.M,
    paddingHorizontal: padding.XL,
  },

  confirmButton: {
    alignSelf: 'stretch',
  },
});
