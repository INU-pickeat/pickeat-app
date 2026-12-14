import { useFonts } from 'expo-font';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator, Keyboard, KeyboardAvoidingView, Linking, Platform,
  Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const webOrigin = 'https://www.pickeat.kr';
const logo = require('@/assets/images/auth/pickeat-logo.svg');
const providers = [
  { name: '구글', asset: require('@/assets/images/auth/google.svg') },
  { name: '애플', asset: require('@/assets/images/auth/apple.svg') },
];
const fonts = {
  'Pretendard-SemiBold': require('@/assets/fonts/pretendard/Pretendard-SemiBold.otf'),
  'Pretendard-Bold': require('@/assets/fonts/pretendard/Pretendard-Bold.otf'),
};
const accent = '#F86516';
const orange = '#FF9639';
const label = '#A5410B';

export function LoginScreen({ phase, error, busy, onLogin, onRetry, onDiscard }: {
  phase: 'checking' | 'offline' | 'signedOut';
  error: string;
  busy: boolean;
  onLogin: (email: string, password: string) => void;
  onRetry: () => void;
  onDiscard: () => void;
}) {
  useFonts(fonts);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [notice, setNotice] = useState('');
  const passwordField = useRef<ComponentRef<typeof TextInput>>(null);

  function submit() {
    Keyboard.dismiss();
    setNotice('');
    onLogin(email, password);
  }

  async function openWeb(path: '/signup' | '/reset-password') {
    const url = webOrigin + path;
    setNotice('');
    try {
      await Linking.openURL(url);
    } catch {
      setNotice(`페이지를 열지 못했어요. 브라우저에서 ${url}을 열어주세요.`);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView style={styles.screen} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
          <Image source={logo} style={styles.logo} contentFit="contain" accessibilityLabel="Pickeat 로고" />
          {phase === 'checking' ? (
            <View style={styles.status}>
              <ActivityIndicator color={accent} />
              <Text style={styles.secondary} accessibilityLiveRegion="polite">로그인 상태를 확인하고 있어요.</Text>
            </View>
          ) : phase === 'offline' ? (
            <View style={styles.status}>
              <Text style={styles.error} accessibilityRole="alert">로그인 상태를 확인하지 못했어요. 연결을 확인하고 다시 시도해주세요.</Text>
              {!!error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
              <Pressable accessibilityRole="button" disabled={busy} onPress={onRetry} style={styles.primary}>
                <Text style={styles.primaryText}>다시 시도</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={busy} onPress={onDiscard}>
                <Text style={styles.link}>{busy ? '정리 중…' : '다른 계정으로 로그인'}</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Text style={styles.heading} accessibilityRole="header">로그인</Text>
              <View style={styles.form}>
                <View style={styles.field}>
                  <Text style={styles.label}>이메일</Text>
                  <TextInput accessibilityLabel="이메일" autoComplete="username" keyboardType="email-address"
                    autoCapitalize="none" autoCorrect={false} value={email} onChangeText={setEmail}
                    editable={!busy} placeholder="이메일을 입력해주세요." placeholderTextColor="#A86940"
                    returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => passwordField.current?.focus()}
                    style={styles.input} />
                </View>
                <View style={styles.field}>
                  <Text style={styles.label}>비밀번호</Text>
                  <TextInput ref={passwordField} accessibilityLabel="비밀번호" autoComplete="current-password"
                    secureTextEntry value={password} onChangeText={setPassword} editable={!busy}
                    placeholder="비밀번호를 입력해주세요." placeholderTextColor="#A86940"
                    returnKeyType="go" onSubmitEditing={submit} style={styles.input} />
                  <Pressable accessibilityRole="link" disabled={busy} onPress={() => { void openWeb('/reset-password'); }}
                    style={styles.reset}>
                    <Text style={styles.link}>비밀번호 찾기</Text>
                  </Pressable>
                </View>
              </View>
              <View style={styles.submit}>
                {!!error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
                <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy, busy }}
                  disabled={busy} onPress={submit} style={[styles.primary, busy && styles.disabled]}>
                  <Text style={styles.primaryText}>{busy ? '로그인 중…' : '로그인'}</Text>
                </Pressable>
              </View>
              <View style={styles.divider}>
                <View style={styles.line} /><Text style={styles.secondary}>또는</Text><View style={styles.line} />
              </View>
              <View style={styles.social}>
                {providers.map(({ name, asset }) => (
                  <Pressable key={name} accessibilityRole="button" accessibilityLabel={`${name} 로그인`}
                    disabled={busy} onPress={() => setNotice('추가 예정입니다.')} style={styles.socialButton}>
                    <Image source={asset} style={styles.socialIcon} contentFit="contain" accessible={false} />
                  </Pressable>
                ))}
              </View>
              <View style={styles.signup}>
                <Text style={styles.secondary}>계정이 없으신가요?</Text>
                <Pressable accessibilityRole="link" disabled={busy} onPress={() => { void openWeb('/signup'); }}>
                  <Text style={styles.link}>회원가입</Text>
                </Pressable>
              </View>
              {!!notice && <Text style={styles.secondary} accessibilityLiveRegion="polite">{notice}</Text>}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const semi = { fontFamily: 'Pretendard-SemiBold' };
const bold = { fontFamily: 'Pretendard-Bold' };
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFDF8' },
  page: { flexGrow: 1, justifyContent: 'center', width: '100%', maxWidth: 480,
    alignSelf: 'center', paddingHorizontal: 24, paddingVertical: 40 },
  logo: { width: 144, height: 38, alignSelf: 'center', marginBottom: 12 },
  heading: { ...bold, fontSize: 24, lineHeight: 32, textAlign: 'center', color: accent, marginBottom: 40 },
  form: { gap: 20 },
  field: { gap: 8 },
  label: { ...semi, color: label, marginStart: 16, fontSize: 14 },
  input: { ...semi, minHeight: 44, borderWidth: 1.5, borderColor: '#FF8223', borderRadius: 999,
    paddingHorizontal: 20, color: '#512E1A', fontSize: 14 },
  reset: { minHeight: 36, alignSelf: 'flex-end', paddingHorizontal: 16, justifyContent: 'center' },
  link: { ...bold, color: label, fontSize: 14, lineHeight: 22 },
  submit: { marginTop: 24, gap: 12 },
  primary: { minHeight: 44, justifyContent: 'center', borderRadius: 999, paddingHorizontal: 16, backgroundColor: orange },
  primaryText: { ...bold, textAlign: 'center', color: '#481A05', fontSize: 14 },
  disabled: { opacity: 0.5 },
  error: { ...semi, textAlign: 'center', color: '#B32036', fontSize: 13, lineHeight: 20 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 32 },
  line: { height: 1, flex: 1, backgroundColor: orange },
  social: { flexDirection: 'row', justifyContent: 'center', gap: 20 },
  socialButton: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#FCEBDC',
    alignItems: 'center', justifyContent: 'center' },
  socialIcon: { width: 20, height: 24 },
  signup: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 24 },
  secondary: { ...semi, color: label, textAlign: 'center', fontSize: 14, lineHeight: 22 },
  status: { alignItems: 'stretch', gap: 16 },
});
