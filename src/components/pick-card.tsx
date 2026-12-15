import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { foodCategories, type FoodCategory, type RecentPick } from '@/api/pickeat';
import { styles } from '@/components/home-picks.styles';

const thumbnail = require('@/assets/images/recommendation/thumbnail_default.png');
const dayFormat = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric' });
const categoryNames: Record<string, string> = {
  ...foodCategories,
  CAFE_DESSERT: '커피·디저트',
  PUB_BAR: '펍·와인·술집',
} satisfies Record<FoodCategory, string>;
export function PickCard({ pick, onPress, onCancelPick }: { pick: RecentPick; onPress: () => void; onCancelPick?: () => void }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const url = pick.representativeImageUrl;
  const category =
    pick.foodCategory && (Object.hasOwn(categoryNames, pick.foodCategory) ? categoryNames[pick.foodCategory] : pick.foodCategory);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={pick.restaurantName}
      accessibilityActions={onCancelPick ? [{ name: 'cancelPick', label: 'Pick 취소' }] : undefined}
      onAccessibilityAction={
        onCancelPick
          ? (event) => {
              if (event.nativeEvent.actionName === 'cancelPick') onCancelPick();
            }
          : undefined
      }
      onPress={onPress}
      style={styles.card}
    >
      <View style={styles.cardBody}>
        <Text numberOfLines={1} style={styles.cardTitle}>
          {pick.restaurantName}
        </Text>
        <View style={styles.cardMeta}>
          {!!category && <Text style={styles.metaText}>{category}</Text>}
          <Text style={styles.metaText}>{dayFormat.format(new Date(pick.latestPickedAt))}</Text>
          <Text style={styles.metaText}>{pick.pickCount}번째 선택</Text>
        </View>
      </View>
      <View style={styles.photoFrame}>
        <Image
          source={url && url !== failedUrl ? url : thumbnail}
          style={styles.fill}
          contentFit="cover"
          accessible={false}
          onError={() => setFailedUrl(url)}
        />
      </View>
    </Pressable>
  );
}
