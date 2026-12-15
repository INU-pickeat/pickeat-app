import { StyleSheet } from 'react-native';

const cream = '#FFFDF8';
const orange = '#F86516';
const ink = '#434343';
const regular = { fontFamily: 'Pretendard-Regular', includeFontPadding: false };
const medium = { ...regular, fontFamily: 'Pretendard-Medium' };
const semi = { ...regular, fontFamily: 'Pretendard-SemiBold' };
const bold = { ...regular, fontFamily: 'Pretendard-Bold' };

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: cream },
  frame: { flex: 1, width: '100%', maxWidth: 430, alignSelf: 'center', overflow: 'hidden' },
  page: { paddingHorizontal: 24, paddingTop: 40, paddingBottom: 112 },
  fill: StyleSheet.absoluteFill,
  homeGlow: { position: 'absolute', top: -160, left: -160, width: 460, height: 460 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 26, marginBottom: 32 },
  logo: { width: 88, height: 26 },
  link: { ...medium, color: '#FF8839', fontSize: 12, lineHeight: 18 },
  hero: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 },
  greetingBlock: { flex: 1 },
  greeting: { ...bold, color: orange, fontSize: 24, lineHeight: 32, marginBottom: 8 },
  question: { ...semi, color: ink, fontSize: 16, lineHeight: 24 },
  character: { width: 80, height: 80 },
  start: { height: 40, marginBottom: 40, borderRadius: 999, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  startText: { ...bold, color: '#FFFFFF', fontSize: 14, lineHeight: 21 },
  previewHeader: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 16 },
  sectionTitle: { ...semi, color: orange, fontSize: 16, lineHeight: 24 },
  back: { alignSelf: 'flex-start', marginBottom: 24 },
  icon: { width: 24, height: 24 },
  recentHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 32, zIndex: 1 },
  recentTitle: { ...bold, color: orange, fontSize: 22, lineHeight: 22 },
  filter: { marginTop: 4 },
  filterButton: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 16, paddingRight: 4 },
  filterText: { ...semi, color: '#F87816', fontSize: 12, lineHeight: 12 },
  chevron: { width: 8, height: 8, borderColor: '#F87816', borderRightWidth: 2, borderBottomWidth: 2,
    transform: [{ translateY: -2 }, { rotate: '45deg' }] },
  chevronOpen: { transform: [{ translateY: 2 }, { rotate: '225deg' }] },
  dropdown: { position: 'absolute', top: 24, right: 0, width: 104, borderWidth: 1.5,
    borderColor: orange, borderRadius: 12, backgroundColor: cream, overflow: 'hidden' },
  option: { paddingVertical: 8 },
  optionSelected: { backgroundColor: '#FFECCD' },
  optionText: { ...bold, color: ink, fontSize: 14, lineHeight: 21, textAlign: 'center' },
  optionTextSelected: { color: orange },
  groups: { gap: 32 },
  date: { ...bold, color: orange, fontSize: 16, lineHeight: 24, marginBottom: 12 },
  cards: { gap: 16 },
  card: { minHeight: 80, borderRadius: 24, backgroundColor: '#FFECCD', overflow: 'hidden',
    flexDirection: 'row', boxShadow: '0px 1px 2px rgba(0, 0, 0, 0.05)' },
  cardBody: { flex: 1, minWidth: 0, paddingHorizontal: 24, paddingVertical: 16, justifyContent: 'center', gap: 8 },
  cardTitle: { ...bold, color: orange, fontSize: 16, lineHeight: 24 },
  cardMeta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 },
  metaText: { ...medium, color: ink, fontSize: 12, lineHeight: 18 },
  photoFrame: { width: '24%', minWidth: 80, maxWidth: 108, backgroundColor: '#FFE0B2' },
  exception: { minHeight: 180, alignItems: 'center', justifyContent: 'center' },
  listGlow: { position: 'absolute', alignSelf: 'center', width: 180, height: 180 },
  message: { ...regular, color: '#777777', fontSize: 14, lineHeight: 20, textAlign: 'center' },
  retry: { ...regular, color: orange, fontSize: 14, lineHeight: 20, marginTop: 10, textDecorationLine: 'underline' },
  nav: { position: 'absolute', bottom: 32, alignSelf: 'center', width: '89%', maxWidth: 343,
    height: 53, backgroundColor: '#FFECCDE6', borderRadius: 999, flexDirection: 'row', paddingHorizontal: 7, alignItems: 'center' },
  tab: { flex: 1, height: 41, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  tabActive: { backgroundColor: '#FED4B3' },
});
