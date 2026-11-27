import {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {launchCamera, launchImageLibrary} from 'react-native-image-picker';
import {api} from '../api/client';
import Badge from '../components/Badge';
import BiometricScannerModal from '../components/BiometricScannerModal';
import PrimaryButton from '../components/PrimaryButton';
import ScreenHeader from '../components/ScreenHeader';
import {requestCameraAccess} from '../permissions';
import {colors} from '../theme';

function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function percent(value) {
  if (value === null || value === undefined) return '—';
  return `${Math.round(Number(value) * 100)}%`;
}

function describeError(error) {
  switch (error.code) {
    case 'FACE_NOT_DETECTED':
      return 'No face was found. Fill the frame with your face, use good lighting and try again.';
    case 'FACE_LIVENESS_FAILED':
      return 'The liveness check failed. Use a live person in front of the camera — photos, printed images and screens are rejected.';
    case 'FACE_QUALITY_LOW':
      return 'The image is too small or blurry. Move closer to the camera, hold still and retry.';
    case 'FACE_CHALLENGE_EXPIRED':
    case 'FACE_CHALLENGE_USED':
      return 'The capture challenge expired. Capture the photo again.';
    case 'FACE_VERIFICATION_LOCKED':
      return 'Too many failed face checks. Wait ten minutes before trying again.';
    case 'FACE_NOT_REGISTERED':
      return 'Register your face before running a verification.';
    case 'FACE_IMAGE_TOO_LARGE':
      return 'The camera image is too large. Try again with a lower resolution.';
    default:
      return error.message || 'The face request failed.';
  }
}

function Detail({label, value, last = false, dark = false}) {
  return (
    <View
      style={[
        styles.detailRow,
        !last && (dark ? styles.darkDetailDivider : styles.detailDivider),
      ]}>
      <Text style={[styles.detailLabel, dark && styles.darkDetailLabel]}>
        {label}
      </Text>
      <Text style={[styles.detailValue, dark && styles.darkDetailValue]}>
        {value}
      </Text>
    </View>
  );
}

export default function FaceScreen({onBack}) {
  const [status, setStatus] = useState(null);
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState('register');
  const [consent, setConsent] = useState(false);
  const [result, setResult] = useState(null);
  const [cameraDenied, setCameraDenied] = useState(false);
  const [scannerVisible, setScannerVisible] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const [nextStatus, nextAttempts] = await Promise.all([
        api.faceStatus(),
        api.faceAttempts(),
      ]);
      setStatus(nextStatus);
      setAttempts(nextAttempts ?? []);
      setMode(nextStatus.isRegistered ? 'verify' : 'register');
    } catch (err) {
      setError(describeError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleBiometricCapture(base64) {
    setError('');
    setResult(null);
    setBusy(true);
    try {
      const challenge = await api.faceChallenge();
      if (mode === 'register') {
        const registered = await api.registerFace(
          base64,
          true,
          challenge.nonce,
        );
        setResult({kind: 'register', ...registered});
      } else {
        const verified = await api.verifyFace(base64, challenge.nonce);
        setResult({kind: 'verify', ...verified});
      }
      setScannerVisible(false);
      await load();
    } catch (err) {
      setError(describeError(err));
      setScannerVisible(false);
    } finally {
      setBusy(false);
    }
  }

  function openBiometricScanner() {
    setError('');
    setResult(null);
    if (mode === 'register' && !consent) {
      setError('Tick the consent box before enrolling your face.');
      return;
    }
    setScannerVisible(true);
  }

  async function capture(modeToRun, fromGallery = false) {
    setError('');
    setResult(null);
    setCameraDenied(false);

    if (modeToRun === 'register' && !consent) {
      setError('Tick the consent box before enrolling your face.');
      return;
    }

    setBusy(true);
    try {
      let photo;
      if (fromGallery) {
        photo = await launchImageLibrary({
          mediaType: 'photo',
          includeBase64: true,
          maxWidth: 1024,
          maxHeight: 1024,
          quality: 0.85,
        });
      } else {
        const allowed = await requestCameraAccess({
          title: 'Face camera access',
          message:
            'CampusKey uses the front camera to enrol and verify your face. The photo is processed in memory and is never stored on this device.',
        });

        if (!allowed) {
          setCameraDenied(true);
          setError(
            'Camera permission was denied. Allow camera access in Settings, then try again.',
          );
          return;
        }

        photo = await launchCamera({
          mediaType: 'photo',
          cameraType: 'front',
          includeBase64: true,
          maxWidth: 1024,
          maxHeight: 1024,
          quality: 0.85,
          saveToPhotos: false,
        });
      }

      if (photo.didCancel) return;

      if (photo.errorCode) {
        throw new Error(
          photo.errorCode === 'camera_unavailable'
            ? 'The camera is not available on this device.'
            : photo.errorMessage ?? 'The camera could not take a photo.',
        );
      }

      const base64 = photo.assets?.[0]?.base64;
      if (!base64) {
        throw new Error('No image data was received. Try again.');
      }

      const challenge = await api.faceChallenge();

      if (modeToRun === 'register') {
        const registered = await api.registerFace(
          base64,
          true,
          challenge.nonce,
        );
        setResult({kind: 'register', ...registered});
      } else {
        const verified = await api.verifyFace(base64, challenge.nonce);
        setResult({kind: 'verify', ...verified});
      }

      await load();
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  }

  const registered = status?.isRegistered;
  const locked = status?.isVerificationLocked;

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Biometric Passkey"
        subtitle="SMART CAMPUS GATEWAY"
        onBack={onBack}
      />

      {loading && !status ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.blue} />
          <Text style={styles.muted}>Reading your face profile…</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {cameraDenied ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => Linking.openSettings()}
              style={({pressed}) => pressed && styles.pressed}>
              <Text style={styles.settingsLink}>Open app settings</Text>
            </Pressable>
          ) : null}

          <View style={styles.summaryCard}>
            <View style={styles.summaryTop}>
              <View>
                <Text style={styles.eyebrow}>Biometric identity</Text>
                <Text style={styles.summaryTitle}>
                  {registered ? 'Face enrolled' : 'Register your face'}
                </Text>
              </View>
              <Badge status={registered ? 'Active' : 'Pending'} />
            </View>
            <Text style={styles.summaryMuted}>
              CampusKey checks that a live person is present, then compares a 512-D
              face embedding with your enrolled profile. The raw photo is analysed
              in memory and never stored.
            </Text>
            <Detail
              label="Engine"
              value={
                status?.engineReady
                  ? `${status.modelName ?? 'ONNX'} ready`
                  : 'Models unavailable'
              }
            />
            <Detail
              label="Enrolled"
              value={
                registered ? formatDateTime(status.registeredAtUtc) : 'Not yet'
              }
            />
            <Detail
              label="Liveness / quality"
              value={
                registered
                  ? `${percent(status.enrollmentLivenessScore)} / ${percent(
                      status.enrollmentQualityScore,
                    )}`
                  : '—'
              }
            />
            <Detail
              label="Failed checks (24h)"
              value={String(status?.failedAttemptsLast24Hours ?? 0)}
              last
            />
          </View>

          {!status?.engineReady ? (
            <Text style={styles.error}>
              The API could not load the face models. Run
              scripts/fetch-face-models.ps1 and restart the API.
            </Text>
          ) : null}

          {locked ? (
            <Text style={styles.error}>
              Verification is locked after repeated failures. Try again in ten
              minutes.
            </Text>
          ) : null}

          <View style={styles.card}>
            <View style={styles.cardHeading}>
              <View style={styles.cardHeadingCopy}>
                <Text style={styles.cardTitle}>
                  {mode === 'register' ? 'Enrol your face' : 'Verify your face'}
                </Text>
                <Text style={styles.muted}>
                  {mode === 'register'
                    ? 'Use the front camera in a well-lit room. Only your face should fill the frame.'
                    : 'Confirm it is really you before opening your digital identity.'}
                </Text>
              </View>
              {registered ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setMode(mode === 'register' ? 'verify' : 'register');
                    setResult(null);
                    setError('');
                  }}
                  style={({pressed}) => pressed && styles.pressed}>
                  <Text style={styles.link}>
                    {mode === 'register' ? 'Verify' : 'Re-enrol'}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {mode === 'register' ? (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{checked: consent}}
                onPress={() => setConsent(value => !value)}
                style={({pressed}) => [
                  styles.consent,
                  pressed && styles.pressed,
                ]}>
                <View
                  style={[styles.checkbox, consent && styles.checkboxOn]}>
                  {consent ? <Text style={styles.checkboxMark}>✓</Text> : null}
                </View>
                <Text style={styles.consentText}>
                  I consent to CampusKey storing a protected face embedding for
                  identity verification. I can re-enrol or ask an administrator
                  to remove it.
                </Text>
              </Pressable>
            ) : null}

            <PrimaryButton
              title={
                busy
                  ? 'Checking…'
                  : mode === 'register'
                    ? '⚡ Open Biometric Camera & Enrol'
                    : '⚡ Open Biometric Camera & Verify'
              }
              busy={busy}
              disabled={
                !status?.engineReady ||
                locked ||
                (mode === 'register' && !consent)
              }
              onPress={openBiometricScanner}
            />

            <Pressable
              accessibilityRole="button"
              disabled={
                !status?.engineReady ||
                locked ||
                (mode === 'register' && !consent) ||
                busy
              }
              onPress={() => capture(mode, true)}
              style={({pressed}) => [
                styles.galleryButton,
                pressed && styles.pressed,
                (!status?.engineReady ||
                  locked ||
                  (mode === 'register' && !consent) ||
                  busy) &&
                  styles.galleryButtonDisabled,
              ]}>
              <Text style={styles.galleryButtonText}>
                📁 Choose photo from library
              </Text>
            </Pressable>

            <Text style={styles.hint}>
              The native camera opens in front-camera mode. CampusKey never saves
              the photo on this device.
            </Text>
          </View>

          {result ? (
            <View
              style={[
                styles.card,
                result.success === false ? styles.failureCard : styles.successCard,
              ]}>
              <View style={styles.resultHeader}>
                <Text
                  style={
                    result.success === false
                      ? styles.resultStatusFail
                      : styles.resultStatusSuccess
                  }>
                  {result.kind === 'register'
                    ? '✓ ENROLMENT SUCCESSFUL'
                    : result.success
                      ? '✓ BIOMETRIC VERIFIED'
                      : '✕ VERIFICATION FAILED'}
                </Text>
              </View>
              <Text
                style={[
                  styles.cardTitle,
                  result.success !== false && styles.successTitle,
                ]}>
                {result.kind === 'register'
                  ? 'Face Profile Enrolled'
                  : result.success
                    ? 'Identity Verified'
                    : 'Verification Failed'}
              </Text>

              <Detail
                label="Liveness"
                value={percent(result.livenessScore)}
                dark
              />
              <Detail label="Quality" value={percent(result.qualityScore)} dark />
              <Detail
                label="Detection"
                value={percent(result.detectionScore)}
                dark
              />
              {result.kind === 'verify' ? (
                <Detail
                  label="Similarity"
                  value={percent(result.similarity)}
                  dark
                />
              ) : null}
              {result.failureReason ? (
                <Detail
                  label="Reason"
                  value={result.failureReason.replaceAll('_', ' ').toLowerCase()}
                  dark
                  last
                />
              ) : null}

              <Text style={styles.hint}>
                {result.kind === 'register'
                  ? 'Your protected embedding is active on web and mobile.'
                  : `Checked ${formatDateTime(result.verifiedAtUtc)}`}
              </Text>

              {result.kind === 'verify' && result.success === false ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setMode('register');
                    setConsent(true);
                    setResult(null);
                    setError('');
                  }}
                  style={({pressed}) => [
                    styles.retryReenrolBtn,
                    pressed && styles.pressed,
                  ]}>
                  <Text style={styles.retryReenrolBtnText}>
                    🔄 Re-enrol with your current face
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          <View style={styles.card}>
            <View style={styles.cardHeading}>
              <Text style={styles.cardTitle}>Recent attempts</Text>
              <Text style={styles.hint}>Last 10</Text>
            </View>

            {attempts.length ? (
              attempts.map(attempt => (
                <View key={attempt.id} style={styles.attemptRow}>
                  <View
                    style={[
                      styles.attemptDot,
                      attempt.success ? styles.ok : styles.fail,
                    ]}
                  />
                  <View style={styles.attemptCopy}>
                    <Text style={styles.attemptTitle}>
                      {attempt.success
                        ? 'Verified'
                        : attempt.failureReason
                          ? attempt.failureReason
                              .replaceAll('_', ' ')
                              .toLowerCase()
                          : 'Failed'}
                    </Text>
                    <Text style={styles.hint}>
                      {attempt.purpose} ·{' '}
                      {formatDateTime(attempt.attemptedAtUtc)}
                      {attempt.livenessScore !== null &&
                      attempt.livenessScore !== undefined
                        ? ` · liveness ${percent(attempt.livenessScore)}`
                        : ''}
                    </Text>
                  </View>
                </View>
              ))
            ) : (
              <Text style={styles.muted}>
                No face checks yet. Your first capture will appear here.
              </Text>
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Privacy</Text>
            <Text style={styles.muted}>
              The uploaded image is processed in memory by the API and discarded.
              Only an encrypted 512-D embedding, liveness score and quality score
              are stored. Every check is audit-logged, and five failures in ten
              minutes lock verification.
            </Text>
          </View>
        </ScrollView>
      )}

      <BiometricScannerModal
        visible={scannerVisible}
        mode={mode}
        busy={busy}
        onCapture={handleBiometricCapture}
        onClose={() => setScannerVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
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
  summaryCard: {
    backgroundColor: colors.navySoft,
    borderRadius: 18,
    padding: 18,
    gap: 10,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  summaryTitle: {
    color: '#ffffff',
    fontSize: 21,
    fontWeight: '800',
    marginTop: 2,
  },
  eyebrow: {
    color: colors.sky,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 8,
  },
  detailDivider: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.14)',
  },
  detailLabel: {
    color: 'rgba(226, 232, 240, 0.72)',
    fontSize: 12,
  },
  detailValue: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'right',
  },
  darkDetailDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  darkDetailLabel: {
    color: colors.muted,
  },
  darkDetailValue: {
    color: colors.text,
  },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  failureCard: {
    borderColor: '#fecaca',
    backgroundColor: '#fff7f7',
  },
  successCard: {
    borderColor: '#10B981',
    backgroundColor: '#F0FDF4',
    borderWidth: 1.5,
  },
  resultHeader: {
    marginBottom: 2,
  },
  resultStatusSuccess: {
    color: '#059669',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  resultStatusFail: {
    color: colors.danger,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  successTitle: {
    color: '#065F46',
  },
  retryReenrolBtn: {
    backgroundColor: colors.blue,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  retryReenrolBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  cardHeading: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardHeadingCopy: {
    flex: 1,
    gap: 4,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  summaryMuted: {
    color: 'rgba(240, 245, 255, 0.88)',
    fontSize: 12,
    lineHeight: 18,
  },
  muted: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  hint: {
    color: colors.muted,
    fontSize: 10,
    lineHeight: 15,
  },
  link: {
    color: colors.blue,
    fontSize: 12,
    fontWeight: '800',
  },
  galleryButton: {
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: colors.blue,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  galleryButtonDisabled: {
    borderColor: colors.line,
    opacity: 0.5,
  },
  galleryButtonText: {
    color: colors.blue,
    fontSize: 13,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.65,
  },
  consent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
    flexShrink: 0,
  },
  checkboxOn: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  checkboxMark: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 15,
  },
  consentText: {
    flex: 1,
    color: colors.muted,
    fontSize: 11,
    lineHeight: 17,
  },
  error: {
    backgroundColor: colors.dangerBg,
    color: colors.danger,
    borderRadius: 10,
    padding: 11,
    fontSize: 12,
    lineHeight: 18,
  },
  settingsLink: {
    color: colors.blue,
    fontSize: 13,
    fontWeight: '700',
  },
  attemptRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  attemptDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 5,
  },
  ok: {
    backgroundColor: colors.success,
  },
  fail: {
    backgroundColor: colors.danger,
  },
  attemptCopy: {
    flex: 1,
    gap: 2,
  },
  attemptTitle: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
});
