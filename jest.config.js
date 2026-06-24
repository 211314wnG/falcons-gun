module.exports = {
  preset: 'react-native',
  // react-native-webview ships untranspiled ESM; let Babel transform it.
  transformIgnorePatterns: [
    'node_modules/(?!(@react-native|react-native|react-native-webview)/)',
  ],
};
