import AsyncStorage from '@react-native-async-storage/async-storage';

const ACCESS_KEY = 'campuskey.mobile.accessToken';
const REFRESH_KEY = 'campuskey.mobile.refreshToken';

export function getAccessToken() {
  return AsyncStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken() {
  return AsyncStorage.getItem(REFRESH_KEY);
}

/**
 * AsyncStorage v3 removed the legacy `multiSet`/`multiRemove` helpers from its
 * default export. Two single-key writes keep the session code compatible with
 * both the v3 legacy adapter and the Jest mock.
 */
export async function setTokens(accessToken, refreshToken) {
  await AsyncStorage.setItem(ACCESS_KEY, accessToken);
  await AsyncStorage.setItem(REFRESH_KEY, refreshToken);
}

export async function clearTokens() {
  await AsyncStorage.removeItem(ACCESS_KEY);
  await AsyncStorage.removeItem(REFRESH_KEY);
}
