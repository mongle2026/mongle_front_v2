import { formatDate } from '../../../../shared/utils/dateUtils';

const KOREA_TIMEZONE_OFFSET = '+09:00';

const pad2 = value =>
  String(value).padStart(2, '0');

/**
 * 다양한 날짜 값을
 * YYYY-MM-DD 형태로 정규화
 */
export const getDateString = value => {
  if (!value) {
    return null;
  }

  /**
   * Calendar가
   * { dateString: '2026-08-08' }
   * 형태로 주는 경우
   */
  if (value?.dateString) {
    return getDateString(
      value.dateString,
    );
  }

  /**
   * { year, month, day } 형태
   */
  if (
    typeof value === 'object' &&
    Number.isFinite(value.year) &&
    Number.isFinite(value.month) &&
    Number.isFinite(value.day)
  ) {
    return [
      value.year,
      pad2(value.month),
      pad2(value.day),
    ].join('-');
  }

  /**
   * Date 객체
   */
  if (
    value instanceof Date &&
    !Number.isNaN(value.getTime())
  ) {
    return [
      value.getFullYear(),
      pad2(value.getMonth() + 1),
      pad2(value.getDate()),
    ].join('-');
  }

  /**
   * YYYY-MM-DD
   * 또는 ISO datetime 문자열
   */
  if (typeof value === 'string') {
    const match = value.match(
      /^(\d{4})-(\d{1,2})-(\d{1,2})/,
    );

    if (!match) {
      return null;
    }

    const [, year, month, day] =
      match;

    return [
      year,
      pad2(month),
      pad2(day),
    ].join('-');
  }

  return null;
};

/**
 * Date + 시간
 * ->
 * 백엔드 저장용 deliveryAt
 *
 * (2026-08-08, 1290분)
 * ->
 * 2026-08-08T21:30:00+09:00
 *
 * 시간이 없으면 0시 (즉시 발송도 오늘 0시로 보내 지난 시각으로 처리됩니다)
 */
export const toDeliveryAt = (date, minutes = null) => {
  const dateString =
    getDateString(date);

  if (!dateString) {
    return null;
  }

  const totalMinutes = minutes ?? 0;
  const hour = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;

  return `${dateString}T${pad2(hour)}:${pad2(minute)}:00${KOREA_TIMEZONE_OFFSET}`;
};

/**
 * 백엔드 deliveryAt
 * ->
 * 도착 시간 (하루 중 몇 분째)
 *
 * 2026-08-08T21:30:00+09:00 -> 1290
 *
 * deliveryAtToDate처럼 문자열에서 시각만 꺼내
 * 기기 timezone에 따라 시간이 밀리지 않게 합니다.
 */
export const deliveryAtToMinutes =
  deliveryAt => {
    if (typeof deliveryAt !== 'string') {
      return null;
    }

    const match = deliveryAt.match(
      /T(\d{2}):(\d{2})/,
    );

    return match
      ? Number(match[1]) * 60 + Number(match[2])
      : null;
  };

/**
 * 날짜 + 시간 표시
 *
 * 0시는 날짜만 고른 기본값이라 날짜만 보여 줍니다.
 * 26.08.08 / 26.08.08 21:30
 */
export const formatDeliveryDateTime =
  deliveryAt => {
    const date =
      deliveryAtToDate(deliveryAt);

    if (!date) {
      return '';
    }

    const minutes =
      deliveryAtToMinutes(deliveryAt);

    return minutes
      ? `${formatDate(date)} ${pad2(Math.floor(minutes / 60))}:${pad2(minutes % 60)}`
      : formatDate(date);
  };

/**
 * 백엔드 deliveryAt
 * ->
 * 날짜 선택 UI에서 사용할 Date
 *
 * 2026-08-08T00:00:00+09:00
 * ->
 * Date(2026, 7, 8)
 *
 * new Date(deliveryAt)을 직접 사용하지 않고
 * 연/월/일만 추출해서 생성하여
 * timezone에 따른 날짜 밀림을 방지
 */
export const deliveryAtToDate =
  deliveryAt => {
    const dateString =
      getDateString(deliveryAt);

    if (!dateString) {
      return null;
    }

    const [year, month, day] =
      dateString
        .split('-')
        .map(Number);

    return new Date(
      year,
      month - 1,
      day,
    );
  };

/**
 * 화면 표시용
 *
 * 2026-08-08T00:00:00+09:00 -> 26.08.08에 도착
 * 2026-08-08T21:30:00+09:00 -> 26.08.08 21:30에 도착
 */
export const formatDeliveryDateLabel =
  deliveryAt => {
    const label =
      formatDeliveryDateTime(deliveryAt);

    return label
      ? `${label}에 도착`
      : '';
  };

/**
 * 오늘부터 도착일까지 남은 일수
 *
 * 도착일이 없거나 오늘 이전이면 0
 */
export const getDaysUntilDelivery =
  deliveryAt => {
    const date =
      deliveryAtToDate(deliveryAt);

    if (!date) {
      return 0;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return Math.max(
      Math.round(
        (date.getTime() - today.getTime()) /
        (24 * 60 * 60 * 1000),
      ),
      0,
    );
  };
