import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import FontFallbackText from '../../../../../shared/components/atomic/FontFallbackText';
import DetailImageList from '../../../../../shared/components/content/DetailImageList';
import { colors } from '../../../../../shared/styles/color';
import { prefetchImages } from '../../../../../shared/utils/media';
import { FONT, getBodyFontStyle } from '../../../../../shared/styles/fontType';
import { gap, padding } from '../../../../../shared/styles/token';

// 편지 사진은 피드 상세와 같이 가로로 이어 붙여 가로 스크롤로 보여 준다
const LetterDetailContent = ({ text = '', imageSources = [], font = FONT.KYOBO, onPressImage }) => {
  const hasText = typeof text === 'string' && text.trim().length > 0;
  const visibleImages = imageSources.filter(Boolean);
  const fontStyle = getBodyFontStyle(font);

  // 상세 화면에 들어오면 원본을 미리 받아 둬서, 사진을 눌렀을 때 뷰어가 캐시에서 바로 띄운다.
  // imageSources 는 렌더마다 새 배열이라 uri 를 이어 붙인 문자열로 바뀜을 판단한다
  const prefetchKey = visibleImages
    .map(imageSource => (typeof imageSource === 'string' ? imageSource : imageSource?.uri))
    .filter(Boolean)
    .join('\n');

  useEffect(() => {
    if (prefetchKey) prefetchImages(prefetchKey.split('\n'));
  }, [prefetchKey]);

  return (
    <View style={styles.textContainer}>
      {hasText && <FontFallbackText style={[styles.text, fontStyle]}>{text}</FontFallbackText>}

      {visibleImages.length > 0 && (
        <DetailImageList
          imageSources={visibleImages}
          onPressImage={onPressImage}
          contentContainerStyle={styles.imgContainer}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  // 가로 패딩은 본문과 사진 스크롤 안쪽에 각각 줘서, 사진은 화면 끝까지 스크롤된다
  textContainer: {
    alignSelf: 'stretch',
    paddingVertical: padding.M,
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: gap.M,
  },
  text: {
    alignSelf: 'stretch',
    paddingHorizontal: padding.L,
    color: colors.fgNeutralPrimary,
  },
  imgContainer: {
    paddingHorizontal: padding.L,
  },
});

export default memo(LetterDetailContent);
