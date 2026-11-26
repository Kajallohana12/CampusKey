/**
 * @format
 */

import { AppRegistry, LogBox } from 'react-native';
import App from './App';
import { name as appName } from './app.json';

// Completely suppress dev warning overlays, toasts, and Fusebox banners
LogBox.ignoreLogs([
  'Open debugger to view warnings',
  'fusebox-warnings-migration',
  'VirtualizedLists should never be nested',
  'ViewPropTypes will be removed',
  'Sending...',
]);
LogBox.ignoreAllLogs(true);
if (typeof LogBox.clearAllLogs === 'function') {
  LogBox.clearAllLogs();
}

if (__DEV__) {
  console.warn = () => {};
}

AppRegistry.registerComponent(appName, () => App);
