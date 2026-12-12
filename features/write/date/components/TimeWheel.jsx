import React, {
  memo,
  useCallback,
  useMemo,
} from 'react';

import WheelPicker from '../../../../shared/components/input/WheelPicker';

const HOURS = Array.from({ length: 24 }, (_, index) => index);
const MINUTES = Array.from({ length: 60 }, (_, index) => index);

const pad2 = value => String(value).padStart(2, '0');

/**
 * 도착 시간 휠 팝오버 (시 0~23 · 분 00~59)
 * 공용 WheelPicker에 시간 두 줄과 '지난 시간은 못 고름' 규칙을 넣은 조합입니다.
 *
 * 지난 시간은 흐리게 두지 않고 목록에서 아예 뺍니다.
 * 전체 목록(시 24개 · 분 60개)일 때만 끝없이 돌고(loop),
 * 오늘처럼 일부만 남으면 끝에서 멈춥니다. (23 다음에 18이 오는 어색함을 막기 위해)
 *
 * minutes: 하루 중 몇 분째 (0 ~ 1439)
 * minMinutes: 고를 수 있는 가장 이른 시간 (오늘이면 지금 이후)
 */
const TimeWheel = ({
  minutes,
  minMinutes = 0,
  onChange,
  // 띄울 위치 · 커지는 기준점 (WheelPicker로 그대로 넘깁니다)
  style,
  transformOrigin,
}) => {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;

  // 그 시의 마지막 분(59분)도 지났으면 그 시는 뺍니다
  const hours = useMemo(
    () => HOURS.filter(value => value * 60 + 59 >= minMinutes),
    [minMinutes],
  );

  const minutesOfHour = useMemo(
    () => MINUTES.filter(value => hour * 60 + value >= minMinutes),
    [hour, minMinutes],
  );

  const hourItems = useMemo(
    () => hours.map(value => ({ key: value, label: String(value) })),
    [hours],
  );

  const minuteItems = useMemo(
    () => minutesOfHour.map(value => ({ key: value, label: pad2(value) })),
    [minutesOfHour],
  );

  /**
   * 시를 바꿔서 고를 수 없는 시간이 되면
   * 고를 수 있는 가장 이른 시간으로 맞춥니다.
   * (예: 지금 18:40에 19시 10분 → 18시로 바꾸면 18시 41분)
   */
  const emit = useCallback(
    (nextHour, nextMinute) => {
      onChange?.(
        Math.max(nextHour * 60 + nextMinute, minMinutes),
      );
    },
    [minMinutes, onChange],
  );

  return (
    <WheelPicker
      style={style}
      transformOrigin={transformOrigin}
      columns={[
        {
          key: 'hour',
          items: hourItems,
          selectedIndex: Math.max(0, hours.indexOf(hour)),
          onChangeIndex: index => emit(hours[index], minute),
          accessibilityLabel: '시',
          // 23시 다음에 0시가 이어집니다 (전체 목록일 때만)
          loop: hours.length === HOURS.length,
        },
        {
          key: 'minute',
          items: minuteItems,
          selectedIndex: Math.max(0, minutesOfHour.indexOf(minute)),
          onChangeIndex: index => emit(hour, minutesOfHour[index]),
          accessibilityLabel: '분',
          loop: minutesOfHour.length === MINUTES.length,
        },
      ]}
    />
  );
};

export default memo(TimeWheel);
