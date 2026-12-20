import { useFonts } from 'expo-font';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, type createPickeatApi, type MyReview, type PickPeriod, type ReviewDetails } from '@/api/pickeat';
import { BottomNav } from '@/components/bottom-nav';
import { styles as shared } from '@/components/home-picks.styles';
import { ReviewDialog, reviewTags } from '@/components/review-dialog';

const arrow = require('@/assets/images/location/back.svg');
const glow = require('@/assets/images/home/list-glow.svg');
const cardShade = require('@/assets/images/restaurant/review-card-shade.svg');
const fonts = {
  'Pretendard-Regular': require('@/assets/fonts/pretendard/Pretendard-Regular.otf'),
  'Pretendard-Medium': require('@/assets/fonts/pretendard/Pretendard-Medium.otf'),
  'Pretendard-SemiBold': require('@/assets/fonts/pretendard/Pretendard-SemiBold.otf'),
  'Pretendard-Bold': require('@/assets/fonts/pretendard/Pretendard-Bold.otf'),
};
const periods = { week: '일주일 기준', month: '30일 기준' };
const options = ['week', 'month'] as const;
const dateFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});

function ReviewCard({ item, onPress }: { item: MyReview; onPress: () => void }) {
  const [failed, setFailed] = useState(false);
  const tags = reviewTags(item);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${item.restaurantName} 기록 보기`} style={styles.card} onPress={onPress}>
      <View style={styles.cardImage}>
        {item.image && !failed && (
          <Image
            source={item.image}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            accessible={false}
            onError={() => setFailed(true)}
          />
        )}
        <Image source={cardShade} style={styles.cardShade} contentFit="fill" accessible={false} />
      </View>
      <View style={styles.cardFooter}>
        <Text style={styles.cardTitle}>{item.restaurantName}</Text>
        {!!tags && <Text style={styles.tags}>{tags}</Text>}
      </View>
    </Pressable>
  );
}

/** 나의 기록 목록과 상세 */
export function HistoryScreen({
  api,
  onHome,
  onCalendar,
  onProfile,
  onSessionExpired,
}: {
  api: Pick<ReturnType<typeof createPickeatApi>, 'getMyReviews' | 'getReview'>;
  onHome: () => void;
  onCalendar: () => void;
  onProfile: () => void;
  onSessionExpired: () => void;
}) {
  useFonts(fonts);
  const [period, setPeriod] = useState<PickPeriod>('week');
  const [filterOpen, setFilterOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [list, setList] = useState<{ period: PickPeriod; items: MyReview[]; error?: string }>();
  const [selection, setSelection] = useState<{ id: number }>();
  const [details, setDetails] = useState<ReviewDetails>();
  const [detailError, setDetailError] = useState('');

  useEffect(() => {
    let active = true;
    void api
      .getMyReviews(period)
      .then((items) => {
        if (active) setList({ period, items });
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) onSessionExpired();
        else setList({ period, items: [], error: (error instanceof ApiError && error.serverMessage) || '기록을 불러오지 못했어요.' });
      });
    return () => {
      active = false;
    };
  }, [api, period, attempt, onSessionExpired]);

  useEffect(() => {
    if (!selection) return;
    let active = true;
    void api
      .getReview(selection.id)
      .then((data) => {
        if (active) setDetails(data);
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) onSessionExpired();
        else setDetailError((error instanceof ApiError && error.serverMessage) || '기록을 불러오지 못했어요.');
      });
    return () => {
      active = false;
    };
  }, [api, selection, onSessionExpired]);

  const result = list?.period === period ? list : undefined;
  const grouped = new Map<string, MyReview[]>();
  for (const item of result?.items ?? []) {
    const date = dateFormat.format(new Date(item.selectedAt));
    const items = grouped.get(date);
    if (items) items.push(item);
    else grouped.set(date, [item]);
  }
  const groups = [...grouped];
  const detailsPending = selection && !details && !detailError;

  function openReview(id: number) {
    setDetails(undefined);
    setDetailError('');
    setSelection({ id });
  }

  return (
    <SafeAreaView style={shared.screen}>
      <StatusBar style="dark" />
      <View style={shared.frame}>
        <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
          <Pressable accessibilityRole="button" accessibilityLabel="뒤로가기" onPress={onHome} hitSlop={8} style={styles.back}>
            <Image source={arrow} style={shared.icon} contentFit="contain" accessible={false} />
          </Pressable>
          <Text accessibilityRole="header" style={styles.historyTab}>
            나의 기록
          </Text>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.firstDate}>
              {groups[0]?.[0] ?? ''}
            </Text>
            <View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="기록 조회 기간"
                accessibilityState={{ expanded: filterOpen }}
                hitSlop={8}
                onPress={() => setFilterOpen(!filterOpen)}
                style={shared.filterButton}
              >
                <Text style={shared.filterText}>{periods[period]}</Text>
                <View style={[shared.chevron, filterOpen && shared.chevronOpen]} />
              </Pressable>
              {filterOpen && (
                <View style={shared.dropdown}>
                  {options.map((option, index) => (
                    <Pressable
                      key={option}
                      accessibilityRole="button"
                      accessibilityState={{ selected: option === period }}
                      onPress={() => {
                        if (option !== period) {
                          setList(undefined);
                          setSelection(undefined);
                          setDetails(undefined);
                          setDetailError('');
                          setPeriod(option);
                        }
                        setFilterOpen(false);
                      }}
                      style={[shared.option, index > 0 && styles.optionDivider, option === period && shared.optionSelected]}
                    >
                      <Text style={[shared.optionText, option === period && shared.optionTextSelected]}>{periods[option]}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          </View>
          {(!result || result.error || detailsPending || detailError) && (
            <View style={shared.exception}>
              <Image source={glow} style={shared.listGlow} contentFit="contain" accessible={false} />
              <Text
                accessibilityRole={result?.error || detailError ? 'alert' : undefined}
                accessibilityLiveRegion="polite"
                style={shared.message}
              >
                {result?.error || detailError || '기록을 불러오는 중이에요.'}
              </Text>
              {(result?.error || detailError) && (
                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={() => {
                    if (selection) openReview(selection.id);
                    else {
                      setList(undefined);
                      setAttempt((previous) => previous + 1);
                    }
                  }}
                >
                  <Text style={shared.retry}>다시 시도</Text>
                </Pressable>
              )}
            </View>
          )}
          {result && !result.error && groups.length === 0 && (
            <View style={styles.empty}>
              <Text style={shared.message}>{periods[period]} 기록한 맛집이 없어요.</Text>
            </View>
          )}
          <View style={styles.cards}>
            {groups.map(([date, items], index) => (
              <View key={date}>
                {index > 0 && (
                  <Text accessibilityRole="header" style={styles.date}>
                    {date}
                  </Text>
                )}
                <View style={styles.cards}>
                  {items.map((item) => (
                    <ReviewCard key={item.reviewId} item={item} onPress={() => openReview(item.reviewId)} />
                  ))}
                </View>
              </View>
            ))}
          </View>
        </ScrollView>
        <BottomNav active="history" onHome={onHome} onCalendar={onCalendar} onHistory={() => {}} onProfile={onProfile} />
      </View>
      {details && (
        <ReviewDialog
          review={details}
          variant="history"
          onClose={() => {
            setSelection(undefined);
            setDetails(undefined);
          }}
        />
      )}
    </SafeAreaView>
  );
}

const medium = { fontFamily: 'Pretendard-Medium', includeFontPadding: false };
const semi = { ...medium, fontFamily: 'Pretendard-SemiBold' };
const bold = { ...medium, fontFamily: 'Pretendard-Bold' };
const styles = StyleSheet.create({
  page: { paddingHorizontal: 25, paddingTop: 40, paddingBottom: 128 },
  back: { alignSelf: 'flex-start', padding: 8, marginLeft: -8, marginBottom: 15 },
  historyTab: {
    ...bold,
    alignSelf: 'flex-start',
    width: 79,
    lineHeight: 36,
    textAlign: 'center',
    borderRadius: 99,
    overflow: 'hidden',
    backgroundColor: '#F87816',
    color: '#FFF0DD',
    fontSize: 13,
    marginBottom: 18,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 50, marginBottom: 9, zIndex: 1 },
  optionDivider: { borderTopWidth: 1, borderTopColor: '#F865164D' },
  firstDate: { ...semi, color: '#F87816', fontSize: 16, lineHeight: 24, marginLeft: 4 },
  date: { ...semi, color: '#F87816', fontSize: 16, lineHeight: 24, marginLeft: 12, marginBottom: 16 },
  cards: { gap: 24 },
  card: { borderRadius: 20, overflow: 'hidden' },
  cardImage: { aspectRatio: 340 / 166 },
  cardShade: { position: 'absolute', top: 0, left: 0, right: 0, height: 64 },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 64,
    backgroundColor: '#FFECCD',
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  cardTitle: { ...bold, color: '#F86516', fontSize: 16, lineHeight: 24, flexShrink: 1 },
  tags: { ...medium, color: '#F87816', fontSize: 12, lineHeight: 18 },
  empty: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#FFECCD',
    borderRadius: 24,
    padding: 40,
    marginTop: 7,
    alignItems: 'center',
  },
});
