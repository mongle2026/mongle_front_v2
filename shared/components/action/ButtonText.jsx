import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Pressable } from 'react-native-gesture-handler';

import { colors } from '../../styles/color';
import { padding, gap } from '../../styles/token';
import { typo } from '../../styles/typo';

/**
 * @deprecated Figma에서 action/Button 의 Content=Text, Type=Plain/PlainWeak 로 합쳐졌다.
 * 새로 쓰지 말고 `<Button variant={BUTTON_VARIANT.PLAIN_WEAK} size={BUTTON_SIZE.M}>텍스트</Button>` 를 쓴다.
 * 지금은 사용처가 없다.
 */
const ButtonText = ({
  text,
  onPress,
  disabled = false,
  style,
  textStyle,
}) => {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.container,
        style,
      ]}
    >
      <Text
        style={[
          styles.text,
          typo.suitBodyLarge600,
          textStyle,
        ]}
      >
        {text}
      </Text>
    </Pressable>
  );
};

export default ButtonText;

const styles = StyleSheet.create({
  container: {
    alignSelf: 'flex-start',

    justifyContent: 'center',
    alignItems: 'center',
    gap: gap.M,
    padding: padding.S,
  },

  text: {
    color: colors.fgNeutralQuaternary,
  },
});