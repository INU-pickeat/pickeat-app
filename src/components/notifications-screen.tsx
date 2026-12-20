import { useFonts } from 'expo-font';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  ApiError,
  notificationsInPeriod,
  type createPickeatApi,
  type LikeNotification,
  type ReviewDetails,
  type PickPeriod,
} from '@/api/pickeat';
import { ReviewDialog } from '@/components/review-dialog';
import { BottomNav } from '@/components/bottom-nav';
import { styles as shared } from '@/components/home-picks.styles';

const backIcon = require('@/assets/images/location/back.svg');
const defaultProfile = require('@/assets/images/profile/profile_default.png');
const glow = require('@/assets/images/home/list-glow.svg');
const fonts = {
  'Pretendard-Regular': require('@/assets/fonts/pretendard/Pretendard-Regular.otf'),
  'Pretendard-Medium': require('@/assets/fonts/pretendard/Pretendard-Medium.otf'),
  'Pretendard-SemiBold': require('@/assets/fonts/pretendard/Pretendard-SemiBold.otf'),
  'Pretendard-Bold': require('@/assets/fonts/pretendard/Pretendard-Bold.otf'),
};
const periods = { week: '일주일 기준', month: '30일 기준' };
const options = ['week', 'month'] as const;

function NotificationRow({ item, onPress }: { item: LikeNotification; onPress: () => void }) {
  const [failed, setFailed] = useState(false);
  const highlight = item.actorNickname && item.message.startsWith(item.actorNickname);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.restaurantName}: ${item.message}`}
      onPress={onPress}
      style={styles.row}
    >
      <Text style={styles.rowText}>
        {highlight ? (
          <>
            <Text style={styles.actor}>{item.actorNickname}</Text>
            {item.message.slice(item.actorNickname.length)}
          </>
        ) : (
          item.message
        )}
      </Text>
      <Image
        source={!failed && item.actorProfileImageUrl ? item.actorProfileImageUrl : defaultProfile}
        accessibilityLabel={`${item.actorNickname} 프로필`}
        contentFit="cover"
        style={styles.avatar}
        onError={() => setFailed(true)}
      />
    </Pressable>
  );
}

function Notice({ message, error, onRetry }: { message: string; error?: boolean; onRetry?: () => void }) {
  return (
    <View style={shared.exception}>
      <Image source={glow} style={shared.listGlow} contentFit="contain" accessible={false} />
      <Text accessibilityRole={error ? 'alert' : undefined} accessibilityLiveRegion="polite" style={shared.message}>
        {message}
      </Text>
      {onRetry && (
        <Pressable accessibilityRole="button" hitSlop={8} onPress={onRetry}>
          <Text style={shared.retry}>다시 시도</Text>
        </Pressable>
      )}
    </View>
  );
}

/** 알림 목록과 기록 상세 */
export function NotificationsScreen({
  api,
  onHome,
  onCalendar,
  onHistory,
  onProfile,
  onSessionExpired,
}: {
  api: Pick<ReturnType<typeof createPickeatApi>, 'getNotifications' | 'getReview'>;
  onHome: () => void;
  onCalendar: () => void;
  onHistory: () => void;
  onProfile: () => void;
  onSessionExpired: () => void;
}) {
  useFonts(fonts);
  const [period, setPeriod] = useState<PickPeriod>('week');
  const [filterOpen, setFilterOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [list, setList] = useState<{ items: LikeNotification[]; loadedAt: number }>();
  const [listError, setListError] = useState('');
  const [target, setTarget] = useState<{ id: number }>();
  const [review, setReview] = useState<ReviewDetails>();
  const [reviewError, setReviewError] = useState('');

  useEffect(() => {
    let active = true;
    void api
      .getNotifications()
      .then((items) => {
        if (active) setList({ items, loadedAt: Date.now() });
      })
      .catch((failure: unknown) => {
        if (!active) return;
        if (failure instanceof ApiError && failure.status === 401) onSessionExpired();
        else setListError((failure instanceof ApiError && failure.serverMessage) || '알림을 불러오지 못했어요.');
      });
    return () => {
      active = false;
    };
  }, [api, attempt, onSessionExpired]);

  useEffect(() => {
    if (!target) return;
    let active = true;
    void api
      .getReview(target.id)
      .then((data) => {
        if (active) setReview(data);
      })
      .catch((failure: unknown) => {
        if (!active) return;
        if (failure instanceof ApiError && failure.status === 401) onSessionExpired();
        else setReviewError((failure instanceof ApiError && failure.serverMessage) || '기록을 불러오지 못했어요.');
      });
    return () => {
      active = false;
    };
  }, [api, onSessionExpired, target]);

  const visible = list ? notificationsInPeriod(list.items, period, list.loadedAt) : [];

  return (
    <SafeAreaView style={shared.screen}>
      <StatusBar style="dark" />
      <View style={shared.frame}>
        <ScrollView contentContainerStyle={[shared.page, styles.page]} showsVerticalScrollIndicator={false}>
          <Pressable accessibilityRole="button" accessibilityLabel="홈으로 돌아가기" hitSlop={8} onPress={onHome} style={styles.back}>
            <Image source={backIcon} style={shared.icon} contentFit="contain" accessible={false} />
          </Pressable>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>
              알림
            </Text>
            <View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="알림 조회 기간"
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
                        setPeriod(option);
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
          {listError ? (
            <Notice
              message={listError}
              error
              onRetry={() => {
                setListError('');
                setAttempt((previous) => previous + 1);
              }}
            />
          ) : !list ? (
            <Notice message="알림을 불러오는 중이에요." />
          ) : visible.length === 0 ? (
            <Notice message="선택한 기간에 알림이 없어요." />
          ) : (
            <View style={styles.rows}>
              {visible.map((item, index) => (
                <NotificationRow
                  key={`${item.reviewId}:${item.actorNickname}:${item.createdAt}:${index}`}
                  item={item}
                  onPress={() => {
                    setReview(undefined);
                    setReviewError('');
                    setTarget({ id: item.reviewId });
                  }}
                />
              ))}
            </View>
          )}
          {target && !review && (
            <View style={styles.reviewStatus}>
              <Notice message={reviewError || '기록을 불러오는 중이에요.'} error={!!reviewError} />
            </View>
          )}
        </ScrollView>
        <BottomNav active="home" onHome={onHome} onCalendar={onCalendar} onHistory={onHistory} onProfile={onProfile} />
      </View>
      {review && (
        <ReviewDialog
          review={review}
          onClose={() => {
            setTarget(undefined);
            setReview(undefined);
          }}
        />
      )}
    </SafeAreaView>
  );
}

const medium = { fontFamily: 'Pretendard-Medium', includeFontPadding: false };
const bold = { ...medium, fontFamily: 'Pretendard-Bold' };
const styles = StyleSheet.create({
  page: { paddingBottom: 128 },
  back: { alignSelf: 'flex-start', marginBottom: 22 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 25, zIndex: 1 },
  title: { ...bold, color: '#F86516', fontSize: 22, lineHeight: 60 },
  optionDivider: { borderTopWidth: 1, borderTopColor: '#F865164D' },
  rows: { gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 51, gap: 16 },
  rowText: { ...medium, flex: 1, color: '#FF9639', fontSize: 14, lineHeight: 20 },
  actor: { color: '#F86516' },
  avatar: { width: 52, height: 51, borderRadius: 999 },
  reviewStatus: { marginTop: 16 },
});
