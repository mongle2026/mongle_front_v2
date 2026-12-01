import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Pressable } from 'react-native-gesture-handler';


import { colors } from '../../styles/color';
import { gap, padding } from '../../styles/token';
import { typo } from '../../styles/typo';
import Icon from '../icon/Icon';

const ListControlBar = ({
  text = '',
  onPress,

  style,
  textStyle,
}) => {
  return (
    <View style={[styles.container, style]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={styles.button}
      >
        <Text style={[styles.text, textStyle]}>
          {text}
        </Text>

        <Icon
          name="caret_down"
          size={14}
          color={colors.fgNeutralTertiary}
        />
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',

    paddingHorizontal: padding.L,

    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'flex-end',

    backgroundColor: colors.bgBase,
  },

  button: {
    padding: padding.M,

    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.S,
  },

  text: {
    ...typo.suitBodyMedium600,

    color: colors.fgNeutralTertiary,
  },
});

export default memo(ListControlBar);
