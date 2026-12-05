import React, { memo } from 'react';
import {
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Pressable } from 'react-native-gesture-handler';

import ProfileImg from '../atomic/ProfileImg';
import {
  Button,
  BUTTON_SIZE,
  BUTTON_VARIANT,
} from '../action/Button';
import { FONT } from '../../styles/fontType';
import Icon from '../icon/Icon';
import Skeleton from '../feedback/Skeleton';

import { colors } from '../../styles/color';
import { gap, padding, radius } from '../../styles/token';
import { typo } from '../../styles/typo';

export const LIST_ROW_TYPE = Object.freeze({
  RECIPIENT: 'recipient',
  MUSIC: 'music',
  // recipient 오른쪽에 버튼이 붙는다 (회전 없음)
  BUTTON: 'button',
});

const { RECIPIENT, MUSIC, BUTTON } = LIST_ROW_TYPE;

const DEFAULT_BUTTON_TEXT = '버튼';

// music 재생 버튼: 아이콘 14 + padding XS × 2 = 22 원형
const PLAY_ICON_SIZE = 14;

const ListRow = ({
  type = RECIPIENT,
  isPressed = false,

  imageUri,

  // recipient
  nickname,
  userId,
  isMe = false,

  // button
  buttonText = DEFAULT_BUTTON_TEXT,
  onPressButton,

  // music
  title,
  artist,
  // 있으면 오른쪽에 재생 버튼을 보인다. isPlaying 이면 일시정지 아이콘
  onPressPlay,
  isPlaying = false,

  onPress,

  style,
}) => {
  const isButton = type === BUTTON;
  // button 타입도 닉네임 · @아이디를 쓴다
  const isRecipient = type === RECIPIENT || isButton;

  const primaryText = isRecipient
    ? nickname
    : title;

  const secondaryText = isRecipient
    ? userId
      ? `@${String(userId).replace(/^@/, '')}`
      : ''
    : artist;

  return (
    <View style={[styles.container, style]}>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [
          styles.sectionButton,
          (pressed || isPressed) &&
          styles.sectionButtonPressed,
        ]}
      >
        <ProfileImg
          imageUri={imageUri}
          size="L"
        />

        <View style={styles.textContainer}>
          <Text
            numberOfLines={1}
            style={styles.primaryText}
          >
            {primaryText}
          </Text>

          <Text
            numberOfLines={1}
            style={styles.secondaryText}
          >
            {secondaryText}
          </Text>
        </View>

        {type === RECIPIENT && isMe && (
          // 표시용 배지라 탭은 바깥 행으로 넘깁니다
          <View
            pointerEvents="none"
            style={styles.meButton}
          >
            <Button
              variant={BUTTON_VARIANT.SOLID}
              size={BUTTON_SIZE.S}
            >
              나에게
            </Button>
          </View>
        )}

        {type === MUSIC && onPressPlay && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? '일시정지' : '미리 듣기'}
            onPress={onPressPlay}
            hitSlop={11}
            style={({ pressed }) => [
              styles.playButton,
              pressed && styles.playButtonPressed,
            ]}
          >
            <Icon
              name={isPlaying ? 'pause' : 'play'}
              variant="filled"
              size={PLAY_ICON_SIZE}
              color={colors.fgNeutralPrimary}
            />
          </Pressable>
        )}

        {isButton && (
          <Button
            variant={BUTTON_VARIANT.WEAK}
            size={BUTTON_SIZE.M}
            font={FONT.SUIT}
            onPress={onPressButton}
          >
            {buttonText}
          </Button>
        )}
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  playButton: {
    padding: padding.XS,
    borderRadius: radius[999],
    backgroundColor: colors.bgBase,
    flexShrink: 0,
  },

  playButtonPressed: {
    opacity: 0.6,
  },

  container: {
    width: '100%',
    paddingHorizontal: padding.XS,
    flexDirection: 'column',
    alignItems: 'flex-start',
  },

  sectionButton: {
    width: '100%',
    padding: padding.L,
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.M,

    borderRadius: radius.XL,
    backgroundColor: colors.fillSurface,
  },

  sectionButtonPressed: {
    backgroundColor: colors.fillSurfacePress,
  },

  textContainer: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: gap.XS,
  },

  primaryText: {
    ...typo.suitBodyMedium600,
    color: colors.fgNeutralPrimary,
  },

  secondaryText: {
    ...typo.suitCaptionMedium400,
    alignSelf: 'stretch',
    color: colors.fgNeutralTertiary,
  },

  meButton: {
    transform: [{ rotate: '-4deg' }],
  },
});

/**
 * 이 줄을 불러오는 동안 같은 자리에 두는 스켈레톤 (프로필 사진 + 이름 · 아이디). 바깥 XS, 안쪽 L 여백이 같다.
 * 여러 줄을 둘 땐 SkeletonList 나 Skeleton.Group 으로 감싼다.
 *
 * @param {boolean} [showButton] 오른쪽 버튼 자리
 */
const ListRowSkeleton = memo(({ showButton = false }) => (
  <View style={skeletonStyles.row}>
    <View style={skeletonStyles.inner}>
      <Skeleton width={40} height={40} radius={radius.S} />
      <View style={skeletonStyles.text}>
        <Skeleton width={88} height={15} />
        <Skeleton width={64} height={12} />
      </View>
      {showButton && <Skeleton width={64} height={28} radius={radius.S} />}
    </View>
  </View>
));

ListRowSkeleton.displayName = 'ListRow.Skeleton';

const skeletonStyles = StyleSheet.create({
  row: {
    width: '100%',
    paddingHorizontal: padding.XS,
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: padding.L,
    gap: gap.M,
  },
  text: {
    flex: 1,
    gap: gap.S,
  },
});

export default Object.assign(memo(ListRow), { Skeleton: ListRowSkeleton });
