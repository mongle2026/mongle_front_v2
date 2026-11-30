import apiClient from '../../../shared/api/client';
import useSocialLogin from './useSocialLogin';

// 아이디/비밀번호 로그인은 SDK 창이 없어서 취소가 없다
const isNeverCancelled = () => false;

// 서버 env 의 심사용 아이디/비밀번호와 비교한다. POST /auth/review
// 응답은 가입된 소셜 계정 로그인과 같다 ({ isNewUser: false, accessToken, refreshToken, user })
const loginForReview = async ({ loginId, password }) => {
  const response = await apiClient.post('/auth/review', { loginId, password });

  return response.data;
};

/**
 * 앱 심사용 계정 로그인. Welcome 화면의 숨겨진 입력창에서 쓴다. 흐름은 useSocialLogin
 * loginForReview({ loginId, password })
 */
const useReviewLogin = ({ onBeforeSignIn, onError } = {}) => {
  const { login, isLoggingIn } = useSocialLogin({
    login: loginForReview,
    isCancelled: isNeverCancelled,
    providerLabel: '심사용 계정',
    onBeforeSignIn,
    onError,
  });

  return {
    loginForReview: login,
    isLoggingIn,
  };
};

export default useReviewLogin;
