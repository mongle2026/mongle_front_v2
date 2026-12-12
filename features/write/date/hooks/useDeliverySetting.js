import { useCallback, useState } from 'react';

import { isSameDate, startOfDay } from '../../../../shared/utils/dateUtils';

import {
  addDays,
  formatClockLabel,
  getMinMinutesOfToday,
  MINUTES_PER_DAY,
} from '../utils/dateSelect';
import {
  deliveryAtToDate,
  deliveryAtToMinutes,
  toDeliveryAt,
} from '../utils/deliveryDate';

// 예약으로 처음 바꿀 때 · 시간 없이 날짜만 고를 때 쓰는 시간 (9:00)
const DEFAULT_SCHEDULE_MINUTES = 9 * 60;

// 2026.12.14
const formatDotDate = date =>
  `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`;

/**
 * 하단 바 발송 설정 (즉시 · 예약 · 날짜 · 시간)
 *
 * deliveryAt 하나로 상태를 판단합니다.
 * - 즉시(기본값): deliveryAt이 없거나 오늘 0:00
 * - 예약: 그 밖의 날짜 · 시간
 */
const useDeliverySetting = ({
  deliveryAt,
  setDeliveryAt,
  // 타인에게 보내는 편지일 때만 오늘을 예약 날짜로 고를 수 있습니다
  allowToday = false,
}) => {
  const [isTimeOpen, setIsTimeOpen] = useState(false);

  const now = new Date();
  const today = startOfDay(now);
  const minMinutesOfToday = getMinMinutesOfToday(now);
  const hasTimeLeftToday = minMinutesOfToday < MINUTES_PER_DAY;

  const date = deliveryAtToDate(deliveryAt);
  const minutes = deliveryAtToMinutes(deliveryAt) ?? 0;
  const isToday = Boolean(date) && isSameDate(date, today);

  const isNow = !deliveryAt || (isToday && minutes === 0);

  // 오늘이면 다음 정시부터, 다른 날이면 0:00부터
  const minMinutes = isToday
    ? Math.min(minMinutesOfToday, MINUTES_PER_DAY - 1)
    : 0;

  const handleSelectNow = useCallback(() => {
    setIsTimeOpen(false);
    setDeliveryAt(toDeliveryAt(today, null));
    // today는 매 렌더 새로 만들지만 값(오늘 0시)은 같습니다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setDeliveryAt]);

  const handleSelectSchedule = useCallback(() => {
    if (!isNow) return;

    const base = startOfDay(new Date());

    // 오늘을 고를 수 있고 남은 시간이 있으면 오늘 다음 정시, 아니면 내일 9:00
    setDeliveryAt(
      allowToday && hasTimeLeftToday
        ? toDeliveryAt(base, minMinutesOfToday)
        : toDeliveryAt(addDays(base, 1), DEFAULT_SCHEDULE_MINUTES),
    );
  }, [allowToday, hasTimeLeftToday, isNow, minMinutesOfToday, setDeliveryAt]);

  const handleSelectDate = useCallback(
    nextDate => {
      let nextMinutes = deliveryAt && !isNow
        ? minutes
        : DEFAULT_SCHEDULE_MINUTES;

      if (isSameDate(nextDate, new Date())) {
        // 오늘 남은 시간이 없으면 즉시로 둡니다
        if (!hasTimeLeftToday) {
          setDeliveryAt(toDeliveryAt(nextDate, null));
          return;
        }

        nextMinutes = Math.max(nextMinutes, minMinutesOfToday);
      }

      setDeliveryAt(toDeliveryAt(nextDate, nextMinutes));
    },
    [deliveryAt, hasTimeLeftToday, isNow, minMinutesOfToday, minutes, setDeliveryAt],
  );

  const handleSelectMinutes = useCallback(
    nextMinutes => {
      if (!date) return;
      setDeliveryAt(toDeliveryAt(date, nextMinutes));
    },
    [date, setDeliveryAt],
  );

  const handleToggleTime = useCallback(() => {
    setIsTimeOpen(previous => !previous);
  }, []);

  const handleCloseTime = useCallback(() => {
    setIsTimeOpen(false);
  }, []);

  const isScheduleEditable = !isNow && Boolean(date);

  return {
    isNow,
    date,
    minutes,
    minMinutes,

    dateLabel: isNow
      ? formatDotDate(today)
      : date
        ? formatDotDate(date)
        : '날짜 선택',
    timeLabel: isNow
      ? '지금'
      : date
        ? formatClockLabel(minutes)
        : '시간',

    // 즉시일 때는 날짜 · 시간을 바꿀 수 없습니다
    isDateEditable: !isNow,
    isTimeEditable: isScheduleEditable,

    isTimeOpen: isTimeOpen && isScheduleEditable,

    handleSelectNow,
    handleSelectSchedule,
    handleSelectDate,
    handleSelectMinutes,
    handleToggleTime,
    handleCloseTime,
  };
};

export default useDeliverySetting;
