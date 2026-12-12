import { memo, useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import ProfileImg from '../../../shared/components/atomic/ProfileImg';
import { colors } from '../../../shared/styles/color';
import { gap, padding, radius } from '../../../shared/styles/token';
import { typo } from '../../../shared/styles/typo';
import { formatDate } from '../../../shared/utils/dateUtils';
import CdCover from '../../../shared/components/atomic/CdCover';
import { StampImage } from '../../../shared/components/content/Stamp';
import DotMatrixText from './DotMatrixText';
import Letter, { LETTER_ASPECT_RATIO } from '../../../shared/components/content/Letter';
import useResolvedEnvelope from '../hooks/useResolvedEnvelope';
import Icon from '../../../shared/components/icon/Icon';
import Skeleton from '../../../shared/components/feedback/Skeleton';

// 봉투 영역이 나타나는 시간
const ENVELOPE_FADE_DURATION = 180;

// 왼쪽 봉투 영역 (디자인 149 x 81.2). 봉투(112) 뒤로 CD(80)가 오른쪽에 반쯤 나와 있다
const CARD_LETTER_WIDTH = 112;
const CARD_LETTER_HEIGHT = CARD_LETTER_WIDTH / LETTER_ASPECT_RATIO;
const CD_SIZE = 80;
const ENVELOPE_AREA_WIDTH = 149;
// 안 읽은 편지는 CD 자리에 우표(44 x 64)가 봉투 뒤로 나와 있다. 봉투 높이 안에서 세로 가운데, 4도 기울임
const STAMP_WIDTH = 44;
const STAMP_HEIGHT = 64;

// 카드 높이: 디자인 기준 padding 포함 142. read/unread 모두 동일하게 고정 (가린 편지는 제외)
const CARD_HEIGHT = 142;

// unread dot 격자. 크기는 모두 같고, 제목/가수 글자 모양에 해당하는 dot만 색을 바꾼다.
// rowPitch = dot 높이 + 줄 사이 여백 → 3줄 높이는 DOT_ROWS * rowPitch 가 된다.
const TITLE_DOT = { dotSize: 3, colGap: 1, rowPitch: 5 }; // 3줄 15px + padding 4px = 19px
const SINGER_DOT = { dotSize: 2, colGap: 2, rowPitch: 4 }; // 3줄 12px + padding 4px = 16px

// 흰 카드 배경에 묻히는 흰 봉투인지. 봉투 대표 색(envelopeData colors[].color)이 #ffffff 일 때만 흰 봉투로 본다
function isWhiteColor(hex) {
  return hex?.toLowerCase() === '#ffffff';
}

/**
 * 받은 편지 / 보낸 편지 카드.
 * 백엔드에서 편지 1건에 대한 정보를 letter 객체로 넘겨준다고 가정한다.
 *
 * @param {object}   [letter]
 * @param {string}   [letter.profileImageUri] 상대 프로필 이미지 (받은 편지: 보낸 사람, 보낸 편지: 받는 사람)
 * @param {string}   [letter.nickname]        상대 이름 (받은 편지: 보낸 사람, 보낸 편지: 받는 사람)
 * @param {boolean}  [letter.isWithdrawn]     상대가 탈퇴한 회원인지 (프로필 사진을 탈퇴 회원 이미지로 고정)
 * @param {boolean}  [letter.isRestricted]    상대가 이용 제한된 회원인지 (탈퇴한 회원과 같은 모양으로 보여준다)
 * @param {boolean}  [letter.isBlinded]       운영자가 가린 편지인지 (음악 · 봉투 · 우표 대신 안내 문구만 보여준다)
 * @param {string|number|Date} [letter.receivedAt] 받은 날짜 (= deliveryAt)
 * @param {string|number|Date} [letter.createdAt]  작성 날짜 (보낸 편지에서 receivedAt 앞에 함께 표기)
 * @param {boolean}  [letter.isSent]          보낸 편지 여부 (보낸 편지는 읽음 여부와 관계없이 점으로 가리지 않음)
 * @param {boolean}  [letter.isRead]          읽음 여부 (type 미지정 시 이 값으로 결정)
 * @param {boolean}  [letter.isSelf]          나에게 쓴 편지 여부
 * @param {{ title?: string, singer?: string, artworkUri?: string }} [letter.music] 음악 정보 (artworkUri: 앨범 커버, CD에 사용)
 * @param {{ pattern?: string, color?: string, stamp?: string }} [letter.envelope] 봉투 패턴/색상/우표 id (envelopeData 기준)
 * @param {'read' | 'unread'} [type] letter.isRead 대신 강제 지정할 때
 * @param {boolean} [showType] 받은 / 보낸 / 나에게 쓴 편지 칩을 보여줄지. 편지 종류가 섞여 있는 '전체' 목록에서만 켠다.
 *   켜져 있으면 나에게 쓴 편지는 이름 뒤에 '(나)'를 붙인다
 * @param {() => void} [onPress]
 * @param {() => void} [onPressEnvelope] 봉투 영역을 누르면 카드 onPress 대신 호출 (봉투 크게 보기)
 * @param {import('react-native').StyleProp<import('react-native').ViewStyle>} [style]
 */
function Card({ letter = {}, type, showType = true, onPress, onPressEnvelope, style }) {
  const {
    profileImageUri,
    nickname = '',
    isWithdrawn,
    isRestricted,
    isBlinded,
    receivedAt,
    createdAt,
    isSent,
    isRead,
    isSelf,
  } = letter;
  const music = letter.music ?? {};
  const { FrontSvg, FlapSvg, StampSvg, color: envelopeColor } = useResolvedEnvelope(letter.envelope);
  const isWhiteEnvelope = isWhiteColor(envelopeColor?.color);

  const resolvedType = type ?? (isSent || isRead ? 'read' : 'unread');
  // 받은 / 보낸 / 나에게 쓴 편지 칩
  const typeChip = isSelf
    ? { icon: 'pencil', label: '나에게 쓴 편지' }
    : isSent
      ? { icon: 'send', label: '보낸 편지' }
      : { icon: 'inbox', label: '받은 편지' };
  // 여러 종류가 섞인 목록에서는 나에게 쓴 편지를 이름 뒤 '(나)'로 구분한다
  const displayName = showType && isSelf ? `${nickname} (나)` : nickname;
  const isReadType = resolvedType === 'read';
  const title = music.title ?? '';
  const singer = music.singer ?? '';

  // 보낸 편지는 '작성 날짜 > 도착 날짜'. 같은 날이면 날짜 하나만 쓴다
  const receivedDate = formatDate(receivedAt);
  const sentDate = formatDate(createdAt);
  const dateText = isSent && sentDate !== receivedDate ? `${sentDate} > ${receivedDate}` : receivedDate;

  const Container = onPress ? Pressable : View;

  // 봉투 · CD 를 봉투가 다 그려진 뒤 한꺼번에 짧게 나타나게 한다 (한 겹씩 튀어나오지 않게)
  const envelopeOpacity = useSharedValue(0);
  const envelopeFadeStyle = useAnimatedStyle(() => ({ opacity: envelopeOpacity.value }));
  const handleLetterReady = useCallback(() => {
    envelopeOpacity.value = withTiming(1, { duration: ENVELOPE_FADE_DURATION });
  }, [envelopeOpacity]);

  // 이용 제한된 회원은 탈퇴한 회원처럼 탈퇴 회원 이미지 · 흐린 이름으로 보여준다
  const isInactiveUser = Boolean(isWithdrawn || isRestricted);

  return (
    <Container
      style={[styles.card, !isBlinded && styles.cardFixedHeight, style]}
      {...(onPress ? { onPress } : null)}
    >
      {/* 상대 프로필 */}
      <View style={styles.profileContainer}>
        <ProfileImg imageUri={profileImageUri} isWithdrawn={isInactiveUser} size="S" />
        <Text style={[styles.nickname, isInactiveUser && styles.withdrawnNickname]} numberOfLines={1}>
          {displayName}
        </Text>
      </View>

      <View style={styles.body}>
        {/* 봉투 + 뒤로 나온 CD(읽은 편지 · 보낸 편지) 또는 우표(안 읽은 편지). 가린 편지는 보여주지 않는다.
            봉투가 다 그려진 뒤(onReady) CD · 우표와 함께 한꺼번에 나타난다 */}
        {/* 봉투 영역을 누르면 카드 대신 봉투 크게 보기(onPressEnvelope)가 눌린다 */}
        {!isBlinded && (
          <Pressable
            onPress={onPressEnvelope}
            disabled={!onPressEnvelope}
            accessibilityRole={onPressEnvelope ? 'button' : undefined}
            accessibilityLabel={onPressEnvelope ? '봉투 크게 보기' : undefined}
          >
            <Animated.View style={[styles.envelopeArea, envelopeFadeStyle]}>
              {isReadType ? (
                <CdCover imageUri={music.artworkUri} size={CD_SIZE} style={styles.cd} />
              ) : (
                <StampImage StampSvg={StampSvg} style={styles.stamp} pointerEvents="none" />
              )}
              <Letter
                onReady={handleLetterReady}
                type="front"
                BackgroundSvg={FrontSvg}
                FlapSvg={FlapSvg}
                shadow={false}
                style={styles.letter}
              />
              {/* 흰 봉투는 흰 카드에 묻히므로 그림자 대신 둘레에 옅은 선을 그린다. 봉투 그림이 테두리를 덮지 않게 위에 겹친다 */}
              {isWhiteEnvelope && <View pointerEvents="none" style={styles.letterStroke} />}
            </Animated.View>
          </Pressable>
        )}

        <View style={styles.infoContainer}>
          {/* 가린 편지는 음악 대신 안내 문구 */}
          {isBlinded ? (
            <Text style={styles.blindedText} numberOfLines={1}>
              운영정책에 따라 삭제된 편지예요.
            </Text>
          ) : (
            <View style={styles.musicContainer}>
              <View style={styles.title}>
                {isReadType ? (
                  <Text style={styles.titleText} numberOfLines={1}>
                    {title}
                  </Text>
                ) : (
                  <DotMatrixText
                    text={title}
                    {...TITLE_DOT}
                    baseColor={colors.strokeNeutralQuaternary}
                    fillColor={colors.fgNeutralTertiary}
                  />
                )}
              </View>

              <View style={styles.singer}>
                {isReadType ? (
                  <Text style={styles.singerText} numberOfLines={1}>
                    {singer}
                  </Text>
                ) : (
                  <DotMatrixText
                    text={singer}
                    {...SINGER_DOT}
                    baseColor={colors.strokeNeutralQuaternary}
                    fillColor={colors.fgNeutralTertiary}
                  />
                )}
              </View>
            </View>
          )}

          {/* 날짜 + 받은 / 보낸 편지 칩 */}
          <View style={styles.captionContainer}>
            <Text style={styles.caption} numberOfLines={1}>
              {dateText}
            </Text>
            {showType && (
              <View style={styles.typeChip}>
                <Icon name={typeChip.icon} size={16} color={colors.fgNeutralPrimary} />
                <Text style={styles.typeChipText}>{typeChip.label}</Text>
              </View>
            )}
          </View>
        </View>
      </View>
    </Container>
  );
}

const styles = StyleSheet.create({
  // Figma: content/Card. column, padding L, gap L, radius M
  card: {
    width: '100%',
    padding: padding.L,
    gap: gap.L,
    borderRadius: radius.M,
    backgroundColor: colors.bgSurface,
  },
  // 봉투가 있는 카드만 높이 고정. 가린 편지는 봉투가 없으므로 내용 높이에 맞춘다
  cardFixedHeight: {
    height: CARD_HEIGHT,
  },

  // 프로필: row, gap M
  profileContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.M,
  },
  nickname: {
    flex: 1,
    color: colors.fgNeutralPrimary,
    ...typo.suitBodyLarge600,
  },
  // 탈퇴한 회원 이름 '(탈퇴한 회원)'
  withdrawnNickname: {
    color: colors.fgDisabled,
  },

  // 봉투 영역 + 음악 정보: row, gap L
  body: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: gap.L,
  },

  envelopeArea: {
    width: ENVELOPE_AREA_WIDTH,
    height: CARD_LETTER_HEIGHT,
  },
  // CD는 봉투 뒤, 영역 오른쪽 끝에 붙는다
  cd: {
    position: 'absolute',
    top: 0,
    right: 0,
  },
  // 우표도 봉투 뒤, 영역 오른쪽 끝에 붙는다
  stamp: {
    position: 'absolute',
    top: (CARD_LETTER_HEIGHT - STAMP_HEIGHT) / 2,
    right: 0,
    width: STAMP_WIDTH,
    height: STAMP_HEIGHT,
    transform: [{ rotate: '4deg' }],
  },
  // 봉투 바깥 그림자는 카드 안에서 무거워 그리지 않는다 (Letter shadow={false})
  letter: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: CARD_LETTER_WIDTH,
    height: CARD_LETTER_HEIGHT,
  },
  letterStroke: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: CARD_LETTER_WIDTH,
    height: CARD_LETTER_HEIGHT,
    borderWidth: 0.5,
    borderColor: colors.strokeNeutralQuaternary,
  },

  // 음악 정보 + 날짜: column, gap L
  infoContainer: {
    flex: 1,
    minWidth: 0,
    gap: gap.L,
  },

  // 제목 · 가수: column, gap XXS. 안 읽은 편지(점 글자)도 읽은 편지와 같은 높이를 쓴다
  musicContainer: {
    gap: padding.XXS,
  },
  title: {
    height: 24,
    justifyContent: 'center',
  },
  titleText: {
    color: colors.fgNeutralPrimary,
    ...typo.suitBodyLarge600,
  },
  singer: {
    height: 20,
    justifyContent: 'center',
  },
  singerText: {
    color: colors.fgNeutralSecondary,
    ...typo.suitBodySmall400,
  },
  // 가린 편지 안내 '운영정책에 따라 삭제된 편지예요.'
  blindedText: {
    color: colors.fgDisabled,
    ...typo.suitBodyMedium400,
  },

  // 날짜 + 칩: row, gap M
  captionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.M,
  },
  caption: {
    flexShrink: 1,
    color: colors.fgNeutralTertiary,
    ...typo.suitCaptionMedium400,
  },
  // 받은 / 보낸 편지 칩: padding XS, gap S, radius XS
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.S,
    padding: padding.XS,
    borderRadius: radius.XS,
    backgroundColor: colors.fillNeutralWeak,
  },
  typeChipText: {
    color: colors.fgNeutralPrimary,
    ...typo.suitCaptionSmall600,
  },
});

/**
 * 이 카드를 불러오는 동안 같은 자리에 두는 스켈레톤.
 * 위에 프로필 줄, 아래에 왼쪽 봉투 자리 + 음악 두 줄. 실제 카드와 같은 틀(card · body · envelopeArea)을 써서 자리가 어긋나지 않는다.
 * 날짜 · 편지 종류 칩은 단순하게 두려고 그리지 않는다 (카드 높이는 고정이라 자리는 그대로).
 * 여러 장을 둘 땐 Skeleton.Group 으로 감싼다.
 */
const CardSkeleton = memo(() => (
  <View style={[styles.card, styles.cardFixedHeight]}>
    <View style={styles.profileContainer}>
      <Skeleton width={24} height={24} />
      <Skeleton width={64} height={16} />
    </View>

    <View style={styles.body}>
      <View style={styles.envelopeArea}>
        <Skeleton width={CARD_LETTER_WIDTH} height={CARD_LETTER_HEIGHT} />
      </View>

      <View style={[styles.infoContainer, styles.musicContainer]}>
        <View style={styles.title}>
          <Skeleton width="80%" height={16} />
        </View>
        <View style={styles.singer}>
          <Skeleton width="50%" height={13} />
        </View>
      </View>
    </View>
  </View>
));

CardSkeleton.displayName = 'Card.Skeleton';

export default Object.assign(memo(Card), { Skeleton: CardSkeleton });
