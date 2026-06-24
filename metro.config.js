const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * `glb`/`gltf`/`bin` are registered as asset extensions so that real 3D models
 * dropped under assets/models/ can be `require()`d and handed to the WebView.
 * (The game runs fine without them — it falls back to procedural models.)
 *
 * @type {import('metro-config').MetroConfig}
 */
const config = {
  resolver: {
    assetExts: ['glb', 'gltf', 'bin', 'ttf', 'otf'],
  },
};

const merged = mergeConfig(getDefaultConfig(__dirname), config);
// merge (not replace) the default asset list
merged.resolver.assetExts = Array.from(
  new Set([
    ...getDefaultConfig(__dirname).resolver.assetExts,
    'glb',
    'gltf',
    'bin',
  ]),
);

module.exports = merged;
