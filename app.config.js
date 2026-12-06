const fs = require('fs');
const path = require('path');

// eas-cli 는 설정을 읽을 때 .env 를 불러오지 않아서 여기서 직접 읽는다.
// 이미 있는 환경변수(EAS 환경변수 등)는 덮어쓰지 않고, .env 가 없는 EAS 빌드 서버에서는 건너뛴다.
const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

// 개발용 빌드(eas.json 의 development 프로필)는 번들 ID 를 따로 써서 스토어 앱과 나란히 설치되게 한다.
// .env 에 넣으면 운영 빌드에도 적용되니, 명령을 실행할 때 환경변수로만 준다.
const isDevVariant = process.env.APP_VARIANT === 'development';
const appId = isDevVariant ? 'com.dongle.mongle.dev' : 'com.dongle.mongle';

// 카카오 콘솔은 네이티브 앱 키 하나에 패키지명을 하나만 받아서, 같은 카카오 앱 안에 개발용 키를 따로 둔다.
// 같은 카카오 앱이라 유저 ID 는 운영 키와 같다.
const kakaoKeyName = isDevVariant
  ? 'KAKAO_NATIVE_APP_KEY_DEV'
  : 'KAKAO_NATIVE_APP_KEY';
const kakaoNativeAppKey = process.env[kakaoKeyName];

// 안드로이드 푸시(FCM)용 Firebase 설정 파일. 파일이 있을 때만 연결해서, 없어도 빌드는 된다.
// git 에 올리지 않는 파일이라 EAS 빌드 서버에서는 파일 환경변수 GOOGLE_SERVICES_JSON 이 파일 경로를 준다.
const googleServicesFile =
  process.env.GOOGLE_SERVICES_JSON ?? './google-services.json';
const hasGoogleServicesFile = fs.existsSync(
  path.resolve(__dirname, googleServicesFile),
);

if (!kakaoNativeAppKey) {
  throw new Error(
    `${kakaoKeyName}가 설정되어 있지 않습니다. .env 파일을 확인해주세요.`,
  );
}

module.exports = ({ config }) => ({
  ...config,
  name: isDevVariant ? '몽글 Dev' : config.name,
  scheme: isDevVariant ? 'mongle-dev' : config.scheme,
  ios: {
    ...config.ios,
    bundleIdentifier: appId,
  },
  android: {
    ...config.android,
    package: appId,
    ...(hasGoogleServicesFile && { googleServicesFile }),
  },
  extra: {
    ...(config.extra ?? {}),
    kakaoNativeAppKey,
  },
  plugins: [
    ...(config.plugins ?? []),
    [
      'expo-build-properties',
      {
        android: {
          extraMavenRepos: [
            'https://devrepo.kakao.com/nexus/content/groups/public/',
          ],
        },
      },
    ],
    [
      '@react-native-kakao/core',
      {
        nativeAppKey: kakaoNativeAppKey,
        // 카카오계정 로그인이 끝나면 kakao{앱키}://oauth 로 앱에 돌아오는데,
        // 이걸 받아 줄 액티비티(안드로이드)와 URL 처리(iOS)를 등록한다.
        android: {
          authCodeHandlerActivity: true,
        },
        ios: {
          handleKakaoOpenUrl: true,
        },
      },
    ],
  ],
});