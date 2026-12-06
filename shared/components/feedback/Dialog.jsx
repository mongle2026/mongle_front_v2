import { StyleSheet, Text, View } from 'react-native';

import { colors } from '../../styles/color';
import { gap, padding, radius } from '../../styles/token';
import { typo } from '../../styles/typo';
import { FONT } from '../../styles/fontType';

import { Button, BUTTON_SIZE, BUTTON_VARIANT } from '../action/Button';
import IlDialogDelete from '../../../assets/illustrations/il_dialog_delete.svg';

/*
 * confirmText에 null을 넘기면 오른쪽 버튼 없이 왼쪽 버튼만 보여준다.
 * cancelText에 null을 넘기면 왼쪽 버튼 없이 오른쪽 버튼만 보여준다.
 * illustration에 null을 넘기면 일러스트 없이 글자와 버튼만 보여주고, 높이는 내용에 맞춘다.
 * illustrationColor를 넘기면 일러스트 선 색(#3A3D42)을 그 색으로 바꾼다.
 */
export const Dialog = ({
  illustration: Illustration = IlDialogDelete,
  illustrationColor,
  title,
  description,
  cancelText = '닫기',
  confirmText = '삭제',
  confirmVariant = BUTTON_VARIANT.CRITICAL,
  onCancel,
  onConfirm,
  style,
}) => {
  return (
    <View style={[styles.container, style]}>
      {Illustration && (
        <View style={styles.illustrationContainer}>
          <Illustration width={200} height={144} color={illustrationColor} />
        </View>
      )}

      <View style={styles.textContainer}>
        <Text style={styles.title}>
          {title}
        </Text>
        <Text style={styles.description}>
          {description}
        </Text>
      </View>

      <View style={styles.buttonContainer}>
        {cancelText != null && (
          <Button
            variant={BUTTON_VARIANT.WEAK}
            size={BUTTON_SIZE.L}
            font={FONT.SUIT}
            onPress={onCancel}
            style={styles.button}
          >
            {cancelText}
          </Button>
        )}

        {confirmText != null && (
          <Button
            variant={confirmVariant}
            size={BUTTON_SIZE.L}
            font={FONT.SUIT}
            onPress={onConfirm}
            style={styles.button}
          >
            {confirmText}
          </Button>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: 302,
    padding: padding.XL,
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    gap: gap.L,
    borderRadius: radius.XL,
    backgroundColor: colors.bgSurface,
  },
  illustrationContainer: {
    width: 200,
    height: 144,
    flexShrink: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textContainer: {
    alignSelf: 'stretch',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: gap.S,
  },
  title: {
    alignSelf: 'stretch',
    ...typo.suitTitleMedium,
    color: colors.fgNeutralSecondary,
    textAlign: 'center',
  },
  description: {
    alignSelf: 'stretch',
    ...typo.suitBodyLarge400,
    color: colors.fgNeutralTertiary,
    textAlign: 'center',
  },
  buttonContainer: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.S,
  },
  button: {
    flex: 1,
    alignSelf: 'stretch',
  },
});