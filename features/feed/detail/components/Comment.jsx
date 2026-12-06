import React, { memo, useRef } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';


import { Button, BUTTON_SIZE, BUTTON_VARIANT } from '../../../../shared/components/action/Button';
import LabeledButton from '../../../../shared/components/action/LabeledButton';
import ProfileImg from '../../../../shared/components/atomic/ProfileImg';
import FontFallbackText from '../../../../shared/components/atomic/FontFallbackText';
import Skeleton from '../../../../shared/components/feedback/Skeleton';

import { colors } from '../../../../shared/styles/color';
import { gap, padding, radius } from '../../../../shared/styles/token';
import { typo } from '../../../../shared/styles/typo';

const BLINDED_AUTHOR_NAME = '(삭제된 댓글)';
const BLINDED_COMMENT = '운영정책에 따라 삭제된 댓글이에요.';
const RESTRICTED_AUTHOR_NAME = '(이용이 제한된 회원)';

const Comment = ({
  userCode,
  // 탈퇴한 회원의 댓글이면 아이디 대신 닉네임(서버가 '(탈퇴한 회원)'으로 보낸다), 프로필 사진은 탈퇴 회원 이미지로 고정한다
  isWithdrawn = false,
  // 이용이 제한된 회원의 댓글이면 아이디 · 프로필 사진만 제한 안내로 바꾸고 내용은 그대로 보여준다
  isRestricted = false,
  // 운영자가 가린 댓글이면 아이디 · 내용 · 프로필 사진을 가림 안내로 바꾸고 답글 달기를 막는다
  isBlinded = false,
  nickname,
  comment,
  createdAt,
  profileImageUrl,
  depth = 0,
  onPressMenu,
  onPressReply,
  // 프로필 이미지를 누르면 작성자 프로필로 이동. 없으면 본문과 같이 답글 달기로 이어진다
  onPressProfile,
  showMenu = true,
  isMenuOpen = false,
  style,
}) => {
  const isReply = depth > 0;
  const containerRef = useRef(null);
  const menuButtonRef = useRef(null);

  const normalizedUserCode = String(userCode ?? '').replace(/^@+/, '');
  // 가린 댓글이 먼저다. 제한된 회원의 댓글도 가려지면 가린 댓글로 보인다
  const showsRestricted = isRestricted && !isBlinded && !isWithdrawn;
  const authorName = isBlinded
    ? BLINDED_AUTHOR_NAME
    : isWithdrawn
      ? nickname
      : showsRestricted ? RESTRICTED_AUTHOR_NAME : `@${normalizedUserCode}`;
  const displayComment = isBlinded ? BLINDED_COMMENT : comment;

  // 키보드가 올라온 뒤 이 댓글이 가려졌는지 다시 재야 해서
  // 좌표 대신 View ref를 넘긴다.
  const handlePressReply = () => {
    onPressReply?.(containerRef);
  };

  // 키보드가 내려가면서 레이아웃이 바뀌면 위치를 다시 재야 해서
  // 좌표 대신 재는 함수를 넘긴다. 언제 잴지는 useCommentMenu가 정한다.
  const measureMenuButton = callback => {
    menuButtonRef.current?.measureInWindow(
      (x, y, width, height) => {
        callback({
          x,
          y,
          width,
          height,
        });
      },
    );
  };

  const handlePressMenu = () => {
    onPressMenu?.(measureMenuButton);
  };

  return (
    <View
      ref={containerRef}
      collapsable={false}
      style={[
        styles.container,
        isReply && styles.replyContainer,
        style,
      ]}
    >
      <View style={styles.contentWrapper}>
        {/* 댓글 본문을 누르면 답글 달기로 이어진다.
            답댓글에는 '답글 달기' 버튼이 없어서, 터치가 유일한 진입점이다. */}
        <Pressable
          onPress={handlePressReply}
          disabled={isBlinded}
          accessibilityRole="button"
          accessibilityLabel={isBlinded ? undefined : '답글 달기'}
          style={({ pressed }) => [
            styles.content,
            (isMenuOpen || pressed) && styles.activeContent,
          ]}
        >
          {onPressProfile ? (
            <Pressable
              onPress={onPressProfile}
              accessibilityRole="button"
              accessibilityLabel={`${authorName} 프로필 보기`}
            >
              <ProfileImg
                imageUri={profileImageUrl}
                isWithdrawn={isWithdrawn}
                isRestricted={isBlinded || showsRestricted}
                size="M"
              />
            </Pressable>
          ) : (
            <ProfileImg
              imageUri={profileImageUrl}
              isWithdrawn={isWithdrawn}
              isRestricted={isBlinded || showsRestricted}
              size="M"
            />
          )}

          <View style={styles.body}>
            <View style={styles.header}>
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                style={[
                  styles.userId,
                  isWithdrawn && !isBlinded && styles.withdrawnUserId,
                  showsRestricted && styles.restrictedUserId,
                ]}
              >
                {authorName}
              </Text>

              <Text style={styles.date}>
                {createdAt}
              </Text>

              {/* 케밥 자리만 잡아 둔다. 실제 버튼은 Pressable 밖에 겹쳐 그린다. */}
              {showMenu && <View style={styles.menuPlaceholder} />}
            </View>

            <FontFallbackText style={[styles.comment, isBlinded && styles.blindedComment]}>
              {displayComment}
            </FontFallbackText>

            {!isReply && !isBlinded && (
              <LabeledButton
                label="답글 달기"
                icon="comment"
                size="S"
                color={colors.fgNeutralQuaternary}
                iconColor={colors.fgNeutralQuaternary}
                onPress={handlePressReply}
                accessibilityLabel="답글 달기"
              />
            )}
          </View>
        </Pressable>

        {/* 케밥이 본문 Pressable 안에 있으면 터치를 본문이 가져가서
            케밥이 눌리지 않는다. 그래서 밖으로 빼서 헤더 오른쪽 위에 겹친다. */}
        {showMenu && (
          <View
            ref={menuButtonRef}
            collapsable={false}
            style={styles.menuButton}
          >
            <Button
              variant={BUTTON_VARIANT.PLAIN_WEAK}
              size={BUTTON_SIZE.S}
              icon={{ name: 'kebab', variant: 'filled' }}
              onPress={handlePressMenu}
              accessibilityLabel="댓글 메뉴"
            />
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    paddingVertical: padding.XS,
    paddingHorizontal: padding.M,
    flexDirection: 'column',
    alignItems: 'flex-start',
    backgroundColor: colors.bgSurface,
  },

  replyContainer: {
    paddingTop: padding.S,
    paddingRight: padding.M,
    paddingBottom: padding.S,
    paddingLeft: 48,
  },

  content: {
    width: '100%',
    padding: padding.M,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: gap.M,
    borderRadius: radius.XL,
    backgroundColor: colors.fillSurface,
  },

  // 케밥 메뉴가 열렸을 때와 손가락이 닿아 있을 때 같은 색으로 강조한다
  activeContent: {
    backgroundColor: colors.fillSurfacePress,
  },

  body: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: gap.S,
  },

  header: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.S,
  },

  userId: {
    ...typo.suitCaptionMedium600,
    flexShrink: 1,
    color: colors.fgNeutralTertiary,
  },

  // 탈퇴한 회원 이름 '(탈퇴한 회원)'
  withdrawnUserId: {
    color: colors.fgDisabled,
  },

  // 이용이 제한된 회원 이름 '(이용이 제한된 회원)'
  restrictedUserId: {
    ...typo.suitLabelMediumStrong,
    color: colors.fgNeutralTertiary,
  },

  date: {
    ...typo.suitCaptionMedium400,
    flex: 1,
    minWidth: 0,
    color: colors.fgNeutralQuaternary,
  },

  contentWrapper: {
    width: '100%',
  },

  // 메뉴 버튼(Button Icon S) 크기
  menuPlaceholder: {
    width: 28,
    height: 28,
    marginLeft: 'auto',
  },

  // content의 padding 안쪽, 헤더 오른쪽 끝(menuPlaceholder 자리)에 맞춘다
  menuButton: {
    position: 'absolute',
    top: padding.M,
    right: padding.M,
  },

  comment: {
    ...typo.suitBodyLarge400,
    width: '100%',
    alignSelf: 'stretch',
    color: colors.fgNeutralSecondary,
  },

  // 가린 댓글 안내 '운영정책에 따라 삭제된 댓글이에요.'
  blindedComment: {
    color: colors.fgNeutralQuaternary,
  },
});

/**
 * 댓글 하나를 불러오는 동안 같은 자리에 두는 스켈레톤. 프로필 사진 · 이름 · 내용 한 줄.
 * 여러 개를 둘 땐 Skeleton.Group 으로 감싼다.
 *
 * @param {number|string} [textWidth] 내용 줄 길이. 기본 '85%'
 */
const CommentSkeleton = memo(({ textWidth = '85%' }) => (
  <View style={skeletonStyles.comment}>
    <Skeleton width={32} height={32} radius={radius.S} />
    <View style={skeletonStyles.text}>
      <Skeleton width={72} height={13} />
      <Skeleton width={textWidth} height={14} />
    </View>
  </View>
));

CommentSkeleton.displayName = 'Comment.Skeleton';

const skeletonStyles = StyleSheet.create({
  comment: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: gap.M,
    padding: padding.M,
  },
  text: {
    flex: 1,
    gap: gap.S,
  },
});

export default Object.assign(memo(Comment), { Skeleton: CommentSkeleton });
