import { StyleSheet } from 'react-native';

const cream = '#FFFDF8';
const peach = '#FFECCD';
const orange = '#FF9639';
const darkOrange = '#F87816';
const ink = '#434343';
const regular = { fontFamily: 'Pretendard-Regular', includeFontPadding: false };
const medium = { ...regular, fontFamily: 'Pretendard-Medium' };
const bold = { ...regular, fontFamily: 'Pretendard-Bold' };

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: cream },
  frame: { flex: 1, width: '100%', maxWidth: 430, alignSelf: 'center' },
  page: { paddingHorizontal: 24, paddingTop: 64, paddingBottom: 112 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 40 },
  photo: { width: 58, height: 58, borderRadius: 999, backgroundColor: '#F86516' },
  profileNameBlock: { flexShrink: 1 },
  profileName: { ...bold, color: darkOrange, fontSize: 18, lineHeight: 25, marginBottom: 4 },
  editLink: { alignSelf: 'flex-start' },
  editLinkText: { ...medium, color: orange, fontSize: 14, lineHeight: 21 },
  menu: { backgroundColor: peach, borderRadius: 20, paddingHorizontal: 20, paddingVertical: 8 },
  menuRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 },
  menuText: { ...medium, color: ink, fontSize: 15, lineHeight: 22.5 },
  chevron: { width: 8, height: 8, marginRight: 5, borderColor: orange, borderRightWidth: 1.7,
    borderTopWidth: 1.7, transform: [{ rotate: '45deg' }] },
  message: { ...regular, color: '#777777', fontSize: 14, lineHeight: 20, textAlign: 'center' },
  notice: { ...regular, color: '#777777', fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 16 },
  exception: { minHeight: 180, marginBottom: 40, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: 180, height: 180 },
  retry: { ...regular, color: '#F86516', fontSize: 14, lineHeight: 20, marginTop: 12, textDecorationLine: 'underline' },
  editPage: { flexGrow: 1, paddingHorizontal: 26, paddingTop: 52, paddingBottom: 68 },
  back: { alignSelf: 'flex-start' },
  icon: { width: 24, height: 24 },
  editTitle: { ...bold, color: darkOrange, fontSize: 22, lineHeight: 40, marginTop: 24, marginLeft: 3 },
  editPhoto: { width: 71, height: 71, marginTop: 22, alignSelf: 'center' },
  fields: { marginTop: 25 },
  nameLabel: { ...medium, color: ink, fontSize: 14, lineHeight: 45, marginLeft: 17 },
  bioLabel: { ...medium, color: ink, fontSize: 14, lineHeight: 50, marginLeft: 17 },
  nameInput: { ...regular, color: ink, fontSize: 14, lineHeight: 20, height: 35, borderRadius: 999,
    backgroundColor: peach, paddingLeft: 17, paddingRight: 40, paddingVertical: 0 },
  clear: { position: 'absolute', right: 7, top: 8, width: 19, height: 19, borderRadius: 999,
    backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  clearText: { ...bold, color: '#FDBA74', fontSize: 10, lineHeight: 19 },
  bioInput: { ...regular, color: ink, fontSize: 14, lineHeight: 20, height: 94, borderRadius: 20,
    backgroundColor: peach, paddingHorizontal: 17, paddingVertical: 12, textAlignVertical: 'top' },
  saveArea: { marginTop: 'auto', paddingTop: 40, gap: 12 },
  saveButton: { minHeight: 38, borderRadius: 999, backgroundColor: orange, justifyContent: 'center', alignItems: 'center' },
  saveText: { ...bold, color: '#FFFFFF', fontSize: 14, lineHeight: 21 },
  dim: { opacity: 0.5 },
  overlay: { flex: 1, backgroundColor: '#00000080', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  dialog: { width: '100%', maxWidth: 290, minHeight: 168, borderWidth: 2, borderRadius: 15,
    borderColor: '#FF8223', backgroundColor: cream, paddingTop: 33, paddingBottom: 16, paddingHorizontal: 10 },
  dialogTitle: { ...bold, color: darkOrange, fontSize: 16, lineHeight: 50, textAlign: 'center' },
  dialogActions: { flexDirection: 'row', justifyContent: 'center', gap: 11, marginTop: 9 },
  dialogButton: { minWidth: 74, minHeight: 33, borderRadius: 999, justifyContent: 'center', alignItems: 'center' },
  no: { backgroundColor: peach },
  yes: { backgroundColor: orange },
  noText: { ...medium, color: '#FF8223', fontSize: 11, lineHeight: 16 },
  yesText: { ...medium, color: '#FFF0DD', fontSize: 11, lineHeight: 16 },
  logoutError: { ...regular, color: '#777777', fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 12 },
});
