import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, createPickeatApi, type PickPeriod, type ReviewDraft, type SelectedLocation } from '@/api/pickeat';
import { sessionStore } from '@/api/session-store';
import { ExploreScreen } from '@/components/discovery';
import { PickCalendar } from '@/components/pick-calendar';
import { HistoryScreen } from '@/components/history-screen';
import { HomePicks } from '@/components/home-picks';
import { RestaurantDetail } from '@/components/restaurant-detail';
import { MyProfile } from '@/components/my-profile';
import { LoginScreen } from '@/components/login-screen';
import { LocationPicker } from '@/components/location-picker';
import { NotificationsScreen } from '@/components/notifications-screen';
import { RecommendationFlow } from '@/components/recommendation-flow';

import { ReviewWriter } from '@/components/review-writer';

type SessionState = 'checking' | 'offline' | 'signedIn' | 'signedOut';
const expiredMessage = '로그인이 만료되었어요. 다시 로그인해주세요.';

/** 세션과 앱 화면 관리 */
export default function PickeatFlow() {
  const [api] = useState(() => createPickeatApi(undefined, undefined, sessionStore));
  const [session, setSession] = useState<SessionState>('checking');
  const [screen, setScreen] = useState<'home' | 'recent' | 'location' | 'profile' | 'notifications' | 'history' | 'explore' | 'calendar'>(
    'home',
  );
  const [nickname, setNickname] = useState<string>();
  const [period, setPeriod] = useState<PickPeriod>('week');
  const [region, setRegion] = useState<string>();
  const [restaurantId, setRestaurantId] = useState<number>();
  const [location, setLocation] = useState<SelectedLocation>();
  const [draft, setDraft] = useState<ReviewDraft>();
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
    void initialRestore.current
      .then((result) => {
        if (active) applyRestore(result);
      })
      .catch(() => {
        if (active) setSession('offline');
      });
    return () => {
      active = false;
    };
  }, [api]);

  /** 세션 복원 재시도 */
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

  const goHome = useCallback(() => {
    setScreen('home');
    setRegion(undefined);
    setRestaurantId(undefined);
    setLocation(undefined);
    setDraft(undefined);
  }, []);

  const expireSession = useCallback(() => {
    goHome();
    setNickname(undefined);
    setSession('signedOut');
    setError(expiredMessage);
  }, [goHome]);

  useEffect(() => {
    if (
      Platform.OS !== 'android' ||
      session !== 'signedIn' ||
      (screen !== 'recent' && screen !== 'notifications' && screen !== 'history' && screen !== 'explore' && screen !== 'calendar')
    )
      return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (restaurantId) setRestaurantId(undefined);
      else goHome();
      return true;
    });
    return () => subscription.remove();
  }, [goHome, restaurantId, screen, session]);

  /** 로그인 처리 */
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

  /** 로그아웃과 세션 정리 */
  async function logout() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      await api.logout();
      goHome();
      setNickname(undefined);
      setSession('signedOut');
    } catch {
      setError('저장된 로그인 정보를 지우지 못했어요. 다시 시도해주세요.');
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  function goRecent() {
    if (locked.current || screen === 'recent') return;
    setPeriod('week');
    setScreen('recent');
  }

  if (session === 'signedIn') {
    if (draft) {
      return (
        <ReviewWriter
          api={api}
          draft={draft}
          onCancel={goHome}
          onSaved={() => {
            goHome();
            setScreen('history');
          }}
          onSessionExpired={expireSession}
        />
      );
    }
    if (screen === 'explore') {
      if (!region) return null;
      return (
        <View style={styles.explore}>
          <ExploreScreen
            key={region}
            region={region}
            api={api}
            onHome={goHome}
            onRestaurant={setRestaurantId}
            detailOpen={restaurantId != null}
          />
          {restaurantId != null && (
            <SafeAreaView style={styles.exploreDetail}>
              <RestaurantDetail
                key={restaurantId}
                id={restaurantId}
                load={api.getRestaurantDetails}
                onBack={() => setRestaurantId(undefined)}
                discovery
              />
            </SafeAreaView>
          )}
        </View>
      );
    }
    if (restaurantId) {
      return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFDF8' }}>
          <RestaurantDetail
            key={restaurantId}
            id={restaurantId}
            load={api.getRestaurantDetails}
            onBack={() => setRestaurantId(undefined)}
          />
        </SafeAreaView>
      );
    }
    if (location) {
      return (
        <RecommendationFlow
          api={api}
          location={location}
          onChangeLocation={() => setLocation(undefined)}
          onWrite={setDraft}
          onHome={goHome}
          onSessionExpired={expireSession}
        />
      );
    }
    if (screen === 'location') {
      return <LocationPicker api={api} onSelect={setLocation} onBack={goHome} onSessionExpired={expireSession} />;
    }
    if (screen === 'calendar') {
      return (
        <PickCalendar
          api={api}
          onWrite={setDraft}
          onHome={goHome}
          onHistory={() => setScreen('history')}
          onProfile={() => setScreen('profile')}
          onSessionExpired={expireSession}
        />
      );
    }
    if (screen === 'history') {
      return (
        <HistoryScreen
          api={api}
          onHome={goHome}
          onCalendar={() => setScreen('calendar')}
          onProfile={() => setScreen('profile')}
          onSessionExpired={expireSession}
        />
      );
    }
    if (screen === 'notifications') {
      return (
        <NotificationsScreen
          api={api}
          onHome={goHome}
          onCalendar={() => setScreen('calendar')}
          onHistory={() => setScreen('history')}
          onProfile={() => setScreen('profile')}
          onSessionExpired={expireSession}
        />
      );
    }
    if (screen === 'profile') {
      return (
        <MyProfile
          api={api}
          onHome={goHome}
          onCalendar={() => setScreen('calendar')}
          onHistory={() => setScreen('history')}
          onNickname={setNickname}
          onLogout={logout}
          onSessionExpired={expireSession}
          logoutBusy={busy}
          logoutError={error}
        />
      );
    }
    return (
      <HomePicks
        key={screen}
        screen={screen}
        api={api}
        period={screen === 'home' ? 'week' : period}
        onPeriod={setPeriod}
        onHome={goHome}
        onCalendar={() => setScreen('calendar')}
        onRecent={goRecent}
        onHistory={() => setScreen('history')}
        onProfile={() => setScreen('profile')}
        onNotifications={() => setScreen('notifications')}
        onRegion={(slug) => {
          setRegion(slug);
          setScreen('explore');
        }}
        onDetail={setRestaurantId}
        onStart={() => setScreen('location')}
        initialNickname={nickname}
        onSessionExpired={expireSession}
      />
    );
  }

  return <LoginScreen phase={session} error={error} busy={busy} onLogin={login} onRetry={retryRestore} onDiscard={logout} />;
}

const styles = StyleSheet.create({
  explore: { flex: 1 },
  exploreDetail: { ...StyleSheet.absoluteFill, backgroundColor: '#FFFDF8' },
});
