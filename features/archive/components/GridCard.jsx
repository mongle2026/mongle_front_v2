import React, { memo } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated from 'react-native-reanimated';

import MusicCoverImg from '../../../shared/components/atomic/MusicCoverImg';
import usePressAnimation from '../../../shared/hooks/usePressAnimation';

import { colors } from '../../../shared/styles/color';
import { gap, padding, radius } from '../../../shared/styles/token';
import { typo } from '../../../shared/styles/typo';
import Icon from '../../../shared/components/icon/Icon';

const COVER_SIZE = 32;
const ICON_SIZE = 14;

const GridCard = ({ title, imageSource, onPress, style }) => {
  const { animatedStyle, pressHandlers } = usePressAnimation({ onPress });

  return (
    <Animated.View style={[style, animatedStyle]}>
      <Pressable
        {...pressHandlers}
        disabled={!onPress}
        accessibilityRole="button"
        accessibilityLabel={title}
        style={styles.container}
      >
        <MusicCoverImg
          imageSource={imageSource}
          size={COVER_SIZE}
          accessibilityLabel={`${title} 커버`}
        />

        <Text style={styles.label} numberOfLines={1} ellipsizeMode="tail">
          {title}
        </Text>

        <Icon
          name="chevron_right"
          size={ICON_SIZE}
          color={colors.fgDisabled}
        />
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: padding.M,
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.M,
    borderRadius: radius.M,
    backgroundColor: colors.bgSurface,
  },
  label: {
    flex: 1,
    ...typo.suitCaptionMedium600,
    color: colors.fgNeutralPrimary,
  },
});

export default memo(GridCard);
