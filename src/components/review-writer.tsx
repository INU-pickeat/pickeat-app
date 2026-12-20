import { useFonts } from 'expo-font';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, type ReviewDraft, type createPickeatApi } from '@/api/pickeat';
import { pickPhotos, releasePhoto, type PickedPhoto } from '@/components/pick-photos';
import { RecommendationAction, RecommendationBack, recommendationFonts } from '@/components/recommendation-ui';
import { reviewTags } from '@/components/review-dialog';

const gallery = require('@/assets/images/home/gallery.svg');
const fonts = { ...recommendationFonts, 'Pretendard-Regular': require('@/assets/fonts/pretendard/Pretendard-Regular.otf') };

/** 사진을 포함한 비공개 기록 작성 */
export function ReviewWriter({
  api,
  draft,
  onCancel,
  onSaved,
  onSessionExpired,
}: {
  api: Pick<ReturnType<typeof createPickeatApi>, 'uploadReviewImage' | 'createPrivateReview'>;
  draft: ReviewDraft;
  onCancel: () => void;
  onSaved: () => void;
  onSessionExpired: () => void;
}) {
  useFonts(fonts);
  const { height } = useWindowDimensions();
  const photoHeight = Math.max(112, Math.min(200, height - 450));
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [content, setContent] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'picking' | 'saving'>();
  const lock = useRef(false);
  const active = useRef(false);
  const previews = useRef(new Set<string>());
  const uploaded = useRef(new Map<PickedPhoto, string>());

  useEffect(() => {
    const urls = previews.current;
    active.current = true;
    return () => {
      active.current = false;
      urls.forEach(releasePhoto);
      urls.clear();
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!lock.current) onCancel();
      return true;
    });
    return () => sub.remove();
  }, [onCancel]);

  /** 사진 추가와 미리보기 */
  async function addPhotos() {
    if (lock.current || photos.length >= 5) return;
    lock.current = true;
    setBusy('picking');
    try {
      const picked = await pickPhotos(5 - photos.length);
      if (!active.current) {
        picked.forEach(({ uri }) => releasePhoto(uri));
        return;
      }
      if (!picked.length) return;
      picked.forEach(({ uri }) => previews.current.add(uri));
      setPhotos([...photos, ...picked]);
      setError('');
    } catch (failure) {
      if (active.current) setError(failure instanceof ApiError ? failure.message : '사진을 불러오지 못했어요. 다시 골라주세요.');
    } finally {
      lock.current = false;
      if (active.current) setBusy(undefined);
    }
  }

  /** 사진 전송과 기록 저장 */
  async function save() {
    if (lock.current) return;
    if (!photos.length) {
      setError('사진을 1장 이상 첨부해 주세요.');
      return;
    }
    if (!content.trim() || content.trim().length > 500) {
      setError('기록 내용을 1~500자로 입력해주세요.');
      return;
    }
    if (!draft.companionType || !draft.foodCategory) {
      setError('선택한 Pick의 정보를 확인할 수 없어요. 선택 완료 화면에서 다시 들어와주세요.');
      return;
    }
    lock.current = true;
    setBusy('saving');
    setError('');
    Keyboard.dismiss();
    let uploading = true;
    try {
      const imageUrls: string[] = [];
      for (const photo of photos) {
        let url = uploaded.current.get(photo);
        if (!url) {
          url = await api.uploadReviewImage(photo.bytes);
          uploaded.current.set(photo, url);
        }
        imageUrls.push(url);
      }
      uploading = false;
      await api.createPrivateReview(draft, content, imageUrls);
      if (active.current) onSaved();
    } catch (failure) {
      if (active.current) {
        if (failure instanceof ApiError && failure.status === 401) onSessionExpired();
        else
          setError(
            (failure instanceof ApiError && failure.serverMessage) ||
              (uploading ? '사진을 업로드하지 못했어요. 다시 시도해주세요.' : '기록을 저장하지 못했어요.'),
          );
      }
    } finally {
      lock.current = false;
      if (active.current) setBusy(undefined);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={styles.frame} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <RecommendationBack onPress={onCancel} disabled={!!busy} />
        </View>
        <ScrollView contentContainerStyle={styles.panel} keyboardShouldPersistTaps="handled">
          <View style={styles.restaurant}>
            <View style={styles.nameBlock}>
              <Text accessibilityRole="header" numberOfLines={1} style={styles.name}>
                {draft.restaurantName}
              </Text>
              <Text style={styles.tags}>{reviewTags(draft)}</Text>
            </View>
            <View style={styles.avatar}>
              {draft.image && <Image source={draft.image} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />}
            </View>
          </View>
          <View style={styles.divider} />
          <Text style={styles.prompt}>오늘의 pick은 어땠나요?</Text>
          {photos.length === 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="기록 사진 추가"
              onPress={addPhotos}
              disabled={!!busy}
              style={[styles.upload, { height: photoHeight }]}
            >
              <Image source={gallery} style={styles.gallery} contentFit="contain" accessible={false} />
              <Text style={styles.hint}>사진은 5장까지 업로드 가능합니다.</Text>
            </Pressable>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={[styles.photoScroll, { height: photoHeight }]}
              contentContainerStyle={styles.photos}
            >
              {photos.map((photo, index) => (
                <View key={photo.uri} style={styles.preview}>
                  <Image
                    source={photo.uri}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                    accessibilityLabel={`첨부 사진 ${index + 1}`}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`사진 ${index + 1} 삭제`}
                    disabled={!!busy}
                    style={styles.remove}
                    onPress={() => {
                      releasePhoto(photo.uri);
                      previews.current.delete(photo.uri);
                      uploaded.current.delete(photo);
                      setPhotos((current) => current.filter((item) => item !== photo));
                    }}
                  >
                    <Text style={styles.removeText}>×</Text>
                  </Pressable>
                </View>
              ))}
              {photos.length < 5 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="사진 더 추가"
                  onPress={addPhotos}
                  disabled={!!busy}
                  style={styles.add}
                >
                  <Image source={gallery} style={styles.smallGallery} contentFit="contain" accessible={false} />
                </Pressable>
              )}
            </ScrollView>
          )}
          <TextInput
            accessibilityLabel="기록 내용"
            multiline
            maxLength={500}
            editable={!busy}
            value={content}
            onChangeText={setContent}
            placeholder="간단한 기록을 남겨주세요. (최대 500자)"
            placeholderTextColor="#757575"
            style={styles.input}
          />
          <Text style={styles.privacy}>나만 보는 기록으로 저장돼요.</Text>
          <View style={styles.footer}>
            {!!error && (
              <Text accessibilityRole="alert" style={styles.error}>
                {error}
              </Text>
            )}
            <RecommendationAction
              label={busy === 'saving' ? '저장 중...' : '기록하기'}
              onPress={save}
              labelColor="#FFFDF8"
              disabled={!!busy || !content.trim()}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const medium = { fontFamily: 'Pretendard-Medium', includeFontPadding: false };
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFDF8' },
  frame: { flex: 1, width: '100%', maxWidth: 430, alignSelf: 'center' },
  header: { paddingTop: 30, paddingHorizontal: 24, paddingBottom: 24 },
  panel: { flexGrow: 1, backgroundColor: '#FDF5E9', borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 28, paddingBottom: 16 },
  restaurant: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nameBlock: { flex: 1, gap: 6 },
  name: { fontFamily: 'Pretendard-Bold', fontSize: 20, color: '#F86516' },
  tags: { ...medium, fontSize: 12, color: '#434343' },
  avatar: { width: 56, height: 56, backgroundColor: '#E5E7EB', borderRadius: 28, overflow: 'hidden' },
  divider: { height: 2, backgroundColor: '#FF9639', marginVertical: 16 },
  prompt: { fontFamily: 'Pretendard-SemiBold', color: '#F87816', fontSize: 15, marginBottom: 12 },
  upload: {
    marginBottom: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    borderRadius: 15,
    backgroundColor: '#FFFDF8',
  },
  hint: { ...medium, color: '#757575', fontSize: 12 },
  gallery: { width: 56, height: 56 },
  smallGallery: { width: 40, height: 40 },
  photoScroll: { flexGrow: 0, marginBottom: 24 },
  photos: { gap: 12, alignItems: 'center' },
  preview: { width: 112, height: 112, borderRadius: 15, overflow: 'hidden' },
  remove: {
    position: 'absolute',
    top: 4,
    right: 4,
    borderRadius: 14,
    width: 28,
    height: 28,
    backgroundColor: '#00000040',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeText: { color: '#FFFFFF', fontSize: 20 },
  add: { width: 112, height: 112, borderRadius: 15, backgroundColor: '#FFFDF8', alignItems: 'center', justifyContent: 'center' },
  input: {
    height: 96,
    borderRadius: 20,
    backgroundColor: '#FFECCD',
    color: '#333333',
    fontFamily: 'Pretendard-Regular',
    fontSize: 12,
    padding: 16,
    textAlignVertical: 'top',
  },
  privacy: { ...medium, color: '#F87816', fontSize: 13, marginTop: 12 },
  footer: { marginTop: 'auto', paddingTop: 20, gap: 12 },
  error: { ...medium, textAlign: 'center', fontSize: 14, lineHeight: 20, color: '#777777' },
});
