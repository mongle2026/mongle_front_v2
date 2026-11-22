// 피드 상세에서 신고하고 피드 홈으로 돌아온 피드 id. 피드 홈이 그 다음 글로 스크롤을 내린 뒤 비운다

import { create } from 'zustand';

export const useReportedFeedStore = create((set) => ({
  reportedFeedId: null,

  setReportedFeedId: (feedId) => set({ reportedFeedId: feedId ?? null }),

  clearReportedFeedId: () => set({ reportedFeedId: null }),
}));
