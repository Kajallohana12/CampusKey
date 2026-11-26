import {useCallback, useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {api} from '../api/client';
import Badge from '../components/Badge';
import PrimaryButton from '../components/PrimaryButton';
import ScreenHeader from '../components/ScreenHeader';
import {colors} from '../theme';

const STATUS_COPY = {
  NotRequested: {
    icon: 'CK',
    title: 'Get your digital CampusKey ID',
    body: 'Apply once. Your department reviews the request, then your card, rotating QR and campus identity are available on web and mobile.',
  },
  Pending: {
    icon: '◷',
    title: 'Your application is with your department',
    body: 'You can open the card as soon as a Department Admin approves the request.',
  },
  Rejected: {
    icon: '!',
    title: 'Your application needs attention',
    body: 'Read the reviewer feedback below, resolve the issue, then submit a new request.',
  },
  Revoked: {
    icon: '!',
    title: 'This card has been revoked',
    body: 'The old card and QR are no longer valid. Contact your department, then apply for a replacement.',
  },
  Expired: {
    icon: '◷',
    title: 'This card has expired',
    body: 'Apply for a replacement to restore your digital ID and rotating QR.',
  },
};

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function initials(name) {
  return (name ?? '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join('');
}

export default function MyCardScreen({user, onBack}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [qr, setQr] = useState(null);
  const [qrError, setQrError] = useState('');
  const [seconds, setSeconds] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const [qrOpen, setQrOpen] = useState(false);
  const {width, height} = useWindowDimensions();
  // The modal has 12 dp of backdrop padding and 12 dp of card padding on
  // each side. Keep the image inside that content area so the whole quiet
  // zone remains visible to a laptop webcam.
  const qrModalSize = Math.min(width - 48, height - 160, 520);
  const sweep = useRef(new Animated.Value(0)).current;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await api.myCard());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(700),
        Animated.timing(sweep, {
          toValue: 1,
          duration: 4500,
          useNativeDriver: true,
        }),
      ]),
    );

    loop.start();
    return () => loop.stop();
  }, [sweep]);

  const activeCard = data?.card?.status === 'Active' ? data.card : null;
  const activeCardId = activeCard?.id;

  useEffect(() => {
    if (!activeCardId) {
      setQr(null);
      setQrError('');
      setSeconds(0);
      return undefined;
    }

    let cancelled = false;
    let rotateTimer;
    let tickTimer;

    async function refreshQr() {
      try {
        const next = await api.myCardQr();
        if (cancelled) return;
        setQr(next);
        setQrError('');
        setSeconds(
          Math.max(
            0,
            Math.round(
              (new Date(next.expiresAtUtc).getTime() - Date.now()) / 1000,
            ),
          ),
        );
      } catch (err) {
        if (!cancelled) setQrError(err.message);
      }
    }

    refreshQr();
    rotateTimer = setInterval(refreshQr, 50000);
    tickTimer = setInterval(
      () => setSeconds(value => (value > 0 ? value - 1 : 0)),
      1000,
    );

    return () => {
      cancelled = true;
      clearInterval(rotateTimer);
      clearInterval(tickTimer);
    };
  }, [activeCardId, refreshKey]);

  async function requestCard() {
    setBusy(true);
    setError('');
    try {
      await api.requestCard();
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const sweepX = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: [-280, 460],
  });
  const sweepOpacity = sweep.interpolate({
    inputRange: [0, 0.15, 0.55, 1],
    outputRange: [0, 0.85, 0.5, 0],
  });

  const status = data?.status ?? 'NotRequested';
  const copy = STATUS_COPY[status] ?? STATUS_COPY.NotRequested;
  const rejected = status === 'Rejected';
  const pending = status === 'Pending';
  const canRequest = data?.canRequest ?? status === 'NotRequested';
  const displayName = data?.studentName ?? user.fullName ?? user.username;
  const regNo = data?.regNo ?? user.studentProfile?.regNo ?? user.username;

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Digital Student ID Card"
        subtitle="UNIVERSITY"
        onBack={onBack}
        right={
          <Pressable
            accessibilityRole="button"
            disabled={loading}
            hitSlop={10}
            onPress={load}
            style={({pressed}) => [
              styles.headerRefreshPill,
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.headerRefreshText, loading && styles.refreshDisabled]}>
              ↻ Sync
            </Text>
          </Pressable>
        }
      />

      {loading && !data ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.blue} />
          <Text style={styles.muted}>Loading your digital card…</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {error ? <Text style={styles.error}>{error}</Text> : null}

          {activeCard ? (
            <>
              <View style={styles.digitalCard}>
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.livenessRibbon,
                    {
                      opacity: sweepOpacity,
                      transform: [{translateX: sweepX}, {rotate: '18deg'}],
                    },
                  ]}
                />
                <View style={styles.cardGlow} />

                {/* Top Official University Header */}
                <View style={styles.cardHead}>
                  <View style={styles.brand}>
                    <View style={styles.brandMark}>
                      <Text style={styles.brandMarkText}>U</Text>
                    </View>
                    <View>
                      <View style={{flexDirection: 'row', alignItems: 'center', gap: 4}}>
                        <Text style={{fontSize: 9, fontWeight: '800', letterSpacing: 1.2, color: '#FCD34D', textTransform: 'uppercase'}}>
                          UNIVERSITY
                        </Text>
                        <Text style={{fontSize: 9, color: 'rgba(255,255,255,0.4)'}}>·</Text>
                        <Text style={{fontSize: 9, fontWeight: '700', letterSpacing: 0.8, color: '#93C5FD'}}>
                          DUID
                        </Text>
                      </View>
                      <Text style={styles.brandName}>CampusKey</Text>
                      <Text style={styles.brandSub}>Official Student Identity Card</Text>
                    </View>
                  </View>
                  <View style={styles.livePill}>
                    <View style={styles.liveDot} />
                    <Text style={styles.liveText}>Live Card</Text>
                  </View>
                </View>

                {/* EMV Smart Chip & Security Micro-Line */}
                <View style={styles.chipRow}>
                  <View style={styles.emvChip}>
                    <View style={styles.emvChipInner} />
                    <View style={styles.emvChipLine1} />
                    <View style={styles.emvChipLine2} />
                  </View>
                  <View style={styles.contactlessIconWrap}>
                    <Text style={styles.contactlessIcon}>📡 NFC / QR SMART PASS</Text>
                  </View>
                </View>

                {/* Student Photo & Dossier Details */}
                <View style={styles.identityRow}>
                  <View style={styles.photo}>
                    <Text style={styles.photoText}>
                      {initials(displayName)}
                    </Text>
                    <View style={styles.photoVerifiedBadge}>
                      <Text style={styles.photoVerifiedText}>VERIFIED</Text>
                    </View>
                  </View>
                  <View style={styles.identityCopy}>
                    <Text style={styles.overline}>UNDERGRADUATE SCHOLAR</Text>
                    <Text style={styles.cardName}>{displayName.toUpperCase()}</Text>
                    <View style={styles.regBadgeRow}>
                      <Text style={styles.cardRegBadge}>REG: {regNo}</Text>
                    </View>
                    <Text style={styles.cardDepartment}>
                      {data.departmentName ?? 'Faculty of Computing & Engineering'}
                    </Text>
                  </View>
                </View>

                {/* Rotating HMAC-SHA256 Cryptographic QR Block */}
                <View style={styles.qrBlock}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Enlarge the rotating CampusKey card QR"
                    disabled={!qr?.imageDataUrl}
                    onPress={() => setQrOpen(true)}
                    style={({pressed}) => [styles.qrContainer, pressed && styles.pressed]}>
                    {qr?.imageDataUrl ? (
                      <Image
                        accessibilityLabel="Rotating CampusKey card QR"
                        source={{uri: qr.imageDataUrl}}
                        resizeMode="contain"
                        style={styles.qr}
                      />
                    ) : (
                      <View style={[styles.qr, styles.qrLoading]}>
                        <Text style={styles.qrLoadingText}>
                          {qrError ? 'QR unavailable' : 'Generating QR…'}
                        </Text>
                      </View>
                    )}
                  </Pressable>
                  <View style={styles.qrCopy}>
                    <View style={styles.qrTagRow}>
                      <Text style={styles.qrSecurityTag}>HMAC-SHA256</Text>
                    </View>
                    <Text style={styles.qrTitle}>Rotating Secure QR</Text>
                    <Text style={styles.qrHint}>
                      {qr
                        ? `⏱ Refreshes in ${seconds}s`
                        : 'Cryptographic time-token'}
                    </Text>
                    {qr?.imageDataUrl ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityHint="Opens the QR at full size for a laptop scanner"
                        onPress={() => setQrOpen(true)}
                        style={({pressed}) => [
                          styles.qrEnlargeButton,
                          pressed && styles.pressed,
                        ]}>
                        <Text style={styles.qrEnlargeHint}>
                          🔍 Full-screen pass ›
                        </Text>
                      </Pressable>
                    ) : null}
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setRefreshKey(value => value + 1)}
                      style={({pressed}) => [
                        styles.qrButton,
                        pressed && styles.pressed,
                      ]}>
                      <Text style={styles.qrButtonLabel}>↻ Force refresh</Text>
                    </Pressable>
                    {qrError ? (
                      <Text style={styles.qrError}>{qrError}</Text>
                    ) : null}
                  </View>
                </View>

                {/* Physical Card Footer Serial & Validity */}
                <View style={styles.cardFoot}>
                  <View style={styles.footItem}>
                    <Text style={styles.footLabel}>CARD SERIAL NUMBER</Text>
                    <Text selectable style={styles.footValue}>
                      {activeCard.cardNumber}
                    </Text>
                  </View>
                  <View style={styles.footItem}>
                    <Text style={styles.footLabel}>VALID UNTIL</Text>
                    <Text style={styles.footValue}>
                      {formatDate(activeCard.expiresAtUtc)}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.helpCard}>
                <Text style={styles.helpTitle}>How the rotating QR works</Text>
                <Text style={styles.muted}>
                  Each code is signed for this card only and expires after 60
                  seconds. Security guards and campus staff verify it against
                  CampusKey before trusting the identity.
                </Text>
              </View>
            </>
          ) : (
            <View style={styles.applicationCard}>
              <View style={styles.applicationTop}>
                <View style={styles.applicationIcon}>
                  <Text style={styles.applicationIconText}>{copy.icon}</Text>
                </View>
                <Badge status={status} />
              </View>

              <Text style={styles.eyebrow}>Card application</Text>
              <Text style={styles.applicationTitle}>{copy.title}</Text>
              <Text style={styles.muted}>{copy.body}</Text>

              {rejected && data?.latestRequest?.rejectionReason ? (
                <View style={styles.rejectionBox}>
                  <Text style={styles.rejectionLabel}>Reviewer feedback</Text>
                  <Text style={styles.rejectionText}>
                    {data.latestRequest.rejectionReason}
                  </Text>
                </View>
              ) : null}

              {pending && data?.latestRequest ? (
                <View style={styles.pendingBox}>
                  <Text style={styles.pendingLabel}>Requested</Text>
                  <Text style={styles.pendingValue}>
                    {formatDate(data.latestRequest.requestedAtUtc)}
                  </Text>
                  <Text style={styles.pendingLabel}>Department</Text>
                  <Text style={styles.pendingValue}>
                    {data.latestRequest.departmentName ?? '—'}
                  </Text>
                </View>
              ) : null}

              {canRequest ? (
                <PrimaryButton
                  title={
                    status === 'NotRequested'
                      ? 'Apply for my digital card'
                      : 'Apply for a new card'
                  }
                  busy={busy}
                  onPress={requestCard}
                />
              ) : null}
            </View>
          )}
        </ScrollView>
      )}

      <Modal
        visible={qrOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setQrOpen(false)}>
        <View style={styles.qrModalBackdrop}>
          <View style={styles.qrModalCard}>
            <Text style={styles.qrModalEyebrow}>CampusKey · Student</Text>
            <Text style={styles.qrModalName}>{displayName}</Text>
            <Text style={styles.qrModalReg}>{regNo}</Text>
            {qr?.imageDataUrl ? (
              <Image
                accessibilityLabel="Large rotating CampusKey card QR"
                source={{uri: qr.imageDataUrl}}
                resizeMode="contain"
                style={[
                  styles.qrModalImage,
                  {width: qrModalSize, height: qrModalSize},
                ]}
              />
            ) : null}
            <Text style={styles.qrModalHint}>
              Hold the phone steady in front of the scanner. Refreshes in{' '}
              {seconds}s.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setQrOpen(false)}
              style={({pressed}) => [
                styles.qrModalButton,
                pressed && styles.pressed,
              ]}>
              <Text style={styles.qrModalButtonLabel}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  refresh: {
    color: colors.sky,
    fontSize: 13,
    fontWeight: '700',
  },
  headerRefreshPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  headerRefreshText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  refreshDisabled: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.65,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  content: {
    padding: 18,
    paddingBottom: 40,
    gap: 14,
  },
  error: {
    backgroundColor: colors.dangerBg,
    color: colors.danger,
    borderRadius: 10,
    padding: 11,
    fontSize: 13,
    lineHeight: 19,
  },
  muted: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  digitalCard: {
    overflow: 'hidden',
    borderRadius: 22,
    padding: 18,
    backgroundColor: colors.navySoft,
    gap: 16,
  },
  cardGlow: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    right: -90,
    top: -120,
    backgroundColor: 'rgba(56, 189, 248, 0.17)',
  },
  livenessRibbon: {
    position: 'absolute',
    top: -120,
    left: 0,
    width: 92,
    height: 560,
    backgroundColor: 'rgba(186, 230, 253, 0.55)',
    borderRadius: 40,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  brandMark: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  brandName: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  brandSub: {
    color: 'rgba(226, 232, 240, 0.66)',
    fontSize: 9,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.4)',
    backgroundColor: 'rgba(4, 120, 87, 0.28)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34d399',
  },
  liveText: {
    color: '#d1fae5',
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  photo: {
    width: 78,
    height: 94,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.42)',
    backgroundColor: 'rgba(37, 99, 235, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  photoVerifiedBadge: {
    position: 'absolute',
    bottom: -6,
    backgroundColor: '#10B981',
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderWidth: 1,
    borderColor: '#ffffff',
  },
  photoVerifiedText: {
    color: '#ffffff',
    fontSize: 7.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  emvChip: {
    width: 36,
    height: 28,
    borderRadius: 6,
    backgroundColor: '#F59E0B',
    borderWidth: 1.5,
    borderColor: '#D97706',
    position: 'relative',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emvChipInner: {
    width: 18,
    height: 14,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: 2,
  },
  emvChipLine1: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '50%',
    width: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
  },
  emvChipLine2: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    height: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
  },
  contactlessIconWrap: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  contactlessIcon: {
    fontSize: 9,
    fontWeight: '700',
    color: '#93C5FD',
    letterSpacing: 0.5,
  },
  regBadgeRow: {
    flexDirection: 'row',
    marginTop: 2,
  },
  cardRegBadge: {
    color: '#FCD34D',
    fontSize: 11,
    fontWeight: '800',
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 0.8,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    letterSpacing: 0.5,
  },
  qrContainer: {
    borderRadius: 10,
    overflow: 'hidden',
  },
  qrTagRow: {
    flexDirection: 'row',
    marginBottom: 2,
  },
  qrSecurityTag: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#34D399',
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 0.5,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    letterSpacing: 0.5,
  },
  photoText: {
    color: '#ffffff',
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: 1,
  },
  identityCopy: {
    flex: 1,
    gap: 2,
  },
  overline: {
    color: '#bae6fd',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  cardName: {
    color: '#ffffff',
    fontSize: 21,
    fontWeight: '800',
    lineHeight: 25,
  },
  cardReg: {
    color: '#bae6fd',
    fontSize: 12,
    fontWeight: '600',
  },
  cardDepartment: {
    color: 'rgba(226, 232, 240, 0.76)',
    fontSize: 11,
  },
  qrBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: 'rgba(8, 26, 51, 0.38)',
    borderRadius: 16,
    padding: 12,
  },
  qr: {
    width: 164,
    height: 164,
    borderRadius: 10,
    backgroundColor: '#ffffff',
  },
  qrLoading: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 255, 255, 0.4)',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  qrLoadingText: {
    color: '#e2e8f0',
    fontSize: 10,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  qrCopy: {
    flex: 1,
    gap: 4,
  },
  qrTitle: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  qrHint: {
    color: 'rgba(226, 232, 240, 0.74)',
    fontSize: 11,
  },
  qrButton: {
    alignSelf: 'flex-start',
    marginTop: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  qrButtonLabel: {
    color: '#e0f2fe',
    fontSize: 10,
    fontWeight: '700',
  },
  qrError: {
    color: '#fecaca',
    fontSize: 10,
    lineHeight: 14,
  },
  qrEnlargeButton: {
    alignSelf: 'flex-start',
    marginTop: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.55)',
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  qrEnlargeHint: {
    color: colors.sky,
    fontSize: 10,
    fontWeight: '800',
  },
  qrModalBackdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    backgroundColor: 'rgba(2, 6, 23, 0.86)',
  },
  qrModalCard: {
    width: '100%',
    maxWidth: 620,
    alignItems: 'center',
    gap: 8,
    borderRadius: 20,
    padding: 12,
    backgroundColor: '#ffffff',
  },
  qrModalEyebrow: {
    color: colors.blue,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  qrModalName: {
    color: colors.navy,
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  qrModalReg: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  qrModalImage: {
    marginVertical: 6,
    borderRadius: 12,
    backgroundColor: '#ffffff',
  },
  qrModalHint: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
  },
  qrModalButton: {
    marginTop: 4,
    borderRadius: 10,
    paddingHorizontal: 22,
    paddingVertical: 10,
    backgroundColor: colors.blue,
  },
  qrModalButtonLabel: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  cardFoot: {
    flexDirection: 'row',
    gap: 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.18)',
    paddingTop: 12,
  },
  footItem: {
    flex: 1,
    gap: 2,
  },
  footLabel: {
    color: 'rgba(226, 232, 240, 0.62)',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  footValue: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  helpCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    padding: 16,
    gap: 6,
  },
  helpTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  applicationCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
    padding: 18,
    gap: 12,
  },
  applicationTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  applicationIcon: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applicationIconText: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '800',
  },
  eyebrow: {
    color: colors.blue,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  applicationTitle: {
    color: colors.text,
    fontSize: 21,
    fontWeight: '800',
    lineHeight: 26,
  },
  rejectionBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: 10,
    padding: 12,
    gap: 3,
  },
  rejectionLabel: {
    color: colors.danger,
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  rejectionText: {
    color: '#7f1d1d',
    fontSize: 13,
    lineHeight: 18,
  },
  pendingBox: {
    backgroundColor: colors.bg,
    borderRadius: 10,
    padding: 12,
    gap: 2,
  },
  pendingLabel: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  pendingValue: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 5,
  },
});
