import { createContext, useContext, useMemo, useRef } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

/*
 * 탭이 있는 화면(피드 · 편지함 · 보관함)의 본문을 좌우로 밀면 옆 탭으로 넘어간다.
 * 왼쪽으로 밀면 다음 탭, 오른쪽으로 밀면 이전 탭. 처음 · 마지막 탭에서 바깥으로 밀면 아무 일도 없다.
 * 세로 스크롤을 먼저 시작하면 스와이프는 취소된다.
 */

// 가로로 이만큼 움직여야 스와이프로 본다 (세로 스크롤과 헷갈리지 않게)
const ACTIVE_OFFSET_X = 20;
// 가로 스와이프로 판정되기 전에 세로로 이만큼 움직이면 세로 스크롤로 본다
const FAIL_OFFSET_Y = 12;
// 손을 뗄 때 이만큼 밀었거나, 짧게 밀어도 빠르게 튕기면 탭을 넘긴다
const SWIPE_DISTANCE = 60;
const SWIPE_VELOCITY = 500;

const TabSwipeContext = createContext(null);

// tabKeys: 탭 순서대로 key 배열. onChangeTab(nextKey) 로 넘긴다
const TabSwipeArea = ({ tabKeys, activeTab, onChangeTab, style, children }) => {
  // 제스처는 한 번만 만들고 (가로 목록이 이 제스처를 막도록 참조하므로), 최신 값은 ref 로 읽는다
  const latestRef = useRef({ tabKeys, activeTab, onChangeTab });
  latestRef.current = { tabKeys, activeTab, onChangeTab };

  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .activeOffsetX([-ACTIVE_OFFSET_X, ACTIVE_OFFSET_X])
        .failOffsetY([-FAIL_OFFSET_Y, FAIL_OFFSET_Y])
        .onEnd(event => {
          const { translationX, velocityX } = event;
          const isSwipe =
            Math.abs(translationX) >= SWIPE_DISTANCE ||
            (Math.abs(velocityX) >= SWIPE_VELOCITY && Math.sign(velocityX) === Math.sign(translationX));
          if (!isSwipe) return;

          const { tabKeys: keys, activeTab: current, onChangeTab: change } = latestRef.current;
          const index = keys.indexOf(current);
          const nextIndex = translationX < 0 ? index + 1 : index - 1;
          if (index < 0 || nextIndex < 0 || nextIndex >= keys.length) return;

          change?.(keys[nextIndex]);
        }),
    []
  );

  return (
    <TabSwipeContext.Provider value={gesture}>
      <GestureDetector gesture={gesture}>
        <View style={style} collapsable={false}>
          {children}
        </View>
      </GestureDetector>
    </TabSwipeContext.Provider>
  );
};

/*
 * 스와이프 영역 안의 가로 스크롤 목록을 감싼다. 목록을 가로로 미는 동안에는 탭이 넘어가지 않는다.
 * 감싸는 목록은 react-native-gesture-handler 의 ScrollView 여야 한다.
 * 스와이프 영역 밖에서 쓰면 아무것도 하지 않는다.
 */
export const TabSwipeBlocker = ({ children }) => {
  const swipeGesture = useContext(TabSwipeContext);

  const nativeGesture = useMemo(
    () => (swipeGesture ? Gesture.Native().blocksExternalGesture(swipeGesture) : null),
    [swipeGesture]
  );

  if (!nativeGesture) return children;

  return <GestureDetector gesture={nativeGesture}>{children}</GestureDetector>;
};

export default TabSwipeArea;
