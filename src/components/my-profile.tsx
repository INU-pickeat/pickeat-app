import { useFonts } from 'expo-font';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, type createPickeatApi, type MemberProfile, type ProfileChanges } from '@/api/pickeat';
import { BottomNav } from '@/components/bottom-nav';
import { styles } from '@/components/my-profile.styles';

const defaultPhoto = require('@/assets/images/profile/profile_default.png');
const arrow = require('@/assets/images/location/back.svg');
const glow = require('@/assets/images/home/list-glow.svg');
const menuItems = ['알림 설정', '이용약관', '서비스 정보', '로그아웃'] as const;
const fonts = {
  'Pretendard-Regular': require('@/assets/fonts/pretendard/Pretendard-Regular.otf'),
  'Pretendard-Medium': require('@/assets/fonts/pretendard/Pretendard-Medium.otf'),
  'Pretendard-Bold': require('@/assets/fonts/pretendard/Pretendard-Bold.otf'),
};

function ProfilePhoto({ url, editing }: { url?: string; editing?: boolean }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  return (
    <Image
      source={url && url !== failedUrl ? url : defaultPhoto}
      contentFit="cover"
      accessibilityLabel="프로필 이미지"
      style={[styles.photo, editing && styles.editPhoto]}
      onError={() => setFailedUrl(url)}
    />
  );
}

/** 마이페이지와 내 정보 수정 */
export function MyProfile({
  api,
  onHome,
  onRecent,
  onNickname,
  onLogout,
  onSessionExpired,
  logoutBusy,
  logoutError,
}: {
  api: Pick<ReturnType<typeof createPickeatApi>, 'getMyInfo' | 'updateMyInfo'>;
  onHome: () => void;
  onRecent: () => void;
  onNickname: (nickname: string) => void;
  onLogout: () => void;
  onSessionExpired: () => void;
  logoutBusy: boolean;
  logoutError: string;
}) {
  useFonts(fonts);
  const [member, setMember] = useState<MemberProfile>();
  const [attempt, setAttempt] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [nickname, setNickname] = useState('');
  const [bio, setBio] = useState('');
  const saveLock = useRef(false);
  const nameInput = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    let active = true;
    void api
      .getMyInfo()
      .then((profile) => {
        if (active) setMember(profile);
      })
      .catch((failure: unknown) => {
        if (!active) return;
        if (failure instanceof ApiError && failure.status === 401) onSessionExpired();
        else
          setLoadError(
            failure instanceof ApiError && failure.status === 404 ? '회원 정보를 찾을 수 없어요.' : '내 정보를 불러오지 못했어요.',
          );
      });
    return () => {
      active = false;
    };
  }, [api, attempt, onSessionExpired]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (saveLock.current || logoutBusy) return true;
      if (editing) setEditing(false);
      else onHome();
      return true;
    });
    return () => subscription.remove();
  }, [editing, logoutBusy, onHome]);

  function edit() {
    if (!member) return;
    setNickname(member.nickname);
    setBio(member.bio);
    setSaveError('');
    setNotice('');
    setEditing(true);
  }

  /** 프로필 변경 저장 */
  async function save() {
    if (!member || saveLock.current) return;
    const trimmedNickname = nickname.trim();
    if (!trimmedNickname || [...trimmedNickname].length > 10) {
      setSaveError('이름은 1~10자로 입력해주세요.');
      nameInput.current?.focus();
      return;
    }

    const changes: ProfileChanges = {};
    if (trimmedNickname !== member.nickname) changes.nickname = trimmedNickname;
    if (bio !== member.bio) changes.bio = bio;
    Keyboard.dismiss();
    if (!Object.keys(changes).length) {
      setEditing(false);
      return;
    }

    saveLock.current = true;
    setSaving(true);
    setSaveError('');
    try {
      const updated = await api.updateMyInfo(changes);
      setMember(updated);
      onNickname(updated.nickname);
      setNotice('내 정보가 변경되었어요.');
      setEditing(false);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) onSessionExpired();
      else if (failure instanceof ApiError && failure.status === 409) setSaveError('이미 사용 중인 이름이에요.');
      else setSaveError('내 정보를 저장하지 못했어요. 다시 시도해주세요.');
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }

  if (editing && member) {
    return (
      <SafeAreaView style={styles.screen}>
        <StatusBar style="dark" />
        <KeyboardAvoidingView style={styles.frame} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.editPage} keyboardShouldPersistTaps="handled">
            <Pressable
              disabled={saving}
              accessibilityRole="button"
              accessibilityLabel="마이페이지로 돌아가기"
              hitSlop={8}
              onPress={() => setEditing(false)}
              style={styles.back}
            >
              <Image source={arrow} style={styles.icon} contentFit="contain" accessible={false} />
            </Pressable>
            <Text accessibilityRole="header" style={styles.editTitle}>
              내 정보 수정
            </Text>
            <ProfilePhoto url={member.profileImageUrl} editing />
            <View style={styles.fields}>
              <Text style={styles.nameLabel}>이름</Text>
              <View>
                <TextInput
                  ref={nameInput}
                  accessibilityLabel="이름"
                  autoComplete="nickname"
                  editable={!saving}
                  value={nickname}
                  onChangeText={setNickname}
                  style={styles.nameInput}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="이름 지우기"
                  hitSlop={8}
                  disabled={saving}
                  style={styles.clear}
                  onPress={() => {
                    setNickname('');
                    nameInput.current?.focus();
                  }}
                >
                  <Text style={styles.clearText}>X</Text>
                </Pressable>
              </View>
              <Text style={styles.bioLabel}>자기 소개</Text>
              <TextInput
                accessibilityLabel="자기 소개"
                editable={!saving}
                multiline
                value={bio}
                onChangeText={setBio}
                style={styles.bioInput}
              />
            </View>
            <View style={styles.saveArea}>
              {!!saveError && (
                <Text accessibilityRole="alert" style={styles.message}>
                  {saveError}
                </Text>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ busy: saving }}
                disabled={saving}
                onPress={save}
                style={[styles.saveButton, saving && styles.dim]}
              >
                <Text style={styles.saveText}>{saving ? '저장 중…' : '저장'}</Text>
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" />
      <View style={styles.frame}>
        <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
          {member ? (
            <View style={styles.profileRow}>
              <ProfilePhoto url={member.profileImageUrl} />
              <View style={styles.profileNameBlock}>
                <Text accessibilityRole="header" style={styles.profileName}>
                  {member.nickname}님 안녕하세요.
                </Text>
                <Pressable accessibilityRole="button" onPress={edit} hitSlop={8} style={styles.editLink}>
                  <Text style={styles.editLinkText}>내 정보 수정</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.exception}>
              <Image source={glow} style={styles.glow} contentFit="contain" accessible={false} />
              <Text accessibilityRole={loadError ? 'alert' : undefined} accessibilityLiveRegion="polite" style={styles.message}>
                {loadError || '내 정보를 불러오는 중이에요.'}
              </Text>
              {!!loadError && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setLoadError('');
                    setAttempt((value) => value + 1);
                  }}
                >
                  <Text style={styles.retry}>다시 시도</Text>
                </Pressable>
              )}
            </View>
          )}
          <View style={styles.menu}>
            {menuItems.map((item) => (
              <Pressable
                accessibilityRole="button"
                key={item}
                style={styles.menuRow}
                onPress={() => {
                  if (item === '로그아웃') setLogoutOpen(true);
                  else setNotice('추가 예정입니다.');
                }}
              >
                <Text style={styles.menuText}>{item}</Text>
                <View style={styles.chevron} />
              </Pressable>
            ))}
          </View>
          {!!notice && (
            <Text accessibilityLiveRegion="polite" style={styles.notice}>
              {notice}
            </Text>
          )}
        </ScrollView>
        <BottomNav active="profile" onHome={onHome} onRecent={onRecent} onProfile={() => {}} />
      </View>
      <Modal
        transparent
        animationType="none"
        visible={logoutOpen}
        onRequestClose={() => {
          if (!logoutBusy) setLogoutOpen(false);
        }}
      >
        <View style={styles.overlay}>
          <View accessibilityViewIsModal style={styles.dialog}>
            <Text accessibilityRole="header" style={styles.dialogTitle}>
              로그아웃 하시겠습니까?
            </Text>
            <View style={styles.dialogActions}>
              <Pressable
                accessibilityRole="button"
                disabled={logoutBusy}
                style={[styles.dialogButton, styles.no]}
                onPress={() => setLogoutOpen(false)}
              >
                <Text style={styles.noText}>아니요</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ busy: logoutBusy }}
                disabled={logoutBusy}
                style={[styles.dialogButton, styles.yes]}
                onPress={onLogout}
              >
                <Text style={styles.yesText}>{logoutBusy ? '로그아웃 중…' : '네'}</Text>
              </Pressable>
            </View>
            {!!logoutError && (
              <Text accessibilityRole="alert" style={styles.logoutError}>
                {logoutError}
              </Text>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
