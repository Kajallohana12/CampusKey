import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import {
  api,
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokens,
} from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function restoreSession() {
      if (!getAccessToken()) {
        setLoading(false)
        return
      }

      try {
        const me = await api.me()
        if (!cancelled) setUser(me)
      } catch {
        clearTokens()
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    restoreSession()
    return () => {
      cancelled = true
    }
  }, [])

  async function login(username, password) {
    const result = await api.login(username, password)
    if (result.requiresTwoFactor) {
      return result
    }
    setTokens(result.accessToken, result.refreshToken)
    setUser(result.user)
    return result.user
  }

  async function verifyTwoFactor(twoFactorToken, code) {
    const result = await api.verifyTwoFactor(twoFactorToken, code)
    setTokens(result.accessToken, result.refreshToken)
    setUser(result.user)
    return result.user
  }

  async function logout() {
    const refreshToken = getRefreshToken()
    if (refreshToken) {
      try {
        await api.logout(refreshToken)
      } catch {
        // Signing out locally is enough even if the API is unreachable.
      }
    }
    clearTokens()
    setUser(null)
  }

  async function changePassword(currentPassword, newPassword) {
    await api.changePassword(currentPassword, newPassword)
    // The server revokes every refresh token on password change.
    clearTokens()
    setUser(null)
  }

  const value = useMemo(
    () => ({ user, loading, login, verifyTwoFactor, logout, changePassword }),
    [user, loading],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
