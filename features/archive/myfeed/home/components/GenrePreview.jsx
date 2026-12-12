import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { TabSwipeBlocker } from '../../../../../shared/components/navigation/tabswipe/TabSwipeArea';

import ListHeader from '../../../../../shared/components/content/ListHeader';
import { colors } from '../../../../../shared/styles/color';
import { gap, padding } from '../../../../../shared/styles/token';

import GenreCard from '../../../components/GenreCard';

// genres: useMyFeedGenres 결과 (장르 + 앱 실행 동안 고정된 랜덤 커버)
const GenrePreview = ({ genres, onPressMore, onPressGenre }) => {
  return (
    <View style={styles.wrapper}>
      <ListHeader
        size="M"
        title="장르별 기록"
        showIconButton
        onIconButtonPress={onPressMore}
        iconButtonAccessibilityLabel="장르별 기록 전체 보기"
        style={styles.listHeader}
        textStyle={styles.listHeaderText}
      />
      {/* 가로로 미는 동안에는 탭 스와이프가 넘기지 않는다 */}
      <TabSwipeBlocker>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.horizontalScroll}
          contentContainerStyle={styles.section}
        >
          {genres.map(item => (
            <GenreCard
              key={item.genre}
              genre={item.genre}
              imageSource={item.imageSource}
              onPress={() => onPressGenre?.(item.genre)}
              style={styles.card}
            />
          ))}
        </ScrollView>
      </TabSwipeBlocker>
    </View>
  );
};

const styles = StyleSheet.create({
  // ListHeader + 목록을 한 묶음으로 (MyFeedSection 의 섹션 간격이 이 사이에만 들어가도록)
  wrapper: {
    alignSelf: 'stretch',
  },
  listHeader: {
    backgroundColor: colors.bgBase,
  },
  listHeaderText: {
    color: colors.fgNeutralPrimary,
  },
  horizontalScroll: {
    alignSelf: 'stretch',
  },
  section: {
    flexDirection: 'row',
    paddingHorizontal: padding.L,
    alignItems: 'flex-start',
    gap: gap.M,
  },
  card: {
    width: 144,
  },
});

export default memo(GenrePreview);
