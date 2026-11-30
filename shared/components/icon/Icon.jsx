import React, { isValidElement, memo } from 'react';

import { colors } from '../../styles/color';
import ICONS from './registry';

// Figma 컴포넌트: assets/icons (style: outlined / filled, size: 24 / 16)
//
// 24와 16은 크기만 다른 게 아니라 따로 그린 원본이다.
// 표시 크기가 22px 이상이면 24 원본을, 22px 미만이면 16 원본을 골라
// 표시 크기에 맞춰 늘리거나 줄인다.
const LARGE_ART_MIN_SIZE = 22;

const pickArt = (name, variant, size) => {
  const entry = ICONS[name];

  if (!entry) {
    if (__DEV__) console.warn(`[Icon] 없는 아이콘 이름: ${name}`);
    return null;
  }

  // 한 가지 형태만 있는 아이콘(chevron, caret_down 등)은 있는 쪽을 쓴다.
  const byStyle = entry[variant] ?? entry.outlined ?? entry.filled;

  if (__DEV__ && !entry[variant]) {
    console.warn(`[Icon] ${name}에는 ${variant}가 없어 다른 형태로 표시합니다.`);
  }

  return size >= LARGE_ART_MIN_SIZE ? byStyle[24] : byStyle[16];
};

const Icon = ({
  name,
  variant = 'outlined',
  size = 24,
  color = colors.fgNeutralPrimary,
  ...rest
}) => {
  const Art = pickArt(name, variant, size);

  if (!Art) return null;

  // SVG는 fill="currentColor"라서 color만 넘기면 색이 바뀐다.
  return <Art width={size} height={size} color={color} {...rest} />;
};

// 컴포넌트의 icon prop을 그린다.
// - 'bell'                          → outlined
// - { name: 'bell', variant: 'filled' }
// - 완성된 엘리먼트(브랜드 로고 등) → 그대로
export const renderIcon = (icon, { size, color }) => {
  if (!icon) return null;
  if (isValidElement(icon)) return icon;

  const { name, variant } = typeof icon === 'string' ? { name: icon } : icon;

  return <Icon name={name} variant={variant} size={size} color={color} />;
};

export default memo(Icon);
