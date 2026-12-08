import { useRef, useState } from 'react';
import { Button, ScrollView, StyleSheet, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, createPickeatApi, type SelectedLocation } from '@/api/pickeat';
import { LocationPicker } from '@/components/location-picker';
import { RecommendationFlow } from '@/components/recommendation-flow';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useTheme } from '@/hooks/use-theme';

export default function PickeatFlow() {
  const [api] = useState(() => createPickeatApi());
  const [signedIn, setSignedIn] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [location, setLocation] = useState<SelectedLocation>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const locked = useRef(false);
  const theme = useTheme();
  const inputStyle = [styles.input, { color: theme.text, borderColor: theme.textSecondary }];

  function expireSession() {
    setSignedIn(false);
    setLocation(undefined);
    setError('로그인이 만료되었습니다. 다시 로그인해 주세요.');
  }

  async function login() {
    if (locked.current) return;
    if (!email.trim() || !password) {
      setError('이메일과 비밀번호를 입력해 주세요.');
      return;
    }
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      await api.login(email, password);
      setPassword('');
      setSignedIn(true);
    } catch (failure) {
      const message = failure instanceof ApiError
        ? (failure.status === 401 ? '이메일과 비밀번호를 확인하고 다시 시도해 주세요.' : failure.message)
        : '요청에 실패했습니다. 다시 시도해 주세요.';
      setError(message);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  if (signedIn) {
    return location
      ? <RecommendationFlow api={api} location={location} onChangeLocation={() => setLocation(undefined)}
          onSessionExpired={expireSession} />
      : <LocationPicker api={api} onSelect={setLocation} onBack={() => setSignedIn(false)}
          onSessionExpired={expireSession} />;
  }

  return (
    <ThemedView style={styles.screen}>
      <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <ThemedText type="title">Pickeat</ThemedText>
          <ThemedText type="subtitle">로그인</ThemedText>
          <ThemedText>이메일</ThemedText>
          <TextInput style={inputStyle} accessibilityLabel="이메일" value={email} onChangeText={setEmail}
            autoCapitalize="none" keyboardType="email-address" autoComplete="email" editable={!busy} />
          <ThemedText>비밀번호</ThemedText>
          <TextInput style={inputStyle} accessibilityLabel="비밀번호" value={password}
            onChangeText={setPassword} secureTextEntry autoComplete="current-password" editable={!busy} />
          <Button title="로그인" onPress={login} disabled={busy} />
          {busy && <ThemedText accessibilityLiveRegion="polite">로그인 중…</ThemedText>}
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
});
