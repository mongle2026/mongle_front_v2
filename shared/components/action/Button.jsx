import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Pressable } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { colors } from '../../styles/color';
import { gap, padding, radius } from '../../styles/token';
import { typo } from '../../styles/typo';
import { FONT, normalizeFont } from '../../styles/fontType';
import FontFallbackText from '../atomic/FontFallbackText';
import { renderIcon } from '../icon/Icon';

// Figma 컴포넌트: action/Button (type × size × font × content)
// content 는 icon 만 있으면 Icon, 글자만 있으면 Text, 둘 다 있으면 IconText(아이콘 + 글자) 다.
// 지난 IconButton · ButtonText 는 Content=Icon, Type=Plain/PlainWeak 로 합쳐졌다.
export const BUTTON_VARIANT = Object.freeze({
  SOLID: 'Solid',
  GHOST: 'Ghost',
  WEAK: 'Weak',
  CRITICAL: 'Critical',
  INFO_WEAK: 'InfoWeak',
  DISABLED: 'Disabled',
  // 배경 · 테두리가 없는 버튼. 글자(아이콘) 색만 다르다
  PLAIN: 'Plain',
  PLAIN_WEAK: 'PlainWeak',
});

export const BUTTON_SIZE = Object.freeze({
  S: 'S',
  M: 'M',
  L: 'L',
  XL: 'XL',
});

const {
  SOLID,
  GHOST,
  WEAK,
  CRITICAL,
  INFO_WEAK,
  DISABLED,
  PLAIN,
  PLAIN_WEAK,
} = BUTTON_VARIANT;

const { S, M, L, XL } = BUTTON_SIZE;

/**
 * 버튼 크기. 모든 variant가 S / M / L / XL 을 가진다.
 * 높이는 폰트와 상관없이 minHeight 로 정한다. height 로 고정하면 시스템 글자 크기를 키웠을 때 글자가 잘린다.
 *
 * inline-flex는 React Native에 없으므로
 * alignSelf: 'flex-start'로 content width를 사용합니다.
 */
const SIZE_STYLES = {
  [S]: {
    minHeight: 28,
    paddingHorizontal: padding.M,
    borderRadius: radius.S,
  },

  [M]: {
    minHeight: 36,
    paddingHorizontal: padding.L,
    borderRadius: radius.S,
  },

  [L]: {
    minHeight: 44,
    paddingHorizontal: padding.XL,
    borderRadius: radius.M,
  },

  [XL]: {
    minHeight: 52,
    paddingHorizontal: padding.XXL,
    borderRadius: radius.XL,
  },
};

const resolveSize = size => (SIZE_STYLES[size] ? size : S);

/**
 * Content=IconText: 글자 앞에 아이콘을 둔다.
 * 높이 · 라운딩 · 글자는 Text 와 같다.
 * 아이콘 쪽(왼쪽) 여백은 Text 보다 한 단계 작고, 오른쪽은 Text 와 같다.
 * S 아이콘 16 · 여백 6/8 / M 18 · 8/12 / L 20 · 12/16 / XL 22 · 16/20
 * 아이콘-글자 간격 4 (XL 만 8)
 */
const ICON_TEXT_SIZE_STYLES = {
  [S]: { iconSize: 16, gap: gap.S, paddingLeft: padding.S, paddingRight: padding.M },
  [M]: { iconSize: 18, gap: gap.S, paddingLeft: padding.M, paddingRight: padding.L },
  [L]: { iconSize: 20, gap: gap.S, paddingLeft: padding.L, paddingRight: padding.XL },
  [XL]: { iconSize: 22, gap: gap.M, paddingLeft: padding.XL, paddingRight: padding.XXL },
};

/**
 * Content=Icon 크기. 정사각형이고 아이콘을 가운데에 둔다.
 * S 28 · 아이콘 20 / M 36 · 24 / L 44 · 28 / XL 52 · 32
 * 라운딩은 Text 와 같다. hitSlop 으로 터치 영역을 44 에 맞춘다
 */
const ICON_SIZE_STYLES = {
  [S]: { box: 28, iconSize: 20, borderRadius: radius.S, hitSlop: 8 },
  [M]: { box: 36, iconSize: 24, borderRadius: radius.S, hitSlop: 4 },
  [L]: { box: 44, iconSize: 28, borderRadius: radius.M, hitSlop: 0 },
  [XL]: { box: 52, iconSize: 32, borderRadius: radius.XL, hitSlop: 0 },
};

/**
 * Font + Size typography
 *
 * 교보는 S 사이즈의 Solid / Ghost 에만 있다. 나머지 조합은 font 와 상관없이 SUIT.
 *
 * S       Kyobo = kyoboBodyMedium / SUIT = suitBodyMedium400
 * M       SUIT  = suitBodyMedium600
 * L/XL    SUIT  = suitBodyLarge600
 */
const KYOBO_VARIANTS_BY_SIZE = {
  [S]: [SOLID, GHOST],
};

const resolveFont = (variant, size, font) =>
  KYOBO_VARIANTS_BY_SIZE[size]?.includes(variant)
    ? normalizeFont(font)
    : FONT.SUIT;

const TYPOGRAPHY_STYLES = {
  [S]: {
    [FONT.KYOBO]: typo.kyoboBodyMedium,
    [FONT.SUIT]: typo.suitBodyMedium400,
  },

  [M]: {
    [FONT.SUIT]: typo.suitBodyMedium600,
  },

  [L]: {
    [FONT.SUIT]: typo.suitBodyLarge600,
  },

  [XL]: {
    [FONT.SUIT]: typo.suitBodyLarge600,
  },
};

/**
 * Variant는 색상 / stroke만 담당합니다.
 * padding, radius, typography는 size에서 담당합니다.
 */
const VARIANT_STYLES = {
  [SOLID]: {
    container: {
      backgroundColor: colors.fillNeutralStrong,
      borderWidth: 0,
    },

    text: {
      color: colors.fgNeutralInverted,
    },
  },

  [GHOST]: {
    container: {
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderColor: colors.strokeNeutralPrimary,
    },

    text: {
      color: colors.fgNeutralPrimary,
    },
  },

  [WEAK]: {
    container: {
      backgroundColor: colors.fillNeutralWeak,
      borderWidth: 0,
    },

    text: {
      color: colors.fgNeutralPrimary,
    },
  },

  [CRITICAL]: {
    container: {
      backgroundColor: colors.fillCriticalStrong,
      borderWidth: 0,
    },

    text: {
      color: colors.fgNeutralInverted,
    },
  },

  [INFO_WEAK]: {
    container: {
      backgroundColor: colors.fillInfoWeak,
      borderWidth: 0,
    },

    text: {
      color: colors.fgInfo,
    },
  },

  [DISABLED]: {
    container: {
      backgroundColor: colors.fillNeutralWeak,
      borderWidth: 0,
    },

    text: {
      color: colors.fgDisabled,
    },
  },

  [PLAIN]: {
    container: {
      backgroundColor: 'transparent',
      borderWidth: 0,
    },

    text: {
      color: colors.fgNeutralPrimary,
    },
  },

  [PLAIN_WEAK]: {
    container: {
      backgroundColor: 'transparent',
      borderWidth: 0,
    },

    text: {
      color: colors.fgNeutralQuaternary,
    },
  },
};

/**
 * 눌렀을 때 배경. 시스템 컬러의 *Press 토큰을 쓴다.
 * Ghost 는 press 배경이 없고, Disabled 는 눌리지 않는다.
 */
const PRESSED_CONTAINER_STYLES = {
  [SOLID]: { backgroundColor: colors.fillNeutralStrongPress },
  [WEAK]: { backgroundColor: colors.fillNeutralWeakPress },
  [CRITICAL]: { backgroundColor: colors.fillCriticalStrongPress },
  [INFO_WEAK]: { backgroundColor: colors.fillInfoWeakPress },
  // 배경이 없어 press 색 대신 흐려지게 한다
  [PLAIN]: { opacity: 0.6 },
  [PLAIN_WEAK]: { opacity: 0.6 },
};

// variant 가 바뀔 때(예: 팔로우 Solid → 팔로잉 Ghost) 이전 모습이 이 시간 동안 흐려지며 새 모습으로 넘어간다
const VARIANT_TRANSITION_TIMING = { duration: 380, easing: Easing.inOut(Easing.cubic) };

const resolveVariant = variant => {
  if (VARIANT_STYLES[variant]) {
    return variant;
  }

  return SOLID;
};

export const Button = ({
  children,

  // 'share' · { name, variant } · 완성된 엘리먼트.
  // 글자(children) 없이 주면 Content=Icon, 글자와 함께 주면 Content=IconText 로 그린다
  icon,
  // 아이콘 색을 type 색 대신 쓸 때 (사진 위 흰 아이콘 등)
  iconColor,

  variant = SOLID,
  size,
  font = FONT.KYOBO,

  disabled = false,
  // 요청을 기다리는 동안 글자 대신 로딩 모양을 보이고 누를 수 없게 한다
  loading = false,

  onPress,

  style,
  textStyle,

  // variant 가 바뀌는 순간 투명 배경(Ghost) 쪽 모습을 그릴 때 깔 색. 버튼이 놓인 화면 배경색과 같게 둔다
  transitionBackdropColor = colors.bgSurface,

  ...props
}) => {
  const currentVariant = resolveVariant(variant);
  const currentSize = resolveSize(size);
  const hasIcon = icon != null;
  const hasText = children != null && children !== false && children !== '';
  // Content=Icon (아이콘만) / IconText (아이콘 + 글자) / Text (글자만)
  const isIconContent = hasIcon && !hasText;
  const isIconTextContent = hasIcon && hasText;

  // IconText 는 Figma 에 SUIT 만 있다
  const currentFont = isIconTextContent
    ? FONT.SUIT
    : resolveFont(currentVariant, currentSize, font);

  const variantStyle = VARIANT_STYLES[currentVariant];
  const iconTextSizeStyle = ICON_TEXT_SIZE_STYLES[currentSize];
  const iconSizeStyle = ICON_SIZE_STYLES[currentSize];
  const sizeStyle = isIconContent
    ? {
      width: iconSizeStyle.box,
      height: iconSizeStyle.box,
      borderRadius: iconSizeStyle.borderRadius,
    }
    : isIconTextContent
      ? {
        minHeight: SIZE_STYLES[currentSize].minHeight,
        borderRadius: SIZE_STYLES[currentSize].borderRadius,
        paddingLeft: iconTextSizeStyle.paddingLeft,
        paddingRight: iconTextSizeStyle.paddingRight,
        flexDirection: 'row',
        gap: iconTextSizeStyle.gap,
      }
      : SIZE_STYLES[currentSize];

  const typographyStyle =
    TYPOGRAPHY_STYLES[currentSize][currentFont] ??
    TYPOGRAPHY_STYLES[currentSize][FONT.SUIT];

  /**
   * Disabled variant 자체가 터치 불가능해야 하고,
   * disabled prop을 직접 전달한 경우에도 터치 불가능합니다.
   */
  const isDisabled =
    disabled ||
    currentVariant === DISABLED;

  // 로딩 중에는 모습은 그대로 두고 누르는 것만 막는다
  const isPressable = !isDisabled && !loading;

  const resolvedIconColor = isDisabled
    ? colors.fgDisabled
    : iconColor ?? variantStyle.text.color;

  /*
   * variant 전환 크로스페이드.
   * 새 variant 는 바로 그리고, 그 위에 직전 모습(배경 · 테두리 · 글자)을 한 겹 덮어 두었다가 흐리게 걷어낸다.
   * 글자도 바뀌는 경우(팔로우 → 팔로잉)가 있어서 직전 children 도 같이 기억한다.
   *
   * 바뀐 것을 렌더 중에 알아채 같은 커밋에 덮개를 붙인다.
   * (effect 에서 붙이면 새 모습이 한 프레임 먼저 보여 전환이 아니라 깜빡임처럼 보인다)
   */
  const [renderedVariant, setRenderedVariant] = useState(currentVariant);
  const [transition, setTransition] = useState(null);
  // 마지막으로 화면에 그려진 글자 (variant 가 바뀌는 순간의 '직전 글자')
  const committedChildrenRef = useRef(children);

  if (renderedVariant !== currentVariant) {
    setTransition({
      id: (transition?.id ?? 0) + 1,
      from: { variant: renderedVariant, children: committedChildrenRef.current },
    });
    setRenderedVariant(currentVariant);
  }

  useEffect(() => {
    committedChildrenRef.current = children;
  });

  const handleTransitionEnd = useCallback(id => {
    setTransition(current => (current?.id === id ? null : current));
  }, []);

  // 테두리가 있는 variant(Ghost)도 Figma 처럼 테두리를 안쪽에 그려, 다른 variant 와 크기를 같게 맞춘다
  const borderWidth = variantStyle.container.borderWidth ?? 0;
  const sizeWithBorderStyle = borderWidth > 0 && !isIconContent
    ? isIconTextContent
      ? {
        ...sizeStyle,
        paddingLeft: sizeStyle.paddingLeft - borderWidth,
        paddingRight: sizeStyle.paddingRight - borderWidth,
      }
      : {
        ...sizeStyle,
        paddingHorizontal: sizeStyle.paddingHorizontal - borderWidth,
      }
    : sizeStyle;

  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityState={{
        ...props.accessibilityState,
        disabled: isDisabled,
        busy: loading,
      }}
      disabled={!isPressable}
      onPress={isPressable ? onPress : undefined}
      hitSlop={props.hitSlop ?? (isIconContent ? iconSizeStyle.hitSlop : undefined)}
      style={state => [
        styles.container,
        sizeWithBorderStyle,
        variantStyle.container,
        state.pressed && isPressable && PRESSED_CONTAINER_STYLES[currentVariant],
        typeof style === 'function'
          ? style(state)
          : style,
      ]}
    >
      {/* 로딩 중에도 글자 자리를 그대로 두어 버튼 크기가 바뀌지 않게 한다 */}
      {isIconTextContent && (
        <View
          pointerEvents="none"
          style={[
            { width: iconTextSizeStyle.iconSize, height: iconTextSizeStyle.iconSize },
            loading && styles.hidden,
          ]}
        >
          {renderIcon(icon, {
            size: iconTextSizeStyle.iconSize,
            color: resolvedIconColor,
          })}
        </View>
      )}

      {isIconContent ? (
        <View
          pointerEvents="none"
          style={[
            { width: iconSizeStyle.iconSize, height: iconSizeStyle.iconSize },
            loading && styles.hidden,
          ]}
        >
          {renderIcon(icon, {
            size: iconSizeStyle.iconSize,
            color: resolvedIconColor,
          })}
        </View>
      ) : (
        <FontFallbackText
          numberOfLines={1}
          style={[
            typographyStyle,
            variantStyle.text,
            textStyle,
            loading && styles.hidden,
          ]}
        >
          {children}
        </FontFallbackText>
      )}

      {loading && (
        <View style={styles.loadingLayer} pointerEvents="none">
          <ActivityIndicator color={variantStyle.text.color} />
        </View>
      )}

      {transition && !isIconContent && (
        <VariantFadeOutLayer
          key={transition.id}
          id={transition.id}
          fromVariantStyle={VARIANT_STYLES[transition.from.variant]}
          borderRadius={sizeStyle.borderRadius}
          // 덮개는 새 variant 의 테두리 바깥까지 버튼 전체를 덮는다
          inset={-borderWidth}
          backdropColor={transitionBackdropColor}
          typographyStyle={typographyStyle}
          textStyle={textStyle}
          // IconText 는 직전 모습에 아이콘도 직전 type 색으로 같이 그린다
          icon={isIconTextContent ? icon : null}
          iconSize={iconTextSizeStyle.iconSize}
          iconColor={iconColor}
          contentGap={iconTextSizeStyle.gap}
          onEnd={handleTransitionEnd}
        >
          {transition.from.children}
        </VariantFadeOutLayer>
      )}
    </Pressable>
  );
};

/* 직전 variant 모습. 처음 그려질 때 완전히 보였다가 서서히 사라진다 */
const VariantFadeOutLayer = ({
  id,
  fromVariantStyle,
  borderRadius,
  inset,
  backdropColor,
  typographyStyle,
  textStyle,
  icon,
  iconSize,
  iconColor,
  contentGap,
  onEnd,
  children,
}) => {
  const opacity = useSharedValue(1);

  useEffect(() => {
    opacity.value = withTiming(0, VARIANT_TRANSITION_TIMING, finished => {
      if (finished) scheduleOnRN(onEnd, id);
    });
  }, [id, onEnd, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.transitionLayer,
        { top: inset, right: inset, bottom: inset, left: inset, borderRadius },
        fromVariantStyle.container,
        // 투명 배경이었다면 화면 배경색을 깔아, 새 배경이 순간 드러나지 않고 서서히 비치게 한다
        fromVariantStyle.container.backgroundColor === 'transparent' && {
          backgroundColor: backdropColor,
        },
        icon != null && { flexDirection: 'row', gap: contentGap },
        animatedStyle,
      ]}
    >
      {icon != null && (
        <View style={{ width: iconSize, height: iconSize }}>
          {renderIcon(icon, {
            size: iconSize,
            color: iconColor ?? fromVariantStyle.text.color,
          })}
        </View>
      )}

      <FontFallbackText
        numberOfLines={1}
        style={[typographyStyle, fromVariantStyle.text, textStyle]}
      >
        {children}
      </FontFallbackText>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignSelf: 'flex-start',

    justifyContent: 'center',
    alignItems: 'center',
  },

  // 버튼 전체를 덮는 직전 모습. 가운데 정렬이라 글자가 새 글자와 같은 자리에 겹친다
  transitionLayer: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
  },

  hidden: {
    opacity: 0,
  },

  // 글자 자리 위 가운데에 로딩 모양을 겹친다
  loadingLayer: {
    ...StyleSheet.absoluteFill,

    justifyContent: 'center',
    alignItems: 'center',
  },
});