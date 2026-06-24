/**
 * gameHtml.js — assembles the full WebView document for Falcons Gun.
 *
 * All `src/webgame/**` chunks export plain JS strings. They are concatenated, in
 * dependency order, into ONE `<script type="module">` so they share scope and
 * can `import` THREE via the import-map below. core.js MUST be first (declares
 * the imports + FG namespace); bootstrap.js MUST be last (kicks everything off).
 *
 * `assets` (optional) maps model keys -> data: URIs injected from React Native:
 *   { dust2, soldier, ak47, russoFont }
 * When present the loaders use the real GLBs/font; otherwise the game falls back
 * to procedural models + the Google Fonts CDN copy of Russo One.
 */
import core from './core/core.js';
import styles from './core/styles.js';
import sceneSetup from './game/SceneSetup.js';
import weaponSystem from './game/WeaponSystem.js';
import aiController from './game/AIController.js';
import virtualJoystick from './components/VirtualJoystick.js';
import crosshairHUD from './components/CrosshairHUD.js';
import chatPanel from './components/ChatPanel.js';
import mainMenu from './screens/MainMenuScreen.js';
import gameScreen from './screens/GameScreen.js';
import bootstrap from './core/bootstrap.js';

const THREE_VER = '0.160.0';
const CDN = `https://cdn.jsdelivr.net/npm/three@${THREE_VER}`;

// Order matters: core → systems → components → screens → bootstrap.
const moduleBody = [
  core,
  sceneSetup,
  weaponSystem,
  aiController,
  virtualJoystick,
  crosshairHUD,
  chatPanel,
  mainMenu,
  gameScreen,
  bootstrap,
].join('\n;\n');

export default function buildGameHtml(assets = {}) {
  const css = styles.replace(
    'RUSSO_FONT_SRC',
    assets.russoFont || 'https://fonts.gstatic.com/s/russoone/v14/Z9XUDmZRWg6M1LvRYsHOz8mJ.woff2'
  );

  // Inject any real model data-URIs for FG.Loader to pick up.
  const assetScript = `window.FG_ASSETS = ${JSON.stringify({
    dust2: assets.dust2 || null,
    soldier: assets.soldier || null,
    ak47: assets.ak47 || null,
  })};`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
<title>Falcons Gun</title>
<style>${css}</style>
<script type="importmap">
{
  "imports": {
    "three": "${CDN}/build/three.module.js",
    "three/addons/": "${CDN}/examples/jsm/"
  }
}
</script>
</head>
<body>
  <canvas id="gl"></canvas>
  <div id="ui"></div>
  <div id="fg-loading">
    <div class="spin"></div>
    <div>FALCONS GUN</div>
    <div class="tip">LOADING DEPLOYMENT…</div>
  </div>
  <script>${assetScript}</script>
  <script type="module">
${moduleBody}
  </script>
</body>
</html>`;
}
