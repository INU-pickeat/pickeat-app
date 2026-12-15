import { Image } from 'expo-image';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { companions, foodCategories, type ReviewDetails } from '@/api/pickeat';

const shade = require('@/assets/images/restaurant/review-shade.svg');
const historyShade = require('@/assets/images/restaurant/review-history-shade.svg');
const medium = { fontFamily: 'Pretendard-Medium', includeFontPadding: false };
const bold = { ...medium, fontFamily: 'Pretendard-Bold' };

const reviewCompanions: Record<string, string> = { ...companions, FAMILY: '가족과 함께', GROUP: '단체' };
const reviewCategories: Record<string, string> = { ...foodCategories, CAFE_DESSERT: '커피·디저트', PUB_BAR: '펍·와인·술집' };

/** 기록의 동행 및 음식 태그 */
export function reviewTags(review: Pick<ReviewDetails, 'companionType' | 'foodCategory'>) {
  return [
    review.companionType && Object.hasOwn(reviewCompanions, review.companionType) && reviewCompanions[review.companionType],
    review.foodCategory && Object.hasOwn(reviewCategories, review.foodCategory) && reviewCategories[review.foodCategory],
  ]
    .filter(Boolean)
    .join(' / ');
}

/** 읽기 전용 기록 상세 */
export function ReviewDialog({
  review,
  onClose,
  variant = 'notification',
}: {
  review: ReviewDetails;
  onClose: () => void;
  variant?: 'notification' | 'history';
}) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const image = !photoFailed && review.image;
  const tags = reviewTags(review);

  return (
    <Modal transparent animationType="none" onRequestClose={onClose}>
      <View style={[styles.overlay, variant === 'history' && styles.historyOverlay]}>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={onClose} />
        <View accessibilityViewIsModal style={[styles.dialog, variant === 'history' && styles.historyDialog]}>
          <View style={[styles.reviewHero, image ? styles.withPhoto : styles.withoutPhoto, variant === 'history' && styles.historyHero]}>
            {image && (
              <Image
                source={image}
                accessibilityLabel={`${review.restaurantName} 사진`}
                contentFit="cover"
                style={StyleSheet.absoluteFill}
                onError={() => setPhotoFailed(true)}
              />
            )}
            <Image
              source={variant === 'history' ? historyShade : shade}
              contentFit="fill"
              accessible={false}
              style={StyleSheet.absoluteFill}
            />
            <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={onClose} hitSlop={8} style={styles.close}>
              <Text style={styles.closeText}>×</Text>
            </Pressable>
            <View style={[styles.reviewHeading, variant === 'history' && styles.historyHeading]}>
              <Text accessibilityRole="header" style={styles.reviewTitle}>
                {review.restaurantName}
              </Text>
              {!!tags && <Text style={styles.reviewTags}>{tags}</Text>}
            </View>
          </View>
          {!!review.content && (
            <ScrollView
              style={styles.reviewScroll}
              contentContainerStyle={[styles.reviewBody, variant === 'history' && styles.historyBody]}
            >
              <Text style={[styles.reviewText, variant === 'history' && styles.historyText]}>{review.content}</Text>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#00000080', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16 },
  dialog: { width: '100%', maxWidth: 398, maxHeight: '85%', backgroundColor: '#FFECCD', borderRadius: 24, overflow: 'hidden' },
  historyOverlay: { paddingHorizontal: 24, backgroundColor: '#00000099' },
  historyDialog: { maxWidth: 384 },
  historyHero: { height: 200, backgroundColor: '#FFECCD' },
  historyHeading: { bottom: 16, left: 20, right: 20 },
  historyText: { minHeight: 72 },
  historyBody: { paddingHorizontal: 20, paddingVertical: 24 },
  reviewHero: { flexShrink: 0, backgroundColor: '#FF9639' },
  withPhoto: { height: 210 },
  withoutPhoto: { height: 120 },
  close: { position: 'absolute', top: 12, right: 12, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  closeText: { ...medium, fontSize: 20, color: '#FFFFFF' },
  reviewHeading: {
    position: 'absolute',
    bottom: 20,
    left: 24,
    right: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  reviewTitle: { ...bold, flexShrink: 1, fontSize: 16, lineHeight: 24, color: '#FFFFFF' },
  reviewTags: { ...medium, fontSize: 12, lineHeight: 18, color: '#FFFFFF' },
  reviewScroll: { flexGrow: 0, flexShrink: 1 },
  reviewBody: { paddingHorizontal: 24, paddingVertical: 28 },
  reviewText: { ...medium, minHeight: 110, fontSize: 14, lineHeight: 23, color: '#686767' },
});
