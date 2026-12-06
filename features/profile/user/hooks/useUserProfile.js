import { useQuery } from '@tanstack/react-query';
import apiClient, { isApiConfigured } from '../../../../shared/api/client';
import { resolveMediaUri } from '../../../../shared/utils/media';
import { hasId } from '../../../../shared/utils/id';

import { profileKeys } from '../../api/profileKeys';

// 다른 사람 프로필의 사용자 정보.
// GET /user/:publicId → { userId, userCode, nickname, hasProfileImage, profileImageUrl, isRestricted, isWithdrawn, hasBlockedMe }
// isWithdrawn: 프로필 주인이 탈퇴했다
// hasBlockedMe: 프로필 주인이 나를 차단했다
// 없는 회원이면 404 를 준다 (탈퇴한 회원은 isWithdrawn 으로 준다)
// viewerId: 보는 사람(나). 로그인하지 않았으면 없다
const useUserProfile = ({ viewerId, ownerId }) => {
  const { data: user, error } = useQuery({
    queryKey: profileKeys.user(viewerId, ownerId),
    enabled: Boolean(isApiConfigured && hasId(ownerId)),
    queryFn: async () => {
      const response = await apiClient.get(`/user/${ownerId}`);
      const data = response.data;

      return {
        userId: data.userId,
        userCode: data.userCode ?? '',
        nickname: data.nickname ?? '',
        profileImageUri: resolveMediaUri(data.profileImageUrl),
        // 이용 제한 중인 회원이면 제한 계정 모양으로 보여주고 게시물을 숨긴다
        isRestricted: Boolean(data.isRestricted),
        // 탈퇴한 회원이면 '(탈퇴한 회원)'으로 보여주고 게시물을 숨긴다
        isWithdrawn: Boolean(data.isWithdrawn),
        // 나를 차단한 회원이면 탈퇴한 회원과 같은 모양(닉네임만 그대로)으로 보여주고 게시물을 숨긴다
        hasBlockedMe: Boolean(data.hasBlockedMe),
      };
    },
  });

  return { user, error };
};

export default useUserProfile;
