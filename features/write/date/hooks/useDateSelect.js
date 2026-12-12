import {
  useCallback,
  useMemo,
  useState,
} from 'react';

import {
  isSameDate,
  startOfDay,
} from '../../../../shared/utils/dateUtils';

import {
  DEFAULT_DELIVERY_MINUTES,
  MINUTES_PER_DAY,
  addDays,
  createDateSelectCopy,
  getMinMinutesOfToday,
} from '../utils/dateSelect';

/**
 * 도착 날짜 + 시간 선택 상태
 *
 * 날짜는 늘 하나가 골라져 있습니다. (처음 값: 오늘을 고를 수 있으면 오늘, 아니면 내일)
 * 시간은 하루 중 몇 분째인지(0 ~ 1439)로 다룹니다.
 *
 * '지금'(isNow): 오늘을 고르고 시간을 따로 고르지 않은 상태 = 즉시 발송.
 * - 오늘을 고를 수 있을 때(allowToday)만 있습니다.
 * - 달력에서 오늘을 누르면 '지금'으로 돌아갑니다.
 * - 시간 휠을 열면 오늘 그 시각으로 바뀝니다. (지금 시각이 든 시 다음 정시부터)
 */
const useDateSelect = ({
  initialDate = null,
  initialMinutes = null,
  allowToday = false,
} = {}) => {
  const today = useMemo(
    () => startOfDay(new Date()),
    [],
  );

  // 시트를 연 순간 기준. 오늘 고를 수 있는 가장 이른 시간
  const minMinutesOfToday = useMemo(
    () => getMinMinutesOfToday(),
    [],
  );

  const [
    selectedDate,
    setSelectedDate,
  ] = useState(() => {
    if (initialDate) {
      return startOfDay(initialDate);
    }

    return allowToday ? today : addDays(today, 1);
  });

  const [
    selectedMinutes,
    setSelectedMinutes,
  ] = useState(
    initialMinutes ?? DEFAULT_DELIVERY_MINUTES,
  );

  /**
   * '즉시'는 오늘 0시로 저장되므로,
   * 처음 열 때 값이 없거나 오늘 0시면 '지금'으로 봅니다.
   */
  const [
    isNowSelected,
    setIsNowSelected,
  ] = useState(
    () =>
      allowToday &&
      (!initialDate ||
        (isSameDate(initialDate, today) && !initialMinutes)),
  );

  const isTodaySelected = isSameDate(
    selectedDate,
    today,
  );

  // 오늘이 거의 끝나 고를 시간이 없으면 '지금'만 됩니다
  const hasNoTimeLeftToday =
    minMinutesOfToday >= MINUTES_PER_DAY;

  const isNow =
    isTodaySelected &&
    (isNowSelected || hasNoTimeLeftToday);

  /**
   * 이 날짜에서 고를 수 있는 가장 이른 시간
   */
  const minMinutes = isTodaySelected
    ? Math.min(minMinutesOfToday, MINUTES_PER_DAY - 1)
    : 0;

  /**
   * 휠 · 시간 버튼에 보여 줄 시간 (오늘이면 고를 수 있는 시간 이후로 맞춤)
   */
  const wheelMinutes = Math.max(selectedMinutes, minMinutes);

  /**
   * Calendar 날짜 선택
   * 오늘을 누르면 '지금'으로, 다른 날을 누르면 그날 고른 시간으로 갑니다.
   */
  const handleSelectDate =
    useCallback(
      date => {
        const nextDate = startOfDay(date);

        setSelectedDate(nextDate);
        setIsNowSelected(
          allowToday && isSameDate(nextDate, today),
        );
      },
      [allowToday, today],
    );

  /**
   * 시간 휠에서 고른 시간 ('지금'에서 벗어납니다)
   */
  const handleSelectMinutes =
    useCallback(minutes => {
      setSelectedMinutes(minutes);
      setIsNowSelected(false);
    }, []);

  /**
   * 휠을 열 때 '지금'이면, 휠이 보여 주는 시간을 고른 것으로 봅니다
   */
  const handleStartSelectTime =
    useCallback(() => {
      if (isNow) {
        handleSelectMinutes(wheelMinutes);
      }
    }, [handleSelectMinutes, isNow, wheelMinutes]);

  const copy = useMemo(
    () =>
      createDateSelectCopy({
        selectedDate,
        selectedMinutes: wheelMinutes,
        isNow,
      }),
    [
      selectedDate,
      wheelMinutes,
      isNow,
    ],
  );

  return {
    selectedDate,
    wheelMinutes,
    /**
     * 저장할 시간 ('지금'이면 null)
     */
    selectedMinutes: isNow ? null : wheelMinutes,
    minMinutes,
    isNow,
    // 오늘 남은 시간이 없으면 시간을 고를 수 없습니다 ('지금'만)
    canSelectTime: !(isTodaySelected && hasNoTimeLeftToday),

    copy,

    handleSelectDate,
    handleSelectMinutes,
    handleStartSelectTime,
  };
};

export default useDateSelect;
