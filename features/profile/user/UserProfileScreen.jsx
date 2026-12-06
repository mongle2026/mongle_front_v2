import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';

import IlDialogDeletedfeed from '../../../assets/illustrations/il_dialog_deletedfeed.svg';

import { MAIN_TAB_ROUTES } from '../../../shared/components/navigation/bottomnavigation/routeNames';
import TopSubNavigation from '../../../shared/components/navigation/topnavigation/TopSubNavigation';
import Empty from '../../../shared/components/content/Empty';
import { Button, BUTTON_SIZE, BUTTON_VARIANT } from '../../../shared/components/action/Button';
import Menu from '../../../shared/components/action/menu/Menu';
import { Dialog } from '../../../shared/components/feedback/Dialog';
import useCurrentUser from '../../../shared/hooks/useCurrentUser';
import useDeletedContentDialog, { isDeletedContentError } from '../../../shared/hooks/useDeletedContentDialog';
import useLoginDialog, { LOGIN_DIALOG_DESCRIPTION } from '../../../shared/hooks/useLoginDialog';
import { colors } from '../../../shared/styles/color';
import { FONT } from '../../../shared/styles/fontType';
import { gap, padding } from '../../../shared/styles/token';
import { typo } from '../../../shared/styles/typo';
import { isSameId } from '../../../shared/utils/id';

import { REPORT_TARGET_TYPE } from '../../report/constants';
import useBlockDialog from '../../block/hooks/useBlockDialog';
import useUserBlock from '../../block/hooks/useUserBlock';

import { profileKeys } from '../api/profileKeys';
import ProfileCoverList from '../components/ProfileCoverList';
import ProfileUserRow from '../components/ProfileUserRow';
import useProfileFeedCovers from '../hooks/useProfileFeedCovers';

import useFollowStatus from './hooks/useFollowStatus';
import useUserFollow from './hooks/useUserFollow';
import useUserProfile from './hooks/useUserProfile';

// 탈퇴한 회원의 프로필에 고정으로 보여주는 닉네임
const WITHDRAWN_USER_NICKNAME = '(탈퇴한 회원)';
// 탈퇴한 회원 · 나를 차단한 회원의 프로필에 고정으로 보여주는 아이디
const UNKNOWN_USER_CODE = 'unknown';

// 다른 사람 프로필. 이름 + 사용자 정보 + 팔로우 버튼 + 그 사람이 프로필에 올린 노래 커버.
// 이용 제한된 회원이면 닉네임·아이디를 fgDisabled 로, 사진을 제한 이미지로, 팔로우 버튼을 Disabled 로 바꾸고
// 게시물 대신 Empty 를 보여준다 (서버도 게시물을 빈 목록으로 준다)
// 내가 차단한 회원이면 팔로우 버튼 자리에 '차단 해제'(Weak)를 두고 게시물 대신 Empty 를 보여준다
// 탈퇴한 회원 · 나를 차단한 회원이면 '@unknown' · 탈퇴 회원 이미지로 고정하고
// 팔로우 버튼을 Disabled 로, 게시물 대신 이용 제한과 같은 Empty 를 보여준다 (이용 제한 · 내 차단보다 먼저)
// 닉네임만 다르다: 탈퇴한 회원은 '(탈퇴한 회원)', 나를 차단한 회원은 그 사람의 닉네임
// route params: { userId } (프로필 주인의 publicId)
const UserProfileScreen = () => {
  const navigation = useNavigation();
  const { params } = useRoute();
  const { userId } = useCurrentUser();

  // 내 공유 링크 등으로 내 프로필이 열리면 하단 탭의 내 프로필로 보낸다.
  // 그동안 다른 사람 프로필 요청을 보내지 않도록 ownerId 를 비운다
  const isMyProfile = isSameId(params?.userId, userId);
  const ownerId = isMyProfile ? null : params?.userId;

  useEffect(() => {
    if (!isMyProfile) return;

    navigation.popTo('MainTabs', { screen: MAIN_TAB_ROUTES.PROFILE });
  }, [isMyProfile, navigation]);

  const insets = useSafeAreaInsets();
  // 케밥을 누르면 신고 / 차단 Menu 를 연다 (피드 상세 더보기 메뉴와 같다)
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { openBlockDialog } = useBlockDialog();
  const { unblockUser, isTargetPending: isBlockPending } = useUserBlock();
  const { isSignedIn, requireLogin } = useLoginDialog();
  const { user, error: userError } = useUserProfile({ viewerId: userId, ownerId });
  const isNotFound = isDeletedContentError(userError);

  // 없는 회원의 공유 링크로 들어오면 빈 프로필 대신 안내 Dialog를 띄운다.
  // 탈퇴한 회원은 404가 아니라 '(탈퇴한 회원)' 프로필로 받으므로 Dialog를 띄우지 않는다
  useDeletedContentDialog({
    navigation,
    isDeleted: isNotFound,
    id: 'profile-not-found-dialog',
    accessibilityLabel: '확인할 수 없는 프로필 안내',
    renderContent: ({ close }) => (
      <Dialog
        illustration={IlDialogDeletedfeed}
        illustrationColor={colors.fgNeutralSecondary}
        title="프로필을 확인할 수 없어요."
        description="존재하지 않거나 삭제된 계정이에요."
        cancelText={null}
        confirmText="확인"
        confirmVariant={BUTTON_VARIANT.SOLID}
        onConfirm={() => {
          close();
          navigation.goBack();
        }}
      />
    ),
  });
  const { followStatus } = useFollowStatus({ userId, ownerId });
  const coverQuery = useProfileFeedCovers({
    ownerId,
    queryKey: profileKeys.userCovers(userId, ownerId),
  });

  const { toggleFollow, isTargetPending } = useUserFollow({ userId });

  // 탈퇴한 회원 · 나를 차단한 회원. 닉네임 말고는 같은 모양으로 보여준다
  const isWithdrawn = Boolean(user?.isWithdrawn);
  const isUnknown = isWithdrawn || Boolean(user?.hasBlockedMe);
  const isRestricted = !isUnknown && Boolean(user?.isRestricted);
  const isBlocked = !isUnknown && Boolean(followStatus?.isBlocked);
  const isFollowing = Boolean(followStatus?.isFollowing);
  // 나를 차단 · 이용 제한 · 내가 차단이면 게시물 대신 Empty 를 보여준다 (이 순서로 먼저)
  const hidesPosts = isUnknown || isRestricted || isBlocked;
  // 닉네임 · 아이디를 흐리게, 팔로우 버튼을 Disabled 로 보여준다
  const isUnavailable = isUnknown || isRestricted;
  // 내 프로필 · 이용 제한 · 내가 차단 · 나를 차단한 계정이면 케밥을 숨긴다
  const showMore = !followStatus?.isMe && !hidesPosts;
  const nickname = isWithdrawn ? WITHDRAWN_USER_NICKNAME : (user?.nickname ?? '');
  const userCode = isUnknown ? UNKNOWN_USER_CODE : user?.userCode;
  // 팔로우해야 하면 '팔로우'(Solid), 팔로우 중이면 '팔로잉'(Ghost). 피드 ProfileBar 와 같다
  const followVariant = isFollowing ? BUTTON_VARIANT.GHOST : BUTTON_VARIANT.SOLID;
  const followLabel = isFollowing ? '팔로잉' : '팔로우';
  // 팔로우 상태를 받기 전에는 '팔로우' → '팔로잉'으로 바뀌어 보이지 않게 자리만 잡아 둔다.
  // 로그인하지 않았으면 팔로우 상태를 받지 않으므로 바로 '팔로우'를 보여준다
  const isFollowStatusLoaded = !isSignedIn || followStatus != null;

  const handlePressFollow = useCallback(() => {
    // 팔로우는 로그인해야 할 수 있다
    if (!requireLogin(LOGIN_DIALOG_DESCRIPTION.FOLLOW)) return;

    toggleFollow(ownerId, isFollowing);
  }, [requireLogin, toggleFollow, ownerId, isFollowing]);

  const handlePressBlock = useCallback(() => {
    setIsMenuOpen(false);

    openBlockDialog({
      targetUserId: ownerId,
      userCode: user?.userCode,
      // 차단 완료 토스트를 안드로이드 하단 네비게이션 바 위에 둔다
      toastBottomOffset: insets.bottom,
    });
  }, [openBlockDialog, ownerId, user?.userCode, insets.bottom]);

  const handlePressUnblock = useCallback(() => {
    unblockUser({
      targetUserId: ownerId,
      userCode: user?.userCode,
      toastBottomOffset: insets.bottom,
    });
  }, [unblockUser, ownerId, user?.userCode, insets.bottom]);

  const handlePressMore = useCallback(() => {
    setIsMenuOpen(previous => !previous);
  }, []);

  const closeMenu = useCallback(() => {
    setIsMenuOpen(false);
  }, []);

  // 편지 아이콘을 누르면 이 사람을 수신인으로 정해 둔 편지 작성 화면을 연다
  const handlePressLetter = useCallback(() => {
    if (!requireLogin(LOGIN_DIALOG_DESCRIPTION.WRITE_LETTER)) return;

    navigation.navigate('Record', {
      type: 'letter',
      receiver: {
        id: ownerId,
        nickname: user?.nickname ?? '',
        profileImageUrl: user?.profileImageUri ?? null,
        isMe: false,
      },
    });
  }, [navigation, ownerId, requireLogin, user?.nickname, user?.profileImageUri]);

  const handlePressReport = useCallback(() => {
    setIsMenuOpen(false);

    // 신고 화면은 로그인해야 들어갈 수 있다
    if (!requireLogin(LOGIN_DIALOG_DESCRIPTION.REPORT)) return;

    // 사용자 신고는 publicId 로 하고, 미리보기 없이 아이디 · 프로필 사진만 보여준다
    navigation.navigate('Report', {
      type: REPORT_TARGET_TYPE.USER,
      targetId: ownerId,
      userCode: user?.userCode,
      profileImageUrl: user?.profileImageUri,
      // 돌아와서 띄우는 신고 결과 토스트를 안드로이드 하단 네비게이션 바 위에 둔다
      toastBottomOffset: insets.bottom,
    });
  }, [navigation, ownerId, requireLogin, user, insets.bottom]);

  // 내 프로필 탭으로 넘어가는 동안 빈 화면만 둔다
  if (isMyProfile) {
    return <SafeAreaView edges={['top']} style={styles.screen} />;
  }

  // 없는 회원이면 Dialog 뒤에 뒤로가기만 남긴다 (이름 · 아이디 · 케밥을 숨긴다)
  if (isNotFound) {
    return (
      <SafeAreaView edges={['top']} style={styles.screen}>
        <TopSubNavigation
          leftIcon="chevron_left"
          leftAccessibilityLabel="뒤로가기"
          onPressClose={navigation.goBack}
          showShare={false}
          showMore={false}
        />
      </SafeAreaView>
    );
  }

  const header = (
    <>
      <View style={styles.nicknameArea}>
        <Text
          numberOfLines={1}
          accessibilityRole="header"
          style={[styles.nickname, isUnavailable && styles.restrictedText]}
        >
          {nickname}
        </Text>
      </View>

      <ProfileUserRow
        imageUri={user?.profileImageUri}
        userCode={userCode}
        // 제한된 계정 · 나를 차단한 계정은 팔로우 여부와 상관없이 아이디를 Ghost 로 보여준다
        isFollowing={!isUnavailable && isFollowing}
        isRestricted={isRestricted}
        isUnknown={isUnknown}
      />

      {/* 이용 제한된 계정 · 나를 차단한 계정은 팔로우할 수 없어 Disabled 버튼으로 알린다 */}
      {isUnavailable && (
        <View style={styles.actionRow}>
          <View style={styles.followButton}>
            <Button
              variant={BUTTON_VARIANT.DISABLED}
              size={BUTTON_SIZE.L}
              font={FONT.SUIT}
              style={styles.followButtonInner}
            >
              이용이 제한된 계정이에요
            </Button>
          </View>
        </View>
      )}

      {/* 내가 차단한 회원이면 팔로우 버튼 대신 차단 해제 버튼을 둔다 */}
      {!isUnavailable && isBlocked && (
        <View style={styles.actionRow}>
          <View style={styles.followButton}>
            <Button
              variant={BUTTON_VARIANT.WEAK}
              size={BUTTON_SIZE.L}
              font={FONT.SUIT}
              disabled={isBlockPending(ownerId)}
              showDisabledStyle={false}
              onPress={handlePressUnblock}
              accessibilityLabel={`${user?.nickname ?? '사용자'} 차단 해제`}
              style={styles.followButtonInner}
            >
              차단 해제
            </Button>
          </View>
        </View>
      )}

      {/* 내 프로필이면 팔로우 버튼이 없다 */}
      {!isUnavailable && !isBlocked && !followStatus?.isMe && (
        <View
          style={styles.actionRow}
          pointerEvents={isFollowStatusLoaded ? 'auto' : 'none'}
        >
          <View style={[styles.followButton, !isFollowStatusLoaded && styles.hidden]}>
            <Button
              variant={followVariant}
              size={BUTTON_SIZE.L}
              font={FONT.SUIT}
              disabled={isTargetPending(ownerId)}
              showDisabledStyle={false}
              onPress={handlePressFollow}
              accessibilityLabel={`${user?.nickname ?? '사용자'} ${followLabel}`}
              style={styles.followButtonInner}
            >
              {followLabel}
            </Button>
          </View>

          <Button
            variant={BUTTON_VARIANT.WEAK}
            size={BUTTON_SIZE.L}
            icon={{ name: 'letter', variant: 'filled' }}
            onPress={handlePressLetter}
            accessibilityLabel={`${user?.nickname ?? '사용자'}에게 편지 보내기`}
            style={!isFollowStatusLoaded && styles.hidden}
          />
        </View>
      )}
    </>
  );

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.topNavigationContainer}>
        <TopSubNavigation
          leftIcon="chevron_left"
          leftAccessibilityLabel="뒤로가기"
          onPressClose={navigation.goBack}
          showShare={false}
          showMore={showMore}
          onPressMore={handlePressMore}
        />

        {isMenuOpen && showMore && (
          <Menu
            style={styles.menu}
            showReport
            showEdit={false}
            showDelete={false}
            onPressReport={handlePressReport}
            onPressBlock={handlePressBlock}
          />
        )}
      </View>

      {hidesPosts ? (
        // 게시물은 모두 숨기고 남은 자리 가운데에 Empty 를 둔다
        <View style={styles.restrictedBody}>
          {header}
          <View style={styles.emptyContainer}>
            {/* 나를 차단한 계정도 이용 제한된 계정과 같은 Empty 를 보여준다 */}
            {isUnavailable ? (
              <Empty
                type="restricted"
                title="게시물을 볼 수 없어요"
                body="운영정책에 따라 이 계정의 게시물이 가려졌어요."
              />
            ) : (
              <Empty
                type="block"
                title="차단한 사용자예요"
                body="차단을 해제하면 게시물을 볼 수 있어요."
              />
            )}
          </View>
        </View>
      ) : (
        // TopSubNavigation 아래 전체(이름 + 프로필 정보 + 커버 그리드)가 함께 스크롤된다
        <ProfileCoverList header={header} onScrollBeginDrag={closeMenu} {...coverQuery} />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bgSurface,
  },

  nicknameArea: {
    width: '100%',
    paddingTop: padding.M,
    paddingBottom: padding.M,
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.XS,
    backgroundColor: colors.bgSurface,
  },

  nickname: {
    ...typo.suitTitleSmall,
    // 긴 닉네임은 한 줄에서 말줄임
    flexShrink: 1,
    color: colors.fgNeutralPrimary,
    textAlign: 'justify',
  },

  restrictedText: {
    color: colors.fgDisabled,
  },

  // ProfileCoverList 의 좌우 여백과 같게 둔다
  restrictedBody: {
    flex: 1,
    paddingHorizontal: padding.L,
  },

  emptyContainer: {
    flex: 1,
    alignSelf: 'stretch',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },

  actionRow: {
    paddingBottom: padding.M,
    flexDirection: 'row',
    alignItems: 'center',
    gap: padding.XS,
    alignSelf: 'stretch',
  },

  // 내 프로필의 프로필 편집 + IconButton 자리 전체를 채운다
  followButton: {
    flex: 1,
  },

  followButtonInner: {
    alignSelf: 'stretch',
  },

  hidden: {
    opacity: 0,
  },

  // 더보기 Menu 가 아래 목록 위에 뜨도록 위로 올린다
  topNavigationContainer: {
    width: '100%',
    position: 'relative',
    zIndex: 20,
  },

  // 케밥 버튼 바로 아래 오른쪽에 붙인다 (피드 상세와 같다)
  menu: {
    position: 'absolute',
    top: '100%',
    right: padding.L,
    zIndex: 30,
  },
});

export default UserProfileScreen;
