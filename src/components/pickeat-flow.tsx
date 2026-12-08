import { useRef, useState } from 'react';
import { Button, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  ApiError, companions, createPickeatApi, foodCategories,
  type Companion, type FoodCategory, type Recommendation, type Restaurant,
} from '@/api/pickeat';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useTheme } from '@/hooks/use-theme';

const allCategories = Object.keys(foodCategories) as FoodCategory[];
const companionOptions = Object.keys(companions) as Companion[];
const coordinate = /^-?(?:\d+(?:\.\d+)?|\.\d+)$/;

function Options<T extends string>({ values, labels, selected, onSelect, disabled }: {
  values: T[];
  labels: Record<T, string>;
  selected: T;
  onSelect: (value: T) => void;
  disabled: boolean;
}) {
  return (
    <View style={styles.options}>
      {values.map((value) => (
        <Button key={value} title={value === selected ? `✓ ${labels[value]}` : labels[value]}
          onPress={() => onSelect(value)} disabled={disabled || value === selected} />
      ))}
    </View>
  );
}

export default function PickeatFlow() {
  const [api] = useState(() => createPickeatApi());
  const [signedIn, setSignedIn] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [category, setCategory] = useState<FoodCategory | 'ANY'>('ANY');
  const [companionType, setCompanion] = useState<Companion>('SOLO');
  const [result, setResult] = useState<Recommendation>();
  const [saved, setSaved] = useState<{ restaurant: Restaurant; id: number }>();
  const [conflict, setConflict] = useState(false);
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState('');
  const locked = useRef(false);
  const theme = useTheme();
  const inputStyle = [styles.input, { color: theme.text, borderColor: theme.textSecondary }];

  async function run(label: string, action: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(label);
    setError('');
    try {
      await action();
    } catch (failure) {
      if (failure instanceof ApiError) {
        if (failure.status === 401 && signedIn) {
          setSignedIn(false);
          setResult(undefined);
          setError('로그인이 만료되었습니다. 다시 로그인해 주세요.');
        } else if (failure.status === 401) {
          setError('이메일과 비밀번호를 확인하고 다시 시도해 주세요.');
        } else if (failure.code === 'PICK_003') {
          setConflict(true);
          setError('이 추천 세션에는 이미 Pick이 기록되어 있습니다.');
        } else {
          setError(failure.message);
        }
      } else {
        setError('요청에 실패했습니다. 다시 시도해 주세요.');
      }
    } finally {
      locked.current = false;
      setBusy(undefined);
    }
  }

  function login() {
    void run('로그인 중…', async () => {
      if (!email.trim() || !password) throw new ApiError('이메일과 비밀번호를 입력해 주세요.');
      await api.login(email, password);
      setPassword('');
      setSignedIn(true);
    });
  }

  function recommend() {
    void run('추천 중…', async () => {
      const lat = latitude.trim();
      const lon = longitude.trim();
      if (!coordinate.test(lat) || !coordinate.test(lon) ||
          Math.abs(Number(lat)) > 90 || Math.abs(Number(lon)) > 180) {
        throw new ApiError('위도는 -90~90, 경도는 -180~180 사이의 숫자를 입력해 주세요.');
      }
      setResult(await api.recommend({
        latitude: Number(lat),
        longitude: Number(lon),
        foodCategories: category === 'ANY' ? allCategories : [category],
        companionType,
      }));
      setConflict(false);
    });
  }

  function save(restaurant: Restaurant) {
    if (!result || saved || conflict) return;
    void run('Pick 저장 중…', async () => {
      const id = await api.savePick(result.sessionId, restaurant.restaurantId);
      setSaved({ restaurant, id });
    });
  }

  function editConditions() {
    setResult(undefined);
    setSaved(undefined);
    setConflict(false);
    setError('');
  }

  return (
    <ThemedView style={styles.screen}>
      <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <ThemedText type="title">Pickeat</ThemedText>
          {!signedIn ? (
            <>
              <ThemedText type="subtitle">로그인</ThemedText>
              <ThemedText>이메일</ThemedText>
              <TextInput style={inputStyle} accessibilityLabel="이메일" value={email}
                onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address"
                autoComplete="email" editable={!busy} />
              <ThemedText>비밀번호</ThemedText>
              <TextInput style={inputStyle} accessibilityLabel="비밀번호" value={password}
                onChangeText={setPassword} secureTextEntry autoComplete="current-password"
                editable={!busy} />
              <Button title="로그인" onPress={login} disabled={!!busy} />
            </>
          ) : saved ? (
            <>
              <ThemedText type="subtitle">Pick 저장 완료</ThemedText>
              <ThemedText>{saved.restaurant.name} · Pick #{saved.id}</ThemedText>
              <Button title="새 추천 받기" onPress={editConditions} />
            </>
          ) : result ? (
            <>
              <ThemedText type="subtitle">추천 결과</ThemedText>
              {result.items.length === 0 && <ThemedText>조건에 맞는 식당이 없습니다.</ThemedText>}
              {result.items.map((restaurant) => (
                <ThemedView key={restaurant.restaurantId} type="backgroundElement" style={styles.card}>
                  <ThemedText type="subtitle">{restaurant.name}</ThemedText>
                  <ThemedText>{Math.round(restaurant.distanceMeters)} m</ThemedText>
                  <Button title="Pick 저장" accessibilityLabel={`${restaurant.name} Pick 저장`}
                    onPress={() => save(restaurant)} disabled={!!busy || conflict} />
                </ThemedView>
              ))}
              {result.items.length === 0 &&
                <Button title="다시 추천받기" onPress={recommend} disabled={!!busy} />}
              <Button title="위치·조건 바꾸기" onPress={editConditions} disabled={!!busy} />
            </>
          ) : (
            <>
              <ThemedText type="subtitle">위치·조건 입력</ThemedText>
              <ThemedText>위도</ThemedText>
              <TextInput style={inputStyle} accessibilityLabel="위도" value={latitude}
                onChangeText={setLatitude} keyboardType="numbers-and-punctuation"
                placeholder="예: 37.5764" placeholderTextColor={theme.textSecondary} editable={!busy} />
              <ThemedText>경도</ThemedText>
              <TextInput style={inputStyle} accessibilityLabel="경도" value={longitude}
                onChangeText={setLongitude} keyboardType="numbers-and-punctuation"
                placeholder="예: 127.0015" placeholderTextColor={theme.textSecondary} editable={!busy} />
              <ThemedText>음식 종류</ThemedText>
              <Options values={['ANY', ...allCategories]} labels={{ ANY: '전체', ...foodCategories }}
                selected={category} onSelect={setCategory} disabled={!!busy} />
              <ThemedText>동행</ThemedText>
              <Options values={companionOptions} labels={companions} selected={companionType}
                onSelect={setCompanion} disabled={!!busy} />
              <Button title="추천받기" onPress={recommend} disabled={!!busy} />
            </>
          )}
          {!!busy && <ThemedText accessibilityLiveRegion="polite">{busy}</ThemedText>}
          {!!error && <ThemedText accessibilityRole="alert">{error}</ThemedText>}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', padding: 20, paddingBottom: 100, gap: 12 },
  input: { borderWidth: 1, borderRadius: 8, minHeight: 48, paddingHorizontal: 12, fontSize: 16 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { padding: 12, borderRadius: 12, gap: 8 },
});
