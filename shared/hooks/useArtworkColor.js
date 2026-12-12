import { useEffect, useState } from 'react';
import { AlphaType, ColorType, FilterMode, MipmapMode, Skia } from '@shopify/react-native-skia';

// 커버를 이 크기로 줄인 뒤 픽셀 평균을 낸다. 작을수록 빠르고, 16 이면 색이 충분히 고르게 섞인다
const SAMPLE_SIZE = 16;

// 배경으로 깔 때 본문 글자(Primary)가 잘 읽히도록 밝고 옅게 만든다
const TINT_LIGHTNESS = 0.9;
const TINT_MAX_SATURATION = 0.45;

// 같은 커버를 여러 카드가 쓰거나 다시 그릴 때 다시 계산하지 않는다 (uri → 색 또는 계산 중인 Promise)
const colorCache = new Map();

const rgbToHsl = (r, g, b) => {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) return [0, 0, l];

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;

  return [h * 60, s, l];
};

// 애니메이션으로 색을 섞을 수 있도록 rgb() 문자열로 돌려준다
const hslToRgbCss = (h, s, l) => {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = h / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (hp < 1) [r1, g1, b1] = [c, x, 0];
  else if (hp < 2) [r1, g1, b1] = [x, c, 0];
  else if (hp < 3) [r1, g1, b1] = [0, c, x];
  else if (hp < 4) [r1, g1, b1] = [0, x, c];
  else if (hp < 5) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  const m = l - c / 2;
  const to255 = v => Math.round((v + m) * 255);
  return `rgb(${to255(r1)}, ${to255(g1)}, ${to255(b1)})`;
};

const extractTint = async uri => {
  const data = await Skia.Data.fromURI(uri);
  const image = Skia.Image.MakeImageFromEncoded(data);
  if (!image) return null;

  const surface = Skia.Surface.Make(SAMPLE_SIZE, SAMPLE_SIZE);
  if (!surface) return null;

  surface.getCanvas().drawImageRectOptions(
    image,
    Skia.XYWHRect(0, 0, image.width(), image.height()),
    Skia.XYWHRect(0, 0, SAMPLE_SIZE, SAMPLE_SIZE),
    FilterMode.Linear,
    MipmapMode.Linear,
  );
  surface.flush();

  const pixels = surface.makeImageSnapshot().readPixels(0, 0, {
    width: SAMPLE_SIZE,
    height: SAMPLE_SIZE,
    colorType: ColorType.RGBA_8888,
    alphaType: AlphaType.Unpremul,
  });
  if (!pixels) return null;

  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;

  for (let i = 0; i < pixels.length; i += 4) {
    // 투명한 픽셀은 색이 없으니 빼고 센다
    if (pixels[i + 3] < 128) continue;
    r += pixels[i];
    g += pixels[i + 1];
    b += pixels[i + 2];
    count += 1;
  }

  if (count === 0) return null;

  const [h, s] = rgbToHsl(r / count, g / count, b / count);
  return hslToRgbCss(h, Math.min(s, TINT_MAX_SATURATION), TINT_LIGHTNESS);
};

const getArtworkTint = uri => {
  const cached = colorCache.get(uri);
  if (cached !== undefined) return cached;

  const pending = extractTint(uri)
    .catch(() => null)
    .then(color => {
      colorCache.set(uri, color);
      return color;
    });

  colorCache.set(uri, pending);
  return pending;
};

/**
 * 앨범 커버의 평균색을 옅게 만든 배경색. 계산이 끝나기 전 · 실패하면 null
 *
 * @param {string | undefined} uri 앨범 커버 주소
 */
const useArtworkColor = uri => {
  const [color, setColor] = useState(() => {
    const cached = uri ? colorCache.get(uri) : undefined;
    return typeof cached === 'string' ? cached : null;
  });

  useEffect(() => {
    if (!uri) {
      setColor(null);
      return undefined;
    }

    let isActive = true;
    const result = getArtworkTint(uri);

    if (typeof result === 'string' || result === null) {
      setColor(result);
    } else {
      result.then(nextColor => {
        if (isActive) setColor(nextColor);
      });
    }

    return () => {
      isActive = false;
    };
  }, [uri]);

  return color;
};

export default useArtworkColor;
