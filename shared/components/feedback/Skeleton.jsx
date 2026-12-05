import { createContext, memo, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { colors } from '../../styles/color';
import { gap, radius as radiusToken } from '../../styles/token';

// 빛 한 줄기가 화면 왼쪽 밖에서 오른쪽 밖까지 지나가는 시간
const SHIMMER_DURATION = 1400;
// 빛 줄기의 너비
const SHIMMER_BAND_WIDTH = 160;
// 빛이 화면 밖에서 쉬었다 들어오도록 양옆으로 더 가는 거리
const SHIMMER_REST_DISTANCE = 120;

const SKELETON_COLOR = colors.fillNeutralWeak;
const SHIMMER_COLORS = ['rgba(255,255,255,0)', 'rgba(255,255,255,0.65)', 'rgba(255,255,255,0)'];

// 텍스트 한 줄 자리의 높이와 마지막 줄 길이
const TEXT_LINE_HEIGHT = 14;
const TEXT_LAST_LINE_WIDTH = '60%';

// Skeleton.Group 안에 있으면 그룹이 가진 진행값 하나를 같이 써서,
// 빛 한 줄기가 여러 조각 위를 이어서 지나가는 것처럼 보인다
const ShimmerContext = createContext(null);

// 0 → 1 을 계속 반복하는 진행값
const useShimmerProgress = () => {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withRepeat(
      withTiming(1, { duration: SHIMMER_DURATION, easing: Easing.inOut(Easing.ease) }),
      -1,
      false,
    );

    return () => cancelAnimation(progress);
  }, [progress]);

  return progress;
};

const OwnShimmerBox = ({ style }) => {
  const progress = useShimmerProgress();
  return <ShimmerBox progress={progress} style={style} />;
};

/**
 * 회색 블록 위로 빛 줄기가 지나간다.
 * 빛의 위치는 화면 기준이라, 같은 진행값을 쓰는 조각들은 한 줄기가 이어서 지나가는 것처럼 보인다.
 */
const ShimmerBox = ({ progress, style }) => {
  const { width: screenWidth } = useWindowDimensions();
  const boxRef = useRef(null);
  const [boxX, setBoxX] = useState(0);

  // 블록이 화면에서 어디 있는지 재서 빛 위치를 맞춘다
  const handleLayout = useCallback(() => {
    boxRef.current?.measureInWindow((x) => setBoxX(x));
  }, []);

  const startX = -SHIMMER_BAND_WIDTH - SHIMMER_REST_DISTANCE;
  const travel = screenWidth + (SHIMMER_BAND_WIDTH + SHIMMER_REST_DISTANCE) * 2;

  const bandStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: startX + progress.value * travel - boxX }],
  }));

  return (
    <View ref={boxRef} onLayout={handleLayout} style={[styles.base, style]}>
      <Animated.View style={[styles.band, bandStyle]}>
        <LinearGradient
          colors={SHIMMER_COLORS}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
};

/**
 * 데이터를 받기 전 자리를 잡아 두는 회색 블록. 위로 빛 줄기가 지나간다.
 * 여러 개를 한 화면에 둘 땐 Skeleton.Group 으로 감싸야 빛이 한 줄기로 이어진다.
 *
 * @param {number|string} [width] 기본 '100%'
 * @param {number} [height] 기본 16
 * @param {number} [radius] 기본 radius.XS. circle 이면 무시
 * @param {boolean} [circle] true 면 width 를 지름으로 쓰는 원
 */
const SkeletonBlock = memo(({
  width = '100%',
  height = 16,
  radius = radiusToken.XS,
  circle = false,
  style,
}) => {
  const groupProgress = useContext(ShimmerContext);

  const shapeStyle = circle
    ? { width, height: width, borderRadius: radiusToken[999] }
    : { width, height, borderRadius: radius };

  return groupProgress
    ? <ShimmerBox progress={groupProgress} style={[shapeStyle, style]} />
    : <OwnShimmerBox style={[shapeStyle, style]} />;
});

SkeletonBlock.displayName = 'Skeleton';

/**
 * 여러 줄 텍스트 자리. 마지막 줄만 짧게 끝난다.
 *
 * @param {number} [lines] 기본 3
 * @param {number} [lineHeight] 줄 하나의 높이. 기본 14
 */
const SkeletonText = memo(({ lines = 3, lineHeight = TEXT_LINE_HEIGHT, style }) => (
  <View style={[styles.text, style]}>
    {Array.from({ length: lines }, (_, index) => (
      <SkeletonBlock
        key={index}
        height={lineHeight}
        width={lines > 1 && index === lines - 1 ? TEXT_LAST_LINE_WIDTH : '100%'}
      />
    ))}
  </View>
));

SkeletonText.displayName = 'Skeleton.Text';

/**
 * 안에 든 Skeleton 들 위로 빛 한 줄기가 이어서 지나가게 묶는다. 레이아웃은 건드리지 않는 View 하나.
 * 스크린리더에는 '불러오는 중' 하나로 읽힌다.
 */
const SkeletonGroup = ({ children, style }) => {
  const progress = useShimmerProgress();

  return (
    <ShimmerContext.Provider value={progress}>
      <View
        style={style}
        accessible
        accessibilityLabel="불러오는 중"
        accessibilityState={{ busy: true }}
      >
        {children}
      </View>
    </ShimmerContext.Provider>
  );
};

export const Skeleton = Object.assign(SkeletonBlock, {
  Text: SkeletonText,
  Group: SkeletonGroup,
});

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
    backgroundColor: SKELETON_COLOR,
  },
  band: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: SHIMMER_BAND_WIDTH,
  },

  text: {
    gap: gap.M,
  },
});

export default Skeleton;
