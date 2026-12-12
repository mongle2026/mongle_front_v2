import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import Menu, {
  MENU_ENTERING,
  MENU_EXITING,
  MENU_TRANSFORM_ORIGIN,
} from '../../../../shared/components/action/menu/Menu';

/**
 * 피드 홈 카드의 케밥 메뉴 (내 피드: 수정 · 삭제 / 남의 피드: 신고 · 차단). 피드 상세 더보기 메뉴와 같은 항목이다.
 * 카드는 목록 안에서 잘리므로 화면 맨 위에 덮어 띄우고, 케밥 버튼 바로 아래 오른쪽에 붙인다.
 * 아래가 모자라면(하단 탭에 가리면) 버튼 위로 연다.
 * 열고 닫기 · 항목 동작은 useFeedCardMenu 가 맡고, 여기서는 그리기만 한다.
 *
 * @param {object} menu useFeedCardMenu 의 menu ({ isMine, anchor: 케밥 버튼의 화면 위치 })
 * @param {number} bottomInset 화면 아래에서 메뉴가 가리면 안 되는 높이 (하단 탭)
 */
const FeedCardMenuOverlay = ({
  menu,
  bottomInset = 0,
  onClose,
  onPressEdit,
  onPressDelete,
  deleteDisabled,
  onPressReport,
  onPressBlock,
}) => {
  const overlayRef = useRef(null);
  const [menuHeight, setMenuHeight] = useState(0);
  const [position, setPosition] = useState(null);

  const { anchor } = menu;

  // 메뉴 높이를 잰 뒤에 오버레이 기준 위치를 계산한다
  useEffect(() => {
    if (menuHeight <= 0) return;

    overlayRef.current?.measureInWindow((overlayX, overlayY, overlayWidth, overlayHeight) => {
      const anchorTop = anchor.y - overlayY;
      const anchorBottom = anchorTop + anchor.height;
      const fitsBelow = anchorBottom + menuHeight <= overlayHeight - bottomInset;

      setPosition({
        top: Math.max(0, fitsBelow ? anchorBottom : anchorTop - menuHeight),
        right: Math.max(0, overlayWidth - (anchor.x - overlayX + anchor.width)),
      });
    });
  }, [anchor, bottomInset, menuHeight]);

  const handleMenuLayout = event => {
    const nextHeight = event.nativeEvent.layout.height;
    setMenuHeight(currentHeight => (currentHeight === nextHeight ? currentHeight : nextHeight));
  };

  const isMeasured = position !== null;

  return (
    // 이 View 의 화면 위치를 재므로 collapsable={false} 를 유지한다 (Android 에서 View 가 합쳐지면 측정이 안 됨)
    <View ref={overlayRef} collapsable={false} style={styles.overlay}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onClose}
        accessibilityLabel="메뉴 닫기"
      />

      <View
        onLayout={handleMenuLayout}
        style={[
          styles.menu,
          isMeasured ? position : styles.measuring,
        ]}
      >
        {/* 위치를 잰 뒤에 다시 붙여서, 제자리에서 펼쳐지는 애니메이션이 보이게 한다 */}
        <Animated.View
          key={isMeasured ? 'measured' : 'measuring'}
          entering={isMeasured ? MENU_ENTERING : undefined}
          exiting={isMeasured ? MENU_EXITING : undefined}
          style={styles.menuMotion}
        >
          {menu.isMine ? (
            <Menu
              animated={false}
              onPressEdit={onPressEdit}
              onPressDelete={onPressDelete}
              deleteDisabled={deleteDisabled}
              deleteAccessibilityLabel="게시물 삭제"
            />
          ) : (
            <Menu
              animated={false}
              showReport
              showEdit={false}
              showDelete={false}
              onPressReport={onPressReport}
              onPressBlock={onPressBlock}
            />
          )}
        </Animated.View>
      </View>
    </View>
  );
};

export default FeedCardMenuOverlay;

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 100,
    elevation: 100,
  },

  menu: {
    position: 'absolute',
    zIndex: 1,
    elevation: 101,
  },

  // 위치를 재기 전에는 엉뚱한 곳에 잠깐 보이지 않도록 숨긴다
  measuring: {
    top: 0,
    right: 0,
    opacity: 0,
  },

  menuMotion: {
    transformOrigin: MENU_TRANSFORM_ORIGIN,
  },
});
