import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { WriteImg, WRITE_IMG_EFFECT } from '../atomic/WriteImg';
import useImageSize from '../../hooks/useImageSize';
import { getImageKey } from '../../utils/media';
import { gap } from '../../styles/token';

// 사진 높이는 200 고정, 너비는 원본 비율을 따른다
const IMAGE_HEIGHT = 200;
// 원본 크기를 읽기 전에 먼저 잡아 두는 비율
const FALLBACK_ASPECT_RATIO = 4 / 3;

// 피드 홈과 같은 필름 보정. 사진을 눌러 크게 볼 때(ImageViewer)는 원본
// 여기서 읽은 원본 크기를 뷰어로 넘겨, 뷰어가 크기를 다시 받지 않고 바로 뜨게 한다
const DetailImage = ({ imageSource, onPress }) => {
  const size = useImageSize(imageSource);
  const aspectRatio = size?.width && size?.height ? size.width / size.height : FALLBACK_ASPECT_RATIO;
  const sizeStyle = { width: IMAGE_HEIGHT * aspectRatio, height: IMAGE_HEIGHT, aspectRatio };

  return (
    <Pressable onPress={() => onPress?.(size)}>
      <WriteImg
        imageSource={imageSource}
        effect={WRITE_IMG_EFFECT.FILM}
        pointerEvents="none"
        style={sizeStyle}
      />
    </Pressable>
  );
};

// 피드 · 편지 상세의 사진 목록. 가로로 이어 붙이고 가로로 스크롤한다
const DetailImageList = ({ imageSources = [], onPressImage, contentContainerStyle }) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    style={styles.scroll}
    contentContainerStyle={[styles.content, contentContainerStyle]}
  >
    {imageSources.map((imageSource, index) => (
      <DetailImage
        key={getImageKey(imageSource, index)}
        imageSource={imageSource}
        onPress={size => onPressImage?.(imageSource, index, size)}
      />
    ))}
  </ScrollView>
);

const styles = StyleSheet.create({
  scroll: {
    alignSelf: 'stretch',
    flexGrow: 0,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: gap.M,
  },
});

export default memo(DetailImageList);
