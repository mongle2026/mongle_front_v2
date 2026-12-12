import React, { memo, useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

import Profile from '../../../shared/components/content/profile/Profile';
import { USERNAME_TAG_VARIANT } from '../../../shared/components/content/profile/UsernameTag';
import { BUTTON_SIZE, BUTTON_VARIANT, Button } from '../../../shared/components/action/Button';
import { Divider } from '../../../shared/components/atomic/Divider';

import { colors } from '../../../shared/styles/color';
import { gap, padding } from '../../../shared/styles/token';
import { typo } from '../../../shared/styles/typo';

/*
 * 팔로우 버튼 인터랙션
 * - 누르는 동안 거의 느껴지지 않을 만큼만 눌렸다가 천천히 돌아온다
 * - 팔로우 ↔ 팔로잉은 크기 변화 없이 색 · 글자만 천천히 스며들듯 바뀐다 (Button 의 variant 크로스페이드)
 * - 팔로우할 때 가벼운 햅틱으로만 알려 준다
 */
const PRESSED_SCALE = 0.98;
const PRESS_IN_TIMING = { duration: 120, easing: Easing.out(Easing.quad) };
const SETTLE_TIMING = { duration: 280, easing: Easing.out(Easing.cubic) };

const playHaptic = isFollow => {
  const haptic = isFollow
    ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    : Haptics.selectionAsync();

  void haptic.catch(() => {
    /* 햅틱을 지원하지 않는 환경에서도 팔로우는 그대로 동작한다 */
  });
};

const ProfileBar = ({
  imageUri,
  username,
  // 오른쪽 버튼(팔로우 · 케밥) 앞에 붙는 작성 시간 (이미 포맷된 문자열)
  dateText,
  font = 'kyobo',
  // 팔로우한 사람이면 username 태그는 Solid, 팔로우 버튼은 '팔로잉'(Ghost)
  isFollowing = false,

  showFollowButton = true,
  followDisabled = false,
  // 팔로우 버튼 오른쪽 케밥(더보기) 버튼
  showMenuButton = false,
  // 프로필 줄 아래 구분선
  showDivider = true,

  onPressProfile,
  onPressFollow,
  onPressMenu,
  // 바깥 여백(좌우) · 안쪽 줄 여백(위)을 화면마다 덮어쓸 때
  style,
  contentStyle,
}) => {
  const profileVariant = isFollowing ? USERNAME_TAG_VARIANT.SOLID : USERNAME_TAG_VARIANT.GHOST;
  const followVariant = isFollowing ? BUTTON_VARIANT.GHOST : BUTTON_VARIANT.SOLID;
  const followLabel = isFollowing ? '팔로잉' : '팔로우';

  const followScale = useSharedValue(1);
  const followButtonStyle = useAnimatedStyle(() => ({
    transform: [{ scale: followScale.value }],
  }));

  const handleFollowPressIn = useCallback(() => {
    followScale.value = withTiming(PRESSED_SCALE, PRESS_IN_TIMING);
  }, [followScale]);

  const handleFollowPressOut = useCallback(() => {
    followScale.value = withTiming(1, SETTLE_TIMING);
  }, [followScale]);

  // 햅틱은 직접 누른 버튼에서만 낸다 (같은 사람의 카드가 여러 장이면 모두 상태가 바뀌므로)
  const handlePressFollow = useCallback(
    (...args) => {
      playHaptic(!isFollowing);
      onPressFollow?.(...args);
    },
    [isFollowing, onPressFollow],
  );

  return (
    <View style={[styles.profileBar, style]}>
      <View style={[styles.container, contentStyle]}>
        <View style={styles.profileArea}>
          <Profile
            imageUri={imageUri}
            username={username}
            font={font}
            variant={profileVariant}
            onPress={onPressProfile}
          />
        </View>

        <View style={styles.actions}>
        {dateText ? (
          <Text numberOfLines={1} style={styles.date}>
            {dateText}
          </Text>
        ) : null}

        {showFollowButton && (
          <Animated.View style={[styles.followButton, followButtonStyle]}>
            <Button
              variant={followVariant}
              font={font}
              disabled={followDisabled}
              showDisabledStyle={false}
              onPress={handlePressFollow}
              onPressIn={handleFollowPressIn}
              onPressOut={handleFollowPressOut}
              accessibilityLabel={`${username ?? '사용자'} ${followLabel}`}
            >
              {followLabel}
            </Button>
          </Animated.View>
        )}

        {showMenuButton && (
          <Button
            variant={BUTTON_VARIANT.PLAIN_WEAK}
            size={BUTTON_SIZE.S}
            icon={{ name: 'kebab', variant: 'filled' }}
            onPress={onPressMenu}
            accessibilityLabel="피드 메뉴"
          />
        )}
        </View>
      </View>

      {showDivider ? (
        <View style={styles.dividerArea}>
          <Divider />
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  profileBar: {
    width: '100%',
    alignSelf: 'stretch',
    flexShrink: 0,
    paddingHorizontal: padding.L,
    flexDirection: 'column',
    alignItems: 'stretch',
    backgroundColor: colors.bgSurface,
  },

  container: {
    width: '100%',
    alignSelf: 'stretch',
    flexShrink: 0,
    paddingTop: padding.L,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  profileArea: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.M,
  },

  date: {
    ...typo.suitCaptionMedium600,
    flexShrink: 1,
    color: colors.fgNeutralQuaternary,
  },

  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.M,
    flexShrink: 0,
  },

  followButton: {
    width: 'auto',
    alignSelf: 'center',
    flexShrink: 0,
  },

  dividerArea: {
    width: '100%',
    marginTop: gap.M,
  },
});

export default memo(ProfileBar);