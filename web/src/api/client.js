const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:5253'

const ACCESS_KEY = 'campuskey.accessToken'
const REFRESH_KEY = 'campuskey.refreshToken'

export const getAccessToken = () => localStorage.getItem(ACCESS_KEY)
export const getRefreshToken = () => localStorage.getItem(REFRESH_KEY)

export function setTokens(accessToken, refreshToken) {
  localStorage.setItem(ACCESS_KEY, accessToken)
  localStorage.setItem(REFRESH_KEY, refreshToken)
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_KEY)
  localStorage.removeItem(REFRESH_KEY)
}

async function readBody(response) {
  if (response.status === 204) return null
  const text = await response.text()
  return text ? JSON.parse(text) : null
}

function toError(response, data) {
  const error = new Error(data?.error?.message ?? `Request failed (${response.status})`)
  error.code = data?.error?.code
  error.status = response.status
  error.details = data?.error?.details
  return error
}

let refreshInFlight = null

async function tryRefresh() {
  const refreshToken = getRefreshToken()
  if (!refreshToken) return false

  if (!refreshInFlight) {
    refreshInFlight = fetch(`${API_URL}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ refreshToken }),
    })
      .then(async (response) => {
        if (response.ok) {
          const data = await readBody(response)
          setTokens(data.accessToken, data.refreshToken)
          return true
        }
        // Only a definitive auth failure ends the session. A 5xx or a network
        // blip must not throw away a refresh token that is still valid.
        if ([400, 401, 403].includes(response.status)) clearTokens()
        return false
      })
      .catch(() => false)
      .finally(() => {
        refreshInFlight = null
      })
  }

  return refreshInFlight
}

export async function apiRequest(
  path,
  { method = 'GET', body, auth = true, retry = true } = {},
) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const token = getAccessToken()
  if (auth && token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  if (response.status === 401 && auth && retry && getRefreshToken()) {
    const refreshed = await tryRefresh()
    if (refreshed) return apiRequest(path, { method, body, auth, retry: false })
  }

  const data = await readBody(response)
  if (!response.ok) throw toError(response, data)
  return data
}

export const api = {
  login: (username, password) =>
    apiRequest('/api/v1/auth/login', {
      method: 'POST',
      body: { username, password },
      auth: false,
      retry: false,
    }),

  verifyTwoFactor: (twoFactorToken, code) =>
    apiRequest('/api/v1/auth/verify-2fa', {
      method: 'POST',
      body: { twoFactorToken, code },
      auth: false,
      retry: false,
    }),

  resendTwoFactor: (twoFactorToken) =>
    apiRequest('/api/v1/auth/resend-2fa', {
      method: 'POST',
      body: { twoFactorToken },
      auth: false,
      retry: false,
    }),

  logout: (refreshToken) =>
    apiRequest('/api/v1/auth/logout', {
      method: 'POST',
      body: { refreshToken },
      auth: false,
      retry: false,
    }),

  me: () => apiRequest('/api/v1/auth/me'),

  changePassword: (currentPassword, newPassword) =>
    apiRequest('/api/v1/auth/change-password', {
      method: 'POST',
      body: { currentPassword, newPassword },
    }),

  departments: () => apiRequest('/api/v1/departments', { auth: false }),

  listAllDepartments: () => apiRequest('/api/v1/departments/all'),

  createDepartment: (payload) =>
    apiRequest('/api/v1/departments', {
      method: 'POST',
      body: payload,
    }),

  dashboard: () => apiRequest('/api/v1/dashboard'),

  setupStatus: () =>
    apiRequest('/api/v1/setup/status', { auth: false, retry: false }),

  setup: (payload) =>
    apiRequest('/api/v1/setup', {
      method: 'POST',
      body: payload,
      auth: false,
      retry: false,
    }),

  listStaff: () => apiRequest('/api/v1/staff'),

  createStaff: (payload) =>
    apiRequest('/api/v1/staff', {
      method: 'POST',
      body: payload,
    }),

  setStaffActive: (id, isActive) =>
    apiRequest(`/api/v1/staff/${id}/status`, {
      method: 'POST',
      body: { isActive },
    }),

  submitAdmission: (payload) =>
    apiRequest('/api/v1/admissions', {
      method: 'POST',
      body: payload,
      auth: false,
      retry: false,
    }),

  listAdmissions: (status) =>
    apiRequest(`/api/v1/admissions${status ? `?status=${encodeURIComponent(status)}` : ''}`),

  approveAdmission: (id) =>
    apiRequest(`/api/v1/admissions/${id}/approve`, { method: 'POST' }),

  rejectAdmission: (id, reason) =>
    apiRequest(`/api/v1/admissions/${id}/reject`, {
      method: 'POST',
      body: { reason },
    }),

  listStudents: () => apiRequest('/api/v1/students'),

  createStudent: (payload) =>
    apiRequest('/api/v1/students', {
      method: 'POST',
      body: payload,
    }),

  // Digital card
  requestCard: () =>
    apiRequest('/api/v1/cards/requests', { method: 'POST' }),

  myCard: () => apiRequest('/api/v1/cards/me'),

  myCardQr: () => apiRequest('/api/v1/cards/me/qr'),

  // Face identity
  faceStatus: () => apiRequest('/api/v1/face/status'),

  faceAttempts: () => apiRequest('/api/v1/face/attempts'),

  faceChallenge: () =>
    apiRequest('/api/v1/face/challenge', { method: 'POST' }),

  registerFace: (imageBase64, consent, challengeNonce) =>
    apiRequest('/api/v1/face/register', {
      method: 'POST',
      body: { imageBase64, consent, challengeNonce },
    }),

  verifyFace: (imageBase64, challengeNonce, purpose = 'CardOpen') =>
    apiRequest('/api/v1/face/verify', {
      method: 'POST',
      body: { imageBase64, purpose, challengeNonce },
    }),

  listCardRequests: (status) =>
    apiRequest(`/api/v1/cards/requests${status ? `?status=${encodeURIComponent(status)}` : ''}`),

  approveCardRequest: (id) =>
    apiRequest(`/api/v1/cards/requests/${id}/approve`, { method: 'POST' }),

  rejectCardRequest: (id, reason) =>
    apiRequest(`/api/v1/cards/requests/${id}/reject`, {
      method: 'POST',
      body: { reason },
    }),

  revokeCard: (id, reason) =>
    apiRequest(`/api/v1/cards/${id}/revoke`, {
      method: 'POST',
      body: { reason },
    }),

  scanCard: (qrToken, purpose = 'Other', contextId = null) =>
    apiRequest('/api/v1/cards/scan', {
      method: 'POST',
      body: { qrToken, purpose, contextId },
    }),

  // Borrow
  listBorrowPosts: () => apiRequest('/api/v1/borrow/posts'),

  listMyBorrowPosts: () => apiRequest('/api/v1/borrow/posts/me'),

  getBorrowPost: (id) => apiRequest(`/api/v1/borrow/posts/${id}`),

  createBorrowPost: (payload) =>
    apiRequest('/api/v1/borrow/posts', {
      method: 'POST',
      body: payload,
    }),

  createBorrowOffer: (postId, message) =>
    apiRequest(`/api/v1/borrow/posts/${postId}/offers`, {
      method: 'POST',
      body: { message: message || null },
    }),

  listBorrowOffers: (postId) => apiRequest(`/api/v1/borrow/posts/${postId}/offers`),

  acceptBorrowOffer: (id) =>
    apiRequest(`/api/v1/borrow/offers/${id}/accept`, { method: 'POST' }),

  declineBorrowOffer: (id) =>
    apiRequest(`/api/v1/borrow/offers/${id}/decline`, { method: 'POST' }),

  listMyBorrowOffers: () => apiRequest('/api/v1/borrow/offers/me'),

  createBorrowHandover: (payload) =>
    apiRequest('/api/v1/borrow/handovers', {
      method: 'POST',
      body: payload,
    }),

  listBorrowHandovers: () => apiRequest('/api/v1/borrow/handovers/me'),
}
