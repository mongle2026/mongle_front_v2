import { isSameDate, startOfDay } from '../../../../shared/utils/dateUtils';

export const DATE_PRESET = Object.freeze({
  NOW: 'now',
  WEEK: 'week',
  MONTH: 'month',
  YEAR: 'year',
});

export const DATE_PRESET_LABEL = Object.freeze({
  [DATE_PRESET.NOW]: '즉시',
  [DATE_PRESET.WEEK]: '일주일 뒤',
  [DATE_PRESET.MONTH]: '한 달 뒤',
  [DATE_PRESET.YEAR]: '일 년 뒤',
});

const DAY_MS = 24 * 60 * 60 * 1000;

export const MINUTES_PER_DAY = 24 * 60;

/**
 * 도착 시간은 하루 중 몇 분째인지(0 ~ 1439)로 다룹니다.
 * 날짜만 고르면 지금처럼 그날 0시(0분째)에 도착합니다.
 */
export const DEFAULT_DELIVERY_MINUTES = 0;

/**
 * 오늘 고를 수 있는 가장 이른 시간 (다음 정시)
 * 지금 시각이 들어 있는 시는 고를 수 없습니다. (18:40이면 19:00부터)
 * 지금이 23시대면 1440 → 오늘은 고를 시간이 없어 '즉시'만 됩니다
 */
export const getMinMinutesOfToday = (now = new Date()) =>
  (now.getHours() + 1) * 60;

/**
 * 540 -> 9:00 / 1290 -> 21:30 (시간 버튼처럼 좁은 곳에 쓰는 24시간 표기)
 */
export const formatClockLabel = minutes =>
  `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;

/**
 * N일 뒤
 */
export const addDays = (
  date,
  amount,
) => {
  const result = new Date(date);

  result.setDate(
    result.getDate() + amount,
  );

  return startOfDay(result);
};

/**
 * N개월 뒤
 *
 * 예:
 * 1월 31일 → 2월 마지막 날
 */
export const addMonthsClamped = (
  date,
  amount,
) => {
  const originalDay = date.getDate();

  const result = new Date(
    date.getFullYear(),
    date.getMonth() + amount,
    1,
  );

  const lastDay =
    new Date(
      result.getFullYear(),
      result.getMonth() + 1,
      0,
    ).getDate();

  result.setDate(
    Math.min(
      originalDay,
      lastDay,
    ),
  );

  return startOfDay(result);
};

/**
 * N년 뒤
 *
 * 윤년 2월 29일 처리
 */
export const addYearsClamped = (
  date,
  amount,
) => {
  const targetYear =
    date.getFullYear() + amount;

  const month = date.getMonth();
  const originalDay = date.getDate();

  const lastDay =
    new Date(
      targetYear,
      month + 1,
      0,
    ).getDate();

  return startOfDay(
    new Date(
      targetYear,
      month,
      Math.min(
        originalDay,
        lastDay,
      ),
    ),
  );
};

/**
 * 오늘과 선택 날짜 사이의 날짜 차이
 *
 * 시간대/DST 영향을 덜 받도록
 * Date.UTC 기준으로 날짜만 비교
 */
export const getDifferenceInDays = (
  fromDate,
  toDate,
) => {
  const from = startOfDay(fromDate);
  const to = startOfDay(toDate);

  const fromUTC = Date.UTC(
    from.getFullYear(),
    from.getMonth(),
    from.getDate(),
  );

  const toUTC = Date.UTC(
    to.getFullYear(),
    to.getMonth(),
    to.getDate(),
  );

  return Math.round(
    (toUTC - fromUTC) / DAY_MS,
  );
};

/**
 * 프리셋 날짜 생성
 *
 * allowToday(타인에게 보내는 편지)일 때만
 * '즉시' 프리셋(= 오늘)을 포함합니다.
 */
export const createPresetDates = (
  today,
  { allowToday = false } = {},
) => ({
  ...(allowToday
    ? { [DATE_PRESET.NOW]: startOfDay(today) }
    : null),

  [DATE_PRESET.WEEK]:
    addDays(today, 7),

  [DATE_PRESET.MONTH]:
    addMonthsClamped(today, 1),

  [DATE_PRESET.YEAR]:
    addYearsClamped(today, 1),
});

export const getPresetByDate = ({
  selectedDate,
  presetDates,
}) => {
  if (!selectedDate) {
    return null;
  }

  return (
    Object.values(DATE_PRESET).find(
      preset =>
        isSameDate(
          selectedDate,
          presetDates[preset],
        ),
    ) ?? null
  );
};

/**
 * 날짜 · 시간 버튼과 결과 문장 문구
 *
 * isNow: '지금' (즉시 발송)
 * selectedMinutes: 도착 시간 (하루 중 몇 분째)
 *
 * dateLabel: 2026년 8월 12일
 * timeLabel: 21:30 / 지금
 * summary: 8월 15일 21:30에 편지 도착 / 편지를 보내면 바로 도착
 */
export const createDateSelectCopy = ({
  selectedDate,
  selectedMinutes,
  isNow = false,
}) => {
  const year = selectedDate.getFullYear();
  const month = selectedDate.getMonth() + 1;
  const day = selectedDate.getDate();
  const clock = formatClockLabel(
    selectedMinutes ?? DEFAULT_DELIVERY_MINUTES,
  );

  return {
    dateLabel: `${year}년 ${month}월 ${day}일`,
    timeLabel: isNow ? '지금' : clock,
    summary: isNow
      ? '편지를 보내면 바로 도착'
      : `${month}월 ${day}일 ${clock}에 편지 도착`,
    confirmLabel: '적용',
  };
};
