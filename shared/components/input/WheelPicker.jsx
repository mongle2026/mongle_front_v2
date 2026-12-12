import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  Keyframe,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';

import {
  colors,
  shadow,
} from '../../styles/color';
import {
  gap,
  padding,
  radius,
} from '../../styles/token';
import { typo } from '../../styles/typo';

/*
 * WheelPicker: 버튼 근처에 떠서, 세로로 굴려 값을 고르는 휠 팝오버
 *
 * 팝오버 상자(흰 배경 · 사방 Padding/M · Radius/XL · shadow/middleDown)와
 * 열고 닫히는 움직임까지 포함합니다. 띄울 위치(style의 position · top/bottom · left/right)와
 * 바깥을 눌러 닫는 처리는 쓰는 화면이 정합니다.
 *
 * 한 줄 이상을 가로로 나란히 둘 수 있습니다. (예: 시 · 분)
 * 가운데 칸이 선택된 값이고, 선택 띠는 InfoWeak(달력에서 고른 날짜와 같은 색)입니다.
 *
 * <WheelPicker
 *   transformOrigin="right bottom"
 *   style={{ position: 'absolute', right: 16, bottom: 120 }}
 *   columns={[
 *     {
 *       key: 'hour',
 *       items: [{ key: 0, label: '12', disabled: false }, ...],
 *       selectedIndex: 0,
 *       onChangeIndex: index => {},
 *       accessibilityLabel: '시',
 *       loop: true, // 끝 다음에 처음이 이어져 끝없이 돕니다 (기본 false)
 *     },
 *   ]}
 * />
 *
 * - 굴리다 멈춘 칸 · 누른 칸으로 고릅니다. 한 칸 넘어갈 때마다 햅틱이 울립니다.
 * - disabled 칸은 흐리게 보이고, 거기서 멈추면 가장 가까운 고를 수 있는 칸으로 갑니다.
 * - selectedIndex가 바깥에서 바뀌면 그 칸으로 굴러갑니다.
 * - 너비는 줄 수로 정해집니다. (getWheelPickerWidth)
 * - 시트처럼 세로로 끄는 화면 위에 둘 때는 휠을 굴리는 동안 바깥 드래그를 꺼 주세요.
 *   (BottomSheet enableContentPanningGesture={false})
 */

// 한 칸 높이 · 보이는 칸 수 (가운데 칸이 선택된 값)
const ITEM_HEIGHT = 40;
const VISIBLE_COUNT = 5;
const SIDE_COUNT = (VISIBLE_COUNT - 1) / 2;
export const WHEEL_PICKER_HEIGHT = ITEM_HEIGHT * VISIBLE_COUNT;

// 위아래 끝 칸이 배경색으로 흐려지게 덮는 높이
const FADE_HEIGHT = ITEM_HEIGHT * 1.5;
const FADE_COLORS_TOP = [colors.bgSurface, `${colors.bgSurface}00`];
const FADE_COLORS_BOTTOM = [`${colors.bgSurface}00`, colors.bgSurface];

// 한 줄 너비
const COLUMN_WIDTH = 64;

/**
 * 줄 수에 따른 팝오버 너비
 * 1줄 96 · 2줄 168 · 3줄 240
 * (팝오버 여백 M × 2 + 휠 여백 M × 2 + 줄 너비 + 줄 사이 간격)
 */
export const getWheelPickerWidth = columnCount =>
  padding.M * 4 +
  COLUMN_WIDTH * columnCount +
  gap.M * (columnCount - 1);

/*
 * Menu(MENU_ENTERING / MENU_EXITING)와 같은 길이 · 같은 곡선으로 커지며 나타나고 작아지며 사라집니다.
 * 위아래 어느 쪽에 띄워도 어색하지 않게 위치 이동 없이 크기만 바꾸고,
 * 커지는 기준점은 transformOrigin으로 버튼 쪽을 넘깁니다.
 */
const WHEEL_PICKER_ENTERING = new Keyframe({
  0: {
    opacity: 0,
    transform: [{ scale: 0.9 }],
  },
  100: {
    opacity: 1,
    transform: [{ scale: 1 }],
    easing: Easing.out(Easing.cubic),
  },
}).duration(200);

const WHEEL_PICKER_EXITING = new Keyframe({
  0: {
    opacity: 1,
    transform: [{ scale: 1 }],
  },
  100: {
    opacity: 0,
    transform: [{ scale: 0.94 }],
    easing: Easing.in(Easing.quad),
  },
}).duration(130);

// 손을 뗀 뒤 관성 스크롤이 시작되는지 기다리는 시간
const MOMENTUM_WAIT_MS = 120;

const clampIndex = (index, length) =>
  Math.min(Math.max(index, 0), length - 1);

/**
 * index에서 가장 가까운 고를 수 있는 칸
 */
const findNearestEnabledIndex = (items, index) => {
  if (!items[index]?.disabled) {
    return index;
  }

  for (let distance = 1; distance < items.length; distance += 1) {
    if (items[index + distance] && !items[index + distance].disabled) {
      return index + distance;
    }

    if (items[index - distance] && !items[index - distance].disabled) {
      return index - distance;
    }
  }

  return index;
};

// loop일 때 목록을 여러 벌 이어 붙여, 가운데 벌에서 한 번 세게 굴려도 끝에 닿지 않게 하는 여유 길이
const LOOP_BUFFER_HEIGHT = 2000;

// 굴린 뒤 칸에 맞춰 붙는 움직임이 끝나기를 기다렸다가 가운데 벌로 몰래 옮기는 시간
const LOOP_RECENTER_DELAY_MS = 300;

/**
 * 휠 한 줄 (세로로 굴려 값을 고른다)
 *
 * loop면 끝 다음에 처음이 이어져 끝없이 돕니다. (23 → 0)
 * 목록을 여러 벌 이어 붙여 그리고, 멈출 때마다 같은 값의 가운데 벌 칸으로 몰래 옮깁니다.
 * 아래에서 index는 이어 붙인 목록 기준(virtual), selectedIndex · onChangeIndex는 원래 목록 기준입니다.
 */
const WheelColumn = memo(({
  items,
  selectedIndex,
  onChangeIndex,
  accessibilityLabel,
  loop = false,
}) => {
  const scrollRef = useRef(null);
  const isInteractingRef = useRef(false);
  const momentumTimerRef = useRef(null);
  const recenterTimerRef = useRef(null);

  const length = items.length;

  // 가운데 벌 양옆으로 LOOP_BUFFER_HEIGHT 이상 남도록 홀수 벌을 이어 붙입니다
  const copyCount = loop
    ? 1 + 2 * Math.ceil(LOOP_BUFFER_HEIGHT / (length * ITEM_HEIGHT))
    : 1;
  const middleStart = Math.floor(copyCount / 2) * length;

  const virtualItems = useMemo(
    () =>
      loop
        ? Array.from({ length: copyCount }, (_, copy) =>
          items.map(item => ({ ...item, key: `${copy}-${item.key}` })),
        ).flat()
        : items,
    [copyCount, items, loop],
  );

  const toLogical = useCallback(
    index => ((index % length) + length) % length,
    [length],
  );

  // 굴리는 동안 가운데에 온 칸 (글자 강조 · 햅틱용, virtual)
  const [centerIndex, setCenterIndex] =
    useState(middleStart + selectedIndex);
  const centerIndexRef = useRef(middleStart + selectedIndex);

  const setCenter = useCallback(index => {
    centerIndexRef.current = index;
    setCenterIndex(index);
  }, []);

  const scrollToIndex = useCallback((index, animated) => {
    scrollRef.current?.scrollTo({
      y: index * ITEM_HEIGHT,
      animated,
    });
  }, []);

  /**
   * loop: 같은 값의 가운데 벌 칸으로 몰래 옮깁니다. (보이는 모습은 같습니다)
   */
  const recenterSoon = useCallback(() => {
    if (!loop) {
      return;
    }

    clearTimeout(recenterTimerRef.current);
    recenterTimerRef.current = setTimeout(() => {
      if (isInteractingRef.current) {
        return;
      }

      const middleIndex =
        middleStart + toLogical(centerIndexRef.current);

      if (middleIndex !== centerIndexRef.current) {
        setCenter(middleIndex);
        scrollToIndex(middleIndex, false);
      }
    }, LOOP_RECENTER_DELAY_MS);
  }, [loop, middleStart, scrollToIndex, setCenter, toLogical]);

  /**
   * 목록 길이나 loop가 바뀌면(예: 지금 시를 고르면 지난 분이 빠짐) 칸 배치가 달라지므로
   * 새 배치에서 고른 칸 자리로 바로 옮깁니다. (아래 값 맞춤 effect보다 먼저 돌아야 합니다)
   */
  const layoutKey = `${loop}-${length}`;
  const layoutKeyRef = useRef(layoutKey);

  useEffect(() => {
    if (layoutKeyRef.current === layoutKey) {
      return;
    }

    layoutKeyRef.current = layoutKey;
    clearTimeout(momentumTimerRef.current);
    clearTimeout(recenterTimerRef.current);
    isInteractingRef.current = false;

    const target = middleStart + clampIndex(selectedIndex, length);

    setCenter(target);
    scrollToIndex(target, false);
  }, [
    layoutKey,
    length,
    middleStart,
    scrollToIndex,
    selectedIndex,
    setCenter,
  ]);

  /**
   * 바깥에서 값이 바뀌면(다른 줄을 굴려 고를 수 없는 시간이 된 경우 등)
   * 그 칸으로 옮깁니다. loop면 지금 자리에서 가장 가까운 같은 값 칸으로 갑니다.
   */
  useEffect(() => {
    if (isInteractingRef.current) {
      return;
    }

    const current = centerIndexRef.current;

    if (toLogical(current) === selectedIndex) {
      return;
    }

    let target = current - toLogical(current) + selectedIndex;

    if (loop) {
      if (target - current > length / 2) target -= length;
      if (current - target > length / 2) target += length;
    }

    setCenter(target);
    scrollToIndex(target, true);
    recenterSoon();
  }, [
    length,
    loop,
    recenterSoon,
    scrollToIndex,
    selectedIndex,
    setCenter,
    toLogical,
  ]);

  useEffect(
    () => () => {
      clearTimeout(momentumTimerRef.current);
      clearTimeout(recenterTimerRef.current);
    },
    [],
  );

  // Android는 contentOffset으로 처음 위치를 못 잡을 때가 있어 첫 레이아웃 때 한 번 더 맞춥니다
  const handleLayout = useCallback(() => {
    scrollToIndex(centerIndexRef.current, false);
  }, [scrollToIndex]);

  const commit = useCallback(index => {
    clearTimeout(momentumTimerRef.current);
    isInteractingRef.current = false;

    const nextIndex = findNearestEnabledIndex(
      virtualItems,
      clampIndex(index, virtualItems.length),
    );

    setCenter(nextIndex);
    scrollToIndex(nextIndex, true);
    recenterSoon();

    const logicalIndex = toLogical(nextIndex);

    if (logicalIndex !== selectedIndex) {
      onChangeIndex?.(logicalIndex);
    }
  }, [
    onChangeIndex,
    recenterSoon,
    scrollToIndex,
    selectedIndex,
    setCenter,
    toLogical,
    virtualItems,
  ]);

  const getIndexFromEvent = event =>
    Math.round(
      event.nativeEvent.contentOffset.y / ITEM_HEIGHT,
    );

  const handleScroll = useCallback(event => {
    const index = clampIndex(
      getIndexFromEvent(event),
      virtualItems.length,
    );

    if (index === centerIndexRef.current) {
      return;
    }

    setCenter(index);

    if (isInteractingRef.current) {
      void Haptics.selectionAsync().catch(() => {});
    }
  }, [setCenter, virtualItems.length]);

  const handleScrollBeginDrag = useCallback(() => {
    clearTimeout(momentumTimerRef.current);
    clearTimeout(recenterTimerRef.current);
    isInteractingRef.current = true;
  }, []);

  // 관성 없이 멈추면 onMomentumScrollEnd가 오지 않으므로 잠깐 기다렸다 확정합니다
  const handleScrollEndDrag = useCallback(event => {
    const index = getIndexFromEvent(event);

    momentumTimerRef.current = setTimeout(
      () => commit(index),
      MOMENTUM_WAIT_MS,
    );
  }, [commit]);

  const handleMomentumScrollBegin = useCallback(() => {
    clearTimeout(momentumTimerRef.current);
  }, []);

  const handleMomentumScrollEnd = useCallback(event => {
    commit(getIndexFromEvent(event));
  }, [commit]);

  const handleAccessibilityAction = useCallback(event => {
    const step =
      event.nativeEvent.actionName === 'increment' ? 1 : -1;

    commit(centerIndexRef.current + step);
  }, [commit]);

  return (
    <View
      style={styles.column}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: items[selectedIndex]?.label }}
      accessibilityActions={[
        { name: 'increment' },
        { name: 'decrement' },
      ]}
      onAccessibilityAction={handleAccessibilityAction}
    >
      <ScrollView
        ref={scrollRef}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        scrollEventThrottle={16}
        contentOffset={{
          x: 0,
          y: (middleStart + selectedIndex) * ITEM_HEIGHT,
        }}
        contentContainerStyle={styles.columnContent}
        onLayout={handleLayout}
        onScroll={handleScroll}
        onScrollBeginDrag={handleScrollBeginDrag}
        onScrollEndDrag={handleScrollEndDrag}
        onMomentumScrollBegin={handleMomentumScrollBegin}
        onMomentumScrollEnd={handleMomentumScrollEnd}
      >
        {virtualItems.map((item, index) => {
          const isCenter = index === centerIndex;

          return (
            <Pressable
              key={item.key}
              style={styles.item}
              disabled={item.disabled}
              onPress={() => commit(index)}
            >
              <Text
                style={[
                  styles.itemText,
                  isCenter && styles.itemTextCenter,
                  item.disabled && styles.itemTextDisabled,
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
});

const WheelPicker = ({
  columns,
  // 커지며 나타나는 기준점. 띄운 버튼 쪽으로 둡니다 (예: 'right bottom')
  transformOrigin = 'center',
  // 띄울 위치 (position · top/bottom · left/right)
  style,
}) => (
  <Animated.View
    entering={WHEEL_PICKER_ENTERING}
    exiting={WHEEL_PICKER_EXITING}
    style={[
      styles.popover,
      {
        width: getWheelPickerWidth(columns.length),
        transformOrigin,
      },
      style,
    ]}
  >
    <View style={styles.popoverSurface}>
      <View style={styles.wheel}>
        {/* 가운데 선택 띠 */}
        <View
          pointerEvents="none"
          style={styles.highlight}
        />

        {columns.map(column => (
          <WheelColumn
            key={column.key}
            items={column.items}
            selectedIndex={column.selectedIndex}
            onChangeIndex={column.onChangeIndex}
            accessibilityLabel={column.accessibilityLabel}
            loop={column.loop}
          />
        ))}

        {/* 위아래 흐림 */}
        <LinearGradient
          pointerEvents="none"
          colors={FADE_COLORS_TOP}
          style={[styles.fade, styles.fadeTop]}
        />
        <LinearGradient
          pointerEvents="none"
          colors={FADE_COLORS_BOTTOM}
          style={[styles.fade, styles.fadeBottom]}
        />
      </View>
    </View>
  </Animated.View>
);

export default memo(WheelPicker);

const styles = StyleSheet.create({
  // 그림자는 바깥, 모서리 자르기는 안쪽 (overflow hidden이 그림자를 자르지 않게)
  popover: {
    borderRadius: radius.XL,
    ...shadow.middleDown,
  },

  popoverSurface: {
    padding: padding.M,
    borderRadius: radius.XL,
    backgroundColor: colors.bgSurface,
    overflow: 'hidden',
  },

  wheel: {
    height: WHEEL_PICKER_HEIGHT,
    paddingHorizontal: padding.M,
    flexDirection: 'row',
    gap: gap.M,
  },

  highlight: {
    position: 'absolute',
    top: ITEM_HEIGHT * SIDE_COUNT,
    left: 0,
    right: 0,
    height: ITEM_HEIGHT,
    borderRadius: radius.M,
    backgroundColor: colors.fillInfoWeak,
  },

  fade: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: FADE_HEIGHT,
  },

  fadeTop: {
    top: 0,
  },

  fadeBottom: {
    bottom: 0,
  },

  column: {
    flex: 1,
    height: WHEEL_PICKER_HEIGHT,
  },

  columnContent: {
    paddingVertical: ITEM_HEIGHT * SIDE_COUNT,
  },

  item: {
    height: ITEM_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },

  itemText: {
    ...typo.suitBodyLarge400,
    color: colors.fgNeutralTertiary,
  },

  itemTextCenter: {
    ...typo.suitBodyLarge600,
    color: colors.fgInfo,
  },

  itemTextDisabled: {
    color: colors.fgDisabled,
  },
});
