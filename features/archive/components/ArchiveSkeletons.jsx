import { memo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import Skeleton from '../../../shared/components/feedback/Skeleton';
import { SkeletonList } from '../../../shared/components/feedback/SkeletonPresets';
import { colors } from '../../../shared/styles/color';
import { gap, padding, radius } from '../../../shared/styles/token';

import ShortPostCard from './ShortPostCard';

// 최근 기록 카드는 다음 카드가 32 만큼 보이게 폭을 정한다 (RecentFeedList 와 같다)
const NEXT_CARD_PEEK = 32;
const GENRE_CARD_SIZE = 144;
const MONTH_CARD_HEIGHT = 48;

const SectionHeader = () => (
  <View style={styles.sectionHeader}>
    <Skeleton width={72} height={18} />
  </View>
);

/**
 * 보관함 - 내 기록 첫 화면 자리. 최근 기록 · 장르별 · 모든 기록 세 묶음을 같은 순서로 둔다.
 */
export const MyFeedHomeSkeleton = memo(() => {
  const { width } = useWindowDimensions();
  const recentCardWidth = width - padding.L * 2 - NEXT_CARD_PEEK;

  return (
    <Skeleton.Group style={styles.home}>
      <View>
        <SectionHeader />
        <View style={styles.horizontalRow}>
          <View style={{ width: recentCardWidth }}>
            <ShortPostCard.Skeleton />
          </View>
          <View style={{ width: recentCardWidth }}>
            <ShortPostCard.Skeleton />
          </View>
        </View>
      </View>

      <View>
        <SectionHeader />
        <View style={styles.horizontalRow}>
          {[0, 1, 2].map(index => (
            <Skeleton key={index} width={GENRE_CARD_SIZE} height={GENRE_CARD_SIZE} radius={radius.M} />
          ))}
        </View>
      </View>

      <View>
        <SectionHeader />
        <View style={styles.monthGrid}>
          {[0, 1, 2].map(rowIndex => (
            <View key={rowIndex} style={styles.monthRow}>
              <View style={styles.monthCard}>
                <Skeleton width={32} height={32} />
                <Skeleton width={56} height={14} />
              </View>
              <View style={styles.monthCard}>
                <Skeleton width={32} height={32} />
                <Skeleton width={56} height={14} />
              </View>
            </View>
          ))}
        </View>
      </View>
    </Skeleton.Group>
  );
});

MyFeedHomeSkeleton.displayName = 'MyFeedHomeSkeleton';

/**
 * 게시물 요약 카드 목록 자리 (북마크 · 모든 기록 · 장르 상세).
 */
export const PostSummaryListSkeleton = memo(({ count = 4, style }) => (
  <SkeletonList count={count} renderItem={() => <ShortPostCard.Skeleton />} style={style} />
));

PostSummaryListSkeleton.displayName = 'PostSummaryListSkeleton';

const styles = StyleSheet.create({
  home: {
    alignSelf: 'stretch',
    paddingTop: padding.M,
    gap: gap.L,
    overflow: 'hidden',
  },
  sectionHeader: {
    paddingHorizontal: padding.L,
    paddingVertical: padding.M,
  },
  horizontalRow: {
    flexDirection: 'row',
    gap: gap.M,
    paddingHorizontal: padding.L,
    overflow: 'hidden',
  },
  monthGrid: {
    gap: gap.M,
    paddingHorizontal: padding.L,
  },
  monthRow: {
    flexDirection: 'row',
    gap: gap.M,
  },
  monthCard: {
    flex: 1,
    height: MONTH_CARD_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.M,
    padding: padding.M,
    borderRadius: radius.M,
    backgroundColor: colors.bgSurface,
  },
});
