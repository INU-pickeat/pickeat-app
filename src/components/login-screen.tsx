import { useFonts } from 'expo-font';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const webOrigin = 'https://www.pickeat.kr';
const providers = [
  { name: '구글', asset: require('@/assets/images/auth/google.svg') },
  { name: '애플', asset: require('@/assets/images/auth/apple.svg') },
];
const fonts = {
  'Pretendard-Regular': require('@/assets/fonts/pretendard/Pretendard-Regular.otf'),
  'Pretendard-Medium': require('@/assets/fonts/pretendard/Pretendard-Medium.otf'),
  'Pretendard-SemiBold': require('@/assets/fonts/pretendard/Pretendard-SemiBold.otf'),
  'Pretendard-Bold': require('@/assets/fonts/pretendard/Pretendard-Bold.otf'),
};
const accent = '#F86516';
const orange = '#FF9639';
const label = '#FF8223';

/** 로그인과 세션 확인 화면 */
export function LoginScreen({
  phase,
  error,
  busy,
  onLogin,
  onRetry,
  onDiscard,
}: {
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
          {phase === 'checking' ? (
            <View style={styles.status}>
              <ActivityIndicator color={accent} />
              <Text style={styles.secondary} accessibilityLiveRegion="polite">
                로그인 상태를 확인하고 있어요.
              </Text>
            </View>
          ) : phase === 'offline' ? (
            <View style={styles.status}>
              <Text style={styles.error} accessibilityRole="alert">
                로그인 상태를 확인하지 못했어요. 연결을 확인하고 다시 시도해주세요.
              </Text>
              {!!error && (
                <Text style={styles.error} accessibilityRole="alert">
                  {error}
                </Text>
              )}
              <Pressable accessibilityRole="button" disabled={busy} onPress={onRetry} style={styles.primary}>
                <Text style={styles.primaryText}>다시 시도</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={busy} onPress={onDiscard}>
                <Text style={styles.link}>{busy ? '정리 중…' : '다른 계정으로 로그인'}</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Text style={styles.heading} accessibilityRole="header">
                로그인
              </Text>
              <View style={styles.form}>
                <View style={styles.field}>
                  <Text style={styles.label}>이메일</Text>
                  <TextInput
                    accessibilityLabel="이메일"
                    autoComplete="username"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    value={email}
                    onChangeText={setEmail}
                    editable={!busy}
                    placeholder="이메일을 입력해주세요."
                    placeholderTextColor="#FFBE85"
                    returnKeyType="next"
                    submitBehavior="submit"
                    onSubmitEditing={() => passwordField.current?.focus()}
                    style={styles.input}
                  />
                </View>
                <View style={styles.field}>
                  <Text style={styles.label}>비밀번호</Text>
                  <TextInput
                    ref={passwordField}
                    accessibilityLabel="비밀번호"
                    autoComplete="current-password"
                    secureTextEntry
                    value={password}
                    onChangeText={setPassword}
                    editable={!busy}
                    placeholder="비밀번호를 입력해주세요."
                    placeholderTextColor="#FFBE85"
                    returnKeyType="go"
                    onSubmitEditing={submit}
                    style={styles.input}
                  />
                  <Pressable
                    accessibilityRole="link"
                    disabled={busy}
                    onPress={() => {
                      void openWeb('/reset-password');
                    }}
                    hitSlop={8}
                    style={styles.reset}
                  >
                    <Text style={styles.resetText}>비밀번호 찾기</Text>
                  </Pressable>
                </View>
              </View>
              <View style={styles.submit}>
                {!!error && (
                  <Text style={styles.error} accessibilityRole="alert">
                    {error}
                  </Text>
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: busy, busy }}
                  disabled={busy}
                  onPress={submit}
                  style={[styles.primary, busy && styles.disabled]}
                >
                  <Text style={styles.primaryText}>{busy ? '로그인 중…' : '로그인'}</Text>
                </Pressable>
              </View>
              <View style={styles.divider}>
                <View style={styles.line} />
                <Text style={styles.dividerText}>또는</Text>
                <View style={styles.line} />
              </View>
              <View style={styles.social}>
                {providers.map(({ name, asset }) => (
                  <Pressable
                    key={name}
                    accessibilityRole="button"
                    accessibilityLabel={`${name} 로그인`}
                    disabled={busy}
                    onPress={() => setNotice('추가 예정입니다.')}
                    style={styles.socialButton}
                  >
                    <Image
                      source={asset}
                      style={[styles.socialIcon, name === '애플' && styles.appleIcon]}
                      contentFit="contain"
                      accessible={false}
                    />
                  </Pressable>
                ))}
              </View>
              <View style={styles.signup}>
                <Text style={styles.signupPrompt}>계정이 없으신가요?</Text>
                <Pressable
                  accessibilityRole="link"
                  disabled={busy}
                  onPress={() => {
                    void openWeb('/signup');
                  }}
                >
                  <Text style={styles.signupLink}>회원가입</Text>
                </Pressable>
              </View>
              {!!notice && (
                <Text style={styles.secondary} accessibilityLiveRegion="polite">
                  {notice}
                </Text>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const regular = { fontFamily: 'Pretendard-Regular', includeFontPadding: false };
const medium = { ...regular, fontFamily: 'Pretendard-Medium' };
const semi = { ...regular, fontFamily: 'Pretendard-SemiBold' };
const bold = { ...regular, fontFamily: 'Pretendard-Bold' };
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFDF8' },
  page: {
    flexGrow: 1,
    justifyContent: 'center',
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    paddingHorizontal: 24,
    paddingVertical: 40,
  },
  heading: { ...bold, fontSize: 24, lineHeight: 32, textAlign: 'center', color: accent, marginTop: 16, marginBottom: 48 },
  form: { gap: 20 },
  field: { gap: 8 },
  label: { ...semi, color: label, marginStart: 16, fontSize: 14, lineHeight: 20 },
  input: {
    ...regular,
    height: 40,
    borderWidth: 1.5,
    borderColor: label,
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 0,
    color: '#000000',
    fontSize: 14,
    lineHeight: 20,
  },
  reset: { alignSelf: 'flex-end', marginEnd: 16, marginTop: 4 },
  resetText: { ...regular, color: '#F87816', fontSize: 12, lineHeight: 16 },
  link: { ...bold, color: label, fontSize: 14, lineHeight: 20 },
  submit: { marginTop: 32, gap: 12 },
  primary: { minHeight: 40, justifyContent: 'center', borderRadius: 999, paddingHorizontal: 16, backgroundColor: orange },
  primaryText: { ...bold, textAlign: 'center', color: '#FFFFFF', fontSize: 14, lineHeight: 21 },
  disabled: { opacity: 0.5 },
  error: { ...regular, textAlign: 'center', color: '#777777', fontSize: 14, lineHeight: 20 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 40 },
  dividerText: { ...medium, color: orange, fontSize: 14, lineHeight: 20 },
  line: { height: 2, flex: 1, backgroundColor: orange },
  social: { flexDirection: 'row', justifyContent: 'center', gap: 20 },
  socialButton: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#FCEBDC', alignItems: 'center', justifyContent: 'center' },
  socialIcon: { width: 20, height: 20 },
  appleIcon: { height: 24, transform: [{ translateY: -1.5 }] },
  signup: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 7, marginTop: 24 },
  signupPrompt: { ...medium, color: label, fontSize: 14, lineHeight: 20 },
  signupLink: { ...bold, color: label, fontSize: 14, lineHeight: 20 },
  secondary: { ...medium, color: label, textAlign: 'center', fontSize: 14, lineHeight: 20 },
  status: { alignItems: 'stretch', gap: 16 },
});
