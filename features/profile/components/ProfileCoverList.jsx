import { useCallback, useContext, useMemo } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Pressable } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';

import { gap, padding, radius } from '../../../shared/styles/token';
import { chunk } from '../../../shared/utils/arrayUtils';

import { SquareGridSkeleton } from '../../../shared/components/feedback/SkeletonPresets';
import Empty from '../../../shared/components/content/Empty';

import ProfileMusicCard, { ProfileMusicCardSpacer } from './ProfileMusicCard';

const COLUMN_COUNT = 2;
const END_REACHED_THRESHOLD = 0.5;

const keyExtractor = row => String(row[0].feedId);

const RowSeparator = () => <View style={styles.rowSeparator} />;

// 프로필 정보(header) + 노래 커버를 한 줄에 두 개씩 보여주는 그리드 (내 프로필, 다른 사람 프로필 공용).
// header 와 커버가 함께 스크롤된다. covers 등은 useProfileFeedCovers 결과를 그대로 넘긴다.
// 커버를 누르면 그 게시글 상세로 간다
const ProfileCoverList = ({
  header,
  covers,
  isLoading = false,
  isError = false,
  refetch,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
  onScrollBeginDrag,
}) => {
  const navigation = useNavigation();
  const coverRows = useMemo(() => chunk(covers, COLUMN_COUNT), [covers]);

  // 마지막 줄이 안드로이드 하단 시스템 바(홈 인디케이터)에 가리지 않게 inset 만큼 더 띄운다.
  // 탭 화면(내 프로필)은 하단 탭바가 이미 시스템 바 영역까지 채우므로 더하지 않는다
  const insets = useSafeAreaInsets();
  const isInTab = useContext(BottomTabBarHeightContext) != null;
  const bottomInset = isInTab ? 0 : insets.bottom;

  const contentContainerStyle = useMemo(
    () => [
      styles.container,
      isError && styles.errorContainer,
      { paddingBottom: padding.XXL + bottomInset },
    ],
    [bottomInset, isError],
  );

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const handlePressFeed = useCallback(
    feedId => navigation.navigate('FeedDetail', { feedId }),
    [navigation],
  );

  const renderRow = useCallback(({ item: row }) => (
    <View style={styles.coverRow}>
      {row.map(cover => (
        <ProfileMusicCard
          key={cover.feedId}
          imageSource={cover.imageSource}
          title={cover.title}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${cover.title || '게시글'} 보러 가기`}
            onPress={() => handlePressFeed(cover.feedId)}
            style={styles.cardPressArea}
          />
        </ProfileMusicCard>
      ))}
      {/* 마지막 줄이 한 개뿐이어도 카드가 반 폭을 유지하도록 빈 칸을 채운다 */}
      {row.length < COLUMN_COUNT && <ProfileMusicCardSpacer />}
    </View>
  ), [handlePressFeed]);

  return (
    <FlatList
      data={coverRows}
      keyExtractor={keyExtractor}
      renderItem={renderRow}
      ListHeaderComponent={<View style={styles.header}>{header}</View>}
      ItemSeparatorComponent={RowSeparator}
      // 커버를 처음 불러오는 동안 프로필 정보 아래에 커버 자리를 보여준다
      ListEmptyComponent={
        isLoading ? (
          <SquareGridSkeleton rows={3} />
        ) : isError ? (
          <View style={styles.errorContent}>
            <Empty type="error" onButtonPress={() => refetch()} />
          </View>
        ) : null
      }
      onEndReached={handleEndReached}
      onEndReachedThreshold={END_REACHED_THRESHOLD}
      showsVerticalScrollIndicator={false}
      onScrollBeginDrag={onScrollBeginDrag}
      contentContainerStyle={contentContainerStyle}
    />
  );
};

const styles = StyleSheet.create({
  // 프로필 정보 + 커버 그리드 전체.
  // alignItems: 'flex-start'를 주면 FlatList 셀이 내용 폭으로 줄어 카드 폭이 0이 되므로 기본값(stretch)을 쓴다
  container: {
    paddingHorizontal: padding.L,
    // 커버 그리드 아래 여백(padding.XXL + 하단 inset)은 contentContainerStyle 에서 준다
    flexDirection: 'column',
    borderRadius: radius.XL,
  },

  // 실패 화면을 프로필 정보 아래 남은 높이 가운데에 둔다
  errorContainer: {
    flexGrow: 1,
  },
  errorContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },

  header: {
    alignSelf: 'stretch',
    // 커버 그리드 위 여백
    paddingBottom: padding.M,
  },

  coverRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: gap.M,
    alignSelf: 'stretch',
  },

  // 카드 전체를 덮는 터치 영역
  cardPressArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },

  rowSeparator: {
    height: gap.M,
  },
});

export default ProfileCoverList;
