/* eslint-env jest */

jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);

jest.mock('react-native-camera-kit', () => ({
  Camera: () => null,
  CameraType: {Front: 'front', Back: 'back'},
}));

// This package ships untranspiled TypeScript, so the Jest preset cannot require
// it without a Babel override. FaceScreen only needs the promise contract; the
// tests never open the camera.
jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(async () => ({didCancel: true})),
  launchImageLibrary: jest.fn(async () => ({didCancel: true})),
}));

/**
 * Mirrors the AsyncStorage v3 default (legacy) adapter. It intentionally does
 * not expose v2 helpers such as `multiSet` so tests catch usage that would fail
 * on a real device.
 */
jest.mock('@react-native-async-storage/async-storage', () => {
  let store = {};

  return {
    __esModule: true,
    default: {
      getItem: jest.fn(async (key) => store[key] ?? null),
      setItem: jest.fn(async (key, value) => {
        store[key] = value;
      }),
      removeItem: jest.fn(async (key) => {
        delete store[key];
      }),
      getMany: jest.fn(async (keys) =>
        keys.reduce((values, key) => {
          values[key] = store[key] ?? null;
          return values;
        }, {}),
      ),
      setMany: jest.fn(async (entries) => {
        Object.entries(entries).forEach(([key, value]) => {
          store[key] = value;
        });
      }),
      removeMany: jest.fn(async (keys) => {
        keys.forEach((key) => {
          delete store[key];
        });
      }),
      getAllKeys: jest.fn(async () => Object.keys(store)),
      clear: jest.fn(async () => {
        store = {};
      }),
    },
  };
});
