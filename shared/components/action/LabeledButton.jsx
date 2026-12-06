import React, { forwardRef, memo, useCallback, useImperativeHandle } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors } from '../../styles/color';
import { gap, padding, radius } from '../../styles/token';
import { typo } from '../../styles/typo';
import { renderIcon, renderIcon as renderIconProp } from '../icon/Icon';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming, } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

const SIZE_CONFIG = {
  S: {
    iconSize: 16,
    typography: typo.suitCaptionMedium400,
    containerStyle: {
      paddingVertical: padding.XS,
      paddingHorizontal: 0,
    },
  },

  M: {
    iconSize: 24,
    typography: typo.suitBodyMedium400,
    containerStyle: {
      padding: padding.M,
      borderRadius: radius.M,
    },
  },
};

const BaseLabeledButton = memo(({
  label,
  icon,
  renderIcon,
  size = 'M',

  color = colors.fgNeutralTertiary,
  iconColor = colors.fgNeutralTertiary,

  disabled = false,
  onPress,
  style,
  textStyle,
  accessibilityLabel,
  ...pressableProps
}) => {
  const currentSize =
    SIZE_CONFIG[size] ??
    SIZE_CONFIG.M;

  const hasLabel =
    label !== undefined &&
    label !== null &&
    label !== '';

  // icon은 아이콘 이름('pencil') 또는 { name, variant }를 받아 size/iconColor를 주입합니다.
  // 애니메이션 등 아이콘을 감싸는 마크업이 필요하면 renderIcon을 사용합니다.
  const renderedIcon = renderIcon
    ? renderIcon({ size: currentSize.iconSize, color: iconColor })
    : renderIconProp(icon, { size: currentSize.iconSize, color: iconColor });

  const resolvedAccessibilityLabel =
    accessibilityLabel ??
    (hasLabel ? String(label) : undefined);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={resolvedAccessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={onPress}
      style={[
        styles.container,
        currentSize.containerStyle,
        hasLabel && styles.withLabel,
        disabled && styles.disabled,
        style,
      ]}
      {...pressableProps}
    >
      {renderedIcon && (
        <View
          style={[
            styles.iconContainer,
            {
              width: currentSize.iconSize,
              height: currentSize.iconSize,
            },
          ]}
        >
          {renderedIcon}
        </View>
      )}

      {hasLabel && (
        <Text
          style={[
            currentSize.typography,
            styles.label,
            { color },
            textStyle,
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
});

BaseLabeledButton.displayName = 'LabeledButton';

const styles = StyleSheet.create({
  container: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.XS,
  },

  withLabel: {
    gap: gap.S,
  },

  iconContainer: {
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },

  label: {
    textAlign: 'justify',
  },

  disabled: {
    opacity: 0.4,
  },
});

export const ANIMATION_TYPE = Object.freeze({
  LIKE: 'LIKE',
  BOOKMARK: 'BOOKMARK',
  // 댓글: 켜고 끄는 상태가 없어서 말풍선이 살짝 눌렸다가 갸웃하며 튀어 오른다
  COMMENT: 'COMMENT',
});

const AnimatedIcon = ({
  icon,
  animatedStyle,
  size,
  color,
}) => {
  if (!icon) {
    return null;
  }

  return (
    <Animated.View style={animatedStyle}>
      {renderIcon(icon, { size, color })}
    </Animated.View>
  );
};

const AnimatedLabeledButton = forwardRef(
  function AnimatedLabeledButton(
    {
      label,
      isActive = false,

      activeIcon,
      inactiveIcon,

      activeColor = colors.fgNeutralPrimary,
      inactiveColor = colors.fgNeutralQuaternary,
      labelColor = colors.fgNeutralQuaternary,

      animationType = ANIMATION_TYPE.LIKE,

      size = 'M',

      disabled = false,
      onPress,
      accessibilityLabel,
      style,
    },
    ref,
  ) {
    const scale = useSharedValue(1);
    const translateY = useSharedValue(0);
    const rotate = useSharedValue(0);

    const animatedStyle = useAnimatedStyle(() => {
      if (
        animationType ===
        ANIMATION_TYPE.BOOKMARK
      ) {
        return {
          transform: [
            {
              translateY:
                translateY.value,
            },
          ],
        };
      }

      if (
        animationType ===
        ANIMATION_TYPE.COMMENT
      ) {
        return {
          transform: [
            { scale: scale.value },
            { rotate: `${rotate.value}deg` },
          ],
        };
      }

      return {
        transform: [
          {
            scale: scale.value,
          },
        ],
      };
    });

    const playHaptic = useCallback(() => {
      void Haptics.impactAsync(
        Haptics.ImpactFeedbackStyle.Light,
      ).catch(() => {
        /*
         * 햅틱을 지원하지 않는 환경에서도
         * 버튼 동작 자체는 유지합니다.
         */
      });
    }, []);

    const playAnimation =
      useCallback(() => {
        playHaptic();

        if (
          animationType ===
          ANIMATION_TYPE.BOOKMARK
        ) {
          translateY.value =
            withSequence(
              withTiming(2, {
                duration: 90,
              }),
              withSpring(0, {
                damping: 20,
                stiffness: 220,
              }),
            );

          return;
        }

        if (
          animationType ===
          ANIMATION_TYPE.COMMENT
        ) {
          scale.value = withSequence(
            withTiming(0.88, {
              duration: 80,
              easing: Easing.out(Easing.quad),
            }),
            withSpring(1, {
              damping: 9,
              stiffness: 260,
            }),
          );
          rotate.value = withSequence(
            withTiming(-10, {
              duration: 110,
              easing: Easing.out(Easing.quad),
            }),
            withSpring(0, {
              damping: 8,
              stiffness: 200,
            }),
          );

          return;
        }

        scale.value = withSequence(
          withTiming(0.85, {
            duration: 90,
          }),
          withTiming(1.15, {
            duration: 130,
          }),
          withTiming(1, {
            duration: 130,
          }),
        );
      }, [
        animationType,
        playHaptic,
        rotate,
        scale,
        translateY,
      ]);

    useImperativeHandle(
      ref,
      () => ({
        bounce: playAnimation,
      }),
      [playAnimation],
    );

    const handlePress =
      useCallback(() => {
        if (disabled) {
          return;
        }

        playAnimation();
        onPress?.();
      }, [
        disabled,
        onPress,
        playAnimation,
      ]);

    const icon = isActive
      ? activeIcon
      : inactiveIcon;

    const resolvedIconColor =
      isActive
        ? activeColor
        : inactiveColor;

    return (
      <BaseLabeledButton
        label={label}
        size={size}
        renderIcon={({ size: iconSize, color }) => (
          <AnimatedIcon
            icon={icon}
            animatedStyle={animatedStyle}
            size={iconSize}
            color={color}
          />
        )}
        color={labelColor}
        iconColor={resolvedIconColor}
        disabled={disabled}
        onPress={handlePress}
        accessibilityLabel={
          accessibilityLabel
        }
        style={style}
      />
    );
  },
);

/**
 * 아이콘 + 글자 버튼.
 * animationType 을 주면 누를 때 아이콘이 움직이고 진동이 온다 (게시글 좋아요 · 댓글 · 북마크).
 * 이때는 icon 대신 isActive · activeIcon · inactiveIcon · activeColor · inactiveColor · labelColor 를 쓰고,
 * ref.bounce() 로 누르지 않고도 움직임을 재생할 수 있다.
 */
const LabeledButton = forwardRef(function LabeledButton({ animationType, ...props }, ref) {
  return animationType
    ? <AnimatedLabeledButton {...props} animationType={animationType} ref={ref} />
    : <BaseLabeledButton {...props} />;
});

export default LabeledButton;
