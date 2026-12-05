import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';


import TopNavigation from '../../shared/components/navigation/topnavigation/TopNavigation';
import { Button, BUTTON_SIZE, BUTTON_VARIANT } from '../../shared/components/action/Button';
import useCurrentUser from '../../shared/hooks/useCurrentUser';
import { useIsSignedIn } from '../../shared/auth/useAuthStore';
import Empty from '../../shared/components/content/Empty';
import { useGlobalOverlay } from '../../shared/providers/GlobalOverlayProvider';
import { colors } from '../../shared/styles/color';
import { FONT } from '../../shared/styles/fontType';
import { padding } from '../../shared/styles/token';

import { profileKeys } from './api/profileKeys';
import ProfileEditBottomSheet from './components/ProfileEditBottomSheet';
import ProfileCoverList from './components/ProfileCoverList';
import ProfileUserRow from './components/ProfileUserRow';
import useProfileFeedCovers from './hooks/useProfileFeedCovers';
import { shareProfile } from './utils/shareProfile';

const PROFILE_EDIT_OVERLAY_ID = 'profile-edit';

// 프로필 탭. 내 정보 + 내가 쓴 피드의 노래 커버를 한 줄에 두 개씩 보여준다
const ProfileScreen = () => {
  const { currentUser, userId } = useCurrentUser();
  const isSignedIn = useIsSignedIn();
  const coverQuery = useProfileFeedCovers({
    ownerId: userId,
    queryKey: profileKeys.covers(userId),
  });

  const navigation = useNavigation();
  const { openOverlay } = useGlobalOverlay();

  const handlePressEdit = useCallback(() => {
    openOverlay({
      id: PROFILE_EDIT_OVERLAY_ID,
      accessibilityLabel: '프로필 편집 닫기',
      contentContainerStyle: styles.profileEditOverlay,
      renderContent: ({ close }) => (
        <ProfileEditBottomSheet
          onPressProfileInfoEdit={() => {
            close();
            navigation.navigate('ProfileInfoEdit');
          }}
          onPressFeedEdit={() => {
            close();
            navigation.navigate('ProfileFeedEdit');
          }}
          onClose={close}
        />
      ),
    });
  }, [openOverlay, navigation]);

  const handlePressFollow = useCallback(() => {
    navigation.navigate('ProfileFollow');
  }, [navigation]);

  const handlePressShare = useCallback(() => {
    void shareProfile(userId);
  }, [userId]);

  const handlePressSetting = useCallback(() => {
    navigation.navigate('Setting');
  }, [navigation]);

  // 컴포넌트 카탈로그 진입 (개발 빌드 전용)
  const handleLongPressSetting = useCallback(() => {
    navigation.navigate('Catalog');
  }, [navigation]);

  const handlePressLogin = useCallback(() => {
    navigation.navigate('Welcome');
  }, [navigation]);

  const header = (
    <>
      <ProfileUserRow
        imageUri={currentUser?.profileImageUri}
        userCode={currentUser?.userCode}
      />

      <View style={styles.actionRow}>
        <Button
          variant={BUTTON_VARIANT.WEAK}
          size={BUTTON_SIZE.L}
          font={FONT.SUIT}
          style={styles.editButton}
          onPress={handlePressEdit}
        >
          프로필 편집
        </Button>

        <Button
          variant={BUTTON_VARIANT.WEAK}
          size={BUTTON_SIZE.L}
          icon={{ name: 'share', variant: 'filled' }}
          accessibilityLabel="프로필 공유"
          onPress={handlePressShare}
        />

        <Button
          variant={BUTTON_VARIANT.WEAK}
          size={BUTTON_SIZE.L}
          icon={{ name: 'personlist', variant: 'filled' }}
          accessibilityLabel="팔로우/팔로잉 목록"
          onPress={handlePressFollow}
        />
      </View>
    </>
  );

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <TopNavigation
        title={currentUser?.nickname ?? ''}
        icon="settings"
        buttonAccessibilityLabel="설정"
        onPressButton={handlePressSetting}
        onLongPressButton={__DEV__ ? handleLongPressSetting : undefined}
      />

      {/* TopNavigation 아래 전체(프로필 정보 + 커버 그리드)가 함께 스크롤된다. 로그인하지 않았으면 엠티뷰만 보여준다 */}
      {isSignedIn ? (
        <ProfileCoverList header={header} {...coverQuery} />
      ) : (
        <View style={styles.loginEmpty}>
          <Empty
            type="login"
            title="로그인이 필요해요"
            buttonLabel="로그인하러 가기"
            onButtonPress={handlePressLogin}
          />
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },

  loginEmpty: {
    flex: 1,
    justifyContent: 'center',
  },

  actionRow: {
    paddingBottom: padding.M,
    flexDirection: 'row',
    alignItems: 'center',
    gap: padding.XS,
    alignSelf: 'stretch',
  },

  // 아이콘 버튼(공유 · 목록)을 뺀 나머지 폭을 채운다
  editButton: {
    flex: 1,
  },

  // BottomSheet를 화면 전체 위에 띄운다
  profileEditOverlay: {
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
  },
});

export default ProfileScreen;
