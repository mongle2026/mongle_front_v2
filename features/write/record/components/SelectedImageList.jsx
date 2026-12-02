import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';

// Icons

// Shared Components
import { Button, BUTTON_SIZE, BUTTON_VARIANT } from '../../../../shared/components/action/Button';
import { WriteImg, WRITE_IMG_EFFECT, getWriteImgRatio } from '../../../../shared/components/atomic/WriteImg';

// Shared Styles
import { colors } from '../../../../shared/styles/color';
import { gap, padding } from '../../../../shared/styles/token';

const SelectedImageList = ({ images = [], onRemove }) => {
  if (images.length === 0) return null;

  return (
    <View style={styles.container}>
      {images.map((image, index) => {
        const ratio = getWriteImgRatio(image);

        return (
          <View
            key={image.uri ?? `selected-image-${index}`}
            style={styles.imageWrapper}
          >
            {/* 작성 중에는 보정 없이 고른 사진 그대로 보여 준다 */}
            <WriteImg
              imageSource={{ uri: image.uri }}
              ratio={ratio}
              effect={WRITE_IMG_EFFECT.NONE}
              pointerEvents="none"
              style={styles.image}
            />

            <Button
              variant={BUTTON_VARIANT.PLAIN}
              size={BUTTON_SIZE.M}
              icon="x"
              iconColor={colors.fgNeutralInverted}
              onPress={() => onRemove?.(image)}
              accessibilityLabel={`첨부 이미지 ${index + 1} 삭제`}
              style={styles.removeButton}
            />
          </View>
        );
      })}
    </View>
  );
};

export default memo(SelectedImageList);

const styles = StyleSheet.create({
  container: {
    width: '100%',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: gap.M,
  },
  imageWrapper: {
    position: 'relative',
    width: '100%',
  },
  image: {
    width: '100%',
  },
  removeButton: {
    position: 'absolute',
    top: padding.M,
    right: padding.M,
    backgroundColor: colors.bgDimmed,
    zIndex: 1,
  },
});