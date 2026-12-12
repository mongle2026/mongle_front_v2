import { memo, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, Image } from 'react-native';
import Animated from 'react-native-reanimated';

import LetterBackground from '../../../assets/envelope/patterns/letter_cover_default.png';
import LetterFlap from '../../../assets/envelope/patterns/letter_flap_default.png';
import FlapShadow from '../../../assets/envelope/patterns/flap_shadow.png';
import LetterShadow from '../../../assets/envelope/patterns/letter_shadow.png';
import { colors } from '../../styles/color';
import { typo } from '../../styles/typo';
import { padding } from '../../styles/token';
import { StampImage } from './Stamp';
import FontFallbackText from '../atomic/FontFallbackText';
import { getSenderSuffix } from '../../utils/koreanUtils';

// 편지 원본 크기(320x232). 편지를 쓰는 다른 화면도 이 값으로 크기·비율을 맞춘다
export const LETTER_SIZE = Object.freeze({ width: 320, height: 232 });
export const LETTER_ASPECT_RATIO = LETTER_SIZE.width / LETTER_SIZE.height;
const FLAP_ASPECT_RATIO = 318 / 164;

const FLAP_INSET_RATIO = (LETTER_SIZE.width - 318) / LETTER_SIZE.width / 2;

// 배경이 살짝 기울어 보여 flap 오른쪽이 튀어나와 보이는 것을 보정하기 위해
// flap 전체를 왼쪽으로 살짝 이동시킨다 (wrapper 너비 기준 비율).
const FLAP_SHIFT_RATIO = 0.0023;
const FLAP_LEFT_INSET_RATIO = FLAP_INSET_RATIO - FLAP_SHIFT_RATIO;
const FLAP_RIGHT_INSET_RATIO = FLAP_INSET_RATIO + FLAP_SHIFT_RATIO;

// flap 각도 미세 조정용. 필요하면 이 값만 바꿔서 테스트한다 (기본 0 = 회전 없음).
const FLAP_ROTATE_DEG = -0.33;
const FLAP_ROTATE_TRANSFORM = [{ rotate: `${FLAP_ROTATE_DEG}deg` }];

// 위 인셋 · 이동 · 회전 보정은 기본 PNG(318x164) 용이다.
// 봉투 SVG 덮개는 앞면과 너비가 같게(308.99) 그려져 있어 보정 없이 꽉 채워 올린다
const SVG_FLAP_ASPECT_RATIO = 308.99 / 157.68;

// 우표 원본 비율(59 : 88) — 너비만 72px 로 고정하고 높이는 비율로
export const STAMP_ASPECT_RATIO = 59 / 88;

export const FLAP_SHADOW_PAD = { left: 0.15, right: 0.15, top: 0.22, bottom: 0.28 };
const LETTER_SHADOW_PAD = { left: 0.12, right: 0.12, top: 0.12, bottom: 0.16 };

function Letter({
  type = 'front',
  BackgroundSvg,
  FlapSvg,
  StampSvg,
  recipient = '',
  sender = '',
  isSenderWithdrawn = false,
  // 어두운 봉투(envelopeData 의 isDark)면 이름을 밝은 색으로
  isDark = false,
  style,
  flapStyle,
  // 봉투 바깥 그림자(PNG). 편지함 카드처럼 그림자가 무거워 보이는 곳에서 끈다
  shadow = true,
  // 봉투의 모든 겹(바탕 · 그림자 · 덮개)을 그릴 준비가 끝났을 때 한 번 불린다. 봉투 위에 올리는 것(CD · 우표)을 같이 보여줄 때 쓴다
  onReady,
}) {
  const isBack = type === 'back';
  const isSvgFlap = Boolean(FlapSvg);
  const nameStyle = isDark ? [styles.name, styles.nameOnDark] : styles.name;

  const [wrapperSize, setWrapperSize] = useState(null);
  const [flapSize, setFlapSize] = useState(null);

  // 그림자 · 덮개는 크기를 잰 뒤에야 그려서, 그대로 두면 바탕 → 그림자 → 덮개 순서로 한 겹씩 나타난다.
  // 크기를 다 잴 때까지 봉투 전체를 숨겼다가 한 번에 보여준다
  const isReady = Boolean(wrapperSize) && (isBack || Boolean(flapSize));

  useEffect(() => {
    if (isReady) onReady?.();
  }, [isReady, onReady]);

  // 크기를 재느라(onLayout) 마운트 직후 몇 번 다시 렌더링되는데, 그때 봉투 SVG(요소 수가 많다)는
  // 다시 그리지 않도록 엘리먼트를 고정한다
  const backgroundSvgElement = useMemo(
    () => (BackgroundSvg ? <BackgroundSvg width="100%" height="100%" preserveAspectRatio="none" /> : null),
    [BackgroundSvg],
  );
  const flapSvgElement = useMemo(
    () => (FlapSvg ? <FlapSvg width="100%" height="100%" preserveAspectRatio="none" /> : null),
    [FlapSvg],
  );

  return (
    <View
      style={[styles.wrapper, style, !isReady && styles.hidden]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setWrapperSize({ width, height });
      }}
    >
      {shadow && wrapperSize ? (
        <Image
          source={LetterShadow}
          style={paddedBoxStyle(wrapperSize, LETTER_SHADOW_PAD)}
          resizeMode="stretch"
          pointerEvents="none"
        />
      ) : null}

      {/* 배경: 넘겨받은 SVG 우선, 없으면 기본 PNG. wrapper 전체(컴포넌트 전체)를 채운다. */}
      <View
        style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}
        pointerEvents="none"
      >
        {backgroundSvgElement ?? (
          <Image
            source={LetterBackground}
            style={StyleSheet.absoluteFill}
            resizeMode="stretch"
          />
        )}
      </View>

      {isBack ? (
        <View style={styles.card}>
          <View style={styles.section}>
            <View style={styles.container}>
              <FontFallbackText style={nameStyle} numberOfLines={1}>
                {recipient ? `${recipient}에게` : ''}
              </FontFallbackText>
              <FontFallbackText style={nameStyle} numberOfLines={1}>
                {/* 탈퇴한 회원 이름은 '(탈퇴한 회원)'이라 받침으로 정하지 않고 '이가'로 고정한다 */}
                {sender ? `${sender}${isSenderWithdrawn ? '이가' : getSenderSuffix(sender)}` : ''}
              </FontFallbackText>
            </View>

            <StampImage
              StampSvg={StampSvg}
              style={styles.stamp}
              pointerEvents="none"
            />
          </View>
        </View>
      ) : null}

      {/* flap은 card(paddingHorizontal 있음)가 아닌 wrapper 바로 아래 배치해
          배경과 동일한 기준 너비(320px 대비 318px)를 갖도록 한다. */}
      {!isBack ? (
        <Animated.View
          style={[StyleSheet.absoluteFill, flapStyle]}
          pointerEvents="none"
        >
          {flapSize && wrapperSize ? (
            <Image
              source={FlapShadow}
              style={[
                paddedBoxStyle(
                  flapSize,
                  FLAP_SHADOW_PAD,
                  isSvgFlap ? 0 : -FLAP_SHIFT_RATIO * wrapperSize.width,
                ),
                !isSvgFlap && { transform: FLAP_ROTATE_TRANSFORM },
              ]}
              resizeMode="stretch"
              pointerEvents="none"
            />
          ) : null}

          <View
            style={[styles.flapBox, isSvgFlap && styles.svgFlapBox]}
            pointerEvents="none"
            onLayout={(e) => {
              const { width, height } = e.nativeEvent.layout;
              setFlapSize({ width, height });
            }}
          >
            {flapSvgElement ?? (
              <Image source={LetterFlap} style={StyleSheet.absoluteFill} resizeMode="stretch" />
            )}
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}

/* box(실측 width/height) 기준으로 pad 비율만큼 바깥으로 번진 절대 위치 스타일을 만든다.
 * left/right/top/bottom 을 퍼센트 문자열이 아닌 계산된 숫자(px)로 넘겨,
 * transform: scale 없이도 좌우/상하 대칭을 보장한다. */
function paddedBoxStyle(box, pad, shiftX = 0) {
  return {
    position: 'absolute',
    left: -pad.left * box.width + shiftX,
    top: -pad.top * box.height,
    width: box.width * (1 + pad.left + pad.right),
    height: box.height * (1 + pad.top + pad.bottom),
  };
}

const styles = StyleSheet.create({
  hidden: {
    opacity: 0,
  },

  // width: 320px / height: 232px 대신 비율(40:29)로. 부모가 width 를 정한다.
  wrapper: {
    width: '100%',
    aspectRatio: LETTER_ASPECT_RATIO,
  },
  card: {
    flex: 1,
    alignSelf: 'stretch',
    paddingVertical: padding.XL,
    paddingHorizontal: padding.XXL,
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },

  // type="front" : 봉투 덮개, wrapper(배경) 상단에 원본 비율로 고정.
  // 배경 320px 기준 flap 318px 이므로 좌우 각각 FLAP_INSET_RATIO 만큼 인셋.
  flapBox: {
    position: 'absolute',
    top: 0,
    left: `${FLAP_LEFT_INSET_RATIO * 100}%`,
    right: `${FLAP_RIGHT_INSET_RATIO * 100}%`,
    aspectRatio: FLAP_ASPECT_RATIO,
    overflow: 'hidden',
    transform: FLAP_ROTATE_TRANSFORM,
  },
  svgFlapBox: {
    left: 0,
    right: 0,
    aspectRatio: SVG_FLAP_ASPECT_RATIO,
    transform: [],
  },

  // type="back" : section 안에 container + stamp 를 나란히
  section: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-start',
    flex: 1,
    alignSelf: 'stretch',
  },
  container: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    flex: 1,
  },
  // recipient / sender 동일 스타일 (Kyobo2025/title/titleSmall)
  name: {
    alignSelf: 'stretch',
    color: colors.fgNeutralPrimary,
    ...typo.kyoboTitleSmall,
  },
  nameOnDark: {
    color: colors.fgNeutralInverted,
  },
  // width 72px 고정, 높이는 원본 비율.
  stamp: {
    width: 72,
    aspectRatio: STAMP_ASPECT_RATIO,
  },
});

export default memo(Letter);
