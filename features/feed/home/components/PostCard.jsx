import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import Profile from '../../../../shared/components/content/profile/Profile';
import { USERNAME_TAG_VARIANT } from '../../../../shared/components/content/profile/UsernameTag';
import { BUTTON_SIZE, BUTTON_VARIANT, Button } from '../../../../shared/components/action/Button';
import ActionBar from '../../../../shared/components/content/ActionBar';

import MusicCard from '../../../../shared/components/content/MusicCard';
import { WriteImg, WRITE_IMG_EFFECT } from '../../../../shared/components/atomic/WriteImg';
import FontFallbackText from '../../../../shared/components/atomic/FontFallbackText';
import usePressAnimation from '../../../../shared/hooks/usePressAnimation';
import useArtworkColor from '../../../../shared/hooks/useArtworkColor';
import { colors } from '../../../../shared/styles/color';
import { typo } from '../../../../shared/styles/typo';
import { getImageKey } from '../../../../shared/utils/media';
import { formatRelativeDate } from '../../../../shared/utils/dateUtils';
import { gap, padding, radius } from '../../../../shared/styles/token';
import { FONT, getBodyFontStyle, normalizeFont } from '../../../../shared/styles/fontType';
import Skeleton from '../../../../shared/components/feedback/Skeleton';

// 앨범 커버 색이 뽑히면 기본 회색에서 이 시간 동안 스며들듯 바뀐다
const ARTWORK_COLOR_TIMING = { duration: 400 };

// '#rrggbb' 또는 '#rrggbbaa' 반투명 색을 아래 색 위에 겹쳤을 때 실제로 보이는 불투명 색
const flattenColor = (topHex, bottomHex) => {
  const parse = hex => {
    const value = hex.replace('#', '');
    return [0, 2, 4, 6].map(i => (i < value.length ? parseInt(value.slice(i, i + 2), 16) : 255));
  };
  const [tr, tg, tb, ta] = parse(topHex);
  const [br, bg, bb] = parse(bottomHex);
  const alpha = ta / 255;
  const mix = (top, bottom) => Math.round(top * alpha + bottom * (1 - alpha));
  return `rgb(${mix(tr, br)}, ${mix(tg, bg)}, ${mix(tb, bb)})`;
};

// 반투명한 fillNeutralWeak 를 그대로 앨범색과 섞으면 중간에 진한 남색이 비쳐 어두워졌다 밝아진다(깜빡임).
// 흰 카드 위에서 보이는 색과 같은 불투명 회색에서 시작해, 밝기가 곧게 바뀌도록 한다
const MUSIC_CARD_BASE_COLOR = flattenColor(colors.fillNeutralWeak, colors.bgSurface);

const TEXT_LINES_WITH_IMAGES = 8;
const TEXT_LINES_WITHOUT_IMAGES = 13;

const PostCard = ({
  profileProps,
  musicProps,
  actionProps,
  onPress,
  content,
  imageSources = [],
  font = FONT.KYOBO,
  style,
}) => {
  const { animatedStyle, pressHandlers } = usePressAnimation({ onPress });

  // 앨범 커버에서 뽑은 색을 음악 카드 배경에 깐다. 뽑기 전 · 실패하면 기본 회색
  const artworkColor = useArtworkColor(musicProps?.imageSource?.uri);

  // 회색 → 뽑힌 색으로 천천히 넘어간다. 이미 뽑아 둔 색이면(다시 그릴 때) 처음부터 그 색으로 시작한다
  const artworkColorProgress = useSharedValue(artworkColor ? 1 : 0);
  const artworkTargetColor = useSharedValue(artworkColor ?? MUSIC_CARD_BASE_COLOR);

  useEffect(() => {
    if (!artworkColor) {
      artworkColorProgress.value = 0;
      return;
    }
    artworkTargetColor.value = artworkColor;
    artworkColorProgress.value = withTiming(1, ARTWORK_COLOR_TIMING);
  }, [artworkColor, artworkColorProgress, artworkTargetColor]);

  const musicBackgroundStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      artworkColorProgress.value,
      [0, 1],
      [MUSIC_CARD_BASE_COLOR, artworkTargetColor.value],
    ),
  }));

  const hasContent =
    typeof content === 'string' && content.trim().length > 0;

  const visibleImages = imageSources.filter(Boolean).slice(0, 2);
  const hasImages = visibleImages.length > 0;
  const hasTwoImages = visibleImages.length === 2;

  const normalizedFont = normalizeFont(font);

  const dateText = actionProps?.createdAt ? formatRelativeDate(actionProps.createdAt) : '';

  // 메뉴는 목록 밖에 띄우므로, 케밥 버튼의 화면 위치를 재는 함수를 함께 넘긴다
  const menuAnchorRef = useRef(null);
  const onPressMenu = profileProps?.onPressMenu;
  const handlePressMenu = useCallback(() => {
    onPressMenu?.(callback => {
      menuAnchorRef.current?.measureInWindow((x, y, width, height) => {
        callback({ x, y, width, height });
      });
    });
  }, [onPressMenu]);

  const contentFontStyle =
    getBodyFontStyle(normalizedFont);

  // 카드는 내용 높이에 맞춘다(hug). 본문은 최대 줄 수까지만 보여준다
  const textNumberOfLines = hasImages
    ? TEXT_LINES_WITH_IMAGES
    : TEXT_LINES_WITHOUT_IMAGES;

  // iOS는 numberOfLines의 마지막 줄이 빈 줄이거나 문단 끝에서 끝나면 말줄임표 대신
  // 아래 문단을 끌어오거나 '…' 없이 잘라버린다. 숨긴 Text로 전체 줄을 측정해서,
  // 뒤에 글이 더 남아 있으면 마지막 보이는 줄 끝에 항상 '…'을 붙이도록 직접 자른다.
  const [contentLines, setContentLines] = useState(null);

  const handleMeasureTextLayout = useCallback(event => {
    const nextLines = event.nativeEvent.lines.map(line => line.text);
    setContentLines(currentLines =>
      currentLines &&
      currentLines.length === nextLines.length &&
      currentLines.every((line, index) => line === nextLines[index])
        ? currentLines
        : nextLines,
    );
  }, []);

  const shouldMeasureContent = Platform.OS === 'ios' && hasContent;

  const hasHiddenLines =
    shouldMeasureContent &&
    contentLines !== null &&
    contentLines.length > textNumberOfLines;

  // 마지막 보이는 줄의 끝 공백/줄바꿈을 지우고 '…'을 붙인다. 빈 줄이면 그 자리에 '…'만 남는다.
  // '…'을 붙여 줄이 넘치면 numberOfLines + ellipsizeMode가 iOS 기본 말줄임으로 처리한다.
  const displayContent = hasHiddenLines
    ? `${contentLines.slice(0, textNumberOfLines - 1).join('')}${contentLines[textNumberOfLines - 1].trimEnd()}…`
    : content;

  return (
    <Animated.View
      style={[
        styles.card,
        style,
        animatedStyle,
      ]}
    >
      {/*
        프로필 · 케밥 · 재생 버튼은 gesture-handler Pressable이라 카드 Pressable과 터치를 공유하지 않습니다.
        카드 Pressable 밖에 형제로 두어 버튼 터치가 상세 이동으로 이어지지 않도록 합니다.
        MusicCard는 재생 버튼을 제외한 영역에 카드와 같은 press 핸들러를 연결합니다.
      */}
      <View style={styles.profileRow}>
        <View style={styles.profileArea}>
          <Profile
            imageUri={profileProps?.imageUri}
            username={profileProps?.username}
            font={normalizedFont}
            // 팔로우한 사람이면 아이디 태그는 Solid
            variant={profileProps?.isFollowing ? USERNAME_TAG_VARIANT.SOLID : USERNAME_TAG_VARIANT.GHOST}
            onPress={profileProps?.onPressProfile}
          />
        </View>

        <View style={styles.profileActions}>
          {dateText ? (
            <Text numberOfLines={1} style={styles.date}>
              {dateText}
            </Text>
          ) : null}

          {/* 위치를 재는 View 라 collapsable={false} 를 유지한다 (Android 에서 View 가 합쳐지면 측정이 안 됨) */}
          <View ref={menuAnchorRef} collapsable={false}>
            <Button
              variant={BUTTON_VARIANT.PLAIN_WEAK}
              size={BUTTON_SIZE.S}
              icon={{ name: 'kebab', variant: 'filled' }}
              onPress={handlePressMenu}
              accessibilityLabel="피드 메뉴"
            />
          </View>
        </View>
      </View>

      <Pressable
        {...pressHandlers}
        style={styles.pressArea}
      >
        <View style={styles.contentArea}>
          {hasContent && (
            <View style={styles.textContainer}>
              <View style={styles.textViewport}>
                {shouldMeasureContent && (
                  <FontFallbackText
                    aria-hidden
                    pointerEvents="none"
                    onTextLayout={handleMeasureTextLayout}
                    style={[
                      styles.contentText,
                      contentFontStyle,
                      styles.measureText,
                    ]}
                  >
                    {content}
                  </FontFallbackText>
                )}
                <FontFallbackText
                  numberOfLines={textNumberOfLines}
                  ellipsizeMode="tail"
                  style={[
                    styles.contentText,
                    contentFontStyle,
                  ]}
                >
                  {displayContent}
                </FontFallbackText>
              </View>
            </View>
          )}

          {hasImages && (
            <View style={styles.imageContainer}>
              {visibleImages.map((imageSource, index) => (
                <WriteImg
                  key={getImageKey(imageSource, index)}
                  imageSource={imageSource}
                  effect={WRITE_IMG_EFFECT.FILM}
                  style={
                    hasTwoImages
                      ? styles.doubleImage
                      : styles.singleImage
                  }
                />
              ))}
            </View>
          )}
        </View>
      </Pressable>

      <Animated.View style={[styles.musicCard, musicBackgroundStyle]}>
        <MusicCard
          {...musicProps}
          font={normalizedFont}
          inset={false}
          style={styles.musicCardContent}
          {...pressHandlers}
        />
      </Animated.View>

      <ActionBar
        {...actionProps}
        showDate={false}
        style={styles.actionBar}
        font={normalizedFont}
      />
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    width: '100%',
    minWidth: '100%',
    maxWidth: '100%',
    alignSelf: 'stretch',
    flexShrink: 0,

    flexDirection: 'column',
    alignItems: 'stretch',

    // 카드 여백은 카드가 갖는다: 위아래 XXL(위 카드 · 디바이더와 떨어져 보이게), 좌우 L.
    // 줄(프로필 · 본문 · 이미지 · 음악 · 버튼) 사이는 모두 M
    paddingVertical: padding.XXL,
    paddingHorizontal: padding.L,
    gap: gap.M,

    borderRadius: radius.M,
    overflow: 'hidden',

    backgroundColor: colors.bgSurface,
  },

  // 프로필 줄: 왼쪽 프로필, 오른쪽 작성 시간 + 케밥 버튼. 둘 다 줄 아래쪽에 맞춘다
  profileRow: {
    width: '100%',
    alignSelf: 'stretch',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },

  profileArea: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },

  profileActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.M,
    flexShrink: 0,
  },

  date: {
    ...typo.suitCaptionMedium600,
    flexShrink: 1,
    color: colors.fgNeutralQuaternary,
  },

  // 날짜는 프로필 줄에 있으므로 버튼만 오른쪽에 붙인다. 여백은 카드가 갖는다.
  // ActionBar 기본 여백을 하나씩 덮어쓴다 (RN 은 padding 묶음보다 개별 값을 먼저 쓴다)
  actionBar: {
    paddingVertical: 0,
    paddingLeft: 0,
    paddingRight: 0,
    backgroundColor: 'transparent',
  },

  // 본문 아래 음악 카드를 색 면으로 감싸 본문 · 버튼 줄과 구분한다
  musicCard: {
    width: 'auto',
    alignSelf: 'stretch',
    borderRadius: radius.M,
    overflow: 'hidden',
  },

  // 배경은 바깥(musicCard)이 그리므로 투명하게 둔다.
  // inset 을 끄고 사방 여백을 L 로 직접 준다. MusicCard 의 inset=false 가 paddingRight: 0 을 주는데,
  // RN 은 padding 묶음보다 개별 값을 먼저 쓰므로 하나씩 적는다
  musicCardContent: {
    paddingVertical: padding.L,
    paddingLeft: padding.L,
    paddingRight: padding.L,
    backgroundColor: 'transparent',
  },

  pressArea: {
    width: '100%',
    minWidth: 0,
    maxWidth: '100%',
    alignSelf: 'stretch',
  },

  // 본문 · 이미지 사이도 카드의 줄 간격(M)과 같게 둔다
  contentArea: {
    width: '100%',
    minWidth: 0,
    maxWidth: '100%',
    alignSelf: 'stretch',
    gap: gap.M,
  },

  textContainer: {
    width: '100%',
    minWidth: 0,
    maxWidth: '100%',
    alignSelf: 'stretch',

    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'stretch',
  },

  textViewport: {
    flex: 1,
    minWidth: 0,

    justifyContent: 'flex-start',
    alignItems: 'stretch',

    overflow: 'hidden',
  },

  contentText: {
    width: '100%',
    minWidth: 0,
    maxWidth: '100%',
    alignSelf: 'stretch',
    flexWrap: 'wrap',

    color: colors.fgNeutralPrimary,
    textAlign: 'left',
  },

  measureText: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    opacity: 0,
  },

  imageContainer: {
    width: '100%',
    minWidth: 0,
    maxWidth: '100%',
    alignSelf: 'stretch',

    flexDirection: 'row',
    alignItems: 'flex-start',

    gap: gap.M,
  },

  singleImage: {
    width: '50%',
  },

  doubleImage: {
    width: 0,
    flex: 1,
  },
});

const SKELETON_COVER_SIZE = 72;

/**
 * 이 카드를 불러오는 동안 같은 자리에 두는 스켈레톤. 프로필 줄 · 본문 · 음악 줄을 같은 순서로 둔다 (케밥 · 아래 버튼 줄은 그리지 않는다).
 * 빛이 지나가는 박자는 바깥 Skeleton.Group 이 맞춘다.
 *
 * @param {number} height 카드 높이 (useFeedListLayout 의 skeletonHeight)
 */
const PostCardSkeleton = memo(({ height }) => (
  <View style={[skeletonStyles.card, { height }]}>
    <View style={skeletonStyles.profile}>
      <Skeleton width={32} height={32} radius={radius.S} />
      <Skeleton width={80} height={24} />
    </View>

    <View style={skeletonStyles.body}>
      <Skeleton.Text lines={3} lineHeight={16} />
    </View>

    <View style={skeletonStyles.music}>
      <Skeleton width={SKELETON_COVER_SIZE} height={SKELETON_COVER_SIZE} />
      <View style={skeletonStyles.musicText}>
        <Skeleton width="80%" height={16} />
        <Skeleton width="40%" height={14} />
      </View>
    </View>
  </View>
));

PostCardSkeleton.displayName = 'PostCard.Skeleton';

const skeletonStyles = StyleSheet.create({
  // 실제 카드와 같은 여백 · 줄 간격
  card: {
    width: '100%',
    paddingVertical: padding.XXL,
    paddingHorizontal: padding.L,
    gap: gap.M,
    borderRadius: radius.M,
    overflow: 'hidden',
    backgroundColor: colors.bgSurface,
  },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.M,
  },
  music: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.M,
    paddingVertical: padding.L,
    paddingHorizontal: padding.L,
  },
  musicText: {
    flex: 1,
    gap: gap.M,
  },
  body: {
    flex: 1,
  },
});

export default Object.assign(memo(PostCard), { Skeleton: PostCardSkeleton });