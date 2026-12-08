import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator, BackHandler, Keyboard, KeyboardAvoidingView, Platform,
  Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, isCoordinates, type createPickeatApi, type SelectedLocation } from '@/api/pickeat';
import { BottomTabInset } from '@/constants/theme';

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

function LocationAction({ label, onPress, disabled, secondary }: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
      onPress={onPress} style={({ pressed }) => [
        styles.action, secondary && styles.secondaryAction, (pressed || disabled) && styles.dimmed,
      ]}>
      <Text style={[styles.actionText, secondary && styles.secondaryActionText]}>{label}</Text>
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

export function LocationPicker({ api, onSelect, onSessionExpired }: {
  api: LocationApi;
  onSelect: (location: SelectedLocation) => void;
  onSessionExpired: () => void;
}) {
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

  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'android' || mode === 'choose') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      switchMode('choose');
      return true;
    });
    return () => subscription.remove();
  }, [mode, switchMode]));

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

  function locate() {
    void run('현재 위치 확인 중…', async (isActive) => {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!isActive()) return;
      if (!permission.granted) {
        setError('위치 권한이 거절되었습니다. 장소·주소 검색으로 위치를 정할 수 있어요.');
        return;
      }
      const coords = await getCurrentCoordinates();
      if (!isCoordinates(coords)) throw new Error('Invalid coordinates');
      if (isActive()) setCurrent({ ...coords, name: '현재 위치' });
    }, '현재 위치를 확인할 수 없습니다. 위치 서비스를 확인하거나 장소·주소를 검색해 주세요.');
  }

  function search() {
    if (!query.trim()) return;
    void run('장소 검색 중…', async (isActive) => {
      Keyboard.dismiss();
      setResults(undefined);
      setSelectedPlace(undefined);
      const matches = await api.searchPlaces(query);
      if (isActive()) setResults(matches);
    }, '검색에 실패했습니다. 다시 검색해 주세요.');
  }

  function selectResult(restaurantId: number) {
    void run('장소 위치 확인 중…', async (isActive) => {
      const place = await api.getPlaceLocation(restaurantId);
      if (isActive()) onSelect(place);
    }, '장소 위치를 확인하지 못했습니다. 다시 선택해 주세요.');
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

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.frame} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView key={mode} style={styles.scroll} contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
          contentInsetAdjustmentBehavior="never">
          {mode !== 'choose' && (
            <Pressable accessibilityRole="button" accessibilityLabel="뒤로가기"
              onPress={() => switchMode('choose')}
              style={({ pressed }) => [styles.back, pressed && styles.dimmed]}>
              <Image source={backIcon} style={styles.backIcon} contentFit="contain" accessible={false} />
            </Pressable>
          )}
          {mode === 'choose' && (
            <>
              <Text accessibilityRole="header" style={styles.confirmTitle}>
                지금 <Text style={styles.titleAccent}>{current ? '이 위치가' : '어디에'}</Text>
                {'\n'}{current ? '맞나요?' : '계신가요?'}
              </Text>
              <Text style={styles.description}>빠른 맛집 추천을 위해 위치를 확인해요.</Text>
              {current && (
                <View style={styles.placeCard}>
                  <Text style={styles.placeName}>현재 위치</Text>
                  <Text style={styles.description}>
                    위도 {current.latitude.toFixed(4)} · 경도 {current.longitude.toFixed(4)}
                  </Text>
                </View>
              )}
            </>
          )}
          {mode === 'search' && (
            <>
              <Text accessibilityRole="header" style={styles.title}>어디에서 찾고 싶으세요?</Text>
              <View style={styles.searchField}>
                <TextInput style={styles.searchInput} accessibilityLabel="장소 또는 주소" value={query}
                  onChangeText={(value) => {
                    setQuery(value);
                    setResults(undefined);
                    setSelectedPlace(undefined);
                    setError('');
                  }}
                  onSubmitEditing={search} returnKeyType="search" submitBehavior="blurAndSubmit"
                  placeholder="식당 이름, 주소 또는 지역" placeholderTextColor={colors.secondary}
                  editable={!status} autoCapitalize="none" autoCorrect={false} maxLength={100} />
                <Pressable accessibilityRole="button" accessibilityLabel="검색"
                  accessibilityState={{ disabled: !canSearch }} disabled={!canSearch} onPress={search}
                  style={({ pressed }) => [styles.searchButton, (pressed || !canSearch) && styles.dimmed]}>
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
                  <Pressable key={place.restaurantId} accessibilityRole="radio"
                    accessibilityLabel={[place.name, place.address].filter(Boolean).join(', ')}
                    aria-checked={selected} accessibilityState={{ disabled: !!status }} disabled={!!status}
                    onPress={() => {
                      Keyboard.dismiss();
                      setSelectedPlace(place);
                      setError('');
                    }}
                    style={({ pressed }) => [
                      styles.placeCard, selected && styles.selectedCard, pressed && styles.dimmed,
                    ]}>
                    <Text style={styles.placeName}>{place.name}{selected ? ' ✓' : ''}</Text>
                    {!!place.address && <Text style={styles.description}>{place.address}</Text>}
                  </Pressable>
                );
              })}
            </>
          )}
          {mode === 'coordinates' && (
            <>
              <Text accessibilityRole="header" style={styles.title}>좌표 직접 입력</Text>
              <TextInput style={styles.coordinateInput} accessibilityLabel="위도" value={latitude}
                onChangeText={setLatitude} placeholder="위도 (예: 37.5764)" placeholderTextColor={colors.secondary} />
              <TextInput style={styles.coordinateInput} accessibilityLabel="경도" value={longitude}
                onChangeText={setLongitude} placeholder="경도 (예: 127.0015)" placeholderTextColor={colors.secondary}
                onSubmitEditing={useCoordinates} returnKeyType="done" />
            </>
          )}
          {!!status && (
            <View style={styles.status}>
              <ActivityIndicator color={colors.heading} />
              <Text accessibilityLiveRegion="polite" style={styles.notice}>{status}</Text>
            </View>
          )}
          {!!error && <Text accessibilityRole="alert" style={styles.notice}>{error}</Text>}
        </ScrollView>
        <View style={styles.footer}>
          {mode === 'choose' && (
            <>
              <LocationAction label={current ? '네, 맞아요' : '현재 위치 사용'} disabled={!!status}
                onPress={current ? () => onSelect(current) : locate} />
              <LocationAction label={current ? '아니요, 다른 위치로 설정하기' : '장소·주소 검색'}
                onPress={() => switchMode('search')} secondary />
              {__DEV__ && <LocationAction label="좌표 직접 입력 (개발용)"
                onPress={() => switchMode('coordinates')} secondary />}
            </>
          )}
          {mode === 'search' && (
            <LocationAction label={selectedPlace ? `${selectedPlace.name} 근처에서 찾아볼게요` : '추천 위치를 선택해 주세요'}
              disabled={!selectedPlace || !!status}
              onPress={() => { if (selectedPlace) selectResult(selectedPlace.restaurantId); }} />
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
  content: { paddingTop: Platform.OS === 'web' ? 72 : 20, paddingBottom: 20, paddingHorizontal: 24, gap: 16 },
  back: { width: 48, height: 48, justifyContent: 'center', alignItems: 'flex-start' },
  backIcon: { width: 24, height: 24 },
  title: { color: colors.heading, fontSize: 24, fontWeight: '700', lineHeight: 32 },
  confirmTitle: { color: colors.heading, fontSize: 30, fontWeight: '600', lineHeight: 39 },
  titleAccent: { color: '#983307', fontWeight: '800' },
  description: { color: colors.secondary, fontSize: 15, lineHeight: 22 },
  searchField: {
    minHeight: 56, alignItems: 'center', flexDirection: 'row',
    borderRadius: 32, backgroundColor: colors.search, paddingStart: 16, paddingEnd: 5,
  },
  searchInput: { flex: 1, minWidth: 0, minHeight: 48, color: colors.text, fontSize: 16, paddingVertical: 8 },
  searchButton: {
    width: 46, height: 46, borderRadius: 23, backgroundColor: colors.heading,
    alignItems: 'center', justifyContent: 'center',
  },
  searchIcon: { width: 22, height: 22 },
  coordinateInput: {
    minHeight: 48, color: colors.text, borderColor: colors.border, borderWidth: 1,
    borderRadius: 24, paddingHorizontal: 16, fontSize: 16,
  },
  placeCard: {
    padding: 16, gap: 4, borderWidth: 1, borderRadius: 16,
    borderColor: colors.border, backgroundColor: colors.surface,
  },
  selectedCard: { borderColor: colors.heading, backgroundColor: colors.search },
  placeName: { color: colors.text, fontSize: 17, fontWeight: '700' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  notice: { flexShrink: 1, fontSize: 15, lineHeight: 22, color: colors.heading },
  footer: {
    paddingTop: 16, paddingHorizontal: 24, gap: 6,
    paddingBottom: 16 + (Platform.OS === 'ios' ? BottomTabInset : 0),
    borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border,
  },
  action: {
    minHeight: 48, justifyContent: 'center', borderRadius: 32,
    backgroundColor: colors.orange, paddingHorizontal: 16, paddingVertical: 10,
  },
  actionText: { color: '#441805', textAlign: 'center', fontSize: 15, fontWeight: '700', lineHeight: 22 },
  secondaryAction: { backgroundColor: 'transparent', minHeight: 44 },
  secondaryActionText: { color: colors.heading },
  dimmed: { opacity: 0.55 },
});
