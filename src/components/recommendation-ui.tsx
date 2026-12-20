import { Image, type ImageSource } from 'expo-image';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { foodCategories, type Companion, type FoodCategory, type PriceRange, type Restaurant } from '@/api/pickeat';

export const recommendationColors = { cream: '#FFFDF8', pale: '#FFECCD', orange: '#FF9639', accent: '#F86516' };
const { cream, pale, orange, accent } = recommendationColors;

const back = require('@/assets/images/location/back.svg');
const home = require('@/assets/images/recommendation/select_home.svg');
const check = require('@/assets/images/recommendation/check.svg');
const fallback = require('@/assets/images/recommendation/thumbnail_default.png');
const shade = require('@/assets/images/recommendation/photo-shade.svg');
const loadingCharacter = require('@/assets/images/recommendation/searching_character.png');
const completeCharacter = require('@/assets/images/recommendation/complete_character.png');
export const recommendationBackgrounds = {
  category: require('@/assets/images/recommendation/category-glow.svg'),
  result: require('@/assets/images/recommendation/result-glow.svg'),
  complete: require('@/assets/images/recommendation/pick-glow.svg'),
};
export const recommendationFonts = {
  'Pretendard-Medium': require('@/assets/fonts/pretendard/Pretendard-Medium.otf'),
  'Pretendard-SemiBold': require('@/assets/fonts/pretendard/Pretendard-SemiBold.otf'),
  'Pretendard-Bold': require('@/assets/fonts/pretendard/Pretendard-Bold.otf'),
};
const semibold = { fontFamily: 'Pretendard-SemiBold' };
const bold = { fontFamily: 'Pretendard-Bold' };

const situations: { value: Companion; label: string; icon: ImageSource }[] = [
  { value: 'DATE', label: '데이트', icon: require('@/assets/images/recommendation/date.svg') },
  { value: 'FAMILY', label: '가족과 함께', icon: require('@/assets/images/recommendation/family.svg') },
  { value: 'CHILDREN', label: '아이와 함께', icon: require('@/assets/images/recommendation/kids.svg') },
  { value: 'SOLO', label: '혼밥', icon: require('@/assets/images/recommendation/solo.svg') },
  { value: 'GROUP', label: '단체, 회식', icon: require('@/assets/images/recommendation/group.svg') },
  { value: 'DOG', label: '반려견과 함께', icon: require('@/assets/images/recommendation/pet.svg') },
];
const foods: { value: FoodCategory; label: string; icon: ImageSource }[] = [
  { value: 'KOREAN', label: '한식', icon: require('@/assets/images/recommendation/Korean.svg') },
  { value: 'JAPANESE', label: '일식', icon: require('@/assets/images/recommendation/Japanese.svg') },
  { value: 'CHINESE', label: '중식', icon: require('@/assets/images/recommendation/Chinese.svg') },
  { value: 'WESTERN', label: '양식', icon: require('@/assets/images/recommendation/Italian.svg') },
  { value: 'CAFE_DESSERT', label: '커피, 디저트', icon: require('@/assets/images/recommendation/dessert.svg') },
  { value: 'PUB_BAR', label: '펍, 와인, 술집', icon: require('@/assets/images/recommendation/alcohol.svg') },
  { value: 'OTHER', label: '기타', icon: require('@/assets/images/recommendation/etc.svg') },
];

export function RecommendationAction({
  label,
  onPress,
  disabled,
  secondary,
  accessibilityLabel,
  labelColor,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  accessibilityLabel?: string;
  labelColor?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.action, secondary && styles.secondary, (pressed || disabled) && styles.dimmed]}
    >
      <Text style={[styles.actionLabel, secondary && styles.secondaryLabel, labelColor && { color: labelColor }]}>{label}</Text>
    </Pressable>
  );
}

export function RecommendationBack({ onPress, disabled, isHome }: { onPress: () => void; disabled?: boolean; isHome?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isHome ? '홈으로 이동' : '뒤로가기'}
      disabled={disabled}
      onPress={onPress}
      hitSlop={10}
      style={styles.back}
    >
      <Image source={isHome ? home : back} style={isHome ? styles.homeIcon : styles.backIcon} contentFit="contain" accessible={false} />
    </Pressable>
  );
}

function ConditionHeader({ title, subtitle, variant }: { title: string; subtitle: string; variant?: 'category' | 'price' }) {
  return (
    <View style={[styles.header, variant === 'price' && styles.priceHeader]}>
      <Text accessibilityRole="header" style={[styles.title, variant === 'price' && styles.priceTitle]}>
        {title}
      </Text>
      <Text style={[styles.subtitle, variant === 'category' && styles.categorySubtitle]}>{subtitle}</Text>
    </View>
  );
}

export function ConditionStep({ children, footer, onBack }: { children: ReactNode; footer: ReactNode; onBack: () => void }) {
  return (
    <>
      <ScrollView style={styles.flex} contentContainerStyle={styles.stepContent} contentInsetAdjustmentBehavior="never">
        <View style={styles.stepBack}>
          <RecommendationBack onPress={onBack} />
        </View>
        {children}
      </ScrollView>
      <View style={styles.stepFooter}>{footer}</View>
    </>
  );
}

export function SituationOptions({ value, onChange }: { value?: Companion; onChange: (value: Companion) => void }) {
  return (
    <>
      <ConditionHeader title="어떤 상황인가요?" subtitle="현재 상황을 선택해주세요." />
      <View style={styles.situations}>
        {situations.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              aria-checked={selected}
              accessibilityLabel={option.label}
              onPress={() => onChange(option.value)}
              style={[styles.situation, selected && styles.selectedSituation]}
            >
              <Image
                source={option.icon}
                contentFit="contain"
                accessible={false}
                style={[styles.situationIcon, selected && styles.enlargedIcon]}
              />
              <Text style={[styles.situationText, selected && styles.selectedText]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

export function CategoryOptions({ value, onChange }: { value: FoodCategory; onChange: (value: FoodCategory) => void }) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const index = foods.findIndex((food) => food.value === value);
  const { width, height } = useWindowDimensions();
  const padding = Math.max(24, (Math.min(width, 560) - 224) / 2);
  return (
    <>
      <ConditionHeader title="선호하는 음식 종류는?" subtitle="선호하는 카테고리를 선택해주세요." variant="category" />
      <View style={styles.carousel}>
        <ScrollView
          ref={scroll}
          horizontal
          directionalLockEnabled
          showsHorizontalScrollIndicator={false}
          snapToInterval={248}
          decelerationRate="fast"
          contentOffset={{ x: index * 248, y: 0 }}
          contentContainerStyle={[styles.carouselContent, { paddingHorizontal: padding }]}
          onMomentumScrollEnd={({ nativeEvent }) => {
            const position = Math.round(nativeEvent.contentOffset.x / 248);
            const next = foods[Math.max(0, Math.min(foods.length - 1, position))];
            onChange(next.value);
          }}
        >
          {foods.map((food, position) => {
            const selected = food.value === value;
            return (
              <Pressable
                key={food.value}
                accessibilityRole="radio"
                aria-checked={selected}
                accessibilityLabel={food.label}
                onPress={() => {
                  onChange(food.value);
                  scroll.current?.scrollTo({ x: position * 248, animated: true });
                }}
                style={[styles.foodCard, { height: Math.min(314, Math.max(224, height - 380)) }, selected && styles.selectedFood]}
              >
                <Image
                  source={food.icon}
                  style={[styles.foodIcon, selected && styles.enlargedIcon]}
                  contentFit="contain"
                  accessible={false}
                />
                <Text style={styles.foodText}>{food.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </>
  );
}

export function AnyCategory({ checked, onPress }: { checked: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" aria-checked={checked} onPress={onPress} style={styles.checkbox}>
      <Text style={styles.checkboxText}>음식 종류 상관없이 추천받아요</Text>
      <View style={styles.checkboxCircle}>
        {checked && <Image source={check} style={styles.checkIcon} contentFit="contain" accessible={false} />}
      </View>
    </Pressable>
  );
}

const priceOptions = Array.from({ length: 21 }, (_, index) => index);
const priceLabel = (value: number) => (value ? `${value}만원` : '0원');

export function PriceOptions({
  range,
  any,
  onRange,
  onAny,
}: {
  range: PriceRange;
  any: boolean;
  onRange: (value: PriceRange) => void;
  onAny: () => void;
}) {
  const [editing, setEditing] = useState<'min' | 'max'>();
  const [trackWidth, setTrackWidth] = useState(0);
  const handle = useRef<'min' | 'max' | undefined>(undefined);

  function setPrice(bound: 'min' | 'max', value: number) {
    onRange(bound === 'min' ? { ...range, min: Math.min(value, range.max) } : { ...range, max: Math.max(value, range.min) });
  }

  function trackPrice(x: number) {
    return Math.min(20, Math.max(0, Math.round((x * 20) / Math.max(1, trackWidth))));
  }

  return (
    <>
      <ConditionHeader title="1인당 원하는 가격대를 선택해주세요." subtitle="한 끼에 생각하고 있는 예산을 알려주세요." variant="price" />
      <View style={[styles.priceArea, any && styles.dimmed]}>
        <View
          style={styles.trackTouch}
          onLayout={({ nativeEvent }) => setTrackWidth(nativeEvent.layout.width)}
          onStartShouldSetResponder={() => !any}
          onResponderGrant={({ nativeEvent }) => {
            const value = trackPrice(nativeEvent.locationX);
            if (range.min === range.max) {
              handle.current = value === range.min ? undefined : value < range.min ? 'min' : 'max';
            } else {
              handle.current = Math.abs(value - range.min) <= Math.abs(value - range.max) ? 'min' : 'max';
            }
            if (handle.current) setPrice(handle.current, value);
          }}
          onResponderMove={({ nativeEvent }) => {
            const value = trackPrice(nativeEvent.locationX);
            if (!handle.current && value !== range.min) handle.current = value < range.min ? 'min' : 'max';
            if (handle.current) setPrice(handle.current, value);
          }}
        >
          <View pointerEvents="none" style={styles.track}>
            <View style={[styles.trackFill, { left: `${range.min * 5}%`, right: `${100 - range.max * 5}%` }]} />
            {[range.min, range.max].map((value, index) => (
              <View key={index} style={[styles.thumb, { left: `${value * 5}%` }]} />
            ))}
          </View>
        </View>
        <View style={styles.priceTicks}>
          <Text style={styles.tick}>최소 금액 없음</Text>
          <Text style={styles.tick}>10만 원</Text>
          <Text style={styles.tick}>20만 원</Text>
        </View>
        <View style={styles.priceSelect}>
          {(['min', 'max'] as const).map((bound) => (
            <Pressable
              key={bound}
              accessibilityRole="button"
              accessibilityLabel={bound === 'min' ? '최소 금액 선택' : '최대 금액 선택'}
              accessibilityValue={{ text: priceLabel(range[bound]) }}
              onPress={() => setEditing(editing === bound ? undefined : bound)}
              style={styles.priceBound}
            >
              <Text style={styles.priceSelection}>{priceLabel(range[bound])} ⌄</Text>
            </Pressable>
          ))}
          <Text pointerEvents="none" style={styles.priceTilde}>
            ~
          </Text>
        </View>
        {!!editing && (
          <View style={styles.priceChoices}>
            {priceOptions
              .filter((value) => (editing === 'min' ? value <= range.max : value >= range.min))
              .map((value) => (
                <Pressable
                  key={value}
                  accessibilityRole="button"
                  style={styles.choice}
                  onPress={() => {
                    setPrice(editing, value);
                    setEditing(undefined);
                  }}
                >
                  <Text style={styles.checkboxText}>{priceLabel(value)}</Text>
                </Pressable>
              ))}
          </View>
        )}
      </View>
      <Pressable
        accessibilityRole="checkbox"
        aria-checked={any}
        onPress={() => {
          setEditing(undefined);
          onAny();
        }}
        style={[styles.anyPrice, any && styles.anyPriceActive]}
      >
        <Text style={[styles.checkboxText, any && styles.actionLabel]}>가격대는 상관없어요</Text>
      </Pressable>
    </>
  );
}

export function distanceLabel(meters: number) {
  return meters < 1000 ? `${Math.round(meters)}m` : `${Number((meters / 1000).toFixed(1))}km`;
}

export function ResultHeading({
  location,
  distanceControl,
  onBack,
  disabled,
}: {
  location: string;
  distanceControl: ReactNode;
  onBack: () => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.resultHeader}>
      <RecommendationBack onPress={onBack} disabled={disabled} />
      <Text accessibilityRole="header" style={styles.resultTitle}>
        {'픽잇님의 선택\n'}
        {location} 추천 맛집
      </Text>
      {distanceControl}
    </View>
  );
}

export function photoSource(url?: string | null) {
  if (!url) return undefined;
  try {
    const resolved = new URL(url, process.env.EXPO_PUBLIC_API_BASE_URL?.trim());
    return resolved.protocol === 'https:' || resolved.protocol === 'http:' ? resolved.href : undefined;
  } catch {
    return undefined;
  }
}

export function RestaurantCard({
  restaurant,
  onOpen,
  onExclude,
  disabled,
}: {
  restaurant: Restaurant;
  onOpen: () => void;
  onExclude: () => void;
  disabled?: boolean;
}) {
  const source = photoSource(restaurant.representativeImageUrl);
  const [failedImage, setFailedImage] = useState<string>();
  const image = source && source !== failedImage ? source : undefined;
  return (
    <View style={styles.restaurantCard}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${restaurant.name} 상세보기`}
        onPress={onOpen}
        disabled={disabled}
        style={styles.restaurantHitArea}
      >
        <Image
          source={image ?? fallback}
          recyclingKey={image ?? 'fallback'}
          contentFit="cover"
          style={StyleSheet.absoluteFill}
          onError={() => setFailedImage(source)}
          accessible={false}
        />
        <Image source={shade} style={StyleSheet.absoluteFill} contentFit="fill" accessible={false} />
        <View style={styles.rank}>
          <Text style={styles.rankText}>{restaurant.rank}</Text>
        </View>
        <View style={styles.restaurantDetails}>
          <Text style={styles.restaurantName}>{restaurant.name}</Text>
          <View style={styles.restaurantMeta}>
            <Text style={styles.metaText}>{restaurant.foodCategory ? foodCategories[restaurant.foodCategory] : ''}</Text>
            <Text style={styles.metaText}>내 위치에서 {distanceLabel(restaurant.distanceMeters)}</Text>
          </View>
          {!!restaurant.dataAttribution && <Text style={styles.attribution}>{restaurant.dataAttribution}</Text>}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${restaurant.name} 다른 식당으로 추천`}
        disabled={disabled}
        onPress={onExclude}
        style={styles.excludeButton}
      >
        <Text style={styles.excludeText}>다른 식당으로 추천</Text>
      </Pressable>
    </View>
  );
}

export function RecommendationLoading({
  location,
  error,
  onRetry,
  onBack,
}: {
  location: string;
  error: string;
  onRetry: () => void;
  onBack: () => void;
}) {
  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.loading}>
      <Text accessibilityRole="header" style={styles.title}>
        {'픽잇님을 위한\n'}
        {location} 최적의 맛집 선택 중!
      </Text>
      <Image source={loadingCharacter} style={styles.loadingCharacter} contentFit="contain" accessible={false} />
      {error ? (
        <View style={styles.feedback}>
          <Text accessibilityRole="alert" style={styles.description}>
            {error}
          </Text>
          <RecommendationAction label="다시 시도" onPress={onRetry} />
          <RecommendationAction label="조건 다시 선택하기" onPress={onBack} secondary />
        </View>
      ) : (
        <View style={styles.feedback}>
          <ActivityIndicator color={accent} />
          <Text accessibilityLiveRegion="polite" style={styles.description}>
            맛집을 찾고 있어요.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

export function PickCompletion({
  name,
  onRestart,
  onHome,
  onNavigate,
  onWrite,
}: {
  name: string;
  onRestart: () => void;
  onHome: () => void;
  onNavigate: () => void;
  onWrite: () => void;
}) {
  const { height } = useWindowDimensions();
  return (
    <ScrollView style={styles.flex} contentContainerStyle={[styles.complete, { paddingVertical: height * 0.12 }]}>
      <View style={styles.completeBack}>
        <RecommendationBack onPress={onHome} isHome />
      </View>
      <View style={[styles.completeHeading, { marginTop: height * 0.07 }]}>
        <Text accessibilityRole="header" style={styles.completeTitle}>
          오늘의 Pick 저장 완료!
        </Text>
        <Text style={styles.completeName}>{name}</Text>
        <Image
          source={completeCharacter}
          style={[styles.completeCharacter, { marginTop: height * 0.06 }]}
          contentFit="contain"
          accessible={false}
        />
      </View>
      <View style={styles.completeFooter}>
        <RecommendationAction label="길안내" onPress={onNavigate} />
        <RecommendationAction label="기록하기" onPress={onWrite} secondary />
        <RecommendationAction label="새 추천 받기" onPress={onRestart} secondary />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  back: { width: 26, height: 26, justifyContent: 'center' },
  backIcon: { width: 24, height: 24 },
  homeIcon: { width: 28, height: 28 },
  stepContent: { flexGrow: 1 },
  stepBack: { paddingTop: 48, paddingHorizontal: 24 },
  stepFooter: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 40, gap: 12 },
  header: { marginTop: 8, marginBottom: 24, paddingHorizontal: 24, gap: 12 },
  title: { ...bold, color: accent, fontSize: 24, lineHeight: 32, textAlign: 'center' },
  subtitle: { ...semibold, fontSize: 16, lineHeight: 24, color: '#C65A13', textAlign: 'center' },
  categorySubtitle: { fontSize: 14, lineHeight: 21 },
  priceHeader: { marginTop: 24, paddingHorizontal: 20 },
  priceTitle: { fontSize: 22, lineHeight: 30 },
  action: {
    backgroundColor: orange,
    minHeight: 40,
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 999,
  },
  actionLabel: { ...bold, fontSize: 14, lineHeight: 21, color: '#481A05', textAlign: 'center' },
  secondary: { backgroundColor: pale },
  secondaryLabel: { color: '#A5410B' },
  dimmed: { opacity: 0.5 },
  situations: {
    flexGrow: 1,
    justifyContent: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignContent: 'center',
    columnGap: 16,
    rowGap: 20,
    paddingHorizontal: 24,
    paddingVertical: 8,
  },
  situation: {
    width: '47%',
    aspectRatio: 1.5,
    borderRadius: 16,
    backgroundColor: pale,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  selectedSituation: { boxShadow: '0px 6px 14px rgba(97, 46, 15, 0.16)' },
  situationIcon: { width: 56, height: 56 },
  enlargedIcon: { transform: [{ scale: 1.1 }] },
  situationText: { ...semibold, fontSize: 14, color: '#6A6A6A', textAlign: 'center', marginBottom: 8 },
  selectedText: { ...bold, color: '#AA3F06' },
  carousel: { flexGrow: 1, justifyContent: 'center' },
  carouselContent: { gap: 24, paddingVertical: 32, alignItems: 'center' },
  foodCard: {
    width: 224,
    borderRadius: 30,
    backgroundColor: pale,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    transform: [{ scale: 0.95 }],
  },
  selectedFood: { backgroundColor: '#FFF8ED', transform: [{ scale: 1.05 }] },
  foodIcon: { width: 112, height: 112 },
  foodText: { ...bold, color: '#AC430B', textAlign: 'center', fontSize: 20 },
  checkbox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, paddingHorizontal: 8 },
  checkboxText: { ...semibold, color: '#A5410B', fontSize: 15, textAlign: 'center' },
  checkboxCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: accent,
    backgroundColor: pale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkIcon: { width: 16, height: 16 },
  priceArea: { paddingHorizontal: 24, paddingTop: 62, alignItems: 'center' },
  trackTouch: { alignSelf: 'stretch', marginHorizontal: 12, height: 44, justifyContent: 'center' },
  track: { height: 8, borderRadius: 8, backgroundColor: pale },
  trackFill: { position: 'absolute', height: '100%', borderRadius: 8, backgroundColor: accent },
  thumb: { position: 'absolute', top: -8, marginLeft: -12, width: 24, height: 24, borderRadius: 12, backgroundColor: orange },
  priceTicks: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  tick: { ...semibold, fontSize: 11, color: '#A5410B' },
  priceSelect: { marginTop: 52, maxWidth: 280, width: '100%', flexDirection: 'row', borderRadius: 999, backgroundColor: orange },
  priceBound: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  priceSelection: { ...semibold, fontSize: 14, color: '#481A05' },
  priceTilde: { position: 'absolute', left: '49%', top: 12, color: '#481A05' },
  priceChoices: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, paddingVertical: 12 },
  choice: { paddingHorizontal: 12, minHeight: 40, justifyContent: 'center', backgroundColor: pale, borderRadius: 20 },
  anyPrice: {
    marginTop: 40,
    marginBottom: 16,
    alignSelf: 'center',
    width: '74%',
    maxWidth: 280,
    borderRadius: 999,
    minHeight: 44,
    justifyContent: 'center',
    backgroundColor: pale,
  },
  anyPriceActive: { backgroundColor: orange },
  resultHeader: { paddingTop: 48, paddingHorizontal: 32, paddingBottom: 34, gap: 17, zIndex: 1 },
  resultTitle: { ...bold, color: accent, fontSize: 24, lineHeight: 32 },
  restaurantCard: {
    minHeight: 210,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#9A7759',
  },
  restaurantHitArea: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 20,
    paddingTop: 66,
    paddingBottom: 20,
  },
  excludeButton: {
    position: 'absolute',
    top: 20,
    right: 20,
    borderRadius: 999,
    backgroundColor: cream,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  excludeText: { fontFamily: 'Pretendard-Medium', color: '#434343', fontSize: 10, lineHeight: 15 },
  rank: {
    position: 'absolute',
    top: 20,
    left: 20,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rankText: { ...bold, fontSize: 14, color: '#FFF' },
  restaurantDetails: { gap: 4 },
  restaurantName: { ...bold, fontSize: 18, color: cream },
  restaurantMeta: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 },
  metaText: { ...semibold, fontSize: 12, color: cream },
  attribution: { fontSize: 10, color: cream, textAlign: 'right' },
  loading: { flexGrow: 1, justifyContent: 'space-between', alignItems: 'center', paddingVertical: 56, paddingHorizontal: 24, gap: 24 },
  loadingCharacter: { width: '50%', maxWidth: 200, aspectRatio: 296 / 270 },
  feedback: { width: '100%', gap: 12 },
  description: { ...semibold, color: '#795238', fontSize: 15, lineHeight: 22, textAlign: 'center' },
  complete: { paddingHorizontal: 24, flexGrow: 1 },
  completeBack: { marginStart: '4%' },
  completeHeading: { alignItems: 'center' },
  completeTitle: { ...bold, color: accent, fontSize: 28, lineHeight: 37, textAlign: 'center' },
  completeName: { ...semibold, color: accent, fontSize: 16, lineHeight: 24, textAlign: 'center', marginTop: 20 },
  completeCharacter: { width: 128, aspectRatio: 384 / 510 },
  completeFooter: { marginTop: 'auto', paddingTop: 40, gap: 12 },
});
