import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import { type RecentPick } from '@/api/pickeat';
import { PickCard } from '@/components/pick-card';

const bin = require('@/assets/images/home/bin.svg');
const revealWidth = 88;

/** 최근 Pick 카드 왼쪽 스와이프 */
export function SwipeableRecentPick({
  open,
  onReveal,
  onDetail,
  pick,
}: {
  open: boolean;
  onReveal: () => void;
  onDetail: () => void;
  pick: RecentPick;
}) {
  const [offset] = useState(() => new Animated.Value(0));
  const dragged = useRef(false);

  useEffect(() => {
    const animation = Animated.spring(offset, {
      toValue: open ? -revealWidth : 0,
      stiffness: 400,
      damping: 36,
      mass: 1,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [offset, open]);

  const gesture = usePanGesture({
    enabled: !open,
    runOnJS: true,
    activeOffsetX: -12,
    failOffsetY: [-12, 12],
    maxPointers: 1,
    onBegin: () => {
      dragged.current = false;
    },
    onActivate: () => {
      dragged.current = true;
      offset.stopAnimation();
    },
    onUpdate: ({ translationX }) => offset.setValue(Math.max(-revealWidth, Math.min(0, translationX))),
    onDeactivate: ({ translationX, velocityX, canceled }) => {
      const reveal = !canceled && (translationX < -30 || velocityX < -300);
      if (reveal) onReveal();
      else
        Animated.spring(offset, {
          toValue: 0,
          stiffness: 400,
          damping: 36,
          mass: 1,
          useNativeDriver: Platform.OS !== 'web',
        }).start();
    },
  });

  return (
    <View style={styles.row}>
      <View pointerEvents="none" style={styles.bin} accessible={false}>
        <Image source={bin} style={styles.binIcon} contentFit="contain" accessible={false} />
      </View>
      <GestureDetector gesture={gesture} touchAction="pan-y" userSelect="none">
        <Animated.View style={{ transform: [{ translateX: offset }] }}>
          <PickCard
            pick={pick}
            onCancelPick={onReveal}
            onPress={() => {
              if (!dragged.current && !open) onDetail();
            }}
          />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

/** 식당별 미기록 Pick 취소 확인 */
export function CancelPickDialog({
  busy,
  error,
  onClose,
  onConfirm,
}: {
  busy: boolean;
  error: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View accessibilityViewIsModal style={styles.dialog}>
          <Text accessibilityRole="header" style={styles.title}>
            정말 삭제하시겠습니까?
          </Text>
          <Text style={styles.scope}>
            조회 기간과 관계없이 이 식당에서 기록을 작성하지 않은 내 Pick이 모두 취소돼요. 기록이 있는 Pick은 남아요.
          </Text>
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" disabled={busy} onPress={onClose} style={[styles.button, styles.no]}>
              <Text style={styles.noText}>아니요</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy }}
              disabled={busy}
              onPress={onConfirm}
              style={[styles.button, styles.yes]}
            >
              <Text style={styles.yesText}>{busy ? '삭제 중…' : '네'}</Text>
            </Pressable>
          </View>
          {!!error && (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          )}
        </View>
      </View>
    </Modal>
  );
}

const medium = { fontFamily: 'Pretendard-Medium', includeFontPadding: false };
const styles = StyleSheet.create({
  row: { overflow: 'hidden' },
  bin: { position: 'absolute', top: 0, bottom: 0, right: 0, width: 72, alignItems: 'center', justifyContent: 'center' },
  binIcon: { width: 18, height: 19 },
  overlay: { flex: 1, paddingHorizontal: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#00000080' },
  dialog: {
    width: '100%',
    maxWidth: 290,
    minHeight: 168,
    borderWidth: 2,
    borderColor: '#FF8223',
    borderRadius: 15,
    backgroundColor: '#FFFDF8',
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 20,
  },
  title: { fontFamily: 'Pretendard-Bold', includeFontPadding: false, color: '#F87816', fontSize: 16, lineHeight: 24, textAlign: 'center' },
  scope: { ...medium, color: '#434343', fontSize: 12, lineHeight: 18, marginTop: 12, textAlign: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'center', gap: 11, marginTop: 16 },
  button: { minHeight: 33, minWidth: 74, borderRadius: 999, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8 },
  no: { backgroundColor: '#FFECCD' },
  yes: { backgroundColor: '#FF9639' },
  noText: { ...medium, color: '#FF8223', fontSize: 11, lineHeight: 16 },
  yesText: { ...medium, color: '#FFF0DD', fontSize: 11, lineHeight: 16 },
  error: { ...medium, color: '#777777', fontSize: 12, lineHeight: 20, marginTop: 16, textAlign: 'center' },
});
