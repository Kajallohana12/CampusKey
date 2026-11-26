/**
 * Guards the AsyncStorage v3 compatibility fix: the default export no longer
 * provides `multiSet`/`multiRemove`, so token persistence must use single-key
 * reads and writes.
 *
 * @format
 */

import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokens,
} from '../src/api/storage';

beforeEach(async () => {
  await clearTokens();
});

test('stores and reads both session tokens', async () => {
  await setTokens('access-token', 'refresh-token');

  await expect(getAccessToken()).resolves.toBe('access-token');
  await expect(getRefreshToken()).resolves.toBe('refresh-token');
});

test('clears both session tokens', async () => {
  await setTokens('access-token', 'refresh-token');
  await clearTokens();

  await expect(getAccessToken()).resolves.toBeNull();
  await expect(getRefreshToken()).resolves.toBeNull();
});
