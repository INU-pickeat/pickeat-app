import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { exclusionReasons, type ExclusionReason } from '@/api/pickeat';
import { styles as shared } from '@/components/home-picks.styles';
import { distanceLabel, recommendationColors } from '@/components/recommendation-ui';

const reasons = Object.keys(exclusionReasons) as ExclusionReason[];

/** 추천 거리 선택 메뉴 */
export function DistanceControl({
  radius,
  options,
  open,
  busy,
  onToggle,
  onSelect,
}: {
  radius?: number;
  options?: number[];
  open: boolean;
  busy: boolean;
  onToggle: () => void;
  onSelect: (radius: number) => void;
}) {
  return (
    <View style={styles.distance}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="추천 거리 기준"
        accessibilityState={{ expanded: open, busy }}
        onPress={onToggle}
        disabled={busy || !options?.length}
        hitSlop={8}
        style={shared.filterButton}
      >
        <Text style={shared.filterText}>{radius == null ? '거리 기준' : `${distanceLabel(radius)} 기준`}</Text>
        <View style={[shared.chevron, open && shared.chevronOpen]} />
      </Pressable>
      {open && (
        <View style={shared.dropdown}>
          {options?.map((option, index) => (
            <Pressable
              key={option}
              accessibilityRole="button"
              accessibilityState={{ selected: option === radius }}
              style={[shared.option, index > 0 && styles.divider]}
              onPress={() => onSelect(option)}
            >
              <Text style={[shared.optionText, shared.optionTextSelected]}>{distanceLabel(option)} 기준</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

/** 추천 후보 제외 사유 선택 */
export function ExclusionDialog({
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  busy: boolean;
  error: string;
  onCancel: () => void;
  onConfirm: (reason: ExclusionReason) => void;
}) {
  const [reason, setReason] = useState<ExclusionReason>();
  return (
    <View style={styles.overlay} accessibilityViewIsModal>
      <View style={styles.dialog}>
        <ScrollView contentContainerStyle={styles.dialogContent} bounces={false}>
          <Text accessibilityRole="header" style={styles.title}>
            이 추천 맛집이 아쉬운 이유가 있나요?
          </Text>
          <View accessibilityRole="radiogroup" style={styles.reasons}>
            {reasons.map((option) => (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityLabel={exclusionReasons[option]}
                accessibilityState={{ checked: reason === option }}
                disabled={busy}
                onPress={() => setReason(option)}
                style={styles.reason}
              >
                <Text style={styles.reasonLabel}>{exclusionReasons[option]}</Text>
                <View style={[styles.radio, reason === option && styles.radioSelected]}>
                  {reason === option && <View style={styles.radioDot} />}
                </View>
              </Pressable>
            ))}
          </View>
          {!!error && (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          )}
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" disabled={busy} onPress={onCancel} style={[styles.action, styles.cancel]}>
              <Text style={styles.cancelLabel}>취소</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy }}
              disabled={busy || !reason}
              onPress={() => {
                if (reason) onConfirm(reason);
              }}
              style={[styles.action, styles.confirm, (busy || !reason) && styles.dim]}
            >
              <Text style={styles.confirmLabel}>{busy ? '제외 중...' : '제외하기'}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

const { cream, orange, pale } = recommendationColors;
const text = { fontFamily: 'Pretendard-Medium', fontSize: 14, lineHeight: 21, includeFontPadding: false };
const styles = StyleSheet.create({
  distance: { alignSelf: 'flex-end', zIndex: 2 },
  divider: { borderTopWidth: 1, borderTopColor: '#F865164D' },
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 3,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    backgroundColor: '#00000080',
  },
  dialog: {
    width: '100%',
    maxWidth: 448,
    maxHeight: '95%',
    backgroundColor: cream,
    borderWidth: 2,
    borderColor: '#FF8223',
    borderRadius: 24,
    overflow: 'hidden',
  },
  dialogContent: { padding: 32 },
  title: {
    fontFamily: 'Pretendard-Bold',
    fontSize: 18,
    lineHeight: 27,
    color: '#F87816',
    textAlign: 'center',
    marginBottom: 16,
    includeFontPadding: false,
  },
  reasons: { gap: 14, marginBottom: 32 },
  reason: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  reasonLabel: { ...text, color: '#434343', flexShrink: 1 },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#767676',
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioSelected: { borderColor: orange },
  radioDot: { width: 14, height: 14, borderRadius: 7, backgroundColor: orange },
  error: { ...text, textAlign: 'center', color: '#777777', marginBottom: 16 },
  actions: { flexDirection: 'row', gap: 20 },
  action: { flex: 1, minHeight: 49, borderRadius: 999, justifyContent: 'center', alignItems: 'center' },
  cancel: { backgroundColor: pale },
  cancelLabel: { ...text, color: '#FF8223' },
  confirm: { backgroundColor: orange },
  confirmLabel: { ...text, color: '#FFFFFF' },
  dim: { opacity: 0.5 },
});
