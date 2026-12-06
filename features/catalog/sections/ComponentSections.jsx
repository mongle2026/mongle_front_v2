import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';


import { colors } from '../../../shared/styles/color';
import { gap, radius } from '../../../shared/styles/token';
import { FONT } from '../../../shared/styles/fontType';
import { typo } from '../../../shared/styles/typo';
import { STAMPS } from '../../../shared/data/envelopeData';

import ContainerButton from '../../../shared/components/action/ContainerButton';
import { Dialog } from '../../../shared/components/feedback/Dialog';
import FAB from '../../../shared/components/action/FAB';
import LabeledButton, { ANIMATION_TYPE } from '../../../shared/components/action/LabeledButton';
import ListControlBar from '../../../shared/components/action/ListControlBar';
import SearchField from '../../../shared/components/action/SearchField';
import { Button, BUTTON_SIZE, BUTTON_VARIANT } from '../../../shared/components/action/Button';
import Menu from '../../../shared/components/action/menu/Menu';
import MenuItem from '../../../shared/components/action/menu/Item';

import CdCover from '../../../shared/components/atomic/CdCover';
import { DIVIDER_TYPE, Divider } from '../../../shared/components/atomic/Divider';
import FontFallbackText from '../../../shared/components/atomic/FontFallbackText';
import MusicCoverImg from '../../../shared/components/atomic/MusicCoverImg';
import ProfileImg from '../../../shared/components/atomic/ProfileImg';
import { WriteImg, WRITE_IMG_EFFECT, WRITE_IMG_RATIO } from '../../../shared/components/atomic/WriteImg';

import ActionBar, { DATE_FORMAT } from '../../../shared/components/content/ActionBar';
import Empty from '../../../shared/components/content/Empty';
import Letter from '../../../shared/components/content/Letter';
import ListHeader from '../../../shared/components/content/ListHeader';
import MusicCard from '../../../shared/components/content/MusicCard';
import Stamp from '../../../shared/components/content/Stamp';
import Profile from '../../../shared/components/content/profile/Profile';
import { USERNAME_TAG_VARIANT } from '../../../shared/components/content/profile/UsernameTag';

import CheckboxRow, { CHECK_POSITION } from '../../../shared/components/input/CheckboxRow';

import LoadStateView from '../../../shared/components/feedback/LoadStateView';
import RefreshSpinner from '../../../shared/components/feedback/RefreshSpinner';
import Skeleton from '../../../shared/components/feedback/Skeleton';
import Toast from '../../../shared/components/feedback/Toast';

import TabBar from '../../../shared/components/navigation/tabbar/TabBar';
import Tabs from '../../../shared/components/navigation/tabs/Tabs';
import TopSubNavigation from '../../../shared/components/navigation/topnavigation/TopSubNavigation';
import TopNavigation from '../../../shared/components/navigation/topnavigation/TopNavigation';

import { CatalogSection, Specimen } from '../components/Specimen';

const noop = () => {};

// 카탈로그 이미지 샘플 (프로필 사진, 음악 커버, 편지 사진 등에 같이 쓴다)
const SAMPLE_IMAGE_URI = 'https://picsum.photos/seed/mongle/400/400';
const SampleCover = { uri: SAMPLE_IMAGE_URI };

// 카탈로그용 고정 날짜 (상대 시간 표시가 매번 바뀌지 않도록 하루 전으로 둔다)
const SAMPLE_DATE = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

const SAMPLE_TOP_TABS = [
  { key: 'feed', label: '피드' },
  { key: 'following', label: '팔로잉' },
];

const EMPTY_TYPES = ['comment', 'recipient', 'music', 'letter', 'archive', 'notification', 'bookmark', 'followingFeed'];

// Figma action/Button: 모든 type 이 S / M / L / XL 을 가진다
const BUTTON_SIZES = ['S', 'M', 'L', 'XL'];

// 교보는 S 사이즈의 Solid / Ghost 에만 있다 (Button.jsx KYOBO_VARIANTS_BY_SIZE)
const hasKyobo = (variant, size) =>
  size === 'S' && [BUTTON_VARIANT.SOLID, BUTTON_VARIANT.GHOST].includes(variant);

// 카드 설명용 type 별 색 토큰 (Button.jsx VARIANT_STYLES)
const BUTTON_COLOR_NOTES = {
  [BUTTON_VARIANT.SOLID]: 'fillNeutralStrong · fgNeutralInverted',
  [BUTTON_VARIANT.GHOST]: 'stroke strokeNeutralPrimary · fgNeutralPrimary',
  [BUTTON_VARIANT.WEAK]: 'fillNeutralWeak · fgNeutralPrimary',
  [BUTTON_VARIANT.CRITICAL]: 'fillCriticalStrong · fgNeutralInverted',
  [BUTTON_VARIANT.INFO_WEAK]: 'fillInfoWeak · fgInfo',
  [BUTTON_VARIANT.DISABLED]: 'fillNeutralWeak · fgDisabled',
  [BUTTON_VARIANT.PLAIN]: '배경 없음 · fgNeutralPrimary · 누르면 투명도 0.6',
  [BUTTON_VARIANT.PLAIN_WEAK]: '배경 없음 · fgNeutralQuaternary · 누르면 투명도 0.6',
};

// 사이즈 스펙 표 (Button.jsx SIZE_STYLES / TYPOGRAPHY_STYLES 와 같은 값)
const BUTTON_SIZE_SPECS = [
  { size: 'S', height: 28, padding: 'M', radius: 'S', typo: 'labelLarge', kyobo: 'kyoboBodyMedium' },
  { size: 'M', height: 36, padding: 'L', radius: 'S', typo: 'labelLargeStrong' },
  { size: 'L', height: 44, padding: 'XL', radius: 'M', typo: 'labelXLargeStrong' },
  { size: 'XL', height: 52, padding: 'XXL', radius: 'XL', typo: 'labelXLargeStrong' },
];

// Button Content=Icon 사이즈 스펙 (Button.jsx ICON_SIZE_STYLES 와 같은 값). 정사각형 안 가운데에 아이콘
const ICON_BUTTON_SIZE_SPECS = [
  { size: 'S', icon: 20, radius: 'S (8)', button: 28, hitSlop: 8 },
  { size: 'M', icon: 24, radius: 'S (8)', button: 36, hitSlop: 4 },
  { size: 'L', icon: 28, radius: 'M (10)', button: 44, hitSlop: 0 },
  { size: 'XL', icon: 32, radius: 'XL (12)', button: 52, hitSlop: 0 },
];

// Button Content=IconText 사이즈 스펙 (Button.jsx ICON_TEXT_SIZE_STYLES 와 같은 값). 높이 · 글자는 Text 와 같고, 왼쪽 여백만 한 단계 작다
const ICON_TEXT_BUTTON_SIZE_SPECS = [
  { size: 'S', icon: 16, gap: 4, padding: '6 / 8' },
  { size: 'M', icon: 18, gap: 4, padding: '8 / 12' },
  { size: 'L', icon: 20, gap: 4, padding: '12 / 16' },
  { size: 'XL', icon: 22, gap: 8, padding: '16 / 20' },
];

const SpecLine = ({ label, value }) => (
  <Text style={styles.sizeSpecLine}>
    <Text style={styles.sizeSpecLabel}>{`${label}  `}</Text>
    {value}
  </Text>
);

const stretch = { alignItems: 'stretch' };

// ── Action ────────────────────────────────────────────────
const ActionSection = () => {
  const [isLiked, setIsLiked] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(true);
  const [search, setSearch] = useState('');
  const [isHeadChecked, setIsHeadChecked] = useState(false);
  const [isTailChecked, setIsTailChecked] = useState(true);

  return (
    <CatalogSection title="Action">
      <Specimen name="Button · Size" note="height 는 minHeight, padding 은 가로" contentStyle={stretch} showSpec={false}>
        {BUTTON_SIZE_SPECS.map((spec, index) => (
          <View key={spec.size} style={[styles.sizeRow, index > 0 && styles.sizeRowDivider]}>
            <Text style={styles.sizeName}>{spec.size}</Text>
            <View style={styles.sizeButtonCell}>
              <Button size={BUTTON_SIZE[spec.size]} font={FONT.SUIT} onPress={noop}>
                버튼
              </Button>
            </View>
            <View style={styles.sizeSpecCell}>
              <SpecLine label="height" value={String(spec.height)} />
              <SpecLine label="radius" value={spec.radius} />
              <SpecLine label="font" value={spec.kyobo ? `${spec.typo} · 교보 ${spec.kyobo}` : spec.typo} />
            </View>
          </View>
        ))}
      </Specimen>

      {Object.values(BUTTON_VARIANT).map(variant => (
        <Specimen
          key={variant}
          name={`Button · ${variant}`}
          note={`${BUTTON_COLOR_NOTES[variant]}${hasKyobo(variant, 'S') ? ' · 교보는 S만' : ''}`}
        >
          {BUTTON_SIZES.map(size => (
            <View key={size} style={styles.row}>
              <Button variant={variant} size={BUTTON_SIZE[size]} font={FONT.SUIT} onPress={noop}>
                {`SUIT ${size}`}
              </Button>
              {hasKyobo(variant, size) ? (
                <Button variant={variant} size={BUTTON_SIZE[size]} font={FONT.KYOBO} onPress={noop}>
                  {`교보 ${size}`}
                </Button>
              ) : null}
            </View>
          ))}
        </Specimen>
      ))}

      <Specimen name="Button · Icon · Size" note="Content=Icon · 아이콘 색은 type 글자색 (Plain = fgNeutralPrimary)" contentStyle={stretch} showSpec={false}>
        {ICON_BUTTON_SIZE_SPECS.map((spec, index) => (
          <View key={spec.size} style={[styles.sizeRow, index > 0 && styles.sizeRowDivider]}>
            <Text style={styles.sizeName}>{spec.size}</Text>
            <View style={styles.sizeButtonCell}>
              <Button variant={BUTTON_VARIANT.PLAIN} icon={{ name: 'share', variant: 'filled' }} size={spec.size} onPress={noop} />
            </View>
            <View style={styles.sizeSpecCell}>
              <SpecLine label="icon" value={spec.icon} />
              <SpecLine label="radius" value={spec.radius} />
              <SpecLine label="button" value={`${spec.button} · hitSlop ${spec.hitSlop} (터치 44)`} />
            </View>
          </View>
        ))}
      </Specimen>

      <Specimen name="Button · Icon · Type" note="Plain / PlainWeak / Weak / Solid / disabled (fgDisabled)">
        {ICON_BUTTON_SIZE_SPECS.map(spec => (
          <View key={spec.size} style={styles.row}>
            <Text style={styles.sizeName}>{spec.size}</Text>
            <Button variant={BUTTON_VARIANT.PLAIN} icon={{ name: 'share', variant: 'filled' }} size={spec.size} onPress={noop} />
            <Button variant={BUTTON_VARIANT.PLAIN_WEAK} icon={{ name: 'share', variant: 'filled' }} size={spec.size} onPress={noop} />
            <Button variant={BUTTON_VARIANT.WEAK} icon={{ name: 'share', variant: 'filled' }} size={spec.size} onPress={noop} />
            <Button variant={BUTTON_VARIANT.SOLID} icon={{ name: 'share', variant: 'filled' }} size={spec.size} onPress={noop} />
            <Button variant={BUTTON_VARIANT.PLAIN} icon={{ name: 'share', variant: 'filled' }} size={spec.size} disabled />
          </View>
        ))}
      </Specimen>

      <Specimen name="Button · IconText · Size" note="Content=IconText · 아이콘 + 글자 · SUIT 만 · 높이 · 글자는 Text 와 같고 왼쪽 여백만 한 단계 작다" contentStyle={stretch} showSpec={false}>
        {ICON_TEXT_BUTTON_SIZE_SPECS.map((spec, index) => (
          <View key={spec.size} style={[styles.sizeRow, index > 0 && styles.sizeRowDivider]}>
            <Text style={styles.sizeName}>{spec.size}</Text>
            <View style={styles.sizeButtonCell}>
              <Button variant={BUTTON_VARIANT.WEAK} icon={{ name: 'music', variant: 'filled' }} size={spec.size} onPress={noop}>
                버튼
              </Button>
            </View>
            <View style={styles.sizeSpecCell}>
              <SpecLine label="icon" value={spec.icon} />
              <SpecLine label="gap" value={spec.gap} />
              <SpecLine label="padding" value={`좌 / 우 ${spec.padding}`} />
            </View>
          </View>
        ))}
      </Specimen>

      <Specimen name="Button · IconText · Type" note="M · 아이콘 색은 type 글자색">
        {Object.values(BUTTON_VARIANT).map(variant => (
          <View key={variant} style={styles.row}>
            <Button variant={variant} icon={{ name: 'music', variant: 'filled' }} size={BUTTON_SIZE.M} onPress={noop}>
              {variant}
            </Button>
          </View>
        ))}
      </Specimen>

      <Specimen name="LabeledButton" note="size: S / M · disabled">
        <View style={styles.row}>
          <LabeledButton icon={{ name: 'pencil', variant: 'filled' }} label="수정" size="S" onPress={noop} />
          <LabeledButton icon={{ name: 'pencil', variant: 'filled' }} label="수정" size="M" onPress={noop} />
          <LabeledButton icon={{ name: 'trash', variant: 'filled' }} label="삭제" size="M" disabled />
        </View>
      </Specimen>

      <Specimen name="LabeledButton · animationType" note="눌러서 애니메이션 확인 · LIKE / BOOKMARK / COMMENT">
        <View style={styles.row}>
          <LabeledButton
            label="12"
            isActive={isLiked}
            activeIcon={{ name: 'heart', variant: 'filled' }}
            inactiveIcon="heart"
            activeColor={colors.fgLikeActive}
            animationType={ANIMATION_TYPE.LIKE}
            onPress={() => setIsLiked(value => !value)}
          />
        </View>
      </Specimen>

      <Specimen name="ContainerButton" contentStyle={stretch} dark>
        <ContainerButton label="ContainerButton" onPress={noop} />
      </Specimen>

      <Specimen name="ListControlBar" contentStyle={stretch} dark>
        <ListControlBar text="최신순" onPress={noop} />
      </Specimen>

      <Specimen name="SearchField" contentStyle={stretch}>
        <SearchField value={search} onChangeText={setSearch} placeholder="노래, 아티스트 검색" />
      </Specimen>

      <Specimen name="CheckboxRow" note="checkPosition: head / tail · 눌러서 선택 토글" contentStyle={stretch}>
        <CheckboxRow
          text="text"
          selected={isHeadChecked}
          onPress={() => setIsHeadChecked(checked => !checked)}
        />
        <CheckboxRow
          text="text"
          checkPosition={CHECK_POSITION.TAIL}
          selected={isTailChecked}
          onPress={() => setIsTailChecked(checked => !checked)}
        />
      </Specimen>

      <Specimen name="Menu" note="기본(수정/삭제) · items · disabled" dark>
        <View style={styles.rowTop}>
          <Menu onPressEdit={noop} onPressDelete={noop} />
          <Menu
            items={[
              { key: 'new', label: '최신순', onPress: noop },
              { key: 'old', label: '오래된순', onPress: noop },
            ]}
          />
          <Menu showEdit={false} deleteDisabled />
        </View>
      </Specimen>

      <Specimen name="Menu Item" note="아이콘 있음 / 없음 · color · disabled" contentStyle={stretch} dark>
        <MenuItem icon={{ name: 'pencil', variant: 'filled' }} label="수정" onPress={noop} />
        <MenuItem label="최신순" onPress={noop} />
        <MenuItem icon={{ name: 'trash', variant: 'filled' }} label="삭제" color={colors.fgCritical} onPress={noop} />
        <MenuItem icon={{ name: 'trash', variant: 'filled' }} label="삭제" color={colors.fgCritical} disabled />
      </Specimen>

      <Specimen name="FAB" note="닫힘 / 열림 (open 고정)" contentStyle={stretch} dark>
        <FAB onFeedPress={noop} onLetterPress={noop} />
        <FAB open onFeedPress={noop} onLetterPress={noop} />
      </Specimen>

      <Specimen name="ActionBar (북마크 토글)" contentStyle={stretch}>
        <ActionBar
          createdAt={SAMPLE_DATE}
          isLiked={isLiked}
          isBookmarked={isBookmarked}
          bookmarkCount={3}
          onLikePress={() => setIsLiked(value => !value)}
          onBookmarkPress={() => setIsBookmarked(value => !value)}
          onCommentPress={noop}
        />
        <ActionBar createdAt={SAMPLE_DATE} dateFormat={DATE_FORMAT.DATETIME} isEdited showCommentButton={false} />
      </Specimen>
    </CatalogSection>
  );
};

// ── Atomic ────────────────────────────────────────────────
const AtomicSection = () => (
  <CatalogSection title="Atomic">
    <Specimen name="ProfileImg" note="size: S / M / L · 마지막은 이미지 없음(기본 이미지)">
      <View style={styles.row}>
        <ProfileImg size="S" imageUri={SAMPLE_IMAGE_URI} />
        <ProfileImg size="M" imageUri={SAMPLE_IMAGE_URI} />
        <ProfileImg size="L" imageUri={SAMPLE_IMAGE_URI} />
        <ProfileImg size="L" />
      </View>
    </Specimen>

    <Specimen name="MusicCoverImg" note="size M (72) · 효과 없음">
      <MusicCoverImg imageSource={SampleCover} />
    </Specimen>

    <Specimen name="CdCover" note="size 자유 · 이미지 없으면 neutral/300 · 효과 없음">
      <View style={styles.row}>
        <CdCover size={72} imageUri={SAMPLE_IMAGE_URI} />
        <CdCover size={72} />
      </View>
    </Specimen>

    <Specimen name="WriteImg" note="ratio: 4:3 / 5:6">
      <View style={styles.row}>
        <WriteImg imageSource={SampleCover} ratio={WRITE_IMG_RATIO.FOUR_THREE} effect={WRITE_IMG_EFFECT.FILM} style={styles.writeImg} />
        <WriteImg imageSource={SampleCover} ratio={WRITE_IMG_RATIO.FIVE_SIX} effect={WRITE_IMG_EFFECT.FILM} style={styles.writeImg} />
      </View>
    </Specimen>

    <Specimen name="Divider · Line" note="텍스처 웨이브 선 · strokeNeutralPrimary" contentStyle={stretch}>
      <Divider type={DIVIDER_TYPE.LINE} />
    </Specimen>

    <Specimen name="Divider · Fill" note="높이 6 · fillNeutralWeak" contentStyle={stretch}>
      <Divider type={DIVIDER_TYPE.FILL} />
    </Specimen>

    <Specimen name="FontFallbackText" note="교보체에 없는 한자는 Kiwi Maru 로 대체">
      <FontFallbackText style={styles.fallbackText}>몽글 夢 편지 書 2026</FontFallbackText>
    </Specimen>
  </CatalogSection>
);

// ── Content ───────────────────────────────────────────────
const ContentSection = () => {
  const [isPlaying, setIsPlaying] = useState(false);

  return (
    <CatalogSection title="Content">
      <Specimen name="ListHeader" note="size: S / M" contentStyle={stretch}>
        <ListHeader title="최근 기록" showIconButton onIconButtonPress={noop} />
        <ListHeader size="M" informativeText="몽글님의" title="보관함" />
      </Specimen>

      <Specimen name="Profile · Feed" note="variant: Ghost / Solid">
        <Profile username="mongle" onPress={noop} />
        <Profile username="mongle" variant={USERNAME_TAG_VARIANT.SOLID} onPress={noop} />
      </Specimen>

      <Specimen name="Profile · Letter" note="nameSuffix: 에게 / 이가">
        <Profile type="Letter" recipientName="몽글" />
        <Profile type="Letter" recipientName="동글" nameSuffix="이가" />
      </Specimen>

      <Specimen name="MusicCard" note="font: KYOBO / SUIT · 재생 토글" contentStyle={stretch}>
        <MusicCard
          imageSource={SampleCover}
          title="노래 제목"
          artist="아티스트"
          isPlaying={isPlaying}
          onPressPlayback={() => setIsPlaying(value => !value)}
        />
        <MusicCard imageSource={SampleCover} title="Song Title" artist="Artist" font={FONT.SUIT} />
      </Specimen>

      <Specimen name="Stamp" note="grayscale">
        <View style={styles.rowWrap}>
          {STAMPS.slice(0, 6).map(stamp => (
            <Stamp key={stamp.id} stampCode={stamp.id} />
          ))}
          <Stamp stampCode={STAMPS[0].id} grayscale />
        </View>
      </Specimen>

      <Specimen name="Letter" note="type: front / back" contentStyle={stretch} dark>
        <Letter type="front" />
        <Letter type="back" StampSvg={STAMPS[0].SvgComponent} recipient="몽글" sender="동글" />
      </Specimen>

      {EMPTY_TYPES.map(type => (
        <Specimen key={type} name={`Empty · ${type}`} contentStyle={stretch}>
          <Empty
            type={type}
            title="아직 아무것도 없어요"
            body="첫 기록을 남겨보세요"
            buttonLabel={type === 'archive' ? '기록하기' : undefined}
            onButtonPress={noop}
          />
        </Specimen>
      ))}
    </CatalogSection>
  );
};

// ── Feedback ──────────────────────────────────────────────
const FeedbackSection = () => {
  const progress = useSharedValue(1);
  const spinning = useSharedValue(true);

  return (
    <CatalogSection title="Feedback">
      <Specimen name="Toast" note="icon: check / alert · buttonText" contentStyle={stretch} dark>
        <Toast contentKey="a" text="저장했어요" />
        <Toast contentKey="b" text="삭제했어요" buttonText="실행 취소" onPressButton={noop} />
        <Toast contentKey="c" text="문제가 생겼어요" icon="alert" iconColor={colors.fgCriticalInverted} />
      </Specimen>

      <Specimen name="Dialog" dark>
        <Dialog
          title="게시물을 삭제할까요?"
          description="삭제한 게시물은 되돌릴 수 없어요."
          onCancel={noop}
          onConfirm={noop}
        />
      </Specimen>

      <Specimen name="RefreshSpinner" note="spinning">
        <RefreshSpinner progress={progress} spinning={spinning} />
      </Specimen>

      <Specimen name="LoadStateView" note="loading / error" contentStyle={stretch}>
        <LoadStateView isLoading style={styles.loadState} />
        <LoadStateView errorMessage="불러오지 못했어요" style={styles.loadState} />
      </Specimen>

      <Specimen name="Skeleton" note="block / circle / Text · Group 으로 박자 맞춤" contentStyle={stretch}>
        <Skeleton.Group style={styles.skeletonCard}>
          <View style={styles.row}>
            <Skeleton circle width={36} />
            <View style={styles.skeletonName}>
              <Skeleton width={96} height={14} />
              <Skeleton width={56} height={12} />
            </View>
          </View>
          <Skeleton height={180} radius={radius.M} />
          <Skeleton.Text lines={3} />
        </Skeleton.Group>
      </Specimen>
    </CatalogSection>
  );
};

// ── Navigation ────────────────────────────────────────────
const NavigationSection = () => {
  const [topTab, setTopTab] = useState(SAMPLE_TOP_TABS[0].key);
  const [tabBarIndex, setTabBarIndex] = useState(0);
  const [tabsIndex, setTabsIndex] = useState(0);

  return (
    <CatalogSection title="Navigation">
      <Specimen name="TopNavigation" contentStyle={stretch}>
        <TopNavigation tabs={SAMPLE_TOP_TABS} activeTab={topTab} onChangeTab={setTopTab} onPressButton={noop} />
      </Specimen>

      <Specimen name="TopSubNavigation" note="type: icon / text" contentStyle={stretch}>
        <TopSubNavigation onPressClose={noop} onPressShare={noop} onPressMore={noop} />
        <TopSubNavigation type="text" headerText="기록하기" onPressClose={noop} onPressNext={noop} />
        <TopSubNavigation type="text" headerText="장르 선택" showChevron onPressHeader={noop} isNextLoading />
      </Specimen>

      <Specimen name="TabBar" contentStyle={stretch}>
        <TabBar tabs={['기록', '편지']} activeIndex={tabBarIndex} onChange={setTabBarIndex} />
      </Specimen>

      <Specimen name="Tabs" note="넘치면 오른쪽 fade" contentStyle={stretch}>
        <Tabs
          tabs={['전체', '발라드', '힙합', '인디', 'R&B', '록', '재즈', '클래식']}
          activeIndex={tabsIndex}
          onChange={setTabsIndex}
        />
      </Specimen>
    </CatalogSection>
  );
};

export const COMPONENT_SECTIONS = [
  { key: 'action', label: 'Action', Component: ActionSection },
  { key: 'atomic', label: 'Atomic', Component: AtomicSection },
  { key: 'content', label: 'Content', Component: ContentSection },
  { key: 'feedback', label: 'Feedback', Component: FeedbackSection },
  { key: 'navigation', label: 'Navigation', Component: NavigationSection },
];

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.L,
  },

  rowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: gap.L,
  },

  rowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: gap.M,
  },

  sizeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.L,
    paddingVertical: gap.M,
  },

  sizeRowDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.strokeNeutralQuaternary,
  },

  sizeName: {
    ...typo.suitBodyMedium600,
    width: 24,
    color: colors.fgNeutralPrimary,
  },

  sizeButtonCell: {
    width: 96,
    alignItems: 'flex-start',
  },

  sizeSpecCell: {
    flex: 1,
    gap: gap.XS,
  },

  sizeSpecLine: {
    ...typo.suitCaptionMedium400,
    color: colors.fgNeutralPrimary,
  },

  sizeSpecLabel: {
    color: colors.fgNeutralQuaternary,
  },

  writeImg: {
    width: 120,
  },

  fallbackText: {
    ...typo.kyoboTitleMedium,
    color: colors.fgNeutralPrimary,
  },

  loadState: {
    flex: 0,
    height: 48,
  },

  skeletonCard: {
    gap: gap.L,
  },

  skeletonName: {
    gap: gap.S,
  },
});
