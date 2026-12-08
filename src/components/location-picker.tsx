import * as Location from 'expo-location';
import { useRef, useState } from 'react';
import { Button, StyleSheet, TextInput } from 'react-native';

import { ApiError, isCoordinates, type createPickeatApi, type SelectedLocation } from '@/api/pickeat';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useTheme } from '@/hooks/use-theme';

type LocationApi = Pick<ReturnType<typeof createPickeatApi>, 'searchPlaces' | 'getPlaceLocation'>;
type SearchResults = Awaited<ReturnType<LocationApi['searchPlaces']>>;
const coordinate = /^-?(?:\d+(?:\.\d+)?|\.\d+)$/;
const accent = '#A9410E';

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
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const operation = useRef(0);
  const pending = useRef(false);
  const theme = useTheme();
  const inputStyle = [styles.input, { color: theme.text, borderColor: theme.textSecondary }];

  function switchMode(next: typeof mode) {
    operation.current++;
    pending.current = false;
    setMode(next);
    setStatus('');
    setError('');
  }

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
      setResults(undefined);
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
    onSelect({ ...coords, name: '직접 입력한 위치' });
  }

  return (
    <>
      {mode !== 'choose' && <Button title="뒤로" onPress={() => switchMode('choose')} color={accent} />}
      {mode === 'choose' && (
        <>
          <ThemedText type="subtitle">{current ? '지금 이 위치가 맞나요?' : '추천 위치를 정해 주세요'}</ThemedText>
          <ThemedText>빠른 맛집 추천을 위해 위치를 확인해요.</ThemedText>
          {current ? (
            <>
              <ThemedText>위도 {current.latitude.toFixed(4)} · 경도 {current.longitude.toFixed(4)}</ThemedText>
              <Button title="네, 현재 위치를 사용할게요" color={accent} onPress={() => onSelect(current)} />
            </>
          ) : (
            <Button title="현재 위치 사용" color={accent} onPress={locate} disabled={!!status} />
          )}
          <Button title="장소·주소 검색" onPress={() => switchMode('search')} />
          {__DEV__ && <Button title="좌표 직접 입력 (개발용)" onPress={() => switchMode('coordinates')} />}
        </>
      )}
      {mode === 'search' && (
        <>
          <ThemedText type="subtitle">어디에서 찾고 싶으세요?</ThemedText>
          <ThemedText>Pickeat 탐색에 등록된 식당 이름·주소·지역을 검색할 수 있어요.</ThemedText>
          <TextInput style={inputStyle} accessibilityLabel="장소 또는 주소" value={query}
            onChangeText={(value) => { setQuery(value); setResults(undefined); setError(''); }}
            onSubmitEditing={search} returnKeyType="search" placeholder="식당 이름, 주소 또는 지역"
            placeholderTextColor={theme.textSecondary} editable={!status} maxLength={100} />
          <Button title="검색" color={accent} onPress={search} disabled={!!status || !query.trim()} />
          {results?.length === 0 && <ThemedText accessibilityLiveRegion="polite">
            검색 결과가 없습니다. 다른 식당 이름이나 지역으로 다시 검색해 주세요.
          </ThemedText>}
          {results?.map((place) => (
            <ThemedView key={place.restaurantId} type="backgroundElement" style={styles.card}>
              <ThemedText type="smallBold">{place.name}</ThemedText>
              {!!place.address && <ThemedText>{place.address}</ThemedText>}
              <Button title="이 위치에서 추천받기" accessibilityLabel={`${place.name} 위치 선택`}
                onPress={() => selectResult(place.restaurantId)} disabled={!!status} />
            </ThemedView>
          ))}
        </>
      )}
      {mode === 'coordinates' && (
        <>
          <ThemedText type="subtitle">좌표 직접 입력</ThemedText>
          <TextInput style={inputStyle} accessibilityLabel="위도" value={latitude} onChangeText={setLatitude}
            placeholder="위도 (예: 37.5764)" placeholderTextColor={theme.textSecondary} />
          <TextInput style={inputStyle} accessibilityLabel="경도" value={longitude} onChangeText={setLongitude}
            placeholder="경도 (예: 127.0015)" placeholderTextColor={theme.textSecondary} />
          <Button title="이 좌표 사용" color={accent} onPress={useCoordinates} />
        </>
      )}
      {!!status && <ThemedText accessibilityLiveRegion="polite">{status}</ThemedText>}
      {!!error && <ThemedText accessibilityRole="alert">{error}</ThemedText>}
    </>
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: 1, borderRadius: 24, paddingHorizontal: 16, minHeight: 48, fontSize: 16 },
  card: { padding: 12, borderRadius: 12, gap: 8 },
});
