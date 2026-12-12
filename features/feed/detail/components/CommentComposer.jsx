import React, { memo, useCallback, useEffect, useRef, useState, } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View, } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  LayoutAnimationConfig,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import Icon from '../../../../shared/components/icon/Icon';
import CommentSendButton from './CommentSendButton';
import { COMMENT_VISIBILITY } from '../hooks/useFeedComments';

import { colors, shadow } from '../../../../shared/styles/color';
import {
  padding,
  radius,
} from '../../../../shared/styles/token';
import { typo } from '../../../../shared/styles/typo';

const MAX_COMMENT_LENGTH = 400;

const INPUT_LINE_HEIGHT = 25.5;
const INPUT_MIN_HEIGHT = INPUT_LINE_HEIGHT;
const INPUT_MAX_HEIGHT = INPUT_LINE_HEIGHT * 4;

const LOCK_ICON_SIZE = 16;

// Figma: detail/CommentComposer 아래쪽 32px 띠 gradient (화면 가로 전체, bgSurface @ 80%)
const BOTTOM_FADE_HEIGHT = 32;

/*
 * 기본 카드(안내 문구 한 줄) ↔ 입력 카드(받는 사람 줄 + 입력창) 전환.
 * 카드 높이는 내용 높이를 재서 직접 움직인다. 내용은 카드 아래(입력 줄)에 붙어 있어서
 * 카드가 위로 자라며 받는 사람 줄이 위에서 드러난다.
 * - 열고 닫을 때: 키보드가 올라오는 시간과 비슷하게 맞춘다
 * - 입력이 줄바꿈될 때: 입력창이 바로 커지므로 카드도 짧게 따라간다
 */
const CARD_TOGGLE_TIMING = { duration: 250, easing: Easing.out(Easing.cubic) };
const CARD_GROW_TIMING = { duration: 120, easing: Easing.out(Easing.quad) };
// 내용은 위치를 움직이지 않고 한 번에 바꿔 끼운다 (시간차 · 미끄러짐이 겹치면 통통 튀어 보인다)
const CONTENT_ENTERING = FadeIn.duration(160);
const CONTENT_EXITING = FadeOut.duration(100);

const getTargetDescription = ({ isReply, isPrivate }) => {
  const kind = isReply ? '답글' : '댓글';

  return isPrivate ? `님에게 비밀 ${kind} 작성` : `님에게 ${kind} 작성`;
};

/**
 * 피드 상세 아래에 떠 있는 댓글 입력 카드.
 * Figma 컴포넌트: detail/CommentComposer (State: Default / Focused × Input × Secret)
 *
 * 입력 중인 글과 고른 공개 범위는 이 컴포넌트가 들고 있다.
 * 글자를 칠 때마다 FeedDetailScreen 전체가 다시 그려지지 않게 하기 위해서다.
 *
 * 자물쇠로 공개 범위를 고른다. 열림 = 일반 댓글(기본), 잠김 = 비밀 댓글(글 작성자와 나만 봄).
 * 답글은 원댓글의 범위를 따르므로 자물쇠를 바꿀 수 없다.
 *
 * @param {(content: string, visibility: 'PRIVATE' | 'PUBLIC') => Promise<boolean>} onSubmit 전송 성공이면 true
 * @param {'PRIVATE' | 'PUBLIC'} [replyVisibility] 답글이면 원댓글의 공개 범위
 * @param {number} [bottomInset] 카드 아래에 더 둘 여백 (홈 인디케이터). 아래 띠도 이만큼 늘어난다
 */
const CommentComposer = ({
  onSubmit,
  onClose,

  targetUsername,
  isReply = false,
  replyVisibility,

  focusRequestKey = 0,

  bottomInset = 0,

  disabled = false,
  style,
}) => {
  const [value, setValue] = useState('');

  // 새 댓글의 공개 범위. 비밀 댓글(글 작성자와 나만 봄)로 시작하고, 고른 값은 화면에 있는 동안 유지한다
  const [visibility, setVisibility] = useState(COMMENT_VISIBILITY.PRIVATE);

  const toggleVisibility = useCallback(() => {
    setVisibility(previous =>
      previous === COMMENT_VISIBILITY.PRIVATE
        ? COMMENT_VISIBILITY.PUBLIC
        : COMMENT_VISIBILITY.PRIVATE,
    );
  }, []);

  const inputRef = useRef(null);

  // 답글 버튼으로 강제 재포커스할지
  const forceRefocusRef = useRef(false);

  // 강제 재포커스 과정의 blur에서는
  // 입력 카드를 기본 상태로 닫지 않음
  const ignoreNextBlurRef = useRef(false);

  const [isEditing, setIsEditing] = useState(false);
  const [inputHeight, setInputHeight] =
    useState(INPUT_MIN_HEIGHT);

  const textLength = value.length;
  const isOverLimit =
    textLength > MAX_COMMENT_LENGTH;

  const hasText =
    value.trim().length > 0;

  const isSubmitDisabled =
    disabled ||
    !hasText ||
    isOverLimit;

  // 답글은 원댓글의 범위를 그대로 보여주기만 한다
  const effectiveVisibility =
    isReply
      ? replyVisibility ?? COMMENT_VISIBILITY.PRIVATE
      : visibility;
  const isPrivate =
    effectiveVisibility === COMMENT_VISIBILITY.PRIVATE;
  const canToggleVisibility = !isReply;

  // 카드 높이 (-1 = 아직 재지 않음 → 내용 높이 그대로)
  const cardHeight = useSharedValue(-1);
  const measuredEditingRef = useRef(null);

  const handleCardContentLayout = useCallback(
    (event) => {
      const nextHeight = event.nativeEvent.layout.height;

      if (nextHeight <= 0) {
        return;
      }

      const isFirstMeasure = measuredEditingRef.current === null;
      const isToggle = !isFirstMeasure && measuredEditingRef.current !== isEditing;

      measuredEditingRef.current = isEditing;

      if (isFirstMeasure) {
        cardHeight.value = nextHeight;
        return;
      }

      cardHeight.value = withTiming(
        nextHeight,
        isToggle ? CARD_TOGGLE_TIMING : CARD_GROW_TIMING,
      );
    },
    [cardHeight, isEditing],
  );

  const cardAnimatedStyle = useAnimatedStyle(() =>
    cardHeight.value < 0 ? {} : { height: cardHeight.value },
  );

  const openEditor = useCallback(() => {
    setIsEditing(true);
  }, []);

  // 외부에서 "답글 달기"를 누른 경우
  useEffect(() => {
    if (focusRequestKey <= 0) {
      return;
    }

    forceRefocusRef.current = true;
    setIsEditing(true);
  }, [focusRequestKey]);

  // TextInput 렌더링 후 focus
  // 이미 focus 상태라면 한번 blur 후 다시 focus해서
  // 키보드를 확실하게 다시 올림
  useEffect(() => {
    if (!isEditing) {
      return;
    }

    let refocusFrame = null;

    const focusFrame =
      requestAnimationFrame(() => {
        const input =
          inputRef.current;

        if (!input) {
          return;
        }

        const shouldForceRefocus =
          forceRefocusRef.current;

        if (
          shouldForceRefocus &&
          input.isFocused?.()
        ) {
          ignoreNextBlurRef.current =
            true;

          input.blur();

          refocusFrame =
            requestAnimationFrame(() => {
              forceRefocusRef.current =
                false;

              inputRef.current?.focus();
            });

          return;
        }

        forceRefocusRef.current =
          false;

        input.focus();
      });

    return () => {
      cancelAnimationFrame(
        focusFrame,
      );

      if (refocusFrame !== null) {
        cancelAnimationFrame(
          refocusFrame,
        );
      }
    };
  }, [
    isEditing,
    focusRequestKey,
  ]);

  const handleBlur = useCallback(() => {
    // 답글 버튼을 눌러 강제로
    // blur → focus 하는 과정이라면
    // 입력 카드를 닫지 않음
    if (ignoreNextBlurRef.current) {
      ignoreNextBlurRef.current =
        false;

      return;
    }

    if (!value.trim()) {
      setIsEditing(false);
      setInputHeight(
        INPUT_MIN_HEIGHT,
      );

      onClose?.();
    }
  }, [onClose, value]);

  // 자물쇠를 누르는 동안 입력창이 잠깐 blur 되어도 카드가 닫히지 않게 한다
  const handleLockPressIn = useCallback(() => {
    ignoreNextBlurRef.current = true;
  }, []);

  const handleLockPress = useCallback(() => {
    toggleVisibility();

    requestAnimationFrame(() => {
      ignoreNextBlurRef.current = false;

      if (!inputRef.current?.isFocused?.()) {
        inputRef.current?.focus();
      }
    });
  }, [toggleVisibility]);

  const updateInputHeight = useCallback((height) => {
    const nextHeight = Math.min(
      Math.max(
        height,
        INPUT_MIN_HEIGHT,
      ),
      INPUT_MAX_HEIGHT,
    );

    setInputHeight((prevHeight) =>
      prevHeight === nextHeight
        ? prevHeight
        : nextHeight,
    );
  }, []);

  useEffect(() => {
    if (value.length === 0) {
      setInputHeight(INPUT_MIN_HEIGHT);
    }
  }, [value]);

  const handleContentSizeChange = useCallback(
    (event) => {
      if (Platform.OS === 'ios') {
        return;
      }

      updateInputHeight(
        event.nativeEvent.contentSize.height,
      );
    },
    [updateInputHeight],
  );

  const handleMeasureLayout = useCallback(
    (event) => {
      if (Platform.OS !== 'ios') {
        return;
      }

      updateInputHeight(
        event.nativeEvent.layout.height,
      );
    },
    [updateInputHeight],
  );

  const handleSubmit = useCallback(async () => {
    if (isSubmitDisabled) {
      return;
    }

    const content = value.trim();

    // 댓글은 목록에 먼저 그려지므로 입력창도 바로 비우고,
    // 전송에 실패하면 쓰던 글을 되돌려 준다
    setValue('');

    // 답글이면 원댓글의 범위를 넘긴다 (서버에는 보내지 않고, 먼저 그리는 임시 답글의 자물쇠 표시에만 쓰인다)
    const isSubmitted = await onSubmit?.(content, effectiveVisibility);

    if (!isSubmitted) {
      setValue(previous => previous || content);
    }
  }, [
    effectiveVisibility,
    isSubmitDisabled,
    onSubmit,
    value,
  ]);

  const lockIcon = (
    <Icon
      name={isPrivate ? 'lock' : 'unlock'}
      variant={isPrivate ? 'filled' : 'outlined'}
      size={LOCK_ICON_SIZE}
      color={colors.fgNeutralTertiary}
    />
  );

  return (
    <View
      style={[
        styles.container,
        { paddingBottom: padding.L + bottomInset },
        style,
      ]}
    >
      {/* 카드 아래쪽 띠: 카드 밑으로 지나가는 본문을 가린다 */}
      <View
        pointerEvents="none"
        style={[
          styles.bottomFade,
          { height: BOTTOM_FADE_HEIGHT + bottomInset },
        ]}
      />

      <Animated.View
        style={[
          styles.card,
          cardAnimatedStyle,
        ]}
      >
        <View style={styles.cardClip}>
        <View
          onLayout={handleCardContentLayout}
          style={styles.cardContent}
        >
        {/* 화면이 처음 열릴 때는 그냥 보이고, 카드를 누르거나 닫을 때만 전환 애니메이션을 준다 */}
        <LayoutAnimationConfig skipEntering>
          {!isEditing ? (
            <Animated.View
              key="default"
              entering={CONTENT_ENTERING}
              exiting={CONTENT_EXITING}
            >
              <Pressable
                onPress={openEditor}
                style={({ pressed }) => [
                  styles.placeholderButton,
                  pressed && styles.placeholderButtonPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="댓글 작성"
              >
                <Text
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  style={styles.placeholder}
                >
                  댓글을 남겨보세요.
                </Text>
              </Pressable>
            </Animated.View>
          ) : (
            <Animated.View
              key="editor"
              entering={CONTENT_ENTERING}
              exiting={CONTENT_EXITING}
              style={styles.editor}
            >
              <View style={styles.idContainer}>
                {canToggleVisibility ? (
                  <Pressable
                    onPressIn={handleLockPressIn}
                    onPress={handleLockPress}
                    hitSlop={14}
                    accessibilityRole="switch"
                    accessibilityLabel="비밀 댓글"
                    accessibilityState={{ checked: isPrivate }}
                  >
                    {lockIcon}
                  </Pressable>
                ) : (
                  <View
                    accessible
                    accessibilityLabel={isPrivate ? '비밀 답글' : '공개 답글'}
                  >
                    {lockIcon}
                  </View>
                )}

                {!!targetUsername && (
                  <Text
                    numberOfLines={1}
                    style={styles.targetId}
                  >
                    @{targetUsername}
                  </Text>
                )}

                <Text
                  numberOfLines={1}
                  style={styles.targetDescription}
                >
                  {targetUsername
                    ? getTargetDescription({ isReply, isPrivate })
                    : isPrivate
                      ? '비밀 댓글 작성'
                      : '댓글 작성'}
                </Text>

                {/* 글을 쓰기 시작하면 문구 뒤에 글자 수를 붙인다 */}
                <Text
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  style={[
                    styles.count,
                    isOverLimit &&
                    styles.countCritical,
                  ]}
                >
                  {textLength > 0
                    ? ` ${textLength}/${MAX_COMMENT_LENGTH}`
                    : ''}
                </Text>
              </View>

              <View style={styles.textContainer}>
                <View style={styles.textField}>
                  {Platform.OS === 'ios' && (
                    <Text
                      pointerEvents="none"
                      accessible={false}
                      onLayout={handleMeasureLayout}
                      style={styles.inputMeasure}
                    >
                      {value || ' '}
                    </Text>
                  )}

                  <TextInput
                    ref={inputRef}
                    value={value}
                    onChangeText={setValue}
                    onBlur={handleBlur}
                    onContentSizeChange={
                      handleContentSizeChange
                    }
                    placeholder={
                      isReply
                        ? '답글을 남겨보세요.'
                        : '댓글을 남겨보세요.'
                    }
                    placeholderTextColor={
                      colors.fgNeutralTertiary
                    }
                    multiline
                    scrollEnabled={
                      inputHeight >= INPUT_MAX_HEIGHT
                    }
                    textAlignVertical="top"
                    style={[
                      styles.input,
                      {
                        height: inputHeight,
                      },
                    ]}
                  />
                </View>

                <CommentSendButton
                  onPress={handleSubmit}
                  disabled={isSubmitDisabled}
                  accessibilityLabel={isReply ? '답글 등록' : '댓글 등록'}
                />
              </View>
            </Animated.View>
          )}
        </LayoutAnimationConfig>
        </View>
        </View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  // 아래 여백은 padding.L + bottomInset (렌더에서 넣는다)
  container: {
    width: '100%',
    paddingHorizontal: padding.L,
  },

  // 좌우 여백(container)과 상관없이 화면 가로 전체를 덮는다
  bottomFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,

    backgroundColor: colors.bgSurface,
    opacity: 0.8,
  },

  // 높이는 직접 움직인다. 그림자가 잘리지 않게 자르기는 안쪽(cardClip)에서 한다
  card: {
    width: '100%',

    borderRadius: radius.M,
    backgroundColor: colors.bgSurface,
    ...shadow.middleDown,
  },

  // 내용은 카드 아래(입력 줄)에 붙이고, 카드가 자라는 동안 넘치는 부분은 자른다
  cardClip: {
    flexGrow: 1,
    justifyContent: 'flex-end',

    borderRadius: radius.M,
    overflow: 'hidden',
  },

  // 카드 높이 = 이 묶음 높이 (여백 포함)
  cardContent: {
    width: '100%',
    padding: padding.L,
  },

  // 기본 상태
  placeholderButton: {
    width: '100%',
    justifyContent: 'center',
  },

  placeholderButtonPressed: {
    opacity: 0.6,
  },

  placeholder: {
    ...typo.suitBodyLarge400,

    width: '100%',

    overflow: 'hidden',

    color: colors.fgNeutralTertiary,
    textAlign: 'justify',
  },

  // 입력 상태: 받는 사람 줄과 입력 줄을 묶어 한 번에 바뀌게 한다
  editor: {
    width: '100%',
    flexDirection: 'column',
    alignItems: 'center',
  },

  idContainer: {
    width: '100%',

    flexDirection: 'row',
    alignItems: 'center',
    gap: padding.XXS,

    overflow: 'hidden',
  },

  targetId: {
    ...typo.suitCaptionMedium600,

    flexShrink: 1,

    color: colors.fgNeutralTertiary,
    textAlign: 'justify',
  },

  targetDescription: {
    ...typo.suitCaptionMedium600,

    flexShrink: 0,

    color: colors.fgNeutralTertiary,
    textAlign: 'justify',
  },

  count: {
    ...typo.suitCaptionMedium600,

    flex: 1,
    minWidth: 0,

    color: colors.fgNeutralQuaternary,
    textAlign: 'justify',
  },

  countCritical: {
    color: colors.fgCritical,
  },

  textContainer: {
    width: '100%',

    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
  },

  textField: {
    flex: 1,
    minWidth: 0,

    position: 'relative',

    flexDirection: 'row',
    alignItems: 'flex-end',

    overflow: 'hidden',
  },

  input: {
    ...typo.suitBodyLarge400,

    width: '100%',
    minHeight: INPUT_MIN_HEIGHT,
    maxHeight: INPUT_MAX_HEIGHT,

    paddingHorizontal: 0,
    paddingVertical: 0,
    margin: 0,

    color: colors.fgNeutralPrimary,
    textAlign: 'justify',
  },

  inputMeasure: {
    ...typo.suitBodyLarge400,

    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,

    paddingHorizontal: 0,
    paddingVertical: 0,
    margin: 0,

    opacity: 0,

    textAlign: 'justify',
  },
});

export default memo(CommentComposer);
