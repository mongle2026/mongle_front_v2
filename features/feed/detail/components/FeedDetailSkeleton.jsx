import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import Skeleton from '../../../../shared/components/feedback/Skeleton';
import { gap, padding, radius } from '../../../../shared/styles/token';

const COVER_SIZE = 72;

/**
 * 피드 상세를 처음 불러오는 동안 본문 자리. 프로필 줄 · 음악 줄 · 본문 순서로 둔다 (팔로우 버튼 · 사진은 그리지 않는다).
 */
const FeedDetailSkeleton = () => (
  <Skeleton.Group style={styles.container}>
    <View style={[styles.row, styles.profile]}>
      <Skeleton width={32} height={32} radius={radius.S} />
      <Skeleton width={80} height={24} />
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
    </View>
  </Skeleton.Group>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.M,
  },
  profile: {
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
    paddingVertical: padding.M,
    paddingHorizontal: padding.L,
  },
});

export default memo(FeedDetailSkeleton);
