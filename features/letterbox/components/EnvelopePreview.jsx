import { memo } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';

import Letter, { LETTER_SIZE } from '../../../shared/components/content/Letter';
import useLetterFlip from '../../../shared/hooks/useLetterFlip';
import useResolvedEnvelope from '../hooks/useResolvedEnvelope';

/**
 * 편지함 카드의 봉투를 눌렀을 때 딤 위에 크게 띄우는 봉투.
 * 카드와 같은 앞면으로 열리고, 누를 때마다 앞 · 뒷면이 뒤집힌다.
 * 딤 · 열고 닫는 애니메이션 · 딤을 눌러 닫기 · 뒤로 가기 닫기는 DialogProvider(openDialog)가 맡는다.
 *
 * @param {object} letter envelope, recipientName, senderName, isSenderWithdrawn 을 가진 편지
 */
const EnvelopePreview = ({ letter }) => {
  const { color, FrontSvg, BackSvg, FlapSvg, StampSvg } = useResolvedEnvelope(letter?.envelope);
  const { face, flipStyle, flip } = useLetterFlip({ initialFace: 'front' });

  return (
    <Pressable
      onPress={flip}
      accessibilityRole="button"
      accessibilityLabel={face === 'front' ? '봉투 뒷면 보기' : '봉투 앞면 보기'}
      style={styles.letter}
    >
      <Animated.View style={flipStyle}>
        {face === 'back' ? (
          <Letter
            type="back"
            BackgroundSvg={BackSvg}
            StampSvg={StampSvg}
            recipient={letter?.recipientName}
            sender={letter?.senderName}
            isSenderWithdrawn={letter?.isSenderWithdrawn}
            isDark={Boolean(color?.isDark)}
          />
        ) : (
          <Letter type="front" BackgroundSvg={FrontSvg} FlapSvg={FlapSvg} />
        )}
      </Animated.View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  // 편지 원본 크기로 보여준다. 다이얼로그 내용 영역이 가운데 정렬이라 폭을 정해줘야 한다
  letter: {
    width: LETTER_SIZE.width,
  },
});

export default memo(EnvelopePreview);
