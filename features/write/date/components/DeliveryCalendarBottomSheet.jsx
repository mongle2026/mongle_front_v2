import React, { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import BottomSheet from '../../../../shared/components/overlay/BottomSheet';
import {
  Button,
  BUTTON_SIZE,
  BUTTON_VARIANT,
} from '../../../../shared/components/action/Button';
import Calendar from '../../components/calendar/Calendar';

import { FONT } from '../../../../shared/styles/fontType';
import { gap, padding } from '../../../../shared/styles/token';
import { isSameDate } from '../../../../shared/utils/dateUtils';

import {
  createPresetDates,
  DATE_PRESET,
  DATE_PRESET_LABEL,
} from '../utils/dateSelect';

const PRESET_BUTTONS = Object.values(DATE_PRESET);

/**
 * 하단 바 발송 설정에서 날짜를 누르면 뜨는 달력 시트
 * 달력 날짜나 지름길(즉시 · 일주일 뒤 · 한 달 뒤 · 일 년 뒤)을 누르면 바로 반영하고 닫힙니다.
 */
const DeliveryCalendarBottomSheet = ({
  selectedDate = null,
  isNow = false,
  allowToday = false,
  onSelectDate,
  onSelectNow,
  onClose,
}) => {
  const presetDates = useMemo(
    () => createPresetDates(new Date(), { allowToday: true }),
    [],
  );

  const handleSelectDate = useCallback(
    date => {
      onSelectDate?.(date);
      onClose?.();
    },
    [onClose, onSelectDate],
  );

  const handlePressPreset = useCallback(
    preset => {
      if (preset === DATE_PRESET.NOW) {
        onSelectNow?.();
        onClose?.();
        return;
      }

      handleSelectDate(presetDates[preset]);
    },
    [handleSelectDate, onClose, onSelectNow, presetDates],
  );

  const isPresetSelected = preset =>
    preset === DATE_PRESET.NOW
      ? isNow
      : !isNow && Boolean(selectedDate) && isSameDate(selectedDate, presetDates[preset]);

  return (
    <BottomSheet
      fitContent
      onClose={onClose}
      // Calendar가 좌우 스와이프로 달을 넘기므로, 세로로
      // 충분히 움직였을 때만 시트 닫기 제스처가 선점하도록 합니다.
      activeOffsetY={[-10, 10]}
      failOffsetX={[-10, 10]}
    >
      <View style={styles.content}>
        <Calendar
          selectedDate={isNow ? null : selectedDate}
          onSelectDate={handleSelectDate}
          allowToday={allowToday}
        />

        {/* 지름길 */}
        <View style={styles.presetContainer}>
          {PRESET_BUTTONS.map(preset => (
            <Button
              key={preset}
              variant={
                isPresetSelected(preset)
                  ? BUTTON_VARIANT.INFO_WEAK
                  : BUTTON_VARIANT.WEAK
              }
              size={BUTTON_SIZE.M}
              font={FONT.SUIT}
              onPress={() => handlePressPreset(preset)}
            >
              {DATE_PRESET_LABEL[preset]}
            </Button>
          ))}
        </View>
      </View>
    </BottomSheet>
  );
};

export default DeliveryCalendarBottomSheet;

const styles = StyleSheet.create({
  content: {
    width: '100%',
    paddingTop: padding.XL,
  },

  presetContainer: {
    width: '100%',

    paddingTop: padding.M,
    paddingHorizontal: padding.XL,
    paddingBottom: padding.XL,

    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: gap.M,
  },
});
