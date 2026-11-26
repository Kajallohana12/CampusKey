module.exports = {
  preset: '@react-native/jest-preset',
  setupFiles: ['./jestSetup.js'],
  // First cold run transforms the whole React Native dependency graph.
  testTimeout: 15000,
};
