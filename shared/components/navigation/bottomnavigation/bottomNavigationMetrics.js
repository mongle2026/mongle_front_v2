import { useSyncExternalStore } from 'react';

// BottomNavigation 높이와 창 좌표를 화면 · 오버레이에서 읽을 수 있게 모아 둔다
let bottomNavigationHeight = 0;

// BottomNavigation 윗변의 '창 좌표' y.
let bottomNavigationWindowTop = 0;

const metricsListeners = new Set();

const notifyMetricsChanged = () => {
  metricsListeners.forEach(listener => listener());
};

export const setBottomNavigationHeight = nextHeight => {
  if (bottomNavigationHeight === nextHeight) {
    return;
  }

  bottomNavigationHeight = nextHeight;
  notifyMetricsChanged();
};

export const setBottomNavigationWindowTop = nextWindowTop => {
  if (bottomNavigationWindowTop === nextWindowTop) {
    return;
  }

  bottomNavigationWindowTop = nextWindowTop;
  notifyMetricsChanged();
};

const subscribeBottomNavigationMetrics = listener => {
  metricsListeners.add(listener);

  return () => {
    metricsListeners.delete(listener);
  };
};

const getBottomNavigationHeight = () => bottomNavigationHeight;

const getBottomNavigationWindowTop = () => bottomNavigationWindowTop;

export const useBottomNavigationHeight = () => {
  return useSyncExternalStore(
    subscribeBottomNavigationMetrics,
    getBottomNavigationHeight,
    getBottomNavigationHeight,
  );
};

/** 아직 측정 전이면 0. */
export const useBottomNavigationWindowTop = () => {
  return useSyncExternalStore(
    subscribeBottomNavigationMetrics,
    getBottomNavigationWindowTop,
    getBottomNavigationWindowTop,
  );
};
