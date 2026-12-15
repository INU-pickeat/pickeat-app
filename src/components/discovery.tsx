import { useFonts } from 'expo-font';
import { Image, type ImageSource } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { type createPickeatApi, type DiscoverySpot } from '@/api/pickeat';
import { styles as shared } from '@/components/home-picks.styles';

const regionImages: Record<string, ImageSource> = {
  sinsa: require('@/assets/images/discovery/Sinsa.png'),
  hyehwa: require('@/assets/images/discovery/Hyehwa.png'),
  seochon: require('@/assets/images/discovery/Seochon.png'),
  hannam: require('@/assets/images/discovery/Hannam.png'),
  jongno: require('@/assets/images/discovery/Jongro.png'),
};
const fallback = require('@/assets/images/recommendation/thumbnail_default.png');
const glow = require('@/assets/images/home/list-glow.svg');
const background = require('@/assets/images/recommendation/result-glow.svg');
const shade = require('@/assets/images/recommendation/photo-shade.svg');
const arrow = require('@/assets/images/location/back.svg');
const fonts = {
  'Pretendard-Regular': require('@/assets/fonts/pretendard/Pretendard-Regular.otf'),
  'Pretendard-Medium': require('@/assets/fonts/pretendard/Pretendard-Medium.otf'),
  'Pretendard-SemiBold': require('@/assets/fonts/pretendard/Pretendard-SemiBold.otf'),
  'Pretendard-Bold': require('@/assets/fonts/pretendard/Pretendard-Bold.otf'),
};

type DiscoveryApi = Pick<ReturnType<typeof createPickeatApi>, 'getDiscoverySpots'>;

/** 탐색 스팟 로딩 및 재시도 */
function useDiscoverySpots(api: DiscoveryApi) {
  const [state, setState] = useState<{ spots: DiscoverySpot[]; failed: boolean }>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    void api
      .getDiscoverySpots()
      .then((spots) => {
        if (active) setState({ spots, failed: false });
      })
      .catch(() => {
        if (active) setState({ spots: [], failed: true });
      });
    return () => {
      active = false;
    };
  }, [api, attempt]);

  return {
    spots: state?.spots ?? [],
    loading: !state,
    failed: state?.failed ?? false,
    retry: () => {
      setState(undefined);
      setAttempt((value) => value + 1);
    },
  };
}

function DiscoveryNotice({ message, retry, glowVisible = true }: { message: string; retry?: () => void; glowVisible?: boolean }) {
  return (
    <View style={glowVisible && shared.exception}>
      {glowVisible && <Image source={glow} style={shared.listGlow} contentFit="contain" accessible={false} />}
      <Text accessibilityRole={retry ? 'alert' : undefined} accessibilityLiveRegion="polite" style={shared.message}>
        {message}
      </Text>
      {retry && (
        <Pressable accessibilityRole="button" onPress={retry} hitSlop={8}>
          <Text style={shared.retry}>다시 시도</Text>
        </Pressable>
      )}
    </View>
  );
}

function DiscoveryImage({ source }: { source?: ImageSource | string }) {
  const [failed, setFailed] = useState(false);
  return (
    <Image
      source={failed || !source ? fallback : source}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      accessible={false}
      onError={() => setFailed(true)}
    />
  );
}

/** 홈의 지역별 인기 맛집 */
export function DiscoveryRegions({ api, onRegion }: { api: DiscoveryApi; onRegion: (slug: string) => void }) {
  useFonts(fonts);
  const { spots, loading, failed, retry } = useDiscoverySpots(api);
  return (
    <View style={styles.homeSection}>
      <Text accessibilityRole="header" style={[shared.sectionTitle, styles.homeTitle]}>
        picker들의 지역별 인기 맛집
      </Text>
      {loading ? (
        <DiscoveryNotice message="지역을 불러오는 중이에요." />
      ) : failed ? (
        <DiscoveryNotice message="맛집 정보를 불러오지 못했어요." retry={retry} />
      ) : spots.length === 0 ? (
        <DiscoveryNotice message="등록된 지역이 없어요." />
      ) : (
        <View style={styles.regionGrid}>
          {spots.map((spot) => (
            <Pressable
              key={spot.slug}
              accessibilityRole="link"
              accessibilityLabel={spot.name}
              onPress={() => onRegion(spot.slug)}
              style={styles.region}
            >
              <View style={styles.regionPhoto}>
                <DiscoveryImage source={Object.hasOwn(regionImages, spot.slug) ? regionImages[spot.slug] : spot.restaurants[0]?.image} />
              </View>
              <Text style={styles.regionName}>{spot.name}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

/** 지역별 식당 목록 */
export function ExploreScreen({
  api,
  region,
  onHome,
  onRestaurant,
  detailOpen,
}: {
  api: DiscoveryApi;
  region: string;
  onHome: () => void;
  onRestaurant: (id: number) => void;
  detailOpen: boolean;
}) {
  useFonts(fonts);
  const { spots, loading, failed, retry } = useDiscoverySpots(api);
  const selected = spots.find(({ slug }) => slug === region);
  const missing = !selected && !loading && !failed;
  return (
    <SafeAreaView
      style={shared.screen}
      accessibilityElementsHidden={detailOpen}
      importantForAccessibility={detailOpen ? 'no-hide-descendants' : 'auto'}
    >
      <StatusBar style="dark" />
      <View style={shared.frame}>
        <Image source={background} style={StyleSheet.absoluteFill} contentFit="fill" accessible={false} />
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Pressable accessibilityRole="button" accessibilityLabel="홈으로 돌아가기" hitSlop={10} onPress={onHome} style={styles.back}>
              <Image source={arrow} style={shared.icon} contentFit="contain" accessible={false} />
            </Pressable>
            <Text accessibilityRole="header" style={[styles.title, missing && styles.center]}>
              {selected ? `${selected.name} 인기 맛집 Top 5` : missing ? '지원하지 않는 지역이에요.' : '지역별 인기 맛집'}
            </Text>
            {selected && <Text style={styles.subtitle}>Picker들이 선정한 {selected.name} 인기 맛집</Text>}
          </View>
          <View style={styles.cards}>
            {loading && <DiscoveryNotice message="맛집 정보를 불러오는 중이에요." />}
            {failed && <DiscoveryNotice message="맛집 정보를 불러오지 못했어요." retry={retry} />}
            {selected?.restaurants.length === 0 && <DiscoveryNotice message="등록된 맛집이 없어요." glowVisible={false} />}
            {selected?.restaurants.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="link"
                accessibilityLabel={`${item.name} 상세보기`}
                onPress={() => onRestaurant(item.id)}
                style={styles.card}
              >
                <DiscoveryImage source={item.image} />
                <Image source={shade} style={StyleSheet.absoluteFill} contentFit="fill" accessible={false} />
                <View style={styles.rank}>
                  <Text style={styles.rankText}>{item.rank}</Text>
                </View>
                <Text style={styles.cardLabel}>{[item.category, item.name].filter(Boolean).join(' - ')}</Text>
              </Pressable>
            ))}
            {missing && (
              <Pressable accessibilityRole="link" onPress={onHome}>
                <Text style={styles.reselect}>홈에서 지역 다시 선택하기</Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const medium = { fontFamily: 'Pretendard-Medium', includeFontPadding: false };
const semi = { ...medium, fontFamily: 'Pretendard-SemiBold' };
const bold = { ...medium, fontFamily: 'Pretendard-Bold' };
const styles = StyleSheet.create({
  homeSection: { marginTop: 40 },
  homeTitle: { marginBottom: 16 },
  regionGrid: { flexDirection: 'row', flexWrap: 'wrap', width: '100%', maxWidth: 320, alignSelf: 'center', rowGap: 8 },
  region: { width: '20%', alignItems: 'center', gap: 8, paddingHorizontal: 4 },
  regionPhoto: {
    width: '100%',
    maxWidth: 56,
    aspectRatio: 1,
    borderRadius: 999,
    borderWidth: 3,
    borderColor: '#FFECCD',
    backgroundColor: '#00000033',
    overflow: 'hidden',
  },
  regionName: { ...semi, textAlign: 'center', color: '#434343', fontSize: 12, lineHeight: 18 },
  header: { paddingTop: 48, paddingHorizontal: 29, marginBottom: 26 },
  back: { alignSelf: 'flex-start', marginBottom: 20 },
  title: { ...bold, color: '#F86516', fontSize: 26, lineHeight: 40 },
  center: { textAlign: 'center' },
  subtitle: { ...medium, color: '#FF8839', fontSize: 16, lineHeight: 34, marginTop: 10 },
  cards: { paddingHorizontal: 25, paddingBottom: 56, gap: 15 },
  card: { aspectRatio: 340 / 234, borderRadius: 20, overflow: 'hidden', backgroundColor: '#9A7759' },
  rank: {
    position: 'absolute',
    top: 20,
    left: 20,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FF9639',
  },
  rankText: { ...semi, color: '#FFFFFF', fontSize: 16, lineHeight: 24 },
  cardLabel: { ...semi, position: 'absolute', bottom: 20, left: 20, right: 20, color: '#FFFFFF', fontSize: 14, lineHeight: 21 },
  reselect: { ...semi, color: '#F86516', textDecorationLine: 'underline', fontSize: 14, lineHeight: 21 },
});
