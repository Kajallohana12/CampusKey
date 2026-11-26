import {PermissionsAndroid, Platform} from 'react-native';

/**
 * Ask for Android camera permission before opening a camera surface.
 *
 * The app declares android.permission.CAMERA for the QR scanner. When a
 * permission is declared in the manifest, Android requires the app to obtain it
 * at runtime; react-native-image-picker and react-native-camera-kit both fail
 * otherwise. iOS prompts on first use through the system camera/picker.
 */
export async function requestCameraAccess({
  title = 'Camera access',
  message = 'CampusKey uses the camera to capture your face and scan QR codes.',
} = {}) {
  if (Platform.OS !== 'android') return true;

  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.CAMERA,
    {
      title,
      message,
      buttonPositive: 'Allow',
      buttonNegative: 'Not now',
    },
  );

  return result === PermissionsAndroid.RESULTS.GRANTED;
}
