import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';


import LabeledButton, {
  ANIMATION_TYPE,
} from '../action/LabeledButton';

import { colors } from '../../styles/color';
import { padding } from '../../styles/token';
import { typo } from '../../styles/typo';
import {
  formatDate,
  formatDateDetail,
  formatRelativeDate,
} from '../../utils/dateUtils';

// relative: n분 전/n시간 전(24시간 이상은 yy.mm.dd hh:mm) / datetime: yy.mm.dd hh:mm / date: yy.mm.dd
export const DATE_FORMAT = {
  RELATIVE: 'relative',
  DATETIME: 'datetime',
  DATE: 'date',
};

const DATE_FORMATTERS = {
  [DATE_FORMAT.RELATIVE]: formatRelativeDate,
  [DATE_FORMAT.DATETIME]: formatDateDetail,
  [DATE_FORMAT.DATE]: formatDate,
};

const ActionBar = ({
  createdAt,
  dateFormat = DATE_FORMAT.RELATIVE,
  // 날짜 앞뒤에 붙는 말. 예) '>' + 날짜 + '도착'
  datePrefix,
  dateSuffix,
  // 수정된 글이면 날짜 뒤에 '수정됨' 표시
  isEdited = false,
  isLiked = false,
  isBookmarked = false,
  bookmarkCount,

  likeDisabled = false,

  // 날짜를 다른 곳(예: 프로필 옆)에 보여줄 때 끈다. 버튼은 그대로 오른쪽에 남는다
  showDate = true,
  showCommentButton = true,
  showLikeButton = true,
  showBookmarkButton = true,

  likeButtonRef,
  onCommentPress,
  onLikePress,
  onBookmarkPress,
  style,
}) => {
  const formatCreatedAt =
    DATE_FORMATTERS[dateFormat] ?? formatRelativeDate;

  const formattedDate = createdAt
    ? [datePrefix, formatCreatedAt(createdAt), dateSuffix, isEdited && '수정됨']
      .filter(Boolean)
      .join(' ')
    : '';

  const bookmarkLabel =
    Number(bookmarkCount) > 0
      ? String(bookmarkCount)
      : undefined;

  return (
    <View style={[styles.container, style]}>
      {showDate ? (
        <Text
          numberOfLines={1}
          ellipsizeMode="tail"
          style={styles.date}
        >
          {formattedDate}
        </Text>
      ) : (
        <View style={styles.spacer} />
      )}

      <View style={styles.actions}>
        {showCommentButton && (
          <LabeledButton
            size="M"
            activeIcon="comment"
            inactiveIcon="comment"
            inactiveColor={colors.fgNeutralQuaternary}
            animationType={ANIMATION_TYPE.COMMENT}
            onPress={onCommentPress}
            accessibilityLabel="댓글"
            style={styles.actionButton}
          />
        )}

        {showLikeButton && (
          <LabeledButton
            ref={likeButtonRef}
            size="M"
            isActive={isLiked}
            activeIcon={{ name: 'heart', variant: 'filled' }}
            inactiveIcon="heart"
            activeColor={colors.fgLikeActive}
            inactiveColor={colors.fgNeutralQuaternary}
            animationType={ANIMATION_TYPE.LIKE}
            disabled={likeDisabled}
            onPress={onLikePress}
            accessibilityLabel={
              isLiked ? '좋아요 취소' : '좋아요'
            }
            style={styles.actionButton}
          />
        )}

        {showBookmarkButton && (
          <LabeledButton
            label={bookmarkLabel}
            size="M"
            isActive={isBookmarked}
            activeIcon={{ name: 'bookmark', variant: 'filled' }}
            inactiveIcon="bookmark"
            activeColor={colors.fgBookmarkActive}
            inactiveColor={colors.fgNeutralQuaternary}
            animationType={ANIMATION_TYPE.BOOKMARK}
            onPress={onBookmarkPress}
            accessibilityLabel={
              isBookmarked
                ? '북마크 해제'
                : '북마크'
            }
            style={styles.actionButton}
          />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',

    flexDirection: 'row',
    alignItems: 'center',

    paddingVertical: padding.XS,
    paddingLeft: padding.L,
    paddingRight: padding.M,

    backgroundColor: colors.bgSurface,
  },

  date: {
    ...typo.suitCaptionMedium400,

    flex: 1,
    minWidth: 0,

    color: colors.fgNeutralQuaternary,
    textAlign: 'justify',
  },

  spacer: {
    flex: 1,
  },

  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
  },

  actionButton: {
    alignSelf: 'center',
  },
});

export default memo(ActionBar);