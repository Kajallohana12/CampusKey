import { Platform } from 'react-native';

/**
 * CampusKey API origin.
 *
 * - Android over USB: run `adb reverse tcp:5253 tcp:5253` (and 8081 for Metro),
 *   then localhost reaches the host machine. This works on a physical phone and
 *   on the emulator.
 * - Android emulator without adb reverse: use 10.0.2.2 instead of localhost.
 *   This machine currently uses 10.0.2.2 because adb reverse is unavailable
 *   on the emulator; Metro's dev-server host is set to 10.0.2.2:8081 too.
 * - iOS simulator: localhost is the host machine.
 * - Physical device on Wi-Fi: replace the Android value with your PC's LAN IP,
 *   e.g. 'http://192.168.1.20:5253', and bind the API to 0.0.0.0:5253.
 */
export const API_BASE_URL = Platform.select({
  android: 'http://10.0.2.2:5253',
  ios: 'http://localhost:5253',
  default: 'http://localhost:5253',
});
