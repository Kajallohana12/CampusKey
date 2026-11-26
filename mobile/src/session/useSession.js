import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokens,
} from '../api/storage';

/**
 * Session state machine:
 * loading -> anonymous -> authenticated (possibly forced password change).
 */
export default function useSession() {
  const [state, setState] = useState({ status: 'loading', user: null, notice: null });

  useEffect(() => {
    let active = true;

    async function restore() {
      const token = await getAccessToken();
      if (!token) {
        if (active) setState({ status: 'anonymous', user: null, notice: null });
        return;
      }

      try {
        const user = await api.me();
        if (active) setState({ status: 'authenticated', user, notice: null });
      } catch {
        await clearTokens();
        if (active) setState({ status: 'anonymous', user: null, notice: null });
      }
    }

    restore();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (username, password) => {
    const result = await api.login(username, password);
    if (result.requiresTwoFactor) {
      return result;
    }
    await setTokens(result.accessToken, result.refreshToken);
    setState({ status: 'authenticated', user: result.user, notice: null });
    return result.user;
  }, []);

  const verifyTwoFactor = useCallback(async (twoFactorToken, code) => {
    const result = await api.verifyTwoFactor(twoFactorToken, code);
    await setTokens(result.accessToken, result.refreshToken);
    setState({ status: 'authenticated', user: result.user, notice: null });
    return result.user;
  }, []);

  const changePassword = useCallback(async (currentPassword, newPassword) => {
    await api.changePassword(currentPassword, newPassword);
    // The server revoked every refresh token, so start a fresh session.
    await clearTokens();
    setState({
      status: 'anonymous',
      user: null,
      notice: 'Password changed. Sign in with your new password.',
    });
  }, []);

  const logout = useCallback(async () => {
    try {
      const refreshToken = await getRefreshToken();
      if (refreshToken) await api.logout(refreshToken);
    } catch {
      // Local sign-out is enough when the API is unreachable.
    }
    await clearTokens();
    setState({ status: 'anonymous', user: null, notice: null });
  }, []);

  return { ...state, login, verifyTwoFactor, changePassword, logout };
}
