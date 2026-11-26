/**
 * Feature visibility switches for the mobile app.
 *
 * Features switched off here stay fully implemented — screens, API clients and
 * navigation branches remain in the codebase — but their home entries, routes,
 * dashboard tiles, dashboard activity and cross-links are not rendered.
 * Flip a flag to `true` to surface the feature again.
 *
 * Keep in sync with web/src/features.js.
 */
export const FEATURES = {
  scanId: true,
  faceVerification: true,
  borrowingLending: true,
};

const hiddenStatKeys = [
  ...(FEATURES.scanId ? [] : ['scans-today', 'my-scans-today']),
  ...(FEATURES.borrowingLending
    ? []
    : ['my-posts', 'my-offers', 'my-handovers', 'open-borrow-posts']),
];

const hiddenActivityPrefixes = [
  ...(FEATURES.faceVerification ? [] : ['face.']),
  ...(FEATURES.borrowingLending ? [] : ['borrow.']),
];

/** Drop dashboard tiles that belong to a hidden feature. */
export function visibleDashboardStats(stats = []) {
  return stats.filter(stat => !hiddenStatKeys.includes(stat.key));
}

/** Drop audit-feed entries that reveal a hidden feature. */
export function visibleActivity(activity = []) {
  return activity.filter(
    entry =>
      !hiddenActivityPrefixes.some(prefix =>
        String(entry.action ?? '').startsWith(prefix),
      ),
  );
}
