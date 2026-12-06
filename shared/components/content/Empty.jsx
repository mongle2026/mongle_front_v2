import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import IlEmptyComment from '../../../assets/illustrations/il_empty_comment.svg';
import IlEmptyRecipient from '../../../assets/illustrations/il_empty_recipient.svg';
import IlEmptyMusic from '../../../assets/illustrations/il_empty_music.svg';
import IlEmptyLetter from '../../../assets/illustrations/il_empty_letter.svg';
import IlEmptyArchive from '../../../assets/illustrations/il_empty_archive.svg';
import IlEmptyNotification from '../../../assets/illustrations/il_empty_notification.svg';
import IlEmptyBookmark from '../../../assets/illustrations/il_empty_bookmark.svg';
import IlEmptyLogin from '../../../assets/illustrations/il_empty_login.svg';
import IlEmptyFollowingFeed from '../../../assets/illustrations/il_empty_followingfeed.svg';
import IlEmptyRestricted from '../../../assets/illustrations/il_empty_restricted.svg';
import IlEmptyBlock from '../../../assets/illustrations/il_empty_block.svg';

import {
  Button,
  BUTTON_SIZE,
  BUTTON_VARIANT,
} from '../action/Button';
import PolicyLinks from './PolicyLinks';

import { colors } from '../../styles/color';
import { gap, padding } from '../../styles/token';
import { typo } from '../../styles/typo';
import { FONT } from '../../styles/fontType';
import Icon from '../icon/Icon';

const ALERT_ICON_SIZE = 24;

// 불러오기에 실패했을 때 (type="error"). 일러스트 없이 글과 '다시 시도' 버튼만 둔다
const ERROR_TITLE = '불러오지 못했어요';
const ERROR_BODY = '잠시 후 다시 시도해 주세요.';
const ERROR_BUTTON_LABEL = '다시 시도';

const Empty = ({
  type,
  title: titleProp,
  body: bodyProp,

  // 계정 경고 · 이용 제한 · 탈퇴 안내에서 본문 아래에 이용약관 · 개인정보처리방침 링크를 둔다
  showPolicyLinks = false,

  /**
   * buttonLabel을 넘기지 않으면 버튼은 렌더되지 않습니다.
   * (버튼 없음이 기본)
   */
  buttonLabel: buttonLabelProp,
  onButtonPress,
}) => {
  // error 는 문구가 정해져 있다. onButtonPress 에 다시 불러오기를 넘긴다
  const isError = type === 'error';
  const title = titleProp ?? (isError ? ERROR_TITLE : undefined);
  const body = bodyProp ?? (isError ? ERROR_BODY : undefined);
  const buttonLabel = buttonLabelProp ?? (isError ? ERROR_BUTTON_LABEL : undefined);

  const getIllustration = () => {
    switch (type) {
      case 'comment':
        return IlEmptyComment;

      case 'recipient':
        return IlEmptyRecipient;

      case 'music':
        return IlEmptyMusic;

      case 'letter':
        return IlEmptyLetter;

      case 'archive':
        return IlEmptyArchive;

      case 'notification':
        return IlEmptyNotification;

      case 'bookmark':
        return IlEmptyBookmark;

      case 'login':
        return IlEmptyLogin;

      case 'followingFeed':
        return IlEmptyFollowingFeed;

      // 운영정책에 따라 가려진 피드 · 편지
      case 'restricted':
        return IlEmptyRestricted;

      // 내가 차단한 사용자의 프로필
      case 'block':
        return IlEmptyBlock;

      default:
        return null;
    }
  };

  const Illustration = getIllustration();

  // 계정 이용 제한처럼 경고로 알릴 때. 일러스트 대신 경고 아이콘을 쓰고 제목을 강조색으로 쓴다.
  // warning(경고 1회 안내)은 같은 모양에 아이콘 · 제목만 기본색으로 쓴다.
  // positive(이용 제한 해제 안내)는 같은 모양에 체크 아이콘을 쓰고 제목은 기본색으로 쓴다
  const isWarning = type === 'warning';
  const isPositive = type === 'positive';
  const isAlert = type === 'alert' || isWarning || isPositive;
  const isNeutralTitle = isWarning || isPositive;

  const getAlertIcon = () => {
    if (isPositive) {
      return (
        <Icon
          name="circlecheck"
          variant="filled"
          size={ALERT_ICON_SIZE}
          color={colors.fgPositive}
        />
      );
    }

    return (
      <Icon
        name="circleexclamation"
        variant="filled"
        size={ALERT_ICON_SIZE}
        color={isWarning ? colors.fgNeutralPrimary : colors.fgCritical}
      />
    );
  };

  return (
    <View style={[styles.container, isAlert && styles.alertContainer]}>
      {isAlert ? getAlertIcon() : null}

      {Illustration ? (
        <View style={styles.illustration}>
          <Illustration
            width="100%"
            height="100%"
          />
        </View>
      ) : null}

      <View
        style={[
          styles.textContainer,
          showPolicyLinks && styles.policyTextContainer,
        ]}
      >
        {title ? (
          <Text
            style={[
              styles.title,
              isAlert && styles.alertTitle,
              isNeutralTitle && styles.warningTitle,
            ]}
          >
            {title}
          </Text>
        ) : null}

        {body ? (
          <Text
            style={styles.body}
          >
            {body}
          </Text>
        ) : null}

        {showPolicyLinks ? <PolicyLinks /> : null}
      </View>

      {buttonLabel ? (
        <Button
          variant={BUTTON_VARIANT.SOLID}
          size={BUTTON_SIZE.M}
          font={FONT.SUIT}
          onPress={onButtonPress}
          style={styles.button}
        >
          {buttonLabel}
        </Button>
      ) : null}
    </View>
  );
};

export default Empty;

const styles = StyleSheet.create({
  container: {
    width: '100%',
    paddingVertical: padding.XL,

    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',

    gap: gap.L,
  },

  illustration: {
    width: 200,
    height: 200,
    flexShrink: 0,
  },

  textContainer: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: gap.XS,
  },

  title: {
    ...typo.suitTitleSmall,

    color: colors.fgNeutralTertiary,
    textAlign: 'center',
  },

  body: {
    ...typo.suitBodyLarge400,

    color: colors.fgNeutralTertiary,
    textAlign: 'center',
  },

  alertContainer: {
    gap: gap.M,
  },

  policyTextContainer: {
    gap: gap.M,
  },

  alertTitle: {
    color: colors.fgCritical,
  },

  warningTitle: {
    color: colors.fgNeutralPrimary,
  },

  // Button 기본 alignSelf(flex-start)를 덮어써 가운데 정렬
  button: {
    alignSelf: 'center',
  },
});
