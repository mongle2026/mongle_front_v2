import { useCallback, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';


import TopSubNavigation from '../../../shared/components/navigation/topnavigation/TopSubNavigation';
import useCurrentUser from '../../../shared/hooks/useCurrentUser';
import useLeaveConfirm from '../../../shared/hooks/useLeaveConfirm';
import { useGlobalOverlay } from '../../../shared/providers/GlobalOverlayProvider';
import { getApiErrorMessage } from '../../../shared/api/client';

import ProfileForm from '../components/ProfileForm';
import useProfileForm from '../hooks/useProfileForm';
import useProfileImgPicker from '../hooks/useProfileImgPicker';
import { ProfileImgUploadError } from '../utils/uploadProfileImg';
import useUpdateProfile from './hooks/useUpdateProfile';

import { colors } from '../../../shared/styles/color';
import Skeleton from '../../../shared/components/feedback/Skeleton';
import { gap, padding, radius } from '../../../shared/styles/token';

const HEADER_TEXT = '프로필 정보 편집';
const NEXT_TEXT = '확인';

// 지금 내 사진 · 아이디 · 닉네임을 처음 값으로 채운 편집 화면
const ProfileInfoEditForm = ({ currentUser }) => {
  const navigation = useNavigation();

  const form = useProfileForm({
    initialId: currentUser.userCode,
    initialNickname: currentUser.nickname,
  });

  // 기본 이미지로 변경하면 쓸 사진. 가입할 때 정해진 내 기본 사진이라, 처음 기본 사진으로 돌아간다
  const [defaultProfileImg] = useState(() =>
    currentUser.defaultProfileImageUri ? { uri: currentUser.defaultProfileImageUri } : null,
  );
  const profileImgPicker = useProfileImgPicker({
    initialProfileImgUri: currentUser.profileImageUri,
    defaultProfileImg,
  });

  const insets = useSafeAreaInsets();
  const { showToast } = useGlobalOverlay();

  const { updateProfile, isUpdatingProfile } = useUpdateProfile({
    onSuccess: navigation.goBack,

    onError: error => {
      showToast({
        message: error instanceof ProfileImgUploadError
          ? error.message
          : getApiErrorMessage(error, '프로필을 수정하지 못했습니다.'),
        icon: 'alert',
        iconColor: colors.fgCriticalInverted,
        bottomOffset: insets.bottom,
      });
    },
  });

  const { id, nickname, isIdChanged, isNicknameChanged, isValid } = form;
  const { isProfileImgChanged, getProfileImgKey } = profileImgPicker;

  const hasChanges = isIdChanged || isNicknameChanged || isProfileImgChanged;

  // 하나라도 바꿨고, 바꾼 값이 규칙을 만족할 때만 확인을 누를 수 있다
  const canSubmit = isValid && hasChanges;

  // 바꾼 게 있으면 뒤로가기(헤더 · 안드로이드 하드웨어) 때 그만둘지 묻는다
  const handlePressClose = useLeaveConfirm({
    navigation,
    hasChanges,
    title: '수정을 그만둘까요?',
    description: '수정된 내용은 저장되지 않습니다.',
    cancelText: '계속 수정하기',
    illustration: null,
    // 저장 중에 닫으면 성공 시 goBack()이 한 번 더 불리므로 막는다
    isLeaveBlocked: isUpdatingProfile,
  });

  const handlePressNext = useCallback(() => {
    if (!canSubmit || isUpdatingProfile) return;

    Keyboard.dismiss();

    updateProfile({
      userCode: isIdChanged ? id : undefined,
      nickname: isNicknameChanged ? nickname : undefined,
      getProfileImgKey: isProfileImgChanged ? getProfileImgKey : undefined,
    });
  }, [
    canSubmit,
    isUpdatingProfile,
    updateProfile,
    isIdChanged,
    id,
    isNicknameChanged,
    nickname,
    isProfileImgChanged,
    getProfileImgKey,
  ]);

  return (
    <SafeAreaView style={styles.container}>
      <TopSubNavigation
        type="text"
        leftIcon="chevron_left"
        leftAccessibilityLabel="뒤로가기"
        headerText={HEADER_TEXT}
        nextText={NEXT_TEXT}
        onPressClose={handlePressClose}
        onPressNext={handlePressNext}
        isNextLoading={isUpdatingProfile}
        nextTextStyle={{
          color: canSubmit ? colors.fgNeutralSecondary : colors.fgDisabled,
        }}
      />

      <ProfileForm form={form} profileImgPicker={profileImgPicker} />
    </SafeAreaView>
  );
};

const ProfileInfoEditScreen = () => {
  const navigation = useNavigation();
  const { currentUser } = useCurrentUser();

  // 프로필 탭에서 들어오므로 보통은 이미 불러와 있다. 처음 값을 채울 수 있을 때까지 기다린다
  if (!currentUser) {
    return (
      <SafeAreaView style={styles.container}>
        <TopSubNavigation
          type="text"
          leftIcon="chevron_left"
          leftAccessibilityLabel="뒤로가기"
          headerText={HEADER_TEXT}
          nextText={NEXT_TEXT}
          onPressClose={navigation.goBack}
          nextTextStyle={{ color: colors.fgDisabled }}
        />

        {/* 가운데 큰 프로필 사진과 입력칸 두 개 자리 */}
        <Skeleton.Group style={styles.skeleton}>
          <Skeleton width={104} height={104} radius={radius.XL} />
          <View style={styles.skeletonFields}>
            <Skeleton height={44} radius={radius.M} />
            <Skeleton height={44} radius={radius.M} />
          </View>
        </Skeleton.Group>
      </SafeAreaView>
    );
  }

  return <ProfileInfoEditForm currentUser={currentUser} />;
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bgSurface,
  },
  skeleton: {
    alignItems: 'center',
    paddingTop: padding.XXL,
    paddingHorizontal: padding.L,
    gap: gap.XXL,
  },
  skeletonFields: {
    alignSelf: 'stretch',
    gap: gap.L,
  },
});

export default ProfileInfoEditScreen;
