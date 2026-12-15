import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { ApiError, type NavigationLinks, type RestaurantDetails } from '@/api/pickeat';
import { RecommendationAction } from '@/components/recommendation-ui';

const arrow = require('@/assets/images/location/back.svg');
const picker = require('@/assets/images/restaurant/picker.svg');
const fallback = require('@/assets/images/recommendation/thumbnail_default.png');

/** 식당 상세 표시 */
export function RestaurantDetail({
  id,
  load,
  companion,
  onBack,
  onSave,
  saving = false,
  blocked = false,
  discovery = false,
  feedback,
}: {
  id: number;
  load: (id: number) => Promise<RestaurantDetails>;
  companion?: string;
  onBack: () => void;
  onSave?: (name: string) => void;
  saving?: boolean;
  blocked?: boolean;
  discovery?: boolean;
  feedback?: string;
}) {
  const [restaurant, setRestaurant] = useState<RestaurantDetails>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [hoursOpen, setHoursOpen] = useState(false);
  const [failed, setFailed] = useState<string[]>([]);
  const [discoveryFeedback, setDiscoveryFeedback] = useState('');
  const [photoIndex, setPhotoIndex] = useState(0);
  const { height } = useWindowDimensions();

  useEffect(() => {
    let active = true;
    void load(id)
      .then((data) => {
        if (active) setRestaurant(data);
      })
      .catch((failure: unknown) => {
        if (active)
          setError(
            failure instanceof ApiError && failure.status === 404 ? '식당 정보를 찾을 수 없어요.' : '식당 정보를 불러오지 못했어요.',
          );
      });
    return () => {
      active = false;
    };
  }, [id, load, attempt]);

  /** 탐색 식당의 웹 링크 공유 */
  async function shareRestaurant() {
    const url = `https://www.pickeat.kr/restaurant/${id}`;
    const title = `${restaurant?.name ?? ''} 맛집 정보`;
    setDiscoveryFeedback('');
    try {
      if (Platform.OS !== 'web') {
        await Share.share(Platform.OS === 'ios' ? { message: title, url } : { title, message: `${title}\n${url}` });
      } else if (navigator.share) {
        await navigator.share({ title, url });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setDiscoveryFeedback('상세 페이지 링크를 복사했어요.');
      } else {
        setDiscoveryFeedback('구현 예정입니다.');
      }
    } catch (failure) {
      if (!(failure instanceof Error && failure.name === 'AbortError')) setDiscoveryFeedback(`공유 링크: ${url}`);
    }
  }

  if (!restaurant) {
    return (
      <View style={styles.empty}>
        <Text style={styles.info} accessibilityRole={error ? 'alert' : undefined} accessibilityLiveRegion="polite">
          {error || '식당 정보를 불러오는 중이에요.'}
        </Text>
        {!!error && (
          <RecommendationAction
            label="다시 시도"
            onPress={() => {
              setError('');
              setAttempt((value) => value + 1);
            }}
          />
        )}
        <RecommendationAction label="목록으로 돌아가기" onPress={onBack} secondary />
      </View>
    );
  }

  const images = restaurant.images.filter((url) => !failed.includes(url));
  const index = images.length ? photoIndex % images.length : 0;
  const photo = images[index];
  const changePhoto = (direction: number) => setPhotoIndex((index + direction + images.length) % images.length);
  const review = restaurant.review === '후기가 없습니다.' ? '기록이 없습니다.' : restaurant.review;
  return (
    <View style={styles.screen}>
      <View style={[styles.hero, { height: Math.min(height * 0.34, 370) }]}>
        <Image
          source={photo || fallback}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          recyclingKey={photo ?? 'fallback'}
          accessibilityLabel={`${restaurant.name} 사진`}
          onError={() => {
            if (photo) setFailed((values) => (values.includes(photo) ? values : [...values, photo]));
          }}
        />
        <Pressable accessibilityRole="button" accessibilityLabel="목록으로 돌아가기" disabled={saving} onPress={onBack} style={styles.back}>
          <Image source={arrow} tintColor="#fff" style={styles.icon} contentFit="contain" accessible={false} />
        </Pressable>
        {images.length > 1 && (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="이전 사진"
              onPress={() => changePhoto(-1)}
              style={[styles.photoControl, { left: 16 }]}
            >
              <Text style={styles.chevron}>‹</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="다음 사진"
              onPress={() => changePhoto(1)}
              style={[styles.photoControl, { right: 16 }]}
            >
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          </>
        )}
      </View>
      <View style={styles.panel}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.titleBlock}>
            <Text accessibilityRole="header" style={styles.title}>
              {restaurant.name}
            </Text>
            <Text style={styles.meta}>
              {[...(discovery ? (restaurant.features ?? []) : [companion]), restaurant.category].filter(Boolean).join(' / ')}
            </Text>
          </View>
          {!!(review || restaurant.reviewError) && (
            <View style={styles.review}>
              <View style={styles.row}>
                <Image source={picker} style={styles.icon} contentFit="contain" accessible={false} />
                <Text style={styles.sectionTitle}>picker들의 한줄평</Text>
              </View>
              <Text style={styles.info} accessibilityRole={restaurant.reviewError ? 'alert' : undefined}>
                {review || restaurant.reviewError}
              </Text>
            </View>
          )}
          <View style={styles.information}>
            <Text style={styles.sectionTitle}>식당 정보</Text>
            {!!restaurant.address && (
              <View style={styles.field}>
                <Text style={styles.label}>위치</Text>
                <Text style={styles.info}>{restaurant.address}</Text>
              </View>
            )}
            {!!(restaurant.hours.length || restaurant.openingHoursText) && (
              <View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="영업시간"
                  aria-expanded={hoursOpen}
                  onPress={() => setHoursOpen((open) => !open)}
                  style={styles.hours}
                >
                  <Text style={styles.label}>영업시간</Text>
                  <Text style={styles.label}>{hoursOpen ? '⌃' : '⌄'}</Text>
                </Pressable>
                {hoursOpen && (
                  <View style={styles.field}>
                    {!!restaurant.openingHoursText && <Text style={styles.info}>{restaurant.openingHoursText}</Text>}
                    {restaurant.hours.map(({ day, time }, position) => (
                      <View key={`${day}-${position}`} style={styles.hoursRow}>
                        <Text style={styles.info}>{day}</Text>
                        <Text style={styles.info}>{time}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}
            {!!restaurant.phone && (
              <View style={styles.phone}>
                <Text style={styles.label}>전화번호</Text>
                <Text style={styles.info}>{restaurant.phone}</Text>
              </View>
            )}
          </View>
        </ScrollView>
        {discovery && (
          <View style={styles.footer}>
            {!!discoveryFeedback && (
              <Text accessibilityLiveRegion="polite" style={[styles.info, styles.center]}>
                {discoveryFeedback}
              </Text>
            )}
            <View style={styles.discoveryActions}>
              <Pressable accessibilityRole="button" onPress={() => setDiscoveryFeedback('구현 예정입니다.')} style={styles.discoveryButton}>
                <Text style={styles.discoveryLabel}>pick 지도에 저장</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={shareRestaurant} style={styles.discoveryButton}>
                <Text style={styles.discoveryLabel}>친구에게 공유</Text>
              </Pressable>
            </View>
          </View>
        )}
        {onSave && (
          <View style={styles.footer}>
            {!!feedback && (
              <Text accessibilityRole="alert" style={[styles.info, styles.center]}>
                {feedback}
              </Text>
            )}
            <RecommendationAction
              label={saving ? '선택 저장 중...' : '여기로 선택할게요'}
              onPress={() => onSave(restaurant.name)}
              disabled={saving || blocked}
            />
          </View>
        )}
      </View>
    </View>
  );
}

/** 길안내 링크 선택 */
export function NavigationLinksDialog({
  id,
  load,
  onClose,
}: {
  id: number;
  load: (id: number) => Promise<NavigationLinks>;
  onClose: () => void;
}) {
  const [links, setLinks] = useState<NavigationLinks>();
  const [error, setError] = useState('');
  const [openError, setOpenError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void load(id)
      .then((result) => {
        if (active) setLinks(result);
      })
      .catch(() => {
        if (active) setError('길안내 링크를 불러오지 못했어요.');
      });
    return () => {
      active = false;
    };
  }, [id, load, attempt]);

  async function open(name: string, url: string) {
    setOpenError('');
    try {
      await Linking.openURL(url);
    } catch {
      setOpenError(`${name} 링크를 열 수 없어요. 다시 시도해 주세요.`);
    }
  }

  const options = [
    ['네이버지도', links?.naverMapUrl],
    ['카카오맵', links?.kakaoMapUrl],
  ] as const;
  const available = options.some(([, url]) => !!url);
  return (
    <View style={styles.overlay} accessibilityViewIsModal>
      <View style={styles.dialog}>
        <Text accessibilityRole="header" style={[styles.sectionTitle, styles.center]}>
          길안내
        </Text>
        {!available && (
          <View style={styles.linksNotice}>
            <Text style={[styles.info, styles.center]} accessibilityRole={error ? 'alert' : undefined} accessibilityLiveRegion="polite">
              {error || (links ? '이 식당의 지도 링크가 없어요.' : '지도 링크를 불러오는 중이에요.')}
            </Text>
            {!!error && (
              <RecommendationAction
                label="다시 시도"
                secondary
                onPress={() => {
                  setError('');
                  setAttempt((value) => value + 1);
                }}
              />
            )}
          </View>
        )}
        {options.map(
          ([name, url]) =>
            url && (
              <RecommendationAction
                key={name}
                label={name}
                onPress={() => {
                  void open(name, url);
                }}
                secondary
              />
            ),
        )}
        {!!openError && (
          <Text accessibilityRole="alert" style={[styles.info, styles.center]}>
            {openError}
          </Text>
        )}
        <Pressable accessibilityRole="button" onPress={onClose} style={styles.close}>
          <Text style={[styles.label, styles.center]}>닫기</Text>
        </Pressable>
      </View>
    </View>
  );
}

const bold = { fontFamily: 'Pretendard-Bold' };
const semi = { fontFamily: 'Pretendard-SemiBold' };
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFDF8' },
  empty: { paddingHorizontal: 32, paddingTop: 48, gap: 16, alignItems: 'stretch' },
  hero: { width: '100%', backgroundColor: '#9A7759' },
  back: { position: 'absolute', top: 20, left: 16, width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  icon: { width: 24, height: 24 },
  photoControl: {
    position: 'absolute',
    top: '50%',
    marginTop: -16,
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFDF8DD',
  },
  chevron: { fontSize: 22, color: '#F86516' },
  panel: { marginTop: -20, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: '#FFFDF8', flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 32, paddingBottom: 24 },
  titleBlock: { borderBottomWidth: 2.5, borderColor: '#FFECCD', paddingBottom: 16, gap: 8 },
  title: { ...bold, color: '#F86516', fontSize: 24, lineHeight: 32 },
  meta: { ...semi, color: '#434343', fontSize: 13, lineHeight: 20 },
  sectionTitle: { ...bold, color: '#F86516', fontSize: 16, lineHeight: 24 },
  review: { marginTop: 16, borderRadius: 16, borderWidth: 2, borderColor: '#FFB079', padding: 16, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  information: { paddingHorizontal: 8, marginTop: 20, gap: 24 },
  field: { gap: 12 },
  label: { ...semi, color: '#434343', fontSize: 14, lineHeight: 22 },
  info: { ...semi, color: '#434343', fontSize: 12, lineHeight: 20 },
  hours: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  hoursRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 16 },
  phone: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  discoveryActions: { flexDirection: 'row', gap: 12 },
  discoveryButton: {
    flex: 1,
    borderRadius: 999,
    minHeight: 37,
    backgroundColor: '#FF9639',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  discoveryLabel: { fontFamily: 'Pretendard-Bold', color: '#FFFFFF', fontSize: 14, lineHeight: 21 },
  footer: { paddingHorizontal: 32, paddingTop: 12, paddingBottom: 24, gap: 8 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: '#0008', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  dialog: { width: '100%', maxWidth: 384, borderRadius: 24, padding: 24, gap: 12, backgroundColor: '#FFFDF8' },
  linksNotice: { minHeight: 140, justifyContent: 'center', gap: 12 },
  center: { textAlign: 'center' },
  close: { minHeight: 44, justifyContent: 'center' },
});
