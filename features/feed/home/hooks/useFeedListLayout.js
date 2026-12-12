import { useCallback, useState } from 'react';

import { gap } from '../../../../shared/styles/token';

// 목록 위아래 여백. 카드 높이는 내용에 맞추고(hug), 스냅 없이 자유롭게 스크롤한다
const EDGE_SPACE = gap.M * 2;

/**
 * 피드 홈 목록의 여백 · 스켈레톤 높이. 추천 · 최신 · 팔로잉 목록이 같은 값을 쓴다
 */
const useFeedListLayout = () => {
  const [listHeight, setListHeight] = useState(0);

  // 처음 불러오는 동안 보여 줄 스켈레톤 카드 높이 (목록 높이에서 위아래 여백을 뺀 값)
  const skeletonHeight = Math.max(listHeight - EDGE_SPACE * 2, 0);

  const handleListLayout = useCallback(event => {
    const nextHeight = Math.round(event.nativeEvent.layout.height);
    setListHeight(currentHeight => (currentHeight === nextHeight ? currentHeight : nextHeight));
  }, []);

  return {
    skeletonHeight,
    paddingTop: EDGE_SPACE,
    paddingBottom: EDGE_SPACE,
    handleListLayout,
  };
};

export default useFeedListLayout;
