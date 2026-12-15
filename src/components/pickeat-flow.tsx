import { useEffect, useRef, useState } from 'react';

import { ApiError, createPickeatApi, type SelectedLocation } from '@/api/pickeat';
import { sessionStore } from '@/api/session-store';
import { LoginScreen } from '@/components/login-screen';
import { LocationPicker } from '@/components/location-picker';
import { RecommendationFlow } from '@/components/recommendation-flow';

type SessionState = 'checking' | 'offline' | 'signedIn' | 'signedOut';
const expiredMessage = '로그인이 만료되었어요. 다시 로그인해주세요.';

export default function PickeatFlow() {
  const [api] = useState(() => createPickeatApi(undefined, undefined, sessionStore));
  const [session, setSession] = useState<SessionState>('checking');
  const [location, setLocation] = useState<SelectedLocation>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const locked = useRef(false);
  const initialRestore = useRef<ReturnType<typeof api.restoreSession> | null>(null);

  function applyRestore(result: 'restored' | 'missing' | 'expired') {
    setSession(result === 'restored' ? 'signedIn' : 'signedOut');
    setError(result === 'expired' ? expiredMessage : '');
  }

  useEffect(() => {
    let active = true;
    initialRestore.current ??= api.restoreSession();
    void initialRestore.current.then((result) => {
      if (active) applyRestore(result);
    }).catch(() => {
      if (active) setSession('offline');
    });
    return () => { active = false; };
  }, [api]);

  async function retryRestore() {
    if (locked.current) return;
    locked.current = true;
    setSession('checking');
    try {
      applyRestore(await api.restoreSession());
    } catch {
      setSession('offline');
    } finally {
      locked.current = false;
    }
  }

  function expireSession() {
    setSession('signedOut');
    setLocation(undefined);
    setError(expiredMessage);
  }

  async function login(email: string, password: string) {
    if (locked.current) return;
    if (!email.trim() || !password) {
      setError('이메일과 비밀번호를 입력해주세요.');
      return;
    }
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      await api.login(email, password);
      setSession('signedIn');
    } catch (failure) {
      if (failure instanceof ApiError && [400, 401, 403].includes(failure.status ?? 0)) {
        setError('이메일과 비밀번호를 확인해주세요.');
      } else if (failure instanceof ApiError && failure.code === 'INVALID_TOKENS') {
        setError('로그인 응답을 확인할 수 없어요. 다시 시도해주세요.');
      } else if (failure instanceof ApiError && (failure.code === 'TIMEOUT' || failure.code === 'SESSION_STORAGE')) {
        setError(failure.message);
      } else {
        setError('로그인하지 못했어요. 잠시 후 다시 시도해주세요.');
      }
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  async function logout() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      await api.logout();
      setLocation(undefined);
      setSession('signedOut');
    } catch {
      setError('저장된 로그인 정보를 지우지 못했어요. 다시 시도해주세요.');
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  if (session === 'signedIn') {
    return location
      ? <RecommendationFlow api={api} location={location} onChangeLocation={() => setLocation(undefined)}
          onSessionExpired={expireSession} />
      : <LocationPicker api={api} onSelect={setLocation} onBack={logout}
          logoutBusy={busy} logoutError={error} onSessionExpired={expireSession} />;
  }

  return <LoginScreen phase={session} error={error} busy={busy} onLogin={login}
    onRetry={retryRestore} onDiscard={logout} />;
}
