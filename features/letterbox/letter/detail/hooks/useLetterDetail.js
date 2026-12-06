import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import apiClient, { getApiErrorDetail, isApiConfigured } from '../../../../../shared/api/client';

import { normalizeFont } from '../../../../../shared/styles/fontType';
import { getImageSources, resolveMediaUri } from '../../../../../shared/utils/media';

import { letterboxKeys, letterDetailKeys } from '../../../api/letterboxKeys';
import { hasId, isSameId } from '../../../../../shared/utils/id';
import { mapInfiniteItems, removeInfiniteItems } from '../../../../../shared/api/infiniteCache';

const DETAIL_STALE_TIME = 2 * 60 * 1000;

// 백엔드 편지 상세({ letter, record }) → 화면에서 쓰는 형태
function normalizeLetterDetail(data, userId) {
  const letter = data?.letter;
  const record = data?.record;
  if (!letter?.id) return null;

  return {
    letterId: letter.id,
    // 운영자가 가린 편지. 서버가 글 · 음악 · 사진을 비워서 보낸다
    isBlinded: Boolean(data?.isBlinded),
    // 받은 편지에서 내가 보낸 사람을 차단했는지. 답장 대신 차단 해제 안내 Dialog를 띄운다
    isSenderBlocked: Boolean(data?.isSenderBlocked),
    // 받은 편지에서 보낸 사람이 나를 차단했는지. 보낸 사람을 흐리게 보여주고 답장 대신 보낼 수 없다는 안내를 띄운다
    hasSenderBlockedMe: Boolean(data?.hasSenderBlockedMe),
    isSender: isSameId(record?.userId, userId),
    isReceiver: isSameId(letter.receiverId, userId),
    isRead: Boolean(letter.isRead),
    deliveryAt: letter.deliveryAt,
    createdAt: record?.createdAt,
    envelope: {
      pattern: letter.pattern,
      color: letter.color,
      stamp: letter.stamp,
    },
    sender: {
      userId: record?.userId,
      userCode: record?.user?.userCode ?? '',
      nickname: record?.user?.nickname ?? '',
      profileImageUri: resolveMediaUri(record?.user?.profileImageUrl),
      isWithdrawn: Boolean(record?.user?.isWithdrawn),
    },
    receiver: {
      userId: letter.receiverId,
      nickname: letter.receiver?.nickname ?? '',
      profileImageUri: resolveMediaUri(letter.receiver?.profileImageUrl),
      isWithdrawn: Boolean(letter.receiver?.isWithdrawn),
    },
    // 보낸이가 선택한 폰트
    font: normalizeFont(record?.font),
    text: record?.text ?? '',
    imageSources: getImageSources(record?.files),
    music: {
      // 재생 기록용 서버 음악 id. 가린 편지는 음악이 없어서 null
      musicId: record?.music?.id ?? null,
      title: record?.music?.musicTitle ?? '',
      singer: record?.music?.musicArtist ?? '',
      artworkUri: resolveMediaUri(record?.music?.musicArtwork),
      previewUri: resolveMediaUri(record?.music?.previewUrl),
    },
  };
}

// 편지함 목록 캐시에서 해당 편지를 읽음 처리한다 (백엔드는 상세 조회 시 읽음 처리한다)
function markLetterAsReadInLetterbox(queryClient, userId, letterId) {
  queryClient.setQueriesData({ queryKey: letterboxKeys.letters(userId) }, currentData =>
    mapInfiniteItems(currentData, item =>
      isSameId(item.letterId, letterId) && !item.isRead ? { ...item, isRead: true } : item,
    ),
  );

  // 안 읽음 탭은 목록에서 빠져야 하므로 다음에 보일 때 다시 불러온다
  void queryClient.invalidateQueries({
    queryKey: letterboxKeys.letterList(userId, 'UNREAD'),
    refetchType: 'none',
  });

  // 우표 상세의 편지 목록 (useStampDetail)
  queryClient.setQueriesData({ queryKey: letterboxKeys.stamps(userId) }, currentData => {
    if (!currentData?.letters) return currentData;

    return {
      ...currentData,
      letters: currentData.letters.map(item => (isSameId(item.letterId, letterId) ? { ...item, isRead: true } : item)),
    };
  });
}

// 편지함 목록 캐시(모든 탭)에서 삭제한 편지를 뺀다
function removeLetterFromLetterbox(queryClient, userId, letterId) {
  queryClient.setQueriesData({ queryKey: letterboxKeys.letters(userId) }, currentData =>
    removeInfiniteItems(currentData, item => isSameId(item.letterId, letterId)),
  );

  // 우표 수집 횟수/우표 상세도 바뀌므로 다시 불러온다 (useStampBox, useStampDetail)
  void queryClient.invalidateQueries({ queryKey: letterboxKeys.stamps(userId) });
}

// 편지 상세 조회. GET /letter/:letterId
// 편지 삭제(내 편지함에서만). DELETE /letter/:letterId
const useLetterDetail = ({ letterId, userId, onDeleteSuccess } = {}) => {
  const queryClient = useQueryClient();
  const isConfigured = isApiConfigured;
  const detailQueryKey = letterDetailKeys.detail(letterId, userId);

  const { data: letter, error, isLoading: isQueryLoading, isFetching, refetch } = useQuery({
    queryKey: detailQueryKey,
    enabled: isConfigured && hasId(letterId) && hasId(userId),
    staleTime: DETAIL_STALE_TIME,
    queryFn: async () => {
      const response = await apiClient.get(`/letter/${letterId}`);

      const nextLetter = normalizeLetterDetail(response.data, userId);

      if (nextLetter?.isReceiver) {
        markLetterAsReadInLetterbox(queryClient, userId, nextLetter.letterId);
      }

      return nextLetter;
    },
  });

  const deleteLetterMutation = useMutation({
    mutationFn: async () => {
      const response = await apiClient.delete(`/letter/${letterId}`);

      return response.data;
    },

    onSuccess: () => {
      removeLetterFromLetterbox(queryClient, userId, letterId);

      // 화면이 닫히는 동안 다시 불러오면 404가 나므로 stale 처리만 해둔다
      void queryClient.invalidateQueries({ queryKey: detailQueryKey, refetchType: 'none' });

      onDeleteSuccess?.();
    },

    onError: mutationError => {
      console.warn('편지 삭제에 실패했습니다.', getApiErrorDetail(mutationError));
    },
  });

  // 실패 후 다시 시도하는 동안에도 스켈레톤을 보여준다
  const isLoading = isQueryLoading || (letter === undefined && isFetching);

  return {
    letter,
    error,
    isConfigured,
    isLoading,
    refetchLetter: refetch,
    deleteLetter: deleteLetterMutation.mutate,
    isDeletingLetter: deleteLetterMutation.isPending,
  };
};

export default useLetterDetail;
