import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { gap, radius } from '../../styles/token';

import Skeleton from './Skeleton';

// 여러 화면이 같이 쓰는 스켈레톤 모양. 화면 하나에서만 쓰는 모양은 그 화면 폴더에 둔다

/**
 * 같은 스켈레톤 조각을 count 개 늘어놓는다. Group 으로 감싸 빛 한 줄기가 이어서 지나간다.
 *
 * @param {number} count
 * @param {(index: number) => React.ReactNode} renderItem
 * @param {number} [itemGap] 조각 사이 간격. 기본 gap.M
 */
export const SkeletonList = memo(({ count, renderItem, itemGap = gap.M, style }) => (
  <Skeleton.Group style={[{ gap: itemGap }, style]}>
    {Array.from({ length: count }, (_, index) => (
      <View key={index}>{renderItem(index)}</View>
    ))}
  </Skeleton.Group>
));

SkeletonList.displayName = 'SkeletonList';

/**
 * 정사각 카드를 columns 칸씩 rows 줄 깐 자리. 장르 · 프로필 커버 목록에서 쓴다.
 *
 * @param {number} [columns] 기본 2
 * @param {number} [rows] 기본 3
 * @param {number} [cardRadius] 기본 radius.M (카드)
 */
export const SquareGridSkeleton = memo(({ columns = 2, rows = 3, cardRadius = radius.M, style }) => (
  <Skeleton.Group style={[styles.grid, style]}>
    {Array.from({ length: rows }, (_, rowIndex) => (
      <View key={rowIndex} style={styles.gridRow}>
        {Array.from({ length: columns }, (__, columnIndex) => (
          <View key={columnIndex} style={styles.gridCell}>
            <Skeleton height={null} radius={cardRadius} style={styles.square} />
          </View>
        ))}
      </View>
    ))}
  </Skeleton.Group>
));

SquareGridSkeleton.displayName = 'SquareGridSkeleton';

const styles = StyleSheet.create({
  grid: {
    gap: gap.M,
  },
  gridRow: {
    flexDirection: 'row',
    gap: gap.M,
  },
  gridCell: {
    flex: 1,
  },
  square: {
    aspectRatio: 1,
  },
});
