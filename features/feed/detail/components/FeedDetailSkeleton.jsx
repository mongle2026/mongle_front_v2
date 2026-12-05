import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import Skeleton from '../../../../shared/components/feedback/Skeleton';
import { gap, padding, radius } from '../../../../shared/styles/token';

import Comment from './Comment';

const COVER_SIZE = 72;

/**
 * 피드 상세를 처음 불러오는 동안 본문 자리. 프로필 줄 · 음악 줄 · 본문 · 사진 순서로 둔다.
 */
const FeedDetailSkeleton = () => (
  <Skeleton.Group style={styles.container}>
    <View style={styles.profileBar}>
      <View style={styles.row}>
        <Skeleton width={32} height={32} radius={radius.S} />
        <Skeleton width={80} height={24} />
      </View>
      <Skeleton width={56} height={28} radius={radius.S} />
    </View>

    <View style={[styles.row, styles.music]}>
      <Skeleton width={COVER_SIZE} height={COVER_SIZE} />
      <View style={styles.musicText}>
        <Skeleton width="80%" height={16} />
        <Skeleton width="40%" height={14} />
      </View>
    </View>

    <View style={styles.body}>
      <Skeleton.Text lines={5} lineHeight={16} />
      <Skeleton width="50%" height={null} radius={radius.XL} style={styles.image} />
    </View>
  </Skeleton.Group>
);

/**
 * 댓글을 불러오는 동안 댓글 세 개 자리.
 */
export const CommentListSkeleton = memo(() => (
  <Skeleton.Group style={styles.comments}>
    {[0, 1, 2].map(index => (
      <Comment.Skeleton key={index} textWidth={index === 1 ? '50%' : '85%'} />
    ))}
  </Skeleton.Group>
));

CommentListSkeleton.displayName = 'CommentListSkeleton';

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.M,
  },
  profileBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: padding.L,
    paddingHorizontal: padding.L,
  },
  music: {
    marginTop: gap.M,
    paddingVertical: padding.M,
    paddingHorizontal: padding.L,
  },
  musicText: {
    flex: 1,
    gap: gap.M,
  },
  body: {
    gap: gap.L,
    paddingVertical: padding.M,
    paddingHorizontal: padding.L,
  },
  // WriteImg 기본 비율(4:3)에 맞춘다
  image: {
    aspectRatio: 4 / 3,
  },

  comments: {
    paddingHorizontal: padding.M,
    paddingVertical: padding.XS,
    gap: gap.M,
  },
});

export default memo(FeedDetailSkeleton);
