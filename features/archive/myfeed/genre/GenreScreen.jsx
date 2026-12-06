import { memo, useCallback, useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';


import Empty from '../../../../shared/components/content/Empty';
import TopSubNavigation from '../../../../shared/components/navigation/topnavigation/TopSubNavigation';
import useCurrentUser from '../../../../shared/hooks/useCurrentUser';
import { colors } from '../../../../shared/styles/color';
import { gap, padding } from '../../../../shared/styles/token';
import { chunk } from '../../../../shared/utils/arrayUtils';

import GenreCard from '../../components/GenreCard';
import { SquareGridSkeleton } from '../../../../shared/components/feedback/SkeletonPresets';
import { prefetchGenreFeeds } from './detail/hooks/useGenreFeeds';
import useMyFeedGenres from './hooks/useMyFeedGenres';

const COLUMN_COUNT = 2;

// 장르별 기록 전체. limit 없이 모든 장르를 한 줄에 두 개씩 보여준다.
const GenreScreen = ({ navigation }) => {
  const { userId } = useCurrentUser();
  const { genres, isLoading, isError, refetch } = useMyFeedGenres({ userId });
  const insets = useSafeAreaInsets();

  const queryClient = useQueryClient();

  const handlePressGenre = useCallback(genre => {
    prefetchGenreFeeds(queryClient, { userId, genre });
    navigation.navigate('MyFeedGenreDetail', { genre });
  }, [navigation, queryClient, userId]);

  const genreRows = useMemo(() => chunk(genres, COLUMN_COUNT), [genres]);

  const handlePressBack = useCallback(() => navigation?.goBack(), [navigation]);

  // 하단 edge는 SafeAreaView에서 빼두었으니 마지막 줄이 Android 내비게이션 바에 가리지 않게 inset만큼 더 띄운다
  const containerStyle = useMemo(
    () => [
      styles.container,
      isError && styles.errorContainer,
      { paddingBottom: padding.XXL + insets.bottom },
    ],
    [insets.bottom, isError],
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <TopSubNavigation
        type="text"
        leftIcon="chevron_left"
        leftAccessibilityLabel="뒤로가기"
        headerText="장르별 기록"
        showNext={false}
        onPressClose={handlePressBack}
      />

      <ScrollView contentContainerStyle={containerStyle}>
        {/* 처음 불러오는 동안 장르 카드 자리 */}
        {isLoading && genres.length === 0 && <SquareGridSkeleton rows={4} style={styles.skeleton} />}

        {isError && <Empty type="error" onButtonPress={() => refetch()} />}

        {genreRows.map(row => (
          <View key={row[0].genre} style={styles.row}>
            {/* GenreCard의 padding이 flex 분배에 섞이지 않도록 padding 없는 칸으로 감싼다 */}
            {row.map(item => (
              <View key={item.genre} style={styles.cell}>
                <GenreCard
                  genre={item.genre}
                  imageSource={item.imageSource}
                  onPress={() => handlePressGenre(item.genre)}
                />
              </View>
            ))}
            {/* 마지막 줄이 한 개뿐이어도 카드가 반 폭을 유지하도록 빈 칸을 채운다 */}
            {row.length < COLUMN_COUNT && <View style={styles.cell} />}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bgSurface,
  },
  container: {
    paddingTop: padding.L,
    paddingBottom: padding.XXL,
    flexDirection: 'column',
    gap: gap.M,
  },
  // 실패 화면을 헤더 아래 남은 높이 가운데에 둔다
  errorContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    paddingHorizontal: padding.L,
    alignItems: 'flex-start',
    gap: gap.M,
    alignSelf: 'stretch',
  },
  cell: {
    flex: 1,
  },
  skeleton: {
    paddingHorizontal: padding.L,
  },
});

export default memo(GenreScreen);
