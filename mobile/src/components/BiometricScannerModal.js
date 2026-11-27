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
const OVAL_WIDTH = Math.min(SCREEN_WIDTH * 0.72, 280);
const OVAL_HEIGHT = OVAL_WIDTH * 1.35;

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

  // Animated laser scan line
  const scanAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setCameraError('');
      setCapturing(false);

      // Check permission
      requestCameraAccess({
        title: 'Biometric Camera Access',
        message:
          'CampusKey uses your front camera for real-time face liveness and 512-D identity verification.',
      }).then(allowed => {
        setHasPermission(allowed);
        if (!allowed) {
          setCameraError(
            'Camera permission is required. Please enable it in Settings.',
          );
        }
      });

      // Start scanning laser animation
      const scanLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(scanAnim, {
            toValue: 1,
            duration: 2200,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(scanAnim, {
            toValue: 0,
            duration: 2200,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
      );
      scanLoop.start();

      return () => {
        scanLoop.stop();
        scanAnim.setValue(0);
      };
    }
  }, [visible, scanAnim]);

  const translateY = scanAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, OVAL_HEIGHT - 4],
  });

  async function handleCapture() {
    if (capturing || busy) return;
    setCapturing(true);
    setCameraError('');

    try {
      let base64 = null;

      // 1. Try in-app capture with react-native-camera-kit
      if (cameraRef.current?.capture) {
        try {
          const result = await cameraRef.current.capture();
          if (result?.base64) {
            base64 = result.base64;
          } else if (result?.uri) {
            // Read file uri via fetch & FileReader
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
              console.warn('[Biometric] blob read failed:', blobErr);
            }
          }
        } catch (captureErr) {
          console.warn('[Biometric] in-app capture error:', captureErr);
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
        throw new Error('No image captured. Please try again.');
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
      setCameraError(err.message || 'Photo upload failed.');
      setCapturing(false);
    }
  }

  function toggleCamera() {
    setCameraType(curr => (curr === 'front' ? 'back' : 'front'));
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}>
      <StatusBar barStyle="light-content" backgroundColor="#071224" />
      <SafeAreaView style={styles.container}>
        {/* Top Executive Header */}
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            onPress={onClose}
            style={({pressed}) => [styles.closeBtn, pressed && styles.pressed]}>
            <Text style={styles.closeBtnText}>✕ Close</Text>
          </Pressable>

          <View style={styles.headerTitleWrap}>
            <View style={styles.badgeRow}>
              <View style={styles.liveDot} />
              <Text style={styles.badgeText}>AI BIOMETRIC GUARD</Text>
            </View>
            <Text style={styles.headerTitle}>
              {mode === 'register' ? 'Enroll Face ID' : 'Verify Identity'}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={toggleCamera}
            style={({pressed}) => [styles.flipBtn, pressed && styles.pressed]}>
            <Text style={styles.flipBtnText}>⟲ Flip</Text>
          </Pressable>
        </View>

        {/* Viewfinder Section */}
        <View style={styles.viewfinderContainer}>
          {hasPermission ? (
            <Camera
              key={cameraType}
              ref={cameraRef}
              style={StyleSheet.absoluteFillObject}
              cameraType={cameraType}
              onError={e => {
                const msg = e.nativeEvent?.errorMessage || '';
                console.warn('Camera error:', msg);
                if (msg.includes('No available camera') && cameraType === 'front') {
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

          {/* Darkened Vignette Overlay Mask */}
          <View style={styles.overlay}>
            {/* Instruction Banner Above Oval */}
            <View style={styles.promptBanner}>
              <Text style={styles.promptTitle}>
                {capturing || busy
                  ? 'Analyzing facial biometrics…'
                  : 'Position your face inside the oval'}
              </Text>
              <Text style={styles.promptSub}>
                {capturing || busy
                  ? 'RFB-320 detection · MiniFASNetV2 liveness · 512-D match'
                  : 'Keep head straight, look into the lens & ensure good light'}
              </Text>
            </View>

            {/* The Biometric Oval Reticle Frame */}
            <View style={styles.ovalWrapper}>
              <View
                style={[
                  styles.ovalFrame,
                  (capturing || busy) && styles.ovalFrameActive,
                ]}>
                {/* 4 Corner Targeting HUD Brackets */}
                <View style={[styles.corner, styles.cornerTL]} />
                <View style={[styles.corner, styles.cornerTR]} />
                <View style={[styles.corner, styles.cornerBL]} />
                <View style={[styles.corner, styles.cornerBR]} />

                {/* Animated Vertical Scanning Laser Line */}
                <Animated.View
                  style={[
                    styles.laserLine,
                    (capturing || busy) && styles.laserLineActive,
                    {transform: [{translateY}]},
                  ]}
                />
              </View>
            </View>

            {/* Engine Trust Tag Below Oval */}
            <View style={styles.trustTag}>
              <Text style={styles.trustTagText}>
                🔒 ONNX 3-Model Pipeline · Ephemeral Raw Data Protection
              </Text>
            </View>
          </View>
        </View>

        {/* Error Notification Toast */}
        {cameraError ? (
          <View style={styles.errorToast}>
            <Text style={styles.errorToastText}>{cameraError}</Text>
          </View>
        ) : null}

        {/* Bottom Executive Control Dock */}
        <View style={styles.bottomDock}>
          <Pressable
            accessibilityRole="button"
            disabled={capturing || busy}
            onPress={handleCapture}
            style={({pressed}) => [
              styles.shutterButtonOuter,
              pressed && styles.shutterPressed,
              (capturing || busy) && styles.shutterDisabled,
            ]}>
            <View
              style={[
                styles.shutterButtonInner,
                (capturing || busy) && styles.shutterButtonInnerBusy,
              ]}>
              {capturing || busy ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <View style={styles.shutterIconWrap}>
                  <Text style={styles.shutterGlyph}>⛶</Text>
                  <Text style={styles.shutterLabel}>
                    {mode === 'register' ? 'CAPTURE & ENROLL' : 'SCAN & VERIFY'}
                  </Text>
                </View>
              )}
            </View>
          </Pressable>

          <View style={styles.secondaryActions}>
            <Pressable
              accessibilityRole="button"
              disabled={capturing || busy}
              onPress={handlePickFromGallery}
              style={({pressed}) => [
                styles.secondaryLink,
                pressed && styles.pressed,
              ]}>
              <Text style={styles.secondaryLinkText}>
                📁 Choose from Photo Library
              </Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#071224',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 10 : 14,
    paddingBottom: 14,
    backgroundColor: '#071224',
    borderBottomWidth: 1,
    borderBottomColor: '#13284A',
    zIndex: 10,
  },
  closeBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: '#13284A',
    borderRadius: 8,
  },
  closeBtnText: {
    color: '#E3EAF4',
    fontSize: 13,
    fontWeight: '700',
  },
  headerTitleWrap: {
    alignItems: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
    marginRight: 6,
  },
  badgeText: {
    color: '#6C9BF2',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  flipBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: '#13284A',
    borderRadius: 8,
  },
  flipBtnText: {
    color: '#6C9BF2',
    fontSize: 13,
    fontWeight: '700',
  },
  viewfinderContainer: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#000000',
  },
  noCameraFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  noCameraText: {
    color: '#A0AEC0',
    fontSize: 14,
    textAlign: 'center',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 20,
    backgroundColor: 'rgba(7, 18, 36, 0.45)',
  },
  promptBanner: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: 'rgba(7, 18, 36, 0.85)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#1D5FE0',
  },
  promptTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  promptSub: {
    color: '#93B4F6',
    fontSize: 11,
    marginTop: 2,
    textAlign: 'center',
  },
  ovalWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 10,
  },
  ovalFrame: {
    width: OVAL_WIDTH,
    height: OVAL_HEIGHT,
    borderRadius: OVAL_WIDTH / 2,
    borderWidth: 2.5,
    borderColor: '#1D5FE0',
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: 'transparent',
  },
  ovalFrameActive: {
    borderColor: '#10B981',
    borderWidth: 3,
  },
  corner: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderColor: '#6C9BF2',
  },
  cornerTL: {
    top: 14,
    left: 14,
    borderTopWidth: 3,
    borderLeftWidth: 3,
  },
  cornerTR: {
    top: 14,
    right: 14,
    borderTopWidth: 3,
    borderRightWidth: 3,
  },
  cornerBL: {
    bottom: 14,
    left: 14,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
  },
  cornerBR: {
    bottom: 14,
    right: 14,
    borderBottomWidth: 3,
    borderRightWidth: 3,
  },
  laserLine: {
    width: '100%',
    height: 3,
    backgroundColor: '#1D5FE0',
    shadowColor: '#6C9BF2',
    shadowOpacity: 0.9,
    shadowRadius: 8,
    elevation: 6,
  },
  laserLineActive: {
    backgroundColor: '#10B981',
    shadowColor: '#34D399',
    height: 4,
  },
  trustTag: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(7, 18, 36, 0.8)',
    borderWidth: 1,
    borderColor: '#13284A',
  },
  trustTagText: {
    color: '#A0AEC0',
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  errorToast: {
    backgroundColor: '#FEE2E2',
    borderColor: '#EF4444',
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 8,
  },
  errorToastText: {
    color: '#991B1B',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  bottomDock: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: Platform.OS === 'ios' ? 20 : 16,
    backgroundColor: '#071224',
    borderTopWidth: 1,
    borderTopColor: '#13284A',
    alignItems: 'center',
  },
  shutterButtonOuter: {
    width: '100%',
    height: 54,
    borderRadius: 27,
    backgroundColor: '#13284A',
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterPressed: {
    opacity: 0.85,
    transform: [{scale: 0.98}],
  },
  shutterDisabled: {
    opacity: 0.6,
  },
  shutterButtonInner: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
    backgroundColor: '#1D5FE0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterButtonInnerBusy: {
    backgroundColor: '#0F3C99',
  },
  shutterIconWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterGlyph: {
    color: '#FFFFFF',
    fontSize: 18,
    marginRight: 8,
    fontWeight: '800',
  },
  shutterLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  secondaryActions: {
    marginTop: 12,
  },
  secondaryLink: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  secondaryLinkText: {
    color: '#6C9BF2',
    fontSize: 12,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.7,
  },
});
