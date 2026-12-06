import { memo, useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import FontFallbackText from '../../../../../shared/components/atomic/FontFallbackText';
import { WriteImg, WRITE_IMG_EFFECT, getWriteImgRatio } from '../../../../../shared/components/atomic/WriteImg';
import useImageSize from '../../../../../shared/hooks/useImageSize';
import { colors } from '../../../../../shared/styles/color';
import { getImageKey, prefetchImages } from '../../../../../shared/utils/media';
import { FONT, getBodyFontStyle } from '../../../../../shared/styles/fontType';
import { gap, padding } from '../../../../../shared/styles/token';

// 가로 사진 4:3, 세로 사진 5:6. 편지 사진은 보정 없이 원본으로 보여 준다
// 여기서 읽은 원본 크기를 뷰어로 넘겨, 뷰어가 크기를 다시 받지 않고 바로 뜨게 한다 (피드 상세와 동일)
const LetterImage = ({ imageSource, onPress }) => {
  const size = useImageSize(imageSource);
  const ratio = getWriteImgRatio(size ?? undefined);

  return (
    <Pressable onPress={() => onPress?.(size)} style={styles.imageButton}>
      <WriteImg
        imageSource={imageSource}
        ratio={ratio}
        effect={WRITE_IMG_EFFECT.FILM}
        pointerEvents="none"
        style={styles.image}
      />
    </Pressable>
  );
};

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

      {visibleImages.map((imageSource, index) => (
        <LetterImage
          key={getImageKey(imageSource, index)}
          imageSource={imageSource}
          onPress={size => onPressImage?.(imageSource, index, size)}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  textContainer: {
    alignSelf: 'stretch',
    paddingVertical: padding.M,
    paddingHorizontal: padding.L,
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: gap.M,
  },
  text: {
    width: '100%',
    color: colors.fgNeutralSecondary,
  },
  imageButton: {
    width: '100%',
    alignSelf: 'stretch',
  },
  image: {
    width: '100%',
    alignSelf: 'stretch',
  },
});

export default memo(LetterDetailContent);
