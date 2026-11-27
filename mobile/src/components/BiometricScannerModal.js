import {useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Easing,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {Camera} from 'react-native-camera-kit';
import {launchCamera, launchImageLibrary} from 'react-native-image-picker';
import {requestCameraAccess} from '../permissions';
import {colors} from '../theme';

const {width: SCREEN_WIDTH, height: SCREEN_HEIGHT} = Dimensions.get('window');
const OVAL_WIDTH = Math.min(SCREEN_WIDTH * 0.74, 290);
const OVAL_HEIGHT = OVAL_WIDTH * 1.38;

export default function BiometricScannerModal({
  visible,
  mode = 'verify', // 'verify' | 'register'
  onCapture,
  onClose,
  busy = false,
}) {
  const [cameraType, setCameraType] = useState('back');
  const [hasPermission, setHasPermission] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [capturing, setCapturing] = useState(false);
  const cameraRef = useRef(null);

  // Animations
  const scanAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const bracketAnim = useRef(new Animated.Value(0.95)).current;

  useEffect(() => {
    if (visible) {
      setCameraError('');
      setCapturing(false);

      // Check permission
      requestCameraAccess({
        title: 'Biometric Camera Access',
        message:
          'CampusKey uses the camera for real-time passive liveness checks and 512-D facial feature verification.',
      }).then(allowed => {
        setHasPermission(allowed);
        if (!allowed) {
          setCameraError(
            'Camera permission is required. Please enable it in Settings.',
          );
        }
      });

      // Continuous laser scan sweep
      const scanLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(scanAnim, {
            toValue: 1,
            duration: 2000,
            easing: Easing.inOut(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(scanAnim, {
            toValue: 0,
            duration: 2000,
            easing: Easing.inOut(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      );
      scanLoop.start();

      // Subtle breathing pulse for brackets & trigger
      const pulseLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(bracketAnim, {
            toValue: 1.03,
            duration: 1400,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(bracketAnim, {
            toValue: 0.97,
            duration: 1400,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
      );
      pulseLoop.start();

      return () => {
        scanLoop.stop();
        pulseLoop.stop();
        scanAnim.setValue(0);
        bracketAnim.setValue(1);
      };
    }
  }, [visible, scanAnim, bracketAnim]);

  const translateY = scanAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [10, OVAL_HEIGHT - 20],
  });

  const laserOpacity = scanAnim.interpolate({
    inputRange: [0, 0.1, 0.9, 1],
    outputRange: [0.3, 0.95, 0.95, 0.3],
  });

  async function handleCapture() {
    if (capturing || busy) return;
    setCapturing(true);
    setCameraError('');

    try {
      let base64 = null;

      // 1. Try native in-app capture via CameraX
      if (cameraRef.current?.capture) {
        try {
          const result = await cameraRef.current.capture();
          if (result?.base64) {
            base64 = result.base64;
          } else if (result?.uri) {
            try {
              const res = await fetch(result.uri);
              const blob = await res.blob();
              base64 = await new Promise(resolve => {
                const reader = new FileReader();
                reader.onloadend = () => {
                  const data = reader.result;
                  if (typeof data === 'string' && data.includes(',')) {
                    resolve(data.split(',')[1]);
                  } else {
                    resolve(null);
                  }
                };
                reader.onerror = () => resolve(null);
                reader.readAsDataURL(blob);
              });
            } catch (blobErr) {
              console.warn('[Biometric] blob read fallback:', blobErr);
            }
          }
        } catch (captureErr) {
          console.warn('[Biometric] in-app capture fallback:', captureErr);
        }
      }

      // 2. Seamless fallback to launchCamera if in-app didn't yield base64
      if (!base64) {
        const photo = await launchCamera({
          mediaType: 'photo',
          cameraType: cameraType,
          includeBase64: true,
          maxWidth: 1024,
          maxHeight: 1024,
          quality: 0.85,
          saveToPhotos: false,
        });

        if (photo.didCancel) {
          setCapturing(false);
          return;
        }

        base64 = photo.assets?.[0]?.base64;
      }

      if (!base64) {
        throw new Error('No image captured. Please hold still and try again.');
      }

      await onCapture(base64);
    } catch (err) {
      setCameraError(err.message || 'Face capture failed. Please retry.');
      setCapturing(false);
    }
  }

  async function handlePickFromGallery() {
    if (capturing || busy) return;
    setCapturing(true);
    setCameraError('');

    try {
      const photo = await launchImageLibrary({
        mediaType: 'photo',
        includeBase64: true,
        maxWidth: 1024,
        maxHeight: 1024,
        quality: 0.85,
      });

      if (photo.didCancel) {
        setCapturing(false);
        return;
      }

      const base64 = photo.assets?.[0]?.base64;
      if (!base64) {
        throw new Error('No photo selected.');
      }

      await onCapture(base64);
    } catch (err) {
      setCameraError(err.message || 'Photo selection failed.');
      setCapturing(false);
    }
  }

  function toggleCamera() {
    setCameraType(curr => (curr === 'front' ? 'back' : 'front'));
  }

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={false}
      onRequestClose={onClose}>
      <StatusBar barStyle="light-content" backgroundColor="#050E1F" />
      <View style={styles.container}>
        {/* Full Screen Camera Viewport */}
        <View style={StyleSheet.absoluteFillObject}>
          {hasPermission ? (
            <Camera
              key={cameraType}
              ref={cameraRef}
              style={StyleSheet.absoluteFillObject}
              cameraType={cameraType}
              onError={e => {
                const msg = e.nativeEvent?.errorMessage || '';
                console.warn('Camera error:', msg);
                if (
                  msg.includes('No available camera') &&
                  cameraType === 'front'
                ) {
                  setCameraType('back');
                } else {
                  setCameraError(msg || 'Camera error');
                }
              }}
            />
          ) : (
            <View style={styles.noCameraFallback}>
              <Text style={styles.noCameraText}>
                {cameraError || 'Waiting for camera permission…'}
              </Text>
            </View>
          )}
        </View>

        {/* Executive Mask Cutout Overlay */}
        <SafeAreaView style={styles.safeArea}>
          {/* Top Bar Header */}
          <View style={styles.topBar}>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={({pressed}) => [styles.pillBtn, pressed && styles.pressed]}>
              <Text style={styles.pillBtnText}>✕ Close</Text>
            </Pressable>

            <View style={styles.headerBadgeWrap}>
              <View style={styles.badgeRow}>
                <View style={styles.livePulseDot} />
                <Text style={styles.badgeMicro}>SECURE AI BIOMETRIC</Text>
              </View>
              <Text style={styles.headerTitle}>
                {mode === 'register' ? 'Enroll Face Profile' : 'Facial Passkey'}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={toggleCamera}
              style={({pressed}) => [styles.pillBtn, pressed && styles.pressed]}>
              <Text style={styles.pillBtnText}>⟲ Flip</Text>
            </Pressable>
          </View>

          {/* Central Biometric Targeting Viewport */}
          <View style={styles.centerSection}>
            {/* Top Guidance Pill */}
            <View style={styles.guidancePill}>
              <Text style={styles.guidanceTitle}>
                {capturing || busy
                  ? 'Analyzing facial biometrics…'
                  : 'Position your face inside the oval'}
              </Text>
              <Text style={styles.guidanceSubtitle}>
                {capturing || busy
                  ? 'Verifying liveness & 512-D neural cosine similarity'
                  : 'Look directly at the lens · Hold steady'}
              </Text>
            </View>

            {/* The Biometric Oval Reticle with HUD Elements */}
            <View style={styles.reticleContainer}>
              {/* Outer HUD Corner Precision Brackets */}
              <Animated.View
                style={[
                  styles.bracketWrapper,
                  {transform: [{scale: bracketAnim}]},
                ]}>
                <View style={[styles.cornerBracket, styles.bracketTL]} />
                <View style={[styles.cornerBracket, styles.bracketTR]} />
                <View style={[styles.cornerBracket, styles.bracketBL]} />
                <View style={[styles.cornerBracket, styles.bracketBR]} />
              </Animated.View>

              {/* The Biometric Face Guide Oval */}
              <View
                style={[
                  styles.biometricOval,
                  (capturing || busy) && styles.biometricOvalActive,
                ]}>
                {/* Center Crosshair Alignment Guides */}
                <View style={styles.crosshairH} />
                <View style={styles.crosshairV} />

                {/* Animated Sweeping Laser Line with Beam Glow */}
                <Animated.View
                  style={[
                    styles.laserBeam,
                    (capturing || busy) && styles.laserBeamActive,
                    {
                      opacity: laserOpacity,
                      transform: [{translateY}],
                    },
                  ]}
                />
              </View>

              {/* Cardinal Alignment Ticks */}
              <View style={[styles.cardinalTick, styles.tickTop]} />
              <View style={[styles.cardinalTick, styles.tickBottom]} />
              <View style={[styles.cardinalTick, styles.tickLeft]} />
              <View style={[styles.cardinalTick, styles.tickRight]} />
            </View>

            {/* AI Architecture Trust Pill */}
            <View style={styles.telemetryPill}>
              <Text style={styles.telemetryText}>
                ⚡ RFB-320 · MiniFASNetV2 Liveness · ArcFace 512-D
              </Text>
            </View>
          </View>

          {/* Error Banner */}
          {cameraError ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{cameraError}</Text>
            </View>
          ) : null}

          {/* Bottom Executive Action Dock */}
          <View style={styles.bottomDock}>
            {/* FinTech Dual-Ring Circular Shutter Trigger */}
            <Pressable
              accessibilityRole="button"
              disabled={capturing || busy}
              onPress={handleCapture}
              style={({pressed}) => [
                styles.shutterOuterRing,
                pressed && styles.shutterPressed,
                (capturing || busy) && styles.shutterBusyRing,
              ]}>
              <View
                style={[
                  styles.shutterInnerButton,
                  (capturing || busy) && styles.shutterInnerButtonBusy,
                ]}>
                {capturing || busy ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <View style={styles.shutterContent}>
                    <Text style={styles.shutterGlyph}>⛶</Text>
                    <Text style={styles.shutterText}>
                      {mode === 'register' ? 'ENROLL FACE' : 'SCAN & VERIFY'}
                    </Text>
                  </View>
                )}
              </View>
            </Pressable>

            {/* Gallery Upload Link */}
            <Pressable
              accessibilityRole="button"
              disabled={capturing || busy}
              onPress={handlePickFromGallery}
              style={({pressed}) => [
                styles.galleryLink,
                pressed && styles.pressed,
              ]}>
              <Text style={styles.galleryLinkText}>
                📁 Choose Photo from Device Library
              </Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050E1F',
  },
  safeArea: {
    flex: 1,
    justifyContent: 'space-between',
    backgroundColor: 'rgba(5, 14, 31, 0.40)', // Frosted dark vignette mask
  },
  noCameraFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#050E1F',
    padding: 24,
  },
  noCameraText: {
    color: '#A0AEC0',
    fontSize: 14,
    textAlign: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 8 : 12,
    paddingBottom: 10,
    zIndex: 20,
  },
  pillBtn: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(10, 30, 66, 0.75)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(108, 155, 242, 0.35)',
  },
  pillBtnText: {
    color: '#E3EAF4',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  headerBadgeWrap: {
    alignItems: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  livePulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
    marginRight: 6,
  },
  badgeMicro: {
    color: '#6C9BF2',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  centerSection: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  guidancePill: {
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 9,
    backgroundColor: 'rgba(7, 20, 44, 0.88)',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#1D5FE0',
    marginBottom: 16,
    maxWidth: SCREEN_WIDTH * 0.88,
  },
  guidanceTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  guidanceSubtitle: {
    color: '#93B4F6',
    fontSize: 11,
    marginTop: 2,
    textAlign: 'center',
  },
  reticleContainer: {
    width: OVAL_WIDTH + 36,
    height: OVAL_HEIGHT + 36,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bracketWrapper: {
    position: 'absolute',
    width: OVAL_WIDTH + 32,
    height: OVAL_HEIGHT + 32,
  },
  cornerBracket: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderColor: '#6C9BF2',
  },
  bracketTL: {
    top: 0,
    left: 0,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: 10,
  },
  bracketTR: {
    top: 0,
    right: 0,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: 10,
  },
  bracketBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 10,
  },
  bracketBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 10,
  },
  biometricOval: {
    width: OVAL_WIDTH,
    height: OVAL_HEIGHT,
    borderRadius: OVAL_WIDTH / 2,
    borderWidth: 2.5,
    borderColor: '#1D5FE0',
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  biometricOvalActive: {
    borderColor: '#10B981',
    borderWidth: 3,
  },
  crosshairH: {
    position: 'absolute',
    width: 18,
    height: 1.5,
    backgroundColor: 'rgba(108, 155, 242, 0.45)',
  },
  crosshairV: {
    position: 'absolute',
    width: 1.5,
    height: 18,
    backgroundColor: 'rgba(108, 155, 242, 0.45)',
  },
  laserBeam: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: '#38BDF8',
    shadowColor: '#38BDF8',
    shadowOpacity: 0.95,
    shadowRadius: 12,
    elevation: 8,
  },
  laserBeamActive: {
    backgroundColor: '#10B981',
    shadowColor: '#10B981',
    height: 4,
  },
  cardinalTick: {
    position: 'absolute',
    backgroundColor: '#1D5FE0',
  },
  tickTop: {
    top: 10,
    width: 2,
    height: 8,
  },
  tickBottom: {
    bottom: 10,
    width: 2,
    height: 8,
  },
  tickLeft: {
    left: 10,
    width: 8,
    height: 2,
  },
  tickRight: {
    right: 10,
    width: 8,
    height: 2,
  },
  telemetryPill: {
    marginTop: 16,
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: 'rgba(7, 20, 44, 0.75)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(19, 40, 74, 0.8)',
  },
  telemetryText: {
    color: '#8CAAD8',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderColor: '#EF4444',
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginHorizontal: 20,
    marginBottom: 8,
    borderRadius: 8,
  },
  errorBannerText: {
    color: '#991B1B',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  bottomDock: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
    backgroundColor: 'rgba(5, 14, 31, 0.85)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(19, 40, 74, 0.7)',
    alignItems: 'center',
  },
  shutterOuterRing: {
    width: '100%',
    height: 56,
    borderRadius: 28,
    backgroundColor: '#0F2B66',
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterPressed: {
    opacity: 0.85,
    transform: [{scale: 0.98}],
  },
  shutterBusyRing: {
    backgroundColor: '#091C42',
  },
  shutterInnerButton: {
    width: '100%',
    height: '100%',
    borderRadius: 25,
    backgroundColor: '#1D5FE0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInnerButtonBusy: {
    backgroundColor: '#133F99',
  },
  shutterContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterGlyph: {
    color: '#FFFFFF',
    fontSize: 18,
    marginRight: 9,
    fontWeight: '900',
  },
  shutterText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  galleryLink: {
    marginTop: 10,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  galleryLinkText: {
    color: '#6C9BF2',
    fontSize: 12,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.7,
  },
});
