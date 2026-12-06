import React, { memo } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Pressable } from 'react-native-gesture-handler';

import { Button, BUTTON_SIZE, BUTTON_VARIANT } from '../../action/Button';


import { colors } from '../../../styles/color';
import { gap, padding } from '../../../styles/token';
import { typo } from '../../../styles/typo';
import Icon from '../../icon/Icon';

// Figma 컴포넌트: navigation/TopSubNavigation (type icon / text)
// 아이콘 버튼은 모두 Button Plain · Icon L(44), 아이콘 색 fgNeutralPrimary
const TopSubNavigation = ({
  type = 'icon',

  headerText = '',
  nextText = '다음',

  leftIcon = 'x',
  leftAccessibilityLabel = '닫기',

  onPressClose,
  onPressNext,
  onPressShare,
  onPressMore,
  // type = text. showChevron일 때 제목(텍스트 + chevron)을 누르면 호출
  onPressHeader,

  // type = text. false면 오른쪽 버튼을 숨긴다
  showNext = true,

  // type = text. true면 오른쪽 버튼 자리에 스피너를 보여주고 누를 수 없다
  isNextLoading = false,

  // type = text. 제목 옆 chevron 아이콘 (기본 숨김)
  showChevron = false,

  // type = icon
  showShare = true,
  showMore = true,

  style,
  textStyle,
  nextTextStyle,
}) => {
  const isText = type === 'text';

  return (
    <View
      style={[
        styles.container,
        isText ? styles.containerText : styles.containerIcon,
        style,
      ]}
    >
      {isText ? (
        <View style={styles.textContent}>
          <Button
            variant={BUTTON_VARIANT.PLAIN}
            icon={leftIcon}
            size={BUTTON_SIZE.L}
            onPress={onPressClose}
            accessibilityLabel={leftAccessibilityLabel}
          />

          {/* chevron이 보일 때만 제목 영역 전체(텍스트 + 아이콘)를 누를 수 있다 */}
          <Pressable
            onPress={onPressHeader}
            disabled={!showChevron}
            accessibilityRole={showChevron ? 'button' : 'header'}
            style={({ pressed }) => [
              styles.headerTextContainer,
              showChevron && pressed && styles.pressed,
            ]}
          >
            <Text
              style={[styles.headerText, textStyle]}
            >
              {headerText}
            </Text>

            {showChevron && (
              <Icon
                name="caret_down"
                size={12}
                color={colors.fgNeutralPrimary}
              />
            )}
          </Pressable>

          {showNext ? (
            // 로딩 중에도 버튼 자리를 그대로 두어 제목 위치가 흔들리지 않게 한다
            <View style={styles.nextContainer}>
              <View
                style={isNextLoading && styles.hidden}
                pointerEvents={isNextLoading ? 'none' : 'auto'}
              >
                <Button
                  variant={BUTTON_VARIANT.PLAIN_WEAK}
                  size={BUTTON_SIZE.L}
                  onPress={onPressNext}
                  textStyle={nextTextStyle}
                >
                  {nextText}
                </Button>
              </View>

              {isNextLoading && (
                <View style={styles.nextLoading}>
                  <ActivityIndicator color={colors.fgNeutralPrimary} />
                </View>
              )}
            </View>
          ) : (
            // 제목이 가운데에 오도록 왼쪽 아이콘과 같은 크기의 빈 자리를 둔다
            <View
              style={styles.hidden}
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <Button variant={BUTTON_VARIANT.PLAIN} icon={leftIcon} size={BUTTON_SIZE.L} />
            </View>
          )}
        </View>
      ) : (
        <>
          <Button
            variant={BUTTON_VARIANT.PLAIN}
            icon={leftIcon}
            size={BUTTON_SIZE.L}
            onPress={onPressClose}
            accessibilityLabel={leftAccessibilityLabel}
          />

          <View style={styles.tail}>
            {showShare && (
              <Button
                variant={BUTTON_VARIANT.PLAIN}
                icon="share"
                size={BUTTON_SIZE.L}
                onPress={onPressShare}
                accessibilityLabel="공유하기"
              />
            )}

            {showMore && (
              <Button
                variant={BUTTON_VARIANT.PLAIN}
                icon={{ name: 'kebab', variant: 'filled' }}
                size={BUTTON_SIZE.L}
                onPress={onPressMore}
                accessibilityLabel="더보기"
              />
            )}
          </View>
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',

    // 버튼이 L(44)이라 상하 패딩 없이 전체 높이 44
    paddingHorizontal: padding.L,

    flexDirection: 'row',

    backgroundColor: colors.bgSurface,
  },

  // type = icon
  containerIcon: {
    alignItems: 'center',
  },

  tail: {
    flex: 1,

    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },

  // type = text
  containerText: {
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },

  textContent: {
    flex: 1,
    alignSelf: 'stretch',

    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  hidden: {
    opacity: 0,
  },

  // Figma: tail 안에서 세로 가운데 정렬
  nextContainer: {
    alignSelf: 'center',
  },

  nextLoading: {
    ...StyleSheet.absoluteFill,

    justifyContent: 'center',
    alignItems: 'center',
  },

  headerTextContainer: {
    paddingVertical: padding.S,

    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.S,
  },

  pressed: {
    opacity: 0.6,
  },

  headerText: {
    ...typo.suitBodyLarge600,

    color: colors.fgNeutralPrimary,
    textAlign: 'center',
  },
});

export default memo(TopSubNavigation);