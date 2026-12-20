import { useFonts } from 'expo-font';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, type CalendarData, type ReviewDraft, type ReviewDetails, type createPickeatApi } from '@/api/pickeat';
import { BottomNav } from '@/components/bottom-nav';
import { styles as shared } from '@/components/home-picks.styles';
import { ReviewDialog, reviewTags } from '@/components/review-dialog';

const check = require('@/assets/images/home/check.svg');
const write = require('@/assets/images/home/write.svg');
const glow = require('@/assets/images/home/home-glow.svg');
const fallback = require('@/assets/images/recommendation/thumbnail_default.png');
const fonts = {
  'Pretendard-Regular': require('@/assets/fonts/pretendard/Pretendard-Regular.otf'),
  'Pretendard-Medium': require('@/assets/fonts/pretendard/Pretendard-Medium.otf'),
  'Pretendard-SemiBold': require('@/assets/fonts/pretendard/Pretendard-SemiBold.otf'),
  'Pretendard-Bold': require('@/assets/fonts/pretendard/Pretendard-Bold.otf'),
};

function initialDate() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date());
  const read = (key: string) => Number(parts.find(({ type }) => type === key)?.value);
  return { year: read('year'), month: read('month'), day: read('day') };
}

function calendarCells(year: number, month: number) {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length: Math.ceil((first + days) / 7) * 7 }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1, index - first + 1));
    return { key: date.toISOString().slice(0, 10), day: date.getUTCDate(), current: date.getUTCMonth() === month - 1 };
  });
}

function DatePhoto({ url }: { url: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <Image source={failed ? fallback : url} style={styles.photo} contentFit="cover" accessible={false} onError={() => setFailed(true)} />
  );
}

/** 월별 Pick 캘린더와 기록 상세 */
export function PickCalendar({
  api,
  onHome,
  onHistory,
  onProfile,
  onWrite,
  onSessionExpired,
}: {
  api: Pick<ReturnType<typeof createPickeatApi>, 'getPickCalendar' | 'getReview'>;
  onHome: () => void;
  onHistory: () => void;
  onProfile: () => void;
  onWrite: (draft: ReviewDraft) => void;
  onSessionExpired: () => void;
}) {
  useFonts(fonts);
  const [today] = useState(initialDate);
  const [monthView, setMonthView] = useState(() => ({ year: today.year, month: today.month }));
  const [day, setDay] = useState(today.day);
  const [result, setResult] = useState<{ view: typeof monthView; data?: CalendarData; error?: string }>();
  const [target, setTarget] = useState<{ id: number }>();
  const [review, setReview] = useState<ReviewDetails>();
  const [reviewError, setReviewError] = useState('');
  const { year, month } = monthView;

  useEffect(() => {
    let active = true;
    void api
      .getPickCalendar(year, month)
      .then((data) => {
        if (active) setResult({ view: monthView, data });
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) onSessionExpired();
        else setResult({ view: monthView, error: (error instanceof ApiError && error.serverMessage) || '캘린더를 불러오지 못했어요.' });
      });
    return () => {
      active = false;
    };
  }, [api, monthView, month, year, onSessionExpired]);

  useEffect(() => {
    if (!target) return;
    let active = true;
    void api
      .getReview(target.id)
      .then((data) => {
        if (active) setReview(data);
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) onSessionExpired();
        else setReviewError((error instanceof ApiError && error.serverMessage) || '기록을 불러오지 못했어요.');
      });
    return () => {
      active = false;
    };
  }, [api, target, onSessionExpired]);

  function changeMonth(offset: number) {
    setMonthView((previous) => {
      const next = new Date(Date.UTC(previous.year, previous.month - 1 + offset, 1));
      const year = next.getUTCFullYear();
      return year >= 2000 && year <= 2100 ? { year, month: next.getUTCMonth() + 1 } : previous;
    });
    setDay(1);
    setTarget(undefined);
    setReviewError('');
  }

  function openReview(id: number) {
    setReviewError('');
    setTarget({ id });
  }

  const current = result?.view === monthView ? result : undefined;
  const selected = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const dates = new Map(current?.data?.dates.map((record) => [record.date, record]));
  const picks = current?.data?.picks.filter((pick) => pick.date === selected) ?? [];

  return (
    <SafeAreaView style={shared.screen}>
      <View style={shared.frame}>
        <Image source={glow} style={shared.homeGlow} contentFit="fill" accessible={false} />
        <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
          <Text accessibilityRole="header" style={styles.title}>
            pick 캘린더
          </Text>
          <View style={styles.panel}>
            <View style={styles.monthRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="이전 달"
                hitSlop={8}
                disabled={year === 2000 && month === 1}
                onPress={() => changeMonth(-1)}
                style={styles.arrowButton}
              >
                <View style={[styles.arrow, styles.previous]} />
              </Pressable>
              <Text accessibilityRole="header" style={styles.month}>
                {year}년 {month}월
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="다음 달"
                hitSlop={8}
                disabled={year === 2100 && month === 12}
                onPress={() => changeMonth(1)}
                style={styles.arrowButton}
              >
                <View style={styles.arrow} />
              </Pressable>
            </View>
            <View style={styles.grid}>
              {['일', '월', '화', '수', '목', '금', '토'].map((label) => (
                <Text key={label} style={styles.weekday}>
                  {label}
                </Text>
              ))}
              {calendarCells(year, month).map((cell, index) => {
                const mark = cell.current ? dates.get(cell.key) : undefined;
                return (
                  <View key={cell.key} style={styles.column}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${cell.day}일${mark ? `, 기록 ${mark.recordCount}개` : ''}`}
                      aria-selected={selected === cell.key}
                      accessibilityState={{ selected: selected === cell.key, disabled: !cell.current }}
                      disabled={!cell.current}
                      onPress={() => {
                        setDay(cell.day);
                        setTarget(undefined);
                        setReviewError('');
                      }}
                      style={[styles.cell, selected === cell.key && styles.selected]}
                    >
                      {mark?.image ? (
                        <DatePhoto key={mark.image} url={mark.image} />
                      ) : (
                        <Text style={[styles.number, index % 7 === 0 && styles.sunday, !cell.current && styles.outside]}>{cell.day}</Text>
                      )}
                      {mark && !mark.image && <View style={styles.dot} />}
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </View>
          <Text accessibilityRole="header" style={styles.date}>
            {year}년 {month}월 {day}일
          </Text>
          {!current || current.error ? (
            <View style={shared.exception}>
              <Text accessibilityRole={current?.error ? 'alert' : undefined} accessibilityLiveRegion="polite" style={shared.message}>
                {current?.error || '캘린더를 불러오는 중이에요.'}
              </Text>
              {current?.error && (
                <Pressable accessibilityRole="button" onPress={() => setMonthView((view) => ({ ...view }))}>
                  <Text style={shared.retry}>다시 시도</Text>
                </Pressable>
              )}
            </View>
          ) : picks.length === 0 ? (
            <View style={styles.empty}>
              <Text style={shared.message}>이날은 선택한 Pick이 없어요.</Text>
            </View>
          ) : (
            <View style={styles.cards}>
              {picks.map((pick) => {
                const reviewId = pick.reviewId;
                return (
                  <View key={pick.pickId} style={styles.card}>
                    <View style={styles.cardInfo}>
                      <Text style={styles.restaurant}>{pick.restaurantName}</Text>
                      <Text style={styles.tags}>{[reviewTags(pick), `${month}월 ${day}일 선택`].filter(Boolean).join('   ')}</Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={reviewId ? `${pick.restaurantName} 기록 완료` : '기록하기'}
                      onPress={() => {
                        if (reviewId) openReview(reviewId);
                        else onWrite(pick);
                      }}
                      style={styles.action}
                    >
                      <Image source={reviewId ? check : write} style={styles.icon} contentFit="contain" accessible={false} />
                      <Text style={styles.actionText}>{reviewId ? '기록완료' : '기록하기'}</Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          )}
          {target && !review && (
            <View style={shared.exception}>
              <Text accessibilityRole={reviewError ? 'alert' : undefined} accessibilityLiveRegion="polite" style={shared.message}>
                {reviewError || '기록을 불러오는 중이에요.'}
              </Text>
              {!!reviewError && (
                <Pressable accessibilityRole="button" onPress={() => openReview(target.id)}>
                  <Text style={shared.retry}>기록 다시 시도</Text>
                </Pressable>
              )}
            </View>
          )}
        </ScrollView>
        <BottomNav active="calendar" onHome={onHome} onCalendar={() => {}} onHistory={onHistory} onProfile={onProfile} />
      </View>
      {review && (
        <ReviewDialog
          review={review}
          variant="history"
          onClose={() => {
            setTarget(undefined);
            setReview(undefined);
          }}
        />
      )}
    </SafeAreaView>
  );
}

const orange = '#F86516';
const medium = { fontFamily: 'Pretendard-Medium', includeFontPadding: false };
const bold = { ...medium, fontFamily: 'Pretendard-Bold' };
const styles = StyleSheet.create({
  page: { paddingHorizontal: 25, paddingTop: 126, paddingBottom: 110 },
  title: { ...bold, fontSize: 23, lineHeight: 30, color: orange, marginBottom: 38 },
  panel: { borderRadius: 20, backgroundColor: '#FFECCD', padding: 12 },
  monthRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 3 },
  month: { ...medium, color: orange, fontSize: 16, lineHeight: 22 },
  arrowButton: { width: 30, height: 35, alignItems: 'center', justifyContent: 'center' },
  arrow: { width: 10, height: 10, borderRightWidth: 2, borderTopWidth: 2, borderColor: orange, transform: [{ rotate: '45deg' }] },
  previous: { transform: [{ rotate: '-135deg' }] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 4 },
  weekday: { ...bold, width: '14.285%', textAlign: 'center', fontSize: 13, lineHeight: 24, color: '#434343' },
  column: { width: '14.285%', alignItems: 'center' },
  cell: {
    height: 46,
    width: '100%',
    maxWidth: 46,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selected: { borderColor: orange },
  number: { ...medium, fontSize: 14, color: '#F87816' },
  sunday: { color: '#F03232' },
  outside: { color: '#B9B4AE' },
  photo: { width: '100%', height: '100%', borderRadius: 24 },
  dot: { position: 'absolute', bottom: 3, width: 4, height: 4, borderRadius: 2, backgroundColor: orange },
  date: { ...bold, color: '#F87816', fontSize: 16, lineHeight: 22, marginVertical: 18 },
  cards: { gap: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 20,
    backgroundColor: '#FFECCD',
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  cardInfo: { flex: 1, gap: 8 },
  restaurant: { ...bold, color: orange, fontSize: 16, lineHeight: 20 },
  tags: { ...medium, color: '#434343', fontSize: 11, lineHeight: 16 },
  action: { minWidth: 44, alignItems: 'center', gap: 6 },
  icon: { width: 20, height: 20 },
  actionText: { ...medium, color: '#434343', fontSize: 10, lineHeight: 14 },
  empty: { padding: 24, borderWidth: 2, borderStyle: 'dashed', borderColor: '#FFECCD', borderRadius: 24 },
});
