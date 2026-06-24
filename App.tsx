/**
 * App.tsx — Falcons Gun host shell.
 *
 * The whole game (menu + 4v4 Dust II battle) runs as a Three.js application
 * inside a single full-screen `react-native-webview`. This bare-RN + WebView
 * approach is what the repo already ships with and what keeps the Gradle APK
 * build green (no Expo / expo-gl required). See src/webgame/** for the game and
 * README.md for the architecture + asset notes.
 *
 * Landscape is enforced in android/app/src/main/AndroidManifest.xml
 * (android:screenOrientation="sensorLandscape").
 */
import React, {useRef, useCallback} from 'react';
import {
  View,
  StyleSheet,
  StatusBar,
  BackHandler,
  Platform,
} from 'react-native';
import RNWebView, {WebViewMessageEvent} from 'react-native-webview';
import buildGameHtml from './src/webgame/gameHtml';
import bundledModels from './src/webgame/assets/models.generated';

// react-native-webview@14 ships inconsistent type defs (its class generic
// collapses props to `never`, and its function-component variant rejects
// `ref`). Render through a permissively-typed alias while keeping the class
// type for the ref so instance methods (injectJavaScript) stay typed.
const WebView = RNWebView as unknown as React.ComponentType<any>;

// Real GLBs are bundled as base64 data-URIs by scripts/gen-assets.js (run
// `npm run gen-assets` after dropping files into assets/models/). Currently the
// rigged, animated soldier (Idle/Run/Walk) ships real; the AK-47 and Dust II
// map fall back to stylised procedural models (the AK is original geometry; the
// real de_dust2 is Valve IP and intentionally not redistributed here). Any key
// left null in models.generated.js simply uses its procedural fallback.
const html = buildGameHtml({
  soldier: bundledModels.soldier || undefined,
  ak47: bundledModels.ak47 || undefined,
  dust2: bundledModels.dust2 || undefined,
});

function App(): React.JSX.Element {
  const webRef = useRef<RNWebView>(null);

  // Android back button -> return to in-game menu (do not kill the app mid-match).
  React.useEffect(() => {
    if (Platform.OS !== 'android') {
      return;
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      webRef.current?.injectJavaScript(
        'window.FG && window.FG.onRN({type:"openMenu"}); true;',
      );
      return true; // we handled it
    });
    return () => sub.remove();
  }, []);

  const onMessage = useCallback((e: WebViewMessageEvent) => {
    let msg: {type?: string} = {};
    try {
      msg = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (msg.type === 'exit') {
      if (Platform.OS === 'android') {
        BackHandler.exitApp();
      }
    }
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar hidden />
      <WebView
        ref={webRef}
        style={styles.webview}
        originWhitelist={['*']}
        source={{html, baseUrl: 'https://falcons.gun/'}}
        javaScriptEnabled
        domStorageEnabled
        allowFileAccess
        allowUniversalAccessFromFileURLs
        mediaPlaybackRequiresUserAction={false}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        onMessage={onMessage}
        androidLayerType="hardware"
        setBuiltInZoomControls={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#05060a'},
  webview: {flex: 1, backgroundColor: '#05060a'},
});

export default App;
