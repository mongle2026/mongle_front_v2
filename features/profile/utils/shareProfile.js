import { Platform, Share } from 'react-native';

const SHARE_BASE_URL = process.env.EXPO_PUBLIC_SHARE_BASE_URL;

// 피드 공유(/feed/share/:feedId)와 같은 방식의 프로필 공유 웹페이지 주소.
// TODO: 백엔드에 /user/share/:publicId 페이지가 생기면 그대로 동작한다 (지금은 404일 수 있다)
// 웹페이지는 mongle://profile?userId=... 로 앱의 UserProfile 을 연다 (App.js linking)
const createProfileShareUrl = userId => {
  if (!SHARE_BASE_URL) return null;

  const baseUrl = SHARE_BASE_URL.replace(/\/+$/, '');

  return `${baseUrl}/user/share/${userId}`;
};

// userId: 프로필 주인의 publicId
export const shareProfile = async userId => {
  if (userId == null || userId === '') {
    console.warn('공유할 프로필 정보가 없습니다.');
    return;
  }

  const shareUrl = createProfileShareUrl(userId);

  if (!shareUrl) {
    console.warn('EXPO_PUBLIC_SHARE_BASE_URL이 설정되어 있지 않습니다.');
    return;
  }

  try {
    if (Platform.OS === 'ios') {
      await Share.share({
        url: shareUrl,
      });

      return;
    }

    await Share.share({
      message: shareUrl,
    });
  } catch (error) {
    console.error('공유 실패', error);
  }
};
