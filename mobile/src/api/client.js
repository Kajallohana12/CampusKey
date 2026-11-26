import { API_BASE_URL } from '../config';
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokens,
} from './storage';

async function readBody(response) {
  if (response.status === 204) return null;
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

function toError(response, data) {
  const error = new Error(
    data?.error?.message ?? `Request failed (${response.status})`,
  );
  error.code = data?.error?.code;
  error.status = response.status;
  error.details = data?.error?.details;
  return error;
}

let refreshInFlight = null;

async function tryRefresh() {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) return false;

  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({ refreshToken }),
        });

        if (!response.ok) {
          await clearTokens();
          return false;
        }

        const data = await readBody(response);
        await setTokens(data.accessToken, data.refreshToken);
        return true;
      } catch {
        await clearTokens();
        return false;
      } finally {
        refreshInFlight = null;
      }
    })();
  }

  return refreshInFlight;
}

export async function apiRequest(
  path,
  { method = 'GET', body, auth = true, retry = true } = {},
) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  if (auth) {
    const token = await getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (response.status === 401 && auth && retry && (await getRefreshToken())) {
    const refreshed = await tryRefresh();
    if (refreshed) return apiRequest(path, { method, body, auth, retry: false });
  }

  const data = await readBody(response);
  if (!response.ok) throw toError(response, data);
  return data;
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

  departments: () => apiRequest('/api/v1/departments', {auth: false}),

  submitAdmission: (payload) =>
    apiRequest('/api/v1/admissions', {
      method: 'POST',
      body: payload,
      auth: false,
      retry: false,
    }),

  listAdmissions: (status) =>
    apiRequest(
      `/api/v1/admissions${
        status ? `?status=${encodeURIComponent(status)}` : ''
      }`,
    ),

  approveAdmission: (id) =>
    apiRequest(`/api/v1/admissions/${id}/approve`, {method: 'POST'}),

  rejectAdmission: (id, reason) =>
    apiRequest(`/api/v1/admissions/${id}/reject`, {
      method: 'POST',
      body: {reason},
    }),

  listStudents: () => apiRequest('/api/v1/students'),

  createStudent: (payload) =>
    apiRequest('/api/v1/students', {
      method: 'POST',
      body: payload,
    }),

  // Dashboard
  dashboard: () => apiRequest('/api/v1/dashboard'),

  // Digital card
  requestCard: () =>
    apiRequest('/api/v1/cards/requests', {method: 'POST'}),

  myCard: () => apiRequest('/api/v1/cards/me'),

  myCardQr: () => apiRequest('/api/v1/cards/me/qr'),

  // Face identity
  faceStatus: () => apiRequest('/api/v1/face/status'),

  faceAttempts: () => apiRequest('/api/v1/face/attempts'),

  faceChallenge: () =>
    apiRequest('/api/v1/face/challenge', {method: 'POST'}),

  registerFace: (imageBase64, consent, challengeNonce) =>
    apiRequest('/api/v1/face/register', {
      method: 'POST',
      body: {imageBase64, consent, challengeNonce},
    }),

  verifyFace: (imageBase64, challengeNonce, purpose = 'CardOpen') =>
    apiRequest('/api/v1/face/verify', {
      method: 'POST',
      body: {imageBase64, purpose, challengeNonce},
    }),

  listCardRequests: (status) =>
    apiRequest(
      `/api/v1/cards/requests${
        status ? `?status=${encodeURIComponent(status)}` : ''
      }`,
    ),

  approveCardRequest: (id) =>
    apiRequest(`/api/v1/cards/requests/${id}/approve`, {method: 'POST'}),

  rejectCardRequest: (id, reason) =>
    apiRequest(`/api/v1/cards/requests/${id}/reject`, {
      method: 'POST',
      body: {reason},
    }),

  revokeCard: (id, reason) =>
    apiRequest(`/api/v1/cards/${id}/revoke`, {
      method: 'POST',
      body: {reason},
    }),

  scanCard: (qrToken, purpose = 'Other') =>
    apiRequest('/api/v1/cards/scan', {
      method: 'POST',
      body: {qrToken, purpose},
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

  createBorrowOffer: (postId, payloadOrMessage) => {
    const body =
      typeof payloadOrMessage === 'string'
        ? {message: payloadOrMessage || null}
        : {
            message: payloadOrMessage?.message || null,
            itemPhoto: payloadOrMessage?.itemPhoto || null,
            availableFromUtc: payloadOrMessage?.availableFromUtc || null,
            returnDueUtc: payloadOrMessage?.returnDueUtc || null,
          };
    return apiRequest(`/api/v1/borrow/posts/${postId}/offers`, {
      method: 'POST',
      body,
    });
  },

  listBorrowOffers: (postId) =>
    apiRequest(`/api/v1/borrow/posts/${postId}/offers`),

  acceptBorrowOffer: (id) =>
    apiRequest(`/api/v1/borrow/offers/${id}/accept`, {method: 'POST'}),

  declineBorrowOffer: (id) =>
    apiRequest(`/api/v1/borrow/offers/${id}/decline`, {method: 'POST'}),

  listMyBorrowOffers: () => apiRequest('/api/v1/borrow/offers/me'),

  createBorrowHandover: (payload) =>
    apiRequest('/api/v1/borrow/handovers', {
      method: 'POST',
      body: payload,
    }),

  listBorrowHandovers: () => apiRequest('/api/v1/borrow/handovers/me'),
};
