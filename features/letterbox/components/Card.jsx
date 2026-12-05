import { memo, useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import ProfileImg from '../../../shared/components/atomic/ProfileImg';
import { colors } from '../../../shared/styles/color';
import { gap, padding, radius } from '../../../shared/styles/token';
import { typo } from '../../../shared/styles/typo';
import { formatDate } from '../../../shared/utils/dateUtils';
import CdCover from '../../../shared/components/atomic/CdCover';
import DotMatrixText from './DotMatrixText';
import Letter, { LETTER_ASPECT_RATIO } from '../../../shared/components/content/Letter';
import { StampImage } from '../../../shared/components/content/Stamp';
import useResolvedEnvelope from '../hooks/useResolvedEnvelope';
import Icon from '../../../shared/components/icon/Icon';
import Skeleton from '../../../shared/components/feedback/Skeleton';

// 봉투 영역이 나타나는 시간
const ENVELOPE_FADE_DURATION = 180;

// 두 번째 컨테이너의 편지 봉투. 공유 Letter를 카드 폭에 맞춰 축소해서 사용.
const CARD_LETTER_WIDTH = 120;
const CARD_LETTER_HEIGHT = Math.round(CARD_LETTER_WIDTH / LETTER_ASPECT_RATIO); // 원본 비율 유지

// 카드 높이: 디자인 기준 padding 포함 143px. read/unread 모두 동일하게 고정 (가린 편지는 제외).
const CARD_HEIGHT = 143;
// read 카드에서 우표 자리에 들어가는 CD 지름 (디자인 80x80)
const CD_SIZE = 80;
// 우표(44x64)는 봉투와 48px 겹친다. CD는 우표보다 16px 높으므로 64px 겹쳐 하단 위치를 우표와 맞춘다.
const STAMP_OVERLAP = 48;
const CD_OVERLAP = STAMP_OVERLAP + (CD_SIZE - 64);

// unread dot 격자. 크기는 모두 같고, 제목/가수 글자 모양에 해당하는 dot만 색을 바꾼다.
// rowPitch = dot 높이 + 줄 사이 여백 → 3줄 높이는 DOT_ROWS * rowPitch 가 된다.
const TITLE_DOT = { dotSize: 3, colGap: 1, rowPitch: 5 }; // 3줄 15px + padding 4px = 19px
const SINGER_DOT = { dotSize: 2, colGap: 2, rowPitch: 4 }; // 3줄 12px + padding 4px = 16px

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
 * @param {{ title?: string, singer?: string, artworkUri?: string }} [letter.music] 음악 정보 (artworkUri: 앨범 커버, CD에 사용)
 * @param {{ pattern?: string, color?: string, stamp?: string }} [letter.envelope] 봉투 패턴/색상/우표 id (envelopeData 기준)
 * @param {'read' | 'unread'} [type] letter.isRead 대신 강제 지정할 때
 * @param {() => void} [onPress]
 * @param {import('react-native').StyleProp<import('react-native').ViewStyle>} [style]
 */
function Card({ letter = {}, type, onPress, style }) {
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
  } = letter;
  const music = letter.music ?? {};
  const { FrontSvg, FlapSvg, StampSvg } = useResolvedEnvelope(letter.envelope);

  const resolvedType = type ?? (isSent || isRead ? 'read' : 'unread');
  const captionIconName = isSent ? 'send' : 'inbox';
  const isReadType = resolvedType === 'read';
  const title = music.title ?? '';
  const singer = music.singer ?? '';

  const Container = onPress ? Pressable : View;

  // 봉투 · CD · 우표를 봉투가 다 그려진 뒤 한꺼번에 짧게 나타나게 한다 (한 겹씩 튀어나오지 않게)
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
      {/* 첫 번째 컨테이너 */}
      <View style={styles.firstContainer}>
        {/* profile container */}
        <View style={styles.profileContainer}>
          <ProfileImg imageUri={profileImageUri} isWithdrawn={isInactiveUser} size="S" />
          <Text style={[styles.nickname, isInactiveUser && styles.withdrawnNickname]} numberOfLines={1}>
            {nickname}
          </Text>
        </View>

        {/* music container. 가린 편지는 음악 대신 안내 문구 */}
        {isBlinded ? (
          <Text style={styles.blindedText} numberOfLines={1}>
            운영정책에 따라 삭제된 편지예요.
          </Text>
        ) : (
          <View style={styles.musicContainer}>
            {/* title */}
            <View style={[styles.title, isReadType && styles.textBoxRead]}>
              {isReadType ? (
                <Text style={styles.titleText} numberOfLines={1}>
                  {title}
                </Text>
              ) : (
                <DotMatrixText
                  text={title}
                  {...TITLE_DOT}
                  baseColor={colors.fgDisabled}
                  fillColor={colors.fgNeutralQuaternary}
                />
              )}
            </View>

            {/* singer */}
            <View style={[styles.singer, isReadType && styles.textBoxRead]}>
              {isReadType ? (
                <Text style={styles.singerText} numberOfLines={1}>
                  {singer}
                </Text>
              ) : (
                <DotMatrixText
                  text={singer}
                  {...SINGER_DOT}
                  baseColor={colors.fgDisabled}
                  fillColor={colors.fgNeutralQuaternary}
                />
              )}
            </View>
          </View>
        )}

        {/* caption container */}
        <View style={styles.captionContainer}>
          <Icon name={captionIconName} variant="filled" size={14} color={colors.fgNeutralQuaternary} />
          <Text style={styles.caption}>{isSent ? '보낸 편지' : '받은 편지'}</Text>
          <View style={styles.captionDot} />
          {isSent ? (
            <>
              <Text style={styles.caption}>{formatDate(createdAt)}</Text>
              <Text style={styles.caption}>{'>'}</Text>
            </>
          ) : null}
          <Text style={styles.caption}>{formatDate(receivedAt)}</Text>
        </View>
      </View>

      {/* 두 번째 컨테이너. 가린 편지는 봉투 · 우표 · CD 를 보여주지 않는다 */}
      {!isBlinded && (
        <Animated.View style={[styles.secondContainer, envelopeFadeStyle]}>
          <Letter
            onReady={handleLetterReady}
            type="front"
            BackgroundSvg={FrontSvg}
            FlapSvg={FlapSvg}
            style={styles.letter}
          />
          {/* 보낸 편지 / 읽은 편지는 우표 자리에 앨범 커버를 씌운 CD */}
          {isReadType ? (
            <CdCover imageUri={music.artworkUri} size={CD_SIZE} style={styles.cd} />
          ) : (
            <StampImage StampSvg={StampSvg} style={styles.stamp} />
          )}
        </Animated.View>
      )}
    </Container>
  );
}

const styles = StyleSheet.create({
  // root: width 375 → 100%, padding L, align center, gap XS, radius M, bg #fff
  card: {
    flexDirection: 'row',
    width: '100%',
    padding: padding.L,
    alignItems: 'center',
    gap: padding.XS,
    borderRadius: radius.M,
    backgroundColor: colors.bgSurface,
  },
  // 봉투가 있는 카드만 높이 고정. 가린 편지는 봉투가 없으므로 내용 높이에 맞춘다.
  cardFixedHeight: {
    height: CARD_HEIGHT,
  },

  // 첫 번째 container: column, align flex-start, gap XL, flex 1
  // 카드의 alignItems center 영향을 받지 않도록 상단 고정 → profile이 카드 padding 바로 아래에 위치
  firstContainer: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    alignSelf: 'flex-start',
    gap: gap.XL,
    flex: 1,
  },

  // profile container: row, align center, gap M, stretch
  profileContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: padding.M,
    alignSelf: 'stretch',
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

  // music container: column, align flex-start, gap XS(4), stretch
  musicContainer: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: padding.XS,
    alignSelf: 'stretch',
  },

  // caption container: row, align center, gap M, stretch
  captionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.M,
    alignSelf: 'stretch',
  },
  caption: {
    color: colors.fgNeutralTertiary,
    ...typo.suitCaptionMedium400,
  },
  // caption 사이 구분 점: 2x2 원
  captionDot: {
    width: 2,
    height: 2,
    borderRadius: radius[999],
    backgroundColor: colors.fgNeutralTertiary,
  },

  // title: height 19, 세로 padding XXS, column, justify center, align flex-start, gap XXS, stretch
  title: {
    height: 19,
    paddingVertical: padding.XXS,
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'flex-start',
    gap: gap.XS,
    alignSelf: 'stretch',
  },
  titleText: {
    color: colors.fgNeutralSecondary,
    ...typo.suitBodyMedium400,
  },
  // 가린 편지 안내 '운영정책에 따라 삭제된 편지예요.'
  blindedText: {
    alignSelf: 'stretch',
    color: colors.fgDisabled,
    ...typo.suitBodyMedium400,
  },

  // singer: 세로 padding XXS, 높이 고정 없음. 그 외 title과 동일
  singer: {
    paddingVertical: padding.XXS,
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'flex-start',
    alignSelf: 'stretch',
  },
  singerText: {
    color: colors.fgNeutralTertiary,
    ...typo.suitCaptionMedium400,
  },
  // read 카드: 텍스트 줄높이가 dot 2행보다 커서, 카드 높이 143을 맞추기 위해 상하 padding 제거
  textBoxRead: {
    paddingVertical: 0,
  },

  // 두 번째 container: 세로 padding 8, column, justify flex-end, align flex-end, stretch
  secondContainer: {
    paddingVertical: padding.M,
    flexDirection: 'column',
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    alignSelf: 'stretch',
  },
  letter: {
    width: CARD_LETTER_WIDTH,
    height: CARD_LETTER_HEIGHT,
  },
  // gap: -48px → RN은 음수 gap 미지원. 우표를 위로 끌어올려 봉투와 겹침. 4도 기울임.
  stamp: {
    width: 44,
    height: 64,
    marginTop: -STAMP_OVERLAP,
    transform: [{ rotate: '4deg' }],
  },
  cd: {
    marginTop: -CD_OVERLAP,
  },
});

/**
 * 이 카드를 불러오는 동안 같은 자리에 두는 스켈레톤.
 * 왼쪽 프로필 줄 · 음악 두 줄 · 날짜, 오른쪽 봉투 + 우표 자리.
 * 여러 장을 둘 땐 Skeleton.Group 으로 감싼다.
 */
const CardSkeleton = memo(() => (
  <View style={[styles.card, styles.cardFixedHeight]}>
    <View style={styles.firstContainer}>
      <View style={styles.profileContainer}>
        <Skeleton width={24} height={24} />
        <Skeleton width={64} height={16} />
      </View>
      <View style={skeletonStyles.music}>
        <Skeleton width="80%" height={15} />
        <Skeleton width="50%" height={12} />
      </View>
      <Skeleton width={120} height={13} />
    </View>

    <View style={styles.secondContainer}>
      <Skeleton width={CARD_LETTER_WIDTH} height={CARD_LETTER_HEIGHT} />
      <Skeleton width={44} height={64} style={skeletonStyles.stamp} />
    </View>
  </View>
));

CardSkeleton.displayName = 'Card.Skeleton';

const skeletonStyles = StyleSheet.create({
  music: {
    alignSelf: 'stretch',
    gap: gap.S,
  },
  // 우표 자리는 실제 우표처럼 봉투 위로 겹치게 올린다
  stamp: {
    marginTop: -STAMP_OVERLAP,
  },
});

export default Object.assign(memo(Card), { Skeleton: CardSkeleton });
