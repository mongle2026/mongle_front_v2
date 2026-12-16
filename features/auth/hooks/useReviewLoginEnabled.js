import { useEffect, useState } from 'react';
import apiClient from '../../../shared/api/client'; // 실제 export 이름에 맞게 수정

const useReviewLoginEnabled = () => {
  const [isEnabled, setIsEnabled] = useState(false);

  useEffect(() => {
    let isActive = true;

    apiClient
      .get('/auth/review/enabled')
      .then(({ data }) => {
        if (isActive) setIsEnabled(data?.enabled === true);
      })
      .catch(() => {
        // 실패하면 꺼진 것으로 본다
        if (isActive) setIsEnabled(false);
      });

    return () => {
      isActive = false;
    };
  }, []);

  return isEnabled;
};

export default useReviewLoginEnabled;