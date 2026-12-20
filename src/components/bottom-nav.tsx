import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

const tabs = [
  { id: 'home', label: '홈', icon: require('@/assets/images/home/home.svg') },
  { id: 'calendar', label: '캘린더', icon: require('@/assets/images/home/calendar.svg') },
  { id: 'history', label: '나의 pick', icon: require('@/assets/images/home/mark.svg') },
  { id: 'profile', label: '마이페이지', icon: require('@/assets/images/profile/profile.svg') },
] as const;

type Tab = (typeof tabs)[number]['id'];

export function BottomNav({
  active,
  onHome,
  onCalendar,
  onHistory,
  onProfile,
}: {
  active: Tab;
  onHome: () => void;
  onCalendar: () => void;
  onHistory: () => void;
  onProfile: () => void;
}) {
  const actions = { home: onHome, calendar: onCalendar, history: onHistory, profile: onProfile };
  return (
    <View accessibilityRole="tablist" accessibilityLabel="하단 메뉴" style={styles.nav}>
      {tabs.map(({ id, label, icon }) => (
        <Pressable
          key={id}
          accessibilityRole="tab"
          accessibilityLabel={label}
          aria-selected={id === active}
          accessibilityState={{ selected: id === active }}
          onPress={actions[id]}
          style={[styles.tab, id === active && styles.active]}
        >
          <Image source={icon} style={styles.icon} contentFit="contain" accessible={false} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  nav: {
    position: 'absolute',
    bottom: 32,
    alignSelf: 'center',
    width: '89%',
    maxWidth: 343,
    height: 53,
    backgroundColor: '#FFECCDE6',
    borderRadius: 999,
    flexDirection: 'row',
    paddingHorizontal: 7,
    alignItems: 'center',
  },
  tab: { flex: 1, height: 41, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  active: { backgroundColor: '#FED4B3' },
  icon: { width: 24, height: 24 },
});
