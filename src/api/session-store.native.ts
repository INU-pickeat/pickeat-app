import * as SecureStore from 'expo-secure-store';

import type { RefreshTokenStore } from './pickeat';

const key = 'pickeat.refreshToken.v1';
const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export const sessionStore: RefreshTokenStore = {
  read: () => SecureStore.getItemAsync(key, options),
  write: (token) => SecureStore.setItemAsync(key, token, options),
  remove: () => SecureStore.deleteItemAsync(key, options),
};
