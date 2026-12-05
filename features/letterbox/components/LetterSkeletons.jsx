import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import Skeleton from '../../../shared/components/feedback/Skeleton';
import { gap, padding, radius } from '../../../shared/styles/token';

import Card from './Card';

const COVER_SIZE = 72;

/**
 * 편지함 목록을 처음 불러오는 동안 카드 count 장.
 */
export const LetterListSkeleton = memo(({ count = 4, style }) => (
  <Skeleton.Group style={[styles.list, style]}>
    {Array.from({ length: count }, (_, index) => <Card.Skeleton key={index} />)}
  </Skeleton.Group>
));

LetterListSkeleton.displayName = 'LetterListSkeleton';

/**
 * 편지 상세 본문 자리. 보낸 사람 줄 · 음악 줄 · 본문 순서.
 */
export const LetterDetailSkeleton = memo(() => (
  <Skeleton.Group style={styles.detail}>
    <View style={[styles.row, styles.detailSender]}>
      <Skeleton width={32} height={32} radius={radius.S} />
      <Skeleton width={120} height={16} />
    </View>

    <View style={[styles.row, styles.detailMusic]}>
      <Skeleton width={COVER_SIZE} height={COVER_SIZE} />
      <View style={styles.detailMusicText}>
        <Skeleton width="80%" height={16} />
        <Skeleton width="40%" height={14} />
      </View>
    </View>

    <View style={styles.detailBody}>
      <Skeleton.Text lines={6} lineHeight={16} />
    </View>
  </Skeleton.Group>
));

LetterDetailSkeleton.displayName = 'LetterDetailSkeleton';

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.M,
  },

  list: {
    gap: gap.M,
  },
  detail: {
    flex: 1,
    alignSelf: 'stretch',
  },
  detailSender: {
    height: 40,
    paddingHorizontal: padding.L,
  },
  detailMusic: {
    paddingVertical: padding.M,
    paddingHorizontal: padding.L,
  },
  detailMusicText: {
    flex: 1,
    gap: gap.M,
  },
  detailBody: {
    paddingVertical: padding.M,
    paddingHorizontal: padding.L,
  },
});
