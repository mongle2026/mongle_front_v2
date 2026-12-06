import { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Canvas, Group, LinearGradient, Rect, Skia, vec } from '@shopify/react-native-skia';
import Animated, {
  cancelAnimation,
  Easing,
  FadeOut,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { colors } from '../../styles/color';
import { gap, radius as radiusToken } from '../../styles/token';

// 로딩이 이 시간보다 짧으면 스켈레톤을 보여주지 않는다
const SHOW_DELAY = 1000;
// 스켈레톤이 나타나고 사라지는 시간
const FADE_DURATION = 150;

// 빛 한 줄기가 그룹 왼쪽 밖에서 오른쪽 밖까지 지나가는 시간
const SHIMMER_DURATION = 1400;
// 빛 줄기의 너비
const SHIMMER_BAND_WIDTH = 160;
// 빛이 그룹 밖에서 쉬었다 들어오도록 양옆으로 더 가는 거리
const SHIMMER_REST_DISTANCE = 120;

const SKELETON_COLOR = colors.fillNeutralWeak;
const SHIMMER_COLORS = ['rgba(255,255,255,0)', 'rgba(255,255,255,0.65)', 'rgba(255,255,255,0)'];

// 텍스트 한 줄 자리의 높이와 마지막 줄 길이
const TEXT_LINE_HEIGHT = 14;
const TEXT_LAST_LINE_WIDTH = '60%';

// 블록은 자기 자리(그룹 기준 위치 · 크기 · 라운딩)를 그룹에 알리고,
// 그룹은 블록 모양으로 자른 캔버스 하나에 빛 한 줄기를 그린다
const SkeletonGroupContext = createContext(null);

let nextBlockId = 0;

/**
 * 데이터를 받기 전 자리를 잡아 두는 회색 블록. 빛은 감싼 Skeleton.Group 이 그린다.
 * 그룹 밖에 혼자 두면 자기만 감싸는 그룹을 만든다.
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
  const group = useContext(SkeletonGroupContext);

  const shapeStyle = circle
    ? { width, height: width, borderRadius: radiusToken[999] }
    : { width, height, borderRadius: radius };

  if (!group) {
    return (
      <SkeletonGroup style={[shapeStyle, style]}>
        <RegisteredBlock shapeStyle={styles.fill} radius={circle ? null : radius} />
      </SkeletonGroup>
    );
  }

  return <RegisteredBlock shapeStyle={[shapeStyle, style]} radius={circle ? null : radius} />;
});

SkeletonBlock.displayName = 'Skeleton';

// 그룹에 자리를 알리는 회색 블록. radius 가 null 이면 원
const RegisteredBlock = ({ shapeStyle, radius }) => {
  const group = useContext(SkeletonGroupContext);
  const blockRef = useRef(null);
  const idRef = useRef(null);
  if (idRef.current === null) {
    nextBlockId += 1;
    idRef.current = nextBlockId;
  }

  const measure = useCallback(() => {
    const groupNode = group?.groupRef.current;
    if (!groupNode || !blockRef.current) return;
    // 그룹과 블록의 화면 위치 차이로 그룹 안 위치를 구한다
    groupNode.measureInWindow((groupX, groupY) => {
      blockRef.current?.measureInWindow((x, y, w, h) => {
        if (!w || !h) return;
        group.setBlock(idRef.current, {
          x: x - groupX,
          y: y - groupY,
          width: w,
          height: h,
          radius: radius ?? Math.min(w, h) / 2,
        });
      });
    });
  }, [group, radius]);

  useEffect(() => {
    group?.registerMeasure(idRef.current, measure);
    const id = idRef.current;
    return () => group?.removeBlock(id);
  }, [group, measure]);

  return <View ref={blockRef} collapsable={false} onLayout={measure} style={[styles.base, shapeStyle]} />;
};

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
 * 안에 든 Skeleton 들을 묶어 빛 한 줄기가 이어서 지나가게 한다.
 * 로딩이 1초를 넘을 때만 나타나고(150ms 페이드), 내용으로 바뀌며 사라질 때도 150ms 페이드.
 * 스크린리더에는 '불러오는 중' 하나로 읽힌다.
 */
const SkeletonGroup = ({ children, style }) => {
  // 블록 위치를 재는 기준점. 캔버스와 같은 자리(absoluteFill)에 둔다
  const groupRef = useRef(null);
  const measuresRef = useRef(new Map());
  const [blocks, setBlocks] = useState({});
  const [size, setSize] = useState({ width: 0, height: 0 });

  const opacity = useSharedValue(0);
  const progress = useSharedValue(0);

  useEffect(() => {
    opacity.value = withDelay(SHOW_DELAY, withTiming(1, { duration: FADE_DURATION }));
    progress.value = withDelay(
      SHOW_DELAY,
      withRepeat(
        withTiming(1, { duration: SHIMMER_DURATION, easing: Easing.inOut(Easing.ease) }),
        -1,
        false,
      ),
    );

    return () => {
      cancelAnimation(opacity);
      cancelAnimation(progress);
    };
  }, [opacity, progress]);

  const value = useMemo(() => ({
    groupRef,
    registerMeasure: (id, measure) => measuresRef.current.set(id, measure),
    setBlock: (id, rect) => setBlocks(prev => {
      const old = prev[id];
      if (old && old.x === rect.x && old.y === rect.y && old.width === rect.width && old.height === rect.height) {
        return prev;
      }
      return { ...prev, [id]: rect };
    }),
    removeBlock: id => {
      measuresRef.current.delete(id);
      setBlocks(prev => {
        if (!(id in prev)) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
    },
  }), []);

  // 그룹 크기가 바뀌면 블록 자리도 다시 잰다 (중간 View 가 움직여도 블록의 onLayout 은 안 불릴 수 있다)
  const handleLayout = useCallback(event => {
    const { width, height } = event.nativeEvent.layout;
    setSize(prev => (prev.width === width && prev.height === height ? prev : { width, height }));
    measuresRef.current.forEach(measure => measure());
  }, []);

  // 블록 모양 전체로 자를 경로
  const clipPath = useMemo(() => {
    const path = Skia.Path.Make();
    Object.values(blocks).forEach(({ x, y, width, height, radius }) => {
      path.addRRect(Skia.RRectXY(Skia.XYWHRect(x, y, width, height), radius, radius));
    });
    return path;
  }, [blocks]);

  const travel = size.width + (SHIMMER_BAND_WIDTH + SHIMMER_REST_DISTANCE) * 2;
  const bandX = useDerivedValue(
    () => -SHIMMER_BAND_WIDTH - SHIMMER_REST_DISTANCE + progress.value * travel,
  );
  const gradientStart = useDerivedValue(() => vec(bandX.value, 0));
  const gradientEnd = useDerivedValue(() => vec(bandX.value + SHIMMER_BAND_WIDTH, 0));

  return (
    <SkeletonGroupContext.Provider value={value}>
      <Animated.View
        onLayout={handleLayout}
        exiting={FadeOut.duration(FADE_DURATION)}
        style={[style, { opacity }]}
        accessible
        accessibilityLabel="불러오는 중"
        accessibilityState={{ busy: true }}
      >
        {/* 내용 없는 View 는 RN 이 합쳐 없앨 수 있어서(flattening) collapsable 로 남긴다 */}
        <View ref={groupRef} collapsable={false} style={StyleSheet.absoluteFill} pointerEvents="none" />
        {children}
        {size.width > 0 && (
          <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
            <Group clip={clipPath}>
              <Rect x={0} y={0} width={size.width} height={size.height}>
                <LinearGradient start={gradientStart} end={gradientEnd} colors={SHIMMER_COLORS} />
              </Rect>
            </Group>
          </Canvas>
        )}
      </Animated.View>
    </SkeletonGroupContext.Provider>
  );
};

export const Skeleton = Object.assign(SkeletonBlock, {
  Text: SkeletonText,
  Group: SkeletonGroup,
});

const styles = StyleSheet.create({
  base: {
    backgroundColor: SKELETON_COLOR,
  },
  fill: {
    width: '100%',
    height: '100%',
  },

  text: {
    gap: gap.M,
  },
});

export default Skeleton;
