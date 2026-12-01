import React, { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, {
  Defs,
  FeComposite,
  FeFlood,
  FeGaussianBlur,
  FeMerge,
  FeMergeNode,
  FeOffset,
  Filter,
  Path,
} from 'react-native-svg';

import Item from './Item';
import { WRITE_BUTTON_SIZE, WRITE_BUTTON_TOP, WriteButton, useWriteMenu } from './WriteMenu';
import {
  setBottomNavigationHeight,
  setBottomNavigationWindowTop,
} from './bottomNavigationMetrics';

import { colors } from '../../../styles/color';
import { padding } from '../../../styles/token';
import { MAIN_TAB_ROUTES } from './routeNames';

export { useBottomNavigationHeight, useBottomNavigationWindowTop } from './bottomNavigationMetrics';

/*
 * 배경: 탭 윗변 가운데가 글쓰기 버튼을 감싸며 위로 볼록하다 (Figma background vector).
 * 평평한 윗변은 탭 윗변보다 3 위, 볼록한 꼭대기는 22 위. 그림자는 Y -4 · Blur 15 · #000 5%
 */
const FLAT_TOP = 3;
const BUMP_TOP = 22;
// 위로 번지는 그림자가 잘리지 않게 SVG 를 이만큼 더 위에서 시작한다
const SHADOW_ROOM = 19;
const SVG_TOP = -(BUMP_TOP + SHADOW_ROOM);

// 볼록한 부분이 위로 튀어나오는 높이. 화면 목록이 이만큼 가려진다
export const BOTTOM_NAVIGATION_OVERFLOW = BUMP_TOP;

const buildBackgroundPath = (width, height) => {
  const cx = width / 2;
  const peak = SHADOW_ROOM;
  const flat = SHADOW_ROOM + BUMP_TOP - FLAT_TOP;
  const bottom = height - SVG_TOP;

  return [
    `M${cx} ${peak}`,
    `C${cx + 9.529} ${peak} ${cx + 18.522} ${peak + 4.936} ${cx + 23.592} ${peak + 12.391}`,
    `C${cx + 26.057} ${peak + 16.015} ${cx + 29.783} ${flat} ${cx + 34.166} ${flat}`,
    `H${width}V${bottom}H0V${flat}`,
    `H${cx - 34.166}`,
    `C${cx - 29.783} ${flat} ${cx - 26.057} ${peak + 16.015} ${cx - 23.592} ${peak + 12.391}`,
    `C${cx - 18.522} ${peak + 4.936} ${cx - 9.529} ${peak} ${cx} ${peak}Z`,
  ].join('');
};

const NavigationBackground = ({ width, height }) => {
  if (!width || !height) return null;

  const svgHeight = height - SVG_TOP;

  return (
    <Svg
      pointerEvents="none"
      width={width}
      height={svgHeight}
      style={styles.background}
    >
      <Defs>
        <Filter id="navShadow" x="0" y="0" width={width} height={svgHeight} filterUnits="userSpaceOnUse">
          <FeGaussianBlur in="SourceAlpha" stdDeviation="7.5" />
          <FeOffset dy="-4" result="offsetBlur" />
          <FeFlood floodColor="#000000" floodOpacity="0.05" />
          <FeComposite in2="offsetBlur" operator="in" result="shadow" />
          <FeMerge>
            <FeMergeNode in="shadow" />
            <FeMergeNode in="SourceGraphic" />
          </FeMerge>
        </Filter>
      </Defs>

      <Path
        d={buildBackgroundPath(width, height)}
        fill={colors.bgSurface}
        filter="url(#navShadow)"
      />
    </Svg>
  );
};

const TAB_CONFIG = {
  [MAIN_TAB_ROUTES.FEED]: {
    label: '피드',
    icon: { name: 'feed', variant: 'filled' },
  },
  [MAIN_TAB_ROUTES.LETTER]: {
    label: '편지함',
    icon: { name: 'letter', variant: 'filled' },
  },
  [MAIN_TAB_ROUTES.ARCHIVE]: {
    label: '보관함',
    icon: { name: 'archive', variant: 'filled' },
  },
  [MAIN_TAB_ROUTES.PROFILE]: {
    label: '프로필',
    icon: { name: 'profile', variant: 'filled' },
  },
};

const BottomNavigation = ({
  state,
  descriptors,
  navigation,
  // Figma WriteButton. 가운데 글쓰기 버튼을 보일지
  showWriteButton = true,
}) => {
  const insets = useSafeAreaInsets();

  const containerRef = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  const openWriteMenu = useWriteMenu({ navigation });

  const additionalBottomPadding = Math.max(
    insets.bottom - padding.XXL,
    0,
  );

  const handleLayout = useCallback(event => {
    const { width, height } = event.nativeEvent.layout;

    setSize(current => (
      current.width === width && current.height === height ? current : { width, height }
    ));
    setBottomNavigationHeight(height);

    containerRef.current?.measureInWindow((x, y) => {
      if (typeof y !== 'number') return;

      setBottomNavigationWindowTop(y);
    });
  }, []);

  return (
    <View
      ref={containerRef}
      accessibilityRole="tablist"
      onLayout={handleLayout}
      style={[
        styles.container,
        {
          paddingBottom: additionalBottomPadding,
        },
      ]}
    >
      <NavigationBackground width={size.width} height={size.height} />

      {state.routes.map((route, index) => {
        const tabConfig = TAB_CONFIG[route.name];

        if (!tabConfig) {
          return null;
        }

        const { label, icon } = tabConfig;
        const options = descriptors[route.key]?.options ?? {};
        const isActive = state.index === index;

        const handlePress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });

          if (
            !isActive &&
            !event.defaultPrevented
          ) {
            navigation.navigate(
              route.name,
              route.params,
            );
          }
        };

        const handleLongPress = () => {
          navigation.emit({
            type: 'tabLongPress',
            target: route.key,
          });
        };

        return (
          <React.Fragment key={route.key}>
          {/* 2번째와 3번째 탭 사이를 글쓰기 버튼 자리로 비운다 */}
          {index === CENTER_GAP_INDEX && <View style={styles.centerGap} />}
          <Item
            label={label}
            icon={icon}
            isActive={isActive}
            onPress={handlePress}
            onLongPress={handleLongPress}
            accessibilityLabel={
              options.tabBarAccessibilityLabel ??
              label
            }
            testID={options.tabBarButtonTestID}
            style={styles.item}
          />
          </React.Fragment>
        );
      })}

      {showWriteButton && (
        <View pointerEvents="box-none" style={styles.writeButton}>
          <WriteButton onPress={openWriteMenu} />
        </View>
      )}
    </View>
  );
};

// 이 순서의 탭 앞에 글쓰기 버튼 자리를 둔다 (피드 · 편지함 | 버튼 | 보관함 · 프로필)
const CENTER_GAP_INDEX = 2;

const styles = StyleSheet.create({
  // 배경은 NavigationBackground 가 그린다. 볼록한 부분 · 버튼이 위로 넘치므로 자르지 않는다
  container: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'visible',
  },

  background: {
    position: 'absolute',
    top: SVG_TOP,
    left: 0,
  },

  item: {
    flex: 1,
  },

  // Figma spacer 52
  centerGap: {
    width: WRITE_BUTTON_SIZE,
  },

  writeButton: {
    position: 'absolute',
    top: WRITE_BUTTON_TOP,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
});

export default BottomNavigation;