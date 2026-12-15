import { useFonts } from 'expo-font';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, foodCategories, type createPickeatApi, type FoodCategory, type PickPeriod, type RecentPick } from '@/api/pickeat';
import { styles } from '@/components/home-picks.styles';

const notificationIcon = require('@/assets/images/home/notification.svg');
const logo = require('@/assets/images/home/pickeat_logo.svg');
const character = require('@/assets/images/home/home_character.png');
const homeIcon = require('@/assets/images/home/home.svg');
const pickIcon = require('@/assets/images/home/mark.svg');
const backIcon = require('@/assets/images/location/back.svg');
const thumbnail = require('@/assets/images/recommendation/thumbnail_default.png');
const buttonBackground = require('@/assets/images/home/start-gradient.svg');
const homeGlow = require('@/assets/images/home/home-glow.svg');
const listGlow = require('@/assets/images/home/list-glow.svg');
const fonts = {
  'Pretendard-Regular': require('@/assets/fonts/pretendard/Pretendard-Regular.otf'),
  'Pretendard-Medium': require('@/assets/fonts/pretendard/Pretendard-Medium.otf'),
  'Pretendard-SemiBold': require('@/assets/fonts/pretendard/Pretendard-SemiBold.otf'),
  'Pretendard-Bold': require('@/assets/fonts/pretendard/Pretendard-Bold.otf'),
};
const periods = { week: '일주일 기준', month: '30일 기준' };
const options = ['week', 'month'] as const;
const dayFormat = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric' });
const fullDateFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric',
});
const categoryNames: Record<string, string> = {
  ...foodCategories, CAFE_DESSERT: '커피·디저트', PUB_BAR: '펍·와인·술집',
} satisfies Record<FoodCategory, string>;
type LoadState = { period: PickPeriod; restaurants: RecentPick[]; error?: string };

function PickCard({ pick, onPress }: { pick: RecentPick; onPress: () => void }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const url = pick.representativeImageUrl;
  const category = pick.foodCategory && (Object.hasOwn(categoryNames, pick.foodCategory)
    ? categoryNames[pick.foodCategory] : pick.foodCategory);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={pick.restaurantName} onPress={onPress} style={styles.card}>
      <View style={styles.cardBody}>
        <Text numberOfLines={1} style={styles.cardTitle}>{pick.restaurantName}</Text>
        <View style={styles.cardMeta}>
          {!!category && <Text style={styles.metaText}>{category}</Text>}
          <Text style={styles.metaText}>{dayFormat.format(new Date(pick.latestPickedAt))}</Text>
          <Text style={styles.metaText}>{pick.pickCount}번째 선택</Text>
        </View>
      </View>
      <View style={styles.photoFrame}>
        <Image source={url && url !== failedUrl ? url : thumbnail}
          style={styles.fill} contentFit="cover" accessible={false} onError={() => setFailedUrl(url)} />
      </View>
    </Pressable>
  );
}

export function HomePicks({ screen, api, period, onPeriod, onHome, onRecent, onDetail, onStart,
  onLogout, onSessionExpired, logoutBusy, logoutError }: {
  screen: 'home' | 'recent';
  api: Pick<ReturnType<typeof createPickeatApi>, 'getMyPicks' | 'getNickname'>;
  period: PickPeriod;
  onPeriod: (period: PickPeriod) => void;
  onHome: () => void;
  onRecent: () => void;
  onDetail: (id: number) => void;
  onStart: () => void;
  onLogout: () => void;
  onSessionExpired: () => void;
  logoutBusy: boolean;
  logoutError: string;
}) {
  useFonts(fonts);
  const isHome = screen === 'home';
  const [nickname, setNickname] = useState<string>();
  const [state, setState] = useState<LoadState>();
  const [attempt, setAttempt] = useState(0);
  const [filterOpen, setFilterOpen] = useState(false);
  const [showNotificationNotice, setShowNotificationNotice] = useState(false);

  useEffect(() => {
    if (!isHome) return;
    let active = true;
    void api.getNickname().then((name) => {
      if (active) setNickname(name);
    }).catch(() => {});
    return () => { active = false; };
  }, [api, isHome]);

  useEffect(() => {
    let active = true;
    void api.getMyPicks(period).then((restaurants) => {
      if (active) setState({ period, restaurants });
    }).catch((failure: unknown) => {
      if (!active) return;
      if (failure instanceof ApiError && failure.status === 401) onSessionExpired();
      else setState({ period, restaurants: [], error: '최근 Pick을 불러오지 못했어요.' });
    });
    return () => { active = false; };
  }, [api, period, attempt, onSessionExpired]);

  const result = state?.period === period ? state : undefined;
  const picks = result?.restaurants ?? [];
  const groups = new Map<string, RecentPick[]>();
  if (!isHome) {
    for (const pick of picks) {
      const date = fullDateFormat.format(new Date(pick.latestPickedAt));
      const items = groups.get(date);
      if (items) items.push(pick);
      else groups.set(date, [pick]);
    }
  }

  const message = !result ? '최근 Pick을 불러오는 중이에요.' : result.error ||
    (isHome ? '최근 7일간 Pick한 맛집이 없어요.' : '선택한 기간에 Pick한 맛집이 없어요.');
  const showGlow = isHome || !result || !!result.error;

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" />
      <View style={styles.frame}>
        {isHome && <Image source={homeGlow} style={styles.homeGlow} contentFit="fill" accessible={false} />}
        <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
          {isHome ? (
            <>
              <View style={styles.header}>
                <Image source={logo} style={styles.logo} contentFit="contain" accessibilityLabel="Pickeat 로고" />
                <Pressable accessibilityRole="button" accessibilityLabel="알림"
                  accessibilityState={{ expanded: showNotificationNotice }}
                  onPress={() => setShowNotificationNotice((visible) => !visible)} disabled={logoutBusy} hitSlop={10}>
                  <Image source={notificationIcon} style={styles.icon} contentFit="contain" accessible={false} />
                </Pressable>
              </View>
              {showNotificationNotice && (
                <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.notificationNotice}>
                  알림 기능은 준비 중이에요.
                </Text>
              )}
              <View style={styles.hero}>
                <View style={styles.greetingBlock}>
                  <Text accessibilityRole="header" style={styles.greeting}>
                    {nickname ? `안녕하세요, ${nickname}님!` : '안녕하세요!'}
                  </Text>
                  <Text style={styles.question}>오늘은 어디신가요?</Text>
                </View>
                <Image source={character} style={styles.character} contentFit="contain" accessible={false} />
              </View>
              <Pressable accessibilityRole="button" onPress={onStart} disabled={logoutBusy} style={styles.start}>
                <Image source={buttonBackground} style={styles.fill} contentFit="fill" accessible={false} />
                <Text style={styles.startText}>위치기반 맛집추천 시작</Text>
              </Pressable>
              <View style={styles.previewHeader}>
                <Text accessibilityRole="header" style={styles.sectionTitle}>최근 pick</Text>
                <Pressable accessibilityRole="button" disabled={logoutBusy} onPress={onRecent} hitSlop={8}>
                  <Text style={styles.link}>전체보기</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <>
              <Pressable accessibilityRole="button" accessibilityLabel="뒤로가기" onPress={onHome} hitSlop={8}
                style={styles.back}>
                <Image source={backIcon} style={styles.icon} contentFit="contain" accessible={false} />
              </Pressable>
              <View style={styles.recentHeader}>
                <Text accessibilityRole="header" style={styles.recentTitle}>최근 pick</Text>
                <View style={styles.filter}>
                  <Pressable accessibilityRole="button" accessibilityState={{ expanded: filterOpen }}
                    onPress={() => setFilterOpen(!filterOpen)} style={styles.filterButton} hitSlop={8}>
                    <Text style={styles.filterText}>{periods[period]}</Text>
                    <View style={[styles.chevron, filterOpen && styles.chevronOpen]} />
                  </Pressable>
                  {filterOpen && (
                    <View style={styles.dropdown}>
                      {options.map((option) => (
                        <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected: option === period }}
                          style={[styles.option, option === period && styles.optionSelected]} onPress={() => {
                            if (option !== period) setState(undefined);
                            onPeriod(option);
                            setFilterOpen(false);
                          }}>
                          <Text style={[styles.optionText, option === period && styles.optionTextSelected]}>{periods[option]}</Text>
                        </Pressable>
                      ))}
                    </View>
                  )}
                </View>
              </View>
            </>
          )}
          {picks.length === 0 && (
            <View style={showGlow && styles.exception}>
              {showGlow && <Image source={listGlow} style={styles.listGlow} contentFit="contain" accessible={false} />}
              <Text accessibilityRole={result?.error ? 'alert' : undefined} accessibilityLiveRegion="polite"
                style={styles.message}>{message}</Text>
              {!!result?.error && (
                <Pressable accessibilityRole="button" onPress={() => {
                  setState(undefined);
                  setAttempt((previous) => previous + 1);
                }} hitSlop={8}>
                  <Text style={styles.retry}>다시 시도</Text>
                </Pressable>
              )}
            </View>
          )}
          {isHome ? (
            <>
              <View style={styles.cards}>
                {picks.slice(0, 2).map((pick) => <PickCard key={pick.restaurantId} pick={pick} onPress={onRecent} />)}
              </View>
              <View style={styles.homeFooter}>
                {!!logoutError && <Text accessibilityRole="alert" style={styles.message}>{logoutError}</Text>}
                <Pressable accessibilityRole="button" accessibilityState={{ busy: logoutBusy }}
                  onPress={onLogout} disabled={logoutBusy} style={styles.logout}>
                  <Text style={styles.logoutText}>{logoutBusy ? '로그아웃 중…' : '로그아웃'}</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <View style={styles.groups}>
              {[...groups].map(([date, items]) => (
                <View key={date}>
                  <Text accessibilityRole="header" style={styles.date}>{date}</Text>
                  <View style={styles.cards}>
                    {items.map((pick) => <PickCard key={pick.restaurantId} pick={pick} onPress={() => onDetail(pick.restaurantId)} />)}
                  </View>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
        <View accessibilityRole="tablist" style={styles.nav}>
          <Pressable accessibilityRole="tab" accessibilityLabel="홈" accessibilityState={{ selected: isHome }}
            disabled={logoutBusy} onPress={onHome} style={[styles.tab, isHome && styles.tabActive]}>
            <Image source={homeIcon} style={styles.icon} contentFit="contain" accessible={false} />
          </Pressable>
          <Pressable accessibilityRole="tab" accessibilityLabel="최근 Pick" accessibilityState={{ selected: !isHome }}
            disabled={logoutBusy} onPress={onRecent} style={[styles.tab, !isHome && styles.tabActive]}>
            <Image source={pickIcon} style={styles.icon} contentFit="contain" accessible={false} />
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
