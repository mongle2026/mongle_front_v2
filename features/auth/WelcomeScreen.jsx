import { useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { Pressable } from 'react-native-gesture-handler';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import LottieView from 'lottie-react-native';

import logoSymbolMotion from '../../assets/logo/logo_symbol_motion.json';
import IcKakao from '../../assets/icons/brand/ic_kakao.svg';
import IcApple from '../../assets/icons/brand/ic_apple.svg';

import TopSubNavigation from '../../shared/components/navigation/topnavigation/TopSubNavigation';
import { useGlobalOverlay } from '../../shared/providers/GlobalOverlayProvider';
import { getApiErrorMessage } from '../../shared/api/client';
import useKakaoLogin from './hooks/useKakaoLogin';
import useAppleLogin from './hooks/useAppleLogin';
import useReviewLogin from './hooks/useReviewLogin';
import useReviewLoginEnabled from './hooks/useReviewLoginEnabled';
import { shouldAskNotificationPermission } from '../notification/push/registerPushToken';

import { colors } from '../../shared/styles/color';
import { typo } from '../../shared/styles/typo';
import { gap, padding, radius } from '../../shared/styles/token';

// 재가입 제한 중인 소셜 계정으로 로그인하면 서버가 403 과 함께 주는 code. 응답의 rejoinAvailableAt 으로 재가입 차단 화면을 띄운다
const ACCOUNT_BANNED_ERROR_CODE = 'ACCOUNT_BANNED';

// 앱 심사용 로그인 입력창. 로고를 이 시간 안에 이 횟수만큼 누르면 연다.
// 심사 제출 때 App Review 메모 · Play Console 앱 액세스에 여는 방법과 아이디/비밀번호를 적는다
const REVIEW_LOGIN_TAP_COUNT = 7;
const REVIEW_LOGIN_TAP_WINDOW_MS = 3000;

// 로고 모션은 원본(120 × 50)을 비율대로 줄여서 보여 준다
const LOGO_WIDTH = 104;
const LOGO_HEIGHT = (LOGO_WIDTH * 50) / 120;

// 카카오 · Apple 버튼 높이를 맞춘다. 모서리는 둘 다 radius.XL (카카오 가이드 12)
const SOCIAL_BUTTON_HEIGHT = 54;

const KAKAO_SYMBOL_SIZE = 18;
const KAKAO_PADDING_X = 15;

// Apple 가이드상 버튼 테두리(stroke)는 바꿀 수 있다
const APPLE_BORDER_WIDTH = 1;

// Apple 가이드의 제목 크기 "높이의 43%"(23)보다 작게 둔다. 실제 시스템 버튼 제목도 43%보다 작다
const APPLE_LABEL_SIZE = 18;

// 왼쪽 정렬 로고(Medium, 원본 31 × 44)는 자르지 않고 높이를 버튼 안쪽 높이에 맞춘다
const APPLE_LOGO_HEIGHT = SOCIAL_BUTTON_HEIGHT - APPLE_BORDER_WIDTH * 2;
const APPLE_LOGO_SCALE = APPLE_LOGO_HEIGHT / 44;
const APPLE_LOGO_WIDTH = 31 * APPLE_LOGO_SCALE;

// 로고 파일 안에서 사과 모양이 차지하는 가로 범위 (원본 좌표)
const APPLE_GLYPH_LEFT = 7.75;
const APPLE_GLYPH_RIGHT = 23.21;

// Apple 가이드상 다른 로그인 로고와 맞추려면 로고를 안쪽으로 옮길 수 있다.
// 사과 모양 가운데를 카카오 심볼 가운데에 맞춘다 (absolute 기준은 테두리 안쪽)
const KAKAO_SYMBOL_CENTER_X = KAKAO_PADDING_X + KAKAO_SYMBOL_SIZE / 2;
const APPLE_LOGO_INSET =
  KAKAO_SYMBOL_CENTER_X -
  APPLE_BORDER_WIDTH -
  ((APPLE_GLYPH_LEFT + APPLE_GLYPH_RIGHT) / 2) * APPLE_LOGO_SCALE;

const WelcomeScreen = () => {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { showToast } = useGlobalOverlay();

  // 앱 심사용 로그인 가능 여부
  const isReviewLoginEnabled = useReviewLoginEnabled();

  // 온보딩의 로그인하기로 들어왔는지. 가입 완료 화면까지 넘겨서 가입 완료 Toast 를 띄울지 정한다
  const { isFromOnboarding = false } = useRoute().params ?? {};

  // 신규 유저만 약관 화면으로 보낸다. 기존 유저는 로그인되면 RootNavigator가 MainTabs로 바꾼다
  const handleNewUser = ({ signupToken, suggestedNickname }) => {
    navigation.navigate('Terms', { signupToken, suggestedNickname, isFromOnboarding });
  };

  // 닫기(X)는 알림 권한을 아직 묻지 않았으면 Welcome 을 알림 권한 화면으로 바꾸고, 그 화면을 닫을 때 보던 화면으로 돌아간다
  const isClosingRef = useRef(false);

  const handlePressClose = async () => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;

    if (await shouldAskNotificationPermission()) {
      navigation.replace('NotificationPermission');
      return;
    }

    navigation.goBack();
  };

  // 기존 유저는 로그인되기 전에 알림 권한 화면을 띄워 둔다. 로그인되면 그 아래의 Welcome 만 빠진다
  const handleBeforeSignIn = async () => {
    if (await shouldAskNotificationPermission()) {
      navigation.navigate('NotificationPermission');
    }
  };

  // 이용 제한 중에 탈퇴한 소셜 계정이면 서버가 재가입 제한이 끝날 때까지 403 ACCOUNT_BANNED 로 막는다.
  // 토스트 대신 재가입 차단 화면을 띄운다
  const handleLoginError = (error, fallbackMessage) => {
    const { status, data } = error?.response ?? {};

    if (status === 403 && data?.code === ACCOUNT_BANNED_ERROR_CODE) {
      navigation.navigate('RejoinBlocked', {
        rejoinAvailableAt: data.rejoinAvailableAt ?? null,
      });
      return;
    }

    showToast({
      message: getApiErrorMessage(error, fallbackMessage),
      icon: 'alert',
      iconColor: colors.fgCriticalInverted,
      bottomOffset: insets.bottom,
    });
  };

  const { loginWithKakao, isLoggingIn: isKakaoLoggingIn } = useKakaoLogin({
    onNewUser: handleNewUser,
    onBeforeSignIn: handleBeforeSignIn,
    onError: error => handleLoginError(error, '카카오로 로그인하지 못했습니다.'),
  });

  const { loginWithApple, isLoggingIn: isAppleLoggingIn } = useAppleLogin({
    onNewUser: handleNewUser,
    onBeforeSignIn: handleBeforeSignIn,
    onError: error => handleLoginError(error, 'Apple로 로그인하지 못했습니다.'),
  });

  const { loginForReview, isLoggingIn: isReviewLoggingIn } = useReviewLogin({
    onBeforeSignIn: handleBeforeSignIn,
    onError: error => handleLoginError(error, '로그인하지 못했습니다.'),
  });

  // 한쪽 로그인이 진행 중이면 다른 버튼도 막는다
  const isLoggingIn = isKakaoLoggingIn || isAppleLoggingIn || isReviewLoggingIn;

  // 로고를 연속으로 누른 시각들. REVIEW_LOGIN_TAP_WINDOW_MS 안에 REVIEW_LOGIN_TAP_COUNT 번이면 심사용 입력창을 연다
  const logoTapTimesRef = useRef([]);
  const [isReviewFormVisible, setIsReviewFormVisible] = useState(false);
  const [reviewLoginId, setReviewLoginId] = useState('');
  const [reviewPassword, setReviewPassword] = useState('');

  const handleLogoPress = () => {
    if (!isReviewLoginEnabled || isReviewFormVisible) return;

    if (isReviewFormVisible) return;

    const now = Date.now();
    const recentTaps = [...logoTapTimesRef.current, now].filter(
      time => now - time <= REVIEW_LOGIN_TAP_WINDOW_MS,
    );

    if (recentTaps.length >= REVIEW_LOGIN_TAP_COUNT) {
      logoTapTimesRef.current = [];
      setIsReviewFormVisible(true);
      return;
    }

    logoTapTimesRef.current = recentTaps;
  };

  const canSubmitReviewLogin =
    reviewLoginId.trim().length > 0 && reviewPassword.length > 0;

  const handleReviewLoginPress = () => {
    if (isLoggingIn || !canSubmitReviewLogin) return;

    loginForReview({ loginId: reviewLoginId.trim(), password: reviewPassword });
  };

  const handleKakaoPress = () => {
    if (isLoggingIn) return;

    loginWithKakao();
  };

  const handleApplePress = () => {
    if (isLoggingIn) return;

    loginWithApple();
  };

  return (
    <SafeAreaView style={styles.container}>
      <TopSubNavigation
        onPressClose={handlePressClose}
        showShare={false}
        showMore={false}
      />

      <View style={styles.hero}>
        {/* 로고를 여러 번 누르면 심사용 로그인 입력창이 열린다 (REVIEW_LOGIN_TAP_COUNT) */}
        <Pressable onPress={handleLogoPress}>
          <LottieView
            source={logoSymbolMotion}
            autoPlay
            loop={false}
            style={styles.logo}
          />
        </Pressable>
        <Text style={styles.tagline}>당신의 추억이 음악으로 남는 곳</Text>

        {/* 심사 로그인 */}
        {isReviewFormVisible && (
          <View style={styles.reviewForm}>
            <TextInput
              value={reviewLoginId}
              onChangeText={setReviewLoginId}
              placeholder="아이디"
              placeholderTextColor={colors.fgNeutralTertiary}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              returnKeyType="next"
              style={styles.reviewInput}
            />
            <TextInput
              value={reviewPassword}
              onChangeText={setReviewPassword}
              placeholder="비밀번호"
              placeholderTextColor={colors.fgNeutralTertiary}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              returnKeyType="done"
              onSubmitEditing={handleReviewLoginPress}
              style={styles.reviewInput}
            />
            <Pressable
              accessibilityRole="button"
              onPress={handleReviewLoginPress}
              style={[
                styles.reviewButton,
                !canSubmitReviewLogin && styles.reviewButtonDisabled,
              ]}
            >
              <Text style={styles.reviewButtonLabel}>로그인</Text>
            </Pressable>
          </View>
        )}
      </View>

      <View style={styles.footer}>
        {/* Sign in with Apple은 iOS에서만 제공한다. 왼쪽 정렬 로고는 시스템 버튼에 없어서 Apple 로고 파일로 직접 만든다 */}
        {Platform.OS === 'ios' && (
          <Pressable
            accessibilityRole="button"
            onPress={handleApplePress}
            style={styles.appleButton}
          >
            <IcApple
              width={APPLE_LOGO_WIDTH}
              height={APPLE_LOGO_HEIGHT}
              style={styles.appleLogo}
            />
            <Text style={styles.appleLabel}>Apple로 계속하기</Text>
          </Pressable>
        )}

        {/* 심볼은 왼쪽에 붙이고 레이블은 버튼 가운데에 둔다 */}
        <Pressable
          accessibilityRole="button"
          onPress={handleKakaoPress}
          style={styles.kakaoButton}
        >
          <View style={styles.kakaoSymbol}>
            <IcKakao width={KAKAO_SYMBOL_SIZE} height={KAKAO_SYMBOL_SIZE} />
          </View>
          <Text style={styles.kakaoLabel}>카카오 로그인</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bgSurface,
  },

  // footer를 뺀 나머지 영역의 가운데에 로고를 둔다
  hero: {
    width: '100%',
    flex: 1,
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    gap: gap.XL,
  },

  logo: {
    width: LOGO_WIDTH,
    height: LOGO_HEIGHT,
  },

  tagline: {
    ...typo.suitBodyLarge600,
    color: colors.fgNeutralPrimary,
    textAlign: 'center',
  },

  // 심사용 로그인 입력창. 심사자만 보는 화면이라 디자인 시스템 컴포넌트 대신 단순하게 그린다
  reviewForm: {
    alignSelf: 'stretch',
    paddingHorizontal: padding.L,
    gap: gap.M,
  },

  // iOS 한 줄 입력창은 lineHeight 를 주면 글자가 아래로 밀려서 글꼴 · 크기만 쓴다 (TextField 참고)
  reviewInput: {
    fontFamily: typo.suitBodyLarge400.fontFamily,
    fontSize: typo.suitBodyLarge400.fontSize,
    height: 48,
    paddingHorizontal: padding.L,
    borderWidth: 1,
    borderColor: colors.strokeNeutralSecondary,
    borderRadius: radius.XL,
    color: colors.fgNeutralPrimary,
  },

  reviewButton: {
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: radius.XL,
    backgroundColor: colors.fgNeutralPrimary,
  },

  reviewButtonDisabled: {
    opacity: 0.4,
  },

  reviewButtonLabel: {
    ...typo.suitBodyLarge600,
    color: colors.bgSurface,
  },

  footer: {
    width: '100%',
    padding: padding.L,
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: gap.M,
  },

  // Apple 가이드: 배경 · 로고 · 제목은 흑백만. 좌우 여백은 카카오 버튼과 맞춘다
  appleButton: {
    alignSelf: 'stretch',
    height: SOCIAL_BUTTON_HEIGHT,
    paddingHorizontal: KAKAO_PADDING_X,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: APPLE_BORDER_WIDTH,
    borderColor: '#BFBFBF',
    borderRadius: radius.XL,
    backgroundColor: '#FFFFFF',
    // 로고 파일의 흰 배경이 모서리 테두리를 덮지 않게 자른다
    overflow: 'hidden',
  },

  appleLogo: {
    position: 'absolute',
    top: 0,
    left: APPLE_LOGO_INSET,
  },

  // fontFamily를 비워 시스템 서체를 쓴다
  appleLabel: {
    includeFontPadding: false,
    fontSize: APPLE_LABEL_SIZE,
    fontWeight: '600',
    lineHeight: APPLE_LABEL_SIZE * 1.25,
    color: '#000000',
  },

  // 카카오 로그인 디자인 가이드: 컨테이너 #FEE500, 심볼 #000000, 레이블 #000000 85% + OS 기본 서체
  kakaoButton: {
    alignSelf: 'stretch',
    height: SOCIAL_BUTTON_HEIGHT,
    paddingHorizontal: KAKAO_PADDING_X,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: radius.XL,
    backgroundColor: '#FEE500',
  },

  kakaoSymbol: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: KAKAO_PADDING_X,
    justifyContent: 'center',
  },

  // fontFamily를 비워 OS 기본 서체를 쓴다. 크기는 가이드 최대치(버튼 높이의 1/3)로
  // Apple 버튼 제목과 차이를 줄인다
  kakaoLabel: {
    includeFontPadding: false,
    fontSize: SOCIAL_BUTTON_HEIGHT / 3,
    fontWeight: '600',
    lineHeight: (SOCIAL_BUTTON_HEIGHT / 3) * 1.25,
    color: 'rgba(0, 0, 0, 0.85)',
  },
});

export default WelcomeScreen;
