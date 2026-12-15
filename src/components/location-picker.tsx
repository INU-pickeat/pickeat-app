import { useFonts } from 'expo-font';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, isCoordinates, type createPickeatApi, type SelectedLocation } from '@/api/pickeat';

type LocationApi = Pick<ReturnType<typeof createPickeatApi>, 'searchPlaces' | 'getPlaceLocation'>;
type SearchResults = Awaited<ReturnType<LocationApi['searchPlaces']>>;
const coordinate = /^-?(?:\d+(?:\.\d+)?|\.\d+)$/;
const colors = {
  background: '#FFFDF8',
  search: '#FFECCD',
  orange: '#FF9639',
  heading: '#B9430B',
  text: '#512E1A',
  secondary: '#795238',
  border: '#F2D7BD',
  surface: '#FFFFFF',
};
const backIcon = require('@/assets/images/location/back.svg');
const searchIcon = require('@/assets/images/location/search.svg');
const confirmationFonts = {
  'Pretendard-SemiBold': require('@/assets/fonts/pretendard/Pretendard-SemiBold.otf'),
  'Pretendard-Bold': require('@/assets/fonts/pretendard/Pretendard-Bold.otf'),
};

function LocationAction({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.action, (pressed || disabled) && styles.dimmed]}
    >
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  );
}

async function getCurrentCoordinates() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const { coords } = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced, mayShowUserSettingsDialog: false }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Location timeout')), 12000);
      }),
    ]);
    return { latitude: coords.latitude, longitude: coords.longitude };
  } finally {
    clearTimeout(timer);
  }
}

/** 추천 위치 선택 */
export function LocationPicker({
  api,
  onSelect,
  onBack,
  onSessionExpired,
}: {
  api: LocationApi;
  onSelect: (location: SelectedLocation) => void;
  onBack: () => void;
  onSessionExpired: () => void;
}) {
  const [fontsLoaded] = useFonts(confirmationFonts);
  const [mode, setMode] = useState<'choose' | 'search' | 'coordinates'>('choose');
  const [current, setCurrent] = useState<SelectedLocation>();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResults>();
  const [selectedPlace, setSelectedPlace] = useState<SearchResults[number]>();
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const operation = useRef(0);
  const pending = useRef(false);

  const switchMode = useCallback((next: typeof mode) => {
    Keyboard.dismiss();
    operation.current++;
    pending.current = false;
    setMode(next);
    setStatus('');
    setError('');
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android' || mode === 'choose') return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        switchMode('choose');
        return true;
      });
      return () => subscription.remove();
    }, [mode, switchMode]),
  );

  async function run(label: string, work: (isActive: () => boolean) => Promise<void>, fallback: string) {
    if (pending.current) return;
    pending.current = true;
    const id = ++operation.current;
    const isActive = () => id === operation.current;
    setStatus(label);
    setError('');
    try {
      await work(isActive);
    } catch (failure) {
      if (isActive()) {
        if (failure instanceof ApiError && failure.status === 401) onSessionExpired();
        else setError(failure instanceof ApiError ? failure.message : fallback);
      }
    } finally {
      if (isActive()) {
        pending.current = false;
        setStatus('');
      }
    }
  }

  /** 현재 위치 확인 */
  function locate() {
    void run(
      '현재 위치 확인 중…',
      async (isActive) => {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (!isActive()) return;
        if (!permission.granted) {
          setError('위치 권한이 거절되었습니다. 장소·주소 검색으로 위치를 정할 수 있어요.');
          return;
        }
        const coords = await getCurrentCoordinates();
        if (!isCoordinates(coords)) throw new Error('Invalid coordinates');
        if (isActive()) setCurrent({ ...coords, name: '현재 위치' });
      },
      '현재 위치를 확인할 수 없습니다. 위치 서비스를 확인하거나 장소·주소를 검색해 주세요.',
    );
  }

  function search() {
    if (!query.trim()) return;
    void run(
      '장소 검색 중…',
      async (isActive) => {
        Keyboard.dismiss();
        setResults(undefined);
        setSelectedPlace(undefined);
        const matches = await api.searchPlaces(query);
        if (isActive()) setResults(matches);
      },
      '검색에 실패했습니다. 다시 검색해 주세요.',
    );
  }

  function selectResult(restaurantId: number) {
    void run(
      '장소 위치 확인 중…',
      async (isActive) => {
        const place = await api.getPlaceLocation(restaurantId);
        if (isActive()) onSelect(place);
      },
      '장소 위치를 확인하지 못했습니다. 다시 선택해 주세요.',
    );
  }

  function useCoordinates() {
    const coords = { latitude: Number(latitude), longitude: Number(longitude) };
    if (!coordinate.test(latitude.trim()) || !coordinate.test(longitude.trim()) || !isCoordinates(coords)) {
      setError('위도는 -90~90, 경도는 -180~180 사이의 숫자를 입력해 주세요.');
      return;
    }
    Keyboard.dismiss();
    onSelect({ ...coords, name: '직접 입력한 위치' });
  }

  const canSearch = !!query.trim() && !status;

  if (mode === 'choose') {
    const close = () => {
      switchMode('choose');
      onBack();
    };
    return (
      <Modal animationType="none" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
        <SafeAreaProvider>
          <SafeAreaView style={styles.screen}>
            <StatusBar style="dark" />
            <View style={styles.frame}>
              <ScrollView style={styles.scroll} contentInsetAdjustmentBehavior="never">
                <View style={confirmStyles.header}>
                  <View style={confirmStyles.headerActions}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="뒤로가기"
                      hitSlop={10}
                      onPress={close}
                      style={confirmStyles.back}
                    >
                      <Image source={backIcon} style={styles.backIcon} contentFit="contain" accessible={false} />
                    </Pressable>
                  </View>
                  <Text accessibilityRole="header" style={[confirmStyles.title, fontsLoaded && confirmStyles.semiBold]}>
                    지금{' '}
                    <Text style={[confirmStyles.highlight, fontsLoaded && confirmStyles.bold]}>{current ? '현재 위치' : '어디에'}</Text>
                    {'\n'}
                    {current ? '이신가요?' : '계신가요?'}
                  </Text>
                  <Text style={[confirmStyles.subtitle, fontsLoaded && confirmStyles.semiBold]}>
                    빠른 맛집 추천을 위해 위치를 확인해요.
                  </Text>
                </View>
                <View style={confirmStyles.content}>
                  {current && (
                    <View style={styles.placeCard}>
                      <Text style={styles.placeName}>현재 위치</Text>
                      <Text style={styles.description}>
                        위도 {current.latitude.toFixed(4)} · 경도 {current.longitude.toFixed(4)}
                      </Text>
                    </View>
                  )}
                  {!!status && (
                    <View style={styles.status}>
                      <ActivityIndicator color={colors.heading} />
                      <Text accessibilityLiveRegion="polite" style={styles.notice}>
                        {status}
                      </Text>
                    </View>
                  )}
                  {!!error && (
                    <Text accessibilityRole="alert" style={styles.notice}>
                      {error}
                    </Text>
                  )}
                  {__DEV__ && (
                    <Pressable accessibilityRole="button" onPress={() => switchMode('coordinates')} style={confirmStyles.developerAction}>
                      <Text style={styles.description}>좌표 직접 입력 (개발용)</Text>
                    </Pressable>
                  )}
                </View>
              </ScrollView>
              <View style={confirmStyles.footer}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !!status }}
                  disabled={!!status}
                  hitSlop={4}
                  onPress={current ? () => onSelect(current) : locate}
                  style={({ pressed }) => [confirmStyles.primary, (pressed || status) && styles.dimmed]}
                >
                  <Text style={[confirmStyles.primaryText, fontsLoaded && confirmStyles.bold]}>
                    {current ? '네, 맞아요' : '현재 위치 사용'}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  hitSlop={4}
                  onPress={() => switchMode('search')}
                  style={({ pressed }) => [confirmStyles.secondary, pressed && styles.dimmed]}
                >
                  <Text style={[confirmStyles.secondaryText, fontsLoaded && confirmStyles.semiBold]}>
                    {current ? '아니요, 다른 위치로 설정하기' : '장소·주소 검색'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </SafeAreaView>
        </SafeAreaProvider>
      </Modal>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={styles.frame} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          key={mode}
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentInsetAdjustmentBehavior="never"
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="뒤로가기"
            onPress={() => switchMode('choose')}
            style={({ pressed }) => [styles.back, pressed && styles.dimmed]}
          >
            <Image source={backIcon} style={styles.backIcon} contentFit="contain" accessible={false} />
          </Pressable>
          {mode === 'search' && (
            <>
              <Text accessibilityRole="header" style={styles.title}>
                어디에서 찾고 싶으세요?
              </Text>
              <View style={styles.searchField}>
                <TextInput
                  style={styles.searchInput}
                  accessibilityLabel="장소 또는 주소"
                  value={query}
                  onChangeText={(value) => {
                    setQuery(value);
                    setResults(undefined);
                    setSelectedPlace(undefined);
                    setError('');
                  }}
                  onSubmitEditing={search}
                  returnKeyType="search"
                  submitBehavior="blurAndSubmit"
                  placeholder="식당 이름, 주소 또는 지역"
                  placeholderTextColor={colors.secondary}
                  editable={!status}
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={100}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="검색"
                  accessibilityState={{ disabled: !canSearch }}
                  disabled={!canSearch}
                  onPress={search}
                  style={({ pressed }) => [styles.searchButton, (pressed || !canSearch) && styles.dimmed]}
                >
                  <Image source={searchIcon} style={styles.searchIcon} contentFit="contain" accessible={false} />
                </Pressable>
              </View>
              <Text style={styles.description}>Pickeat 탐색에 등록된 식당 이름·주소·지역을 검색할 수 있어요.</Text>
              {results?.length === 0 && (
                <Text accessibilityLiveRegion="polite" style={styles.notice}>
                  검색 결과가 없습니다. 다른 식당 이름이나 지역으로 다시 검색해 주세요.
                </Text>
              )}
              {results?.map((place) => {
                const selected = selectedPlace?.restaurantId === place.restaurantId;
                return (
                  <Pressable
                    key={place.restaurantId}
                    accessibilityRole="radio"
                    accessibilityLabel={[place.name, place.address].filter(Boolean).join(', ')}
                    aria-checked={selected}
                    accessibilityState={{ disabled: !!status }}
                    disabled={!!status}
                    onPress={() => {
                      Keyboard.dismiss();
                      setSelectedPlace(place);
                      setError('');
                    }}
                    style={({ pressed }) => [styles.placeCard, selected && styles.selectedCard, pressed && styles.dimmed]}
                  >
                    <Text style={styles.placeName}>
                      {place.name}
                      {selected ? ' ✓' : ''}
                    </Text>
                    {!!place.address && <Text style={styles.description}>{place.address}</Text>}
                  </Pressable>
                );
              })}
            </>
          )}
          {mode === 'coordinates' && (
            <>
              <Text accessibilityRole="header" style={styles.title}>
                좌표 직접 입력
              </Text>
              <TextInput
                style={styles.coordinateInput}
                accessibilityLabel="위도"
                value={latitude}
                onChangeText={setLatitude}
                placeholder="위도 (예: 37.5764)"
                placeholderTextColor={colors.secondary}
              />
              <TextInput
                style={styles.coordinateInput}
                accessibilityLabel="경도"
                value={longitude}
                onChangeText={setLongitude}
                placeholder="경도 (예: 127.0015)"
                placeholderTextColor={colors.secondary}
                onSubmitEditing={useCoordinates}
                returnKeyType="done"
              />
            </>
          )}
          {!!status && (
            <View style={styles.status}>
              <ActivityIndicator color={colors.heading} />
              <Text accessibilityLiveRegion="polite" style={styles.notice}>
                {status}
              </Text>
            </View>
          )}
          {!!error && (
            <Text accessibilityRole="alert" style={styles.notice}>
              {error}
            </Text>
          )}
        </ScrollView>
        <View style={styles.footer}>
          {mode === 'search' && (
            <LocationAction
              label={selectedPlace ? `${selectedPlace.name} 근처에서 찾아볼게요` : '추천 위치를 선택해 주세요'}
              disabled={!selectedPlace || !!status}
              onPress={() => {
                if (selectedPlace) selectResult(selectedPlace.restaurantId);
              }}
            />
          )}
          {mode === 'coordinates' && <LocationAction label="이 좌표 사용" onPress={useCoordinates} />}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  frame: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
  scroll: { flex: 1 },
  content: { paddingTop: 20, paddingBottom: 20, paddingHorizontal: 24, gap: 16 },
  back: { width: 48, height: 48, justifyContent: 'center', alignItems: 'flex-start' },
  backIcon: { width: 24, height: 24 },
  title: { color: colors.heading, fontSize: 24, fontWeight: '700', lineHeight: 32 },
  description: { color: colors.secondary, fontSize: 15, lineHeight: 22 },
  searchField: {
    minHeight: 56,
    alignItems: 'center',
    flexDirection: 'row',
    borderRadius: 32,
    backgroundColor: colors.search,
    paddingStart: 16,
    paddingEnd: 5,
  },
  searchInput: { flex: 1, minWidth: 0, minHeight: 48, color: colors.text, fontSize: 16, paddingVertical: 8 },
  searchButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.heading,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchIcon: { width: 22, height: 22 },
  coordinateInput: {
    minHeight: 48,
    color: colors.text,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 24,
    paddingHorizontal: 16,
    fontSize: 16,
  },
  placeCard: {
    padding: 16,
    gap: 4,
    borderWidth: 1,
    borderRadius: 16,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  selectedCard: { borderColor: colors.heading, backgroundColor: colors.search },
  placeName: { color: colors.text, fontSize: 17, fontWeight: '700' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  notice: { flexShrink: 1, fontSize: 15, lineHeight: 22, color: colors.heading },
  footer: {
    paddingTop: 16,
    paddingHorizontal: 24,
    gap: 6,
    paddingBottom: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  action: {
    minHeight: 48,
    justifyContent: 'center',
    borderRadius: 32,
    backgroundColor: colors.orange,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  actionText: { color: '#441805', textAlign: 'center', fontSize: 15, fontWeight: '700', lineHeight: 22 },
  dimmed: { opacity: 0.55 },
});

const confirmStyles = StyleSheet.create({
  semiBold: { fontFamily: 'Pretendard-SemiBold', fontWeight: 'normal' },
  bold: { fontFamily: 'Pretendard-Bold', fontWeight: 'normal' },
  header: { paddingTop: 40, paddingBottom: 24, paddingHorizontal: 24 },
  headerActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 },
  back: { width: 24, height: 24 },
  title: { fontSize: 30, lineHeight: 39, fontWeight: '600', letterSpacing: -0.75, color: '#FF9639', includeFontPadding: false },
  highlight: { fontWeight: '700', color: '#F86516' },
  subtitle: { marginTop: 16, fontSize: 15, lineHeight: 22.5, fontWeight: '600', color: '#FF8223', includeFontPadding: false },
  content: { paddingHorizontal: 24, paddingBottom: 24, gap: 12 },
  developerAction: { alignSelf: 'flex-start', minHeight: 40, justifyContent: 'center' },
  footer: { paddingTop: 32, paddingBottom: 24, paddingHorizontal: 24, gap: 12 },
  primary: {
    minHeight: 40,
    borderRadius: 999,
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: '#FF9639',
  },
  primaryText: { color: '#FFFFFF', fontSize: 14, lineHeight: 20, fontWeight: '700', textAlign: 'center', includeFontPadding: false },
  secondary: { minHeight: 37, justifyContent: 'center', paddingVertical: 8 },
  secondaryText: { color: '#FF8000', fontSize: 14, lineHeight: 21, fontWeight: '600', textAlign: 'center', includeFontPadding: false },
});
