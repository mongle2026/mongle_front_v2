import * as AppleAuthentication from 'expo-apple-authentication';
import { useMutation } from '@tanstack/react-query';

import apiClient, { getApiErrorDetail } from '../../../shared/api/client';
import { useAuthStore } from '../../../shared/auth/useAuthStore';

// 애플 로그인 창을 닫았을 때 주는 code
const APPLE_CANCEL_CODE = 'ERR_REQUEST_CANCELED';

const isAppleLoginCancelled = error => error?.code === APPLE_CANCEL_CODE;

// 서버가 애플 계정 연결을 끊는 데 쓸 authorization code. 발급 후 5분 안에 한 번만 쓸 수 있어서 탈퇴할 때마다 애플 로그인을 한 번 더 한다.
// 서버는 로그인 때 받아 둔 값으로도 끊을 수 있지만, 그 값이 없는 회원(이 기능 전에 로그인한 뒤 다시 로그인하지 않은 회원)이 있어서 계속 보낸다
const getAppleAuthorizationCode = async () => {
  const { authorizationCode } = await AppleAuthentication.signInAsync();

  if (!authorizationCode) {
    throw new Error('애플 인증 정보를 받지 못했습니다.');
  }

  return authorizationCode;
};

// DELETE /auth/me. 카카오 회원은 서버가 직접 연결을 끊어서 보낼 값이 없다
const withdraw = async ({ provider }) => {
  const authorizationCode =
    provider === 'APPLE' ? await getAppleAuthorizationCode() : undefined;

  const response = await apiClient.delete('/auth/me', {
    data: { authorizationCode },
  });

  return response.data;
};

/**
 * 회원 탈퇴. 서버가 푸시 토큰을 계정에서 떼고 refresh token 까지 지우므로 성공하면 앱의 로그인 정보만 지운다.
 * 푸시 토큰은 계정 없는 기기로 남아서 공지 푸시는 계속 받는다.
 * withdraw({ provider }): useCurrentUser 의 provider ('KAKAO' | 'APPLE' | 'REVIEW'). 심사용 계정도 보낼 값이 없다
 * onSuccess: 로그아웃되기 전에 할 일 (화면 이동 등)
 * 애플 로그인 창을 닫으면 탈퇴하지 않고 onError 도 부르지 않는다
 */
const useWithdraw = ({ onSuccess, onError } = {}) => {
  const signOut = useAuthStore(state => state.signOut);

  const mutation = useMutation({
    mutationFn: withdraw,

    onSuccess: async () => {
      onSuccess?.();
      await signOut();
    },

    onError: error => {
      if (isAppleLoginCancelled(error)) return;

      console.warn('회원 탈퇴에 실패했습니다.', getApiErrorDetail(error));

      onError?.(error);
    },
  });

  return {
    withdraw: mutation.mutate,
    isWithdrawing: mutation.isPending,
  };
};

export default useWithdraw;
