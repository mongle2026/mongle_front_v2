import React, { memo } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
} from 'react-native';

import { colors } from '../../../../shared/styles/color';
import { typo } from '../../../../shared/styles/typo';
import { padding } from '../../../../shared/styles/token';
import { FONT } from '../../../../shared/styles/fontType';

// 바 높이(36)를 꽉 채우고, 터치 영역은 hitSlop 으로 44 를 채운다
const HIT_SLOP = { top: 4, bottom: 4 };

const Item = ({
  text,
  font = FONT.SUIT,
  selected = false,
  onPress,
}) => {
  const textTypo =
    font === FONT.KYOBO
      ? typo.kyoboBodyLarge
      : typo.suitBodyLarge400;

  return (
    <Pressable
      onPress={onPress}
      hitSlop={HIT_SLOP}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={styles.container}
    >
      <Text
        style={[
          styles.text,
          textTypo,
        ]}
      >
        {text}
      </Text>
    </Pressable>
  );
};

export default memo(Item);

const styles = StyleSheet.create({
  container: {
    // Figma BottomBar/Item: 위아래 여백 없이 바 높이(36)를 꽉 채운다
    alignSelf: 'stretch',

    paddingHorizontal: padding.M,

    justifyContent: 'center',
    alignItems: 'center',
  },
  text: {
    color: colors.fgNeutralSecondary,
  },
});