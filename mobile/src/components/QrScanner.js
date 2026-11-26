import {useEffect, useRef, useState} from 'react';
import {Linking, Pressable, StyleSheet, Text, View} from 'react-native';
import {Camera} from 'react-native-camera-kit';
import {requestCameraAccess} from '../permissions';
import {colors} from '../theme';

/**
 * Camera QR scanner backed by react-native-camera-kit. The scanned token is
 * verified by the API, so the camera only saves the user from typing it.
 */
export default function QrScanner({
  onScan,
  disabled = false,
  hint = 'Point the camera at the rotating QR on the CampusKey card.',
}) {
  const [active, setActive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState('');
  const [torch, setTorch] = useState(false);
  const lastToken = useRef('');

  useEffect(
    () => () => {
      setActive(false);
    },
    [],
  );

  async function start() {
    if (starting || active || disabled) return;
    setError('');
    setDenied(false);
    setStarting(true);

    try {
      const allowed = await requestCameraAccess({
        message:
          'CampusKey uses the camera only to scan the rotating QR on a digital ID card.',
      });
      if (!allowed) {
        setDenied(true);
        setError(
          'Camera permission was denied. Allow camera access in Settings, or paste a token manually.',
        );
        return;
      }

      lastToken.current = '';
      setActive(true);
    } catch (err) {
      setError(err?.message ?? 'Could not start the camera.');
    } finally {
      setStarting(false);
    }
  }

  function stop() {
    setActive(false);
    setTorch(false);
  }

  function handleRead(event) {
    const token = event?.nativeEvent?.codeStringValue?.trim();
    if (!token || disabled || lastToken.current === token) return;

    lastToken.current = token;
    setActive(false);
    setTorch(false);
    onScan(token);
  }

  function handleCameraError(event) {
    setActive(false);
    setTorch(false);
    setError(
      event?.nativeEvent?.errorMessage ??
        'The camera could not start on this device. Paste a token manually instead.',
    );
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.viewport}>
        {active ? (
          <>
            <Camera
              style={styles.camera}
              cameraType="back"
              scanBarcode
              showFrame
              allowedBarcodeTypes={['qr']}
              barcodeFrameSize={{width: 250, height: 250}}
              laserColor={colors.sky}
              frameColor="#ffffff"
              scanThrottleDelay={600}
              torchMode={torch ? 'on' : 'off'}
              onReadCode={handleRead}
              onError={handleCameraError}
            />
            <View pointerEvents="none" style={styles.frame}>
              <View style={[styles.corner, styles.cornerTopLeft]} />
              <View style={[styles.corner, styles.cornerTopRight]} />
              <View style={[styles.corner, styles.cornerBottomLeft]} />
              <View style={[styles.corner, styles.cornerBottomRight]} />
            </View>
          </>
        ) : (
          <View style={styles.placeholder}>
            <Text style={styles.placeholderIcon}>▣</Text>
            <Text style={styles.placeholderTitle}>
              {starting ? 'Starting camera…' : 'Camera is off'}
            </Text>
            <Text style={styles.placeholderHint}>{hint}</Text>
          </View>
        )}
      </View>

      <View style={styles.actions}>
        {active ? (
          <>
            <Pressable
              accessibilityRole="button"
              onPress={stop}
              style={({pressed}) => [
                styles.button,
                styles.buttonGhost,
                pressed && styles.pressed,
              ]}>
              <Text style={styles.ghostLabel}>Stop camera</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{selected: torch}}
              onPress={() => setTorch(value => !value)}
              style={({pressed}) => [
                styles.button,
                styles.buttonGhost,
                pressed && styles.pressed,
              ]}>
              <Text style={styles.ghostLabel}>
                {torch ? 'Torch off' : 'Torch on'}
              </Text>
            </Pressable>
          </>
        ) : (
          <Pressable
            accessibilityRole="button"
            disabled={starting || disabled}
            onPress={start}
            style={({pressed}) => [
              styles.button,
              styles.buttonPrimary,
              (starting || disabled) && styles.disabled,
              pressed && !starting && !disabled && styles.pressed,
            ]}>
            <Text style={styles.primaryLabel}>
              {starting ? 'Starting…' : 'Start camera'}
            </Text>
          </Pressable>
        )}
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {denied ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => Linking.openSettings()}
          style={({pressed}) => pressed && styles.pressed}>
          <Text style={styles.settingsLink}>Open app settings</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
  },
  viewport: {
    height: 260,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#020617',
  },
  camera: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 6,
  },
  placeholderIcon: {
    color: colors.sky,
    fontSize: 34,
  },
  placeholderTitle: {
    color: '#e2e8f0',
    fontSize: 15,
    fontWeight: '700',
  },
  placeholderHint: {
    color: '#94a3b8',
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
  },
  frame: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  corner: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderColor: '#ffffff',
  },
  cornerTopLeft: {
    top: '22%',
    left: '16%',
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: 10,
  },
  cornerTopRight: {
    top: '22%',
    right: '16%',
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: 10,
  },
  cornerBottomLeft: {
    bottom: '22%',
    left: '16%',
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 10,
  },
  cornerBottomRight: {
    bottom: '22%',
    right: '16%',
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 10,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  button: {
    minHeight: 44,
    borderRadius: 11,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexGrow: 1,
  },
  buttonPrimary: {
    backgroundColor: colors.blue,
  },
  buttonGhost: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#ffffff',
  },
  primaryLabel: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  ghostLabel: {
    color: colors.navy,
    fontSize: 14,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.7,
  },
  error: {
    color: colors.danger,
    fontSize: 12,
    lineHeight: 18,
  },
  settingsLink: {
    color: colors.blue,
    fontSize: 13,
    fontWeight: '700',
  },
});
