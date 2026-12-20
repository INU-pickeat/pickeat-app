import { useFonts } from 'expo-font';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, type createPickeatApi, type PickPeriod, type RecentPick } from '@/api/pickeat';
import { DiscoveryRegions } from '@/components/discovery';
import { PickCard } from '@/components/pick-card';
import { BottomNav } from '@/components/bottom-nav';
import { CancelPickDialog, SwipeableRecentPick } from '@/components/recent-pick-cancel';
import { styles } from '@/components/home-picks.styles';

const notificationIcon = require('@/assets/images/home/notification.svg');
const logo = require('@/assets/images/home/pickeat_logo.svg');
const character = require('@/assets/images/home/home_character.png');
const backIcon = require('@/assets/images/location/back.svg');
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
const fullDateFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});
type LoadState = { period: PickPeriod; restaurants: RecentPick[]; error?: string };

/** 홈과 최근 Pick 표시 */
export function HomePicks({
  screen,
  api,
  period,
  onPeriod,
  onHome,
  onCalendar,
  onRecent,
  onHistory,
  onProfile,
  onNotifications,
  onRegion,
  onDetail,
  onStart,
  initialNickname,
  onSessionExpired,
}: {
  screen: 'home' | 'recent';
  api: Pick<ReturnType<typeof createPickeatApi>, 'getMyPicks' | 'getNickname' | 'getDiscoverySpots' | 'deleteRestaurantPicks'>;
  period: PickPeriod;
  onPeriod: (period: PickPeriod) => void;
  onHome: () => void;
  onCalendar: () => void;
  onRecent: () => void;
  onHistory: () => void;
  onDetail: (id: number) => void;
  onStart: () => void;
  onProfile: () => void;
  onNotifications: () => void;
  onRegion: (slug: string) => void;
  initialNickname?: string;
  onSessionExpired: () => void;
}) {
  useFonts(fonts);
  const isHome = screen === 'home';
  const [nickname, setNickname] = useState(initialNickname);
  const [state, setState] = useState<LoadState>();
  const [attempt, setAttempt] = useState(0);
  const [filterOpen, setFilterOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<number>();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const deleteLock = useRef(false);

  useEffect(() => {
    if (!isHome) return;
    let active = true;
    void api
      .getNickname()
      .then((name) => {
        if (active) setNickname(name);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [api, isHome]);

  useEffect(() => {
    let active = true;
    void api
      .getMyPicks(period)
      .then((restaurants) => {
        if (active) setState({ period, restaurants });
      })
      .catch((failure: unknown) => {
        if (!active) return;
        if (failure instanceof ApiError && failure.status === 401) onSessionExpired();
        else setState({ period, restaurants: [], error: '최근 Pick을 불러오지 못했어요.' });
      });
    return () => {
      active = false;
    };
  }, [api, period, attempt, onSessionExpired]);

  function reloadPicks() {
    setState(undefined);
    setAttempt((previous) => previous + 1);
  }

  function closeDelete() {
    if (deleteLock.current) return;
    setDeleteTarget(undefined);
    setDeleteError('');
  }

  /** 식당별 취소 및 현재 기간 재조회 */
  async function confirmDelete() {
    if (deleteTarget == null || deleteLock.current) return;
    deleteLock.current = true;
    setDeleting(true);
    setDeleteError('');
    try {
      await api.deleteRestaurantPicks(deleteTarget);
      setDeleteTarget(undefined);
      reloadPicks();
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) {
        onSessionExpired();
      } else if (failure instanceof ApiError && failure.status === 409) {
        setDeleteError(failure.serverMessage || '기록을 작성한 Pick만 남아 있어요. 기록을 먼저 삭제해주세요.');
      } else if (failure instanceof ApiError && failure.status === 404) {
        setDeleteError(failure.serverMessage || '삭제할 Pick이 없어요.');
      } else {
        setDeleteError((failure instanceof ApiError && failure.serverMessage) || 'Pick을 삭제하지 못했어요. 다시 시도해주세요.');
      }
    } finally {
      deleteLock.current = false;
      setDeleting(false);
    }
  }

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

  const message = !result
    ? '최근 Pick을 불러오는 중이에요.'
    : result.error || (isHome ? '최근 7일간 Pick한 맛집이 없어요.' : '선택한 기간에 Pick한 맛집이 없어요.');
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
                <Pressable accessibilityRole="button" accessibilityLabel="알림" onPress={onNotifications} hitSlop={10}>
                  <Image source={notificationIcon} style={styles.icon} contentFit="contain" accessible={false} />
                </Pressable>
              </View>
              <View style={styles.hero}>
                <View style={styles.greetingBlock}>
                  <Text accessibilityRole="header" style={styles.greeting}>
                    {nickname ? `안녕하세요, ${nickname}님!` : '안녕하세요!'}
                  </Text>
                  <Text style={styles.question}>오늘은 어디신가요?</Text>
                </View>
                <Image source={character} style={styles.character} contentFit="contain" accessible={false} />
              </View>
              <Pressable accessibilityRole="button" onPress={onStart} style={styles.start}>
                <Image source={buttonBackground} style={styles.fill} contentFit="fill" accessible={false} />
                <Text style={styles.startText}>위치기반 맛집추천 시작</Text>
              </Pressable>
              <View style={styles.previewHeader}>
                <Text accessibilityRole="header" style={styles.sectionTitle}>
                  최근 pick
                </Text>
                <Pressable accessibilityRole="button" onPress={onRecent} hitSlop={8}>
                  <Text style={styles.link}>전체보기</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <>
              <Pressable accessibilityRole="button" accessibilityLabel="뒤로가기" onPress={onHome} hitSlop={8} style={styles.back}>
                <Image source={backIcon} style={styles.icon} contentFit="contain" accessible={false} />
              </Pressable>
              <View style={styles.recentHeader}>
                <Text accessibilityRole="header" style={styles.recentTitle}>
                  최근 pick
                </Text>
                <View style={styles.filter}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: filterOpen }}
                    onPress={() => setFilterOpen(!filterOpen)}
                    style={styles.filterButton}
                    hitSlop={8}
                  >
                    <Text style={styles.filterText}>{periods[period]}</Text>
                    <View style={[styles.chevron, filterOpen && styles.chevronOpen]} />
                  </Pressable>
                  {filterOpen && (
                    <View style={styles.dropdown}>
                      {options.map((option) => (
                        <Pressable
                          key={option}
                          accessibilityRole="button"
                          accessibilityState={{ selected: option === period }}
                          style={[styles.option, option === period && styles.optionSelected]}
                          onPress={() => {
                            if (option !== period) setState(undefined);
                            onPeriod(option);
                            setFilterOpen(false);
                          }}
                        >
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
              <Text accessibilityRole={result?.error ? 'alert' : undefined} accessibilityLiveRegion="polite" style={styles.message}>
                {message}
              </Text>
              {!!result?.error && (
                <Pressable accessibilityRole="button" onPress={reloadPicks} hitSlop={8}>
                  <Text style={styles.retry}>다시 시도</Text>
                </Pressable>
              )}
            </View>
          )}
          {isHome ? (
            <View style={styles.cards}>
              {picks.slice(0, 2).map((pick) => (
                <PickCard key={pick.restaurantId} pick={pick} onPress={onRecent} />
              ))}
            </View>
          ) : (
            <View style={styles.groups}>
              {[...groups].map(([date, items]) => (
                <View key={date}>
                  <Text accessibilityRole="header" style={styles.date}>
                    {date}
                  </Text>
                  <View style={styles.cards}>
                    {items.map((pick) => {
                      const reveal = () => {
                        if (deleteLock.current || deleteTarget != null) return;
                        setFilterOpen(false);
                        setDeleteTarget(pick.restaurantId);
                      };
                      return (
                        <SwipeableRecentPick
                          key={pick.restaurantId}
                          open={deleteTarget === pick.restaurantId}
                          onReveal={reveal}
                          onDetail={() => {
                            if (!deleteLock.current && deleteTarget == null) onDetail(pick.restaurantId);
                          }}
                          pick={pick}
                        />
                      );
                    })}
                  </View>
                </View>
              ))}
            </View>
          )}
          {isHome && <DiscoveryRegions api={api} onRegion={onRegion} />}
        </ScrollView>
        <BottomNav active="home" onHome={onHome} onCalendar={onCalendar} onHistory={onHistory} onProfile={onProfile} />
      </View>
      {deleteTarget != null && <CancelPickDialog busy={deleting} error={deleteError} onClose={closeDelete} onConfirm={confirmDelete} />}
    </SafeAreaView>
  );
}
