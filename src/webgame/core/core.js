/**
 * core.js — Falcons Gun engine core (runs INSIDE the WebView).
 *
 * Architecture note
 * -----------------
 * This repository is a *bare* React Native 0.76 app (NOT Expo). 3D is rendered
 * by hosting Three.js inside a `react-native-webview`. Every file under
 * `src/webgame/**` exports a STRING of JavaScript that is concatenated, in a
 * fixed order, into a single `<script type="module">` (see gameHtml.js). They
 * all share one module scope and hang their public surface off the global `FG`
 * namespace defined here.
 *
 * `THREE` and the GLTF/Draco loaders are imported via an import-map at the top
 * of the assembled module (declared in gameHtml.js), so they are available to
 * every concatenated chunk.
 *
 * This file (core) is always concatenated FIRST.
 */
export default /* js */ `
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { SkeletonUtils } from 'three/addons/utils/SkeletonUtils.js';

// ---------------------------------------------------------------------------
// Global namespace
// ---------------------------------------------------------------------------
const FG = (window.FG = window.FG || {});
FG.THREE = THREE;
FG.SkeletonUtils = SkeletonUtils;
FG.config = {
  // AK-47 tuning (see WeaponSystem.js)
  ak47: {
    damage: 34,
    rpm: 600,            // rounds per minute
    magSize: 30,
    reloadTime: 2.5,     // seconds
    headMult: 2.0,
    limbMult: 0.7,
    falloffStart: 30,    // metres before linear damage falloff
    falloffEnd: 80,
    falloffMin: 0.4,     // damage retained at/after falloffEnd
    muzzleVel: 120,
  },
  player: { maxHealth: 100, moveSpeed: 6.5, sprintSpeed: 9 },
  team: { ct: 'CT', t: 'T' },
};

// Bridge back to React Native (App.tsx listens for these).
FG.toRN = function (type, payload) {
  try {
    window.ReactNativeWebView &&
      window.ReactNativeWebView.postMessage(JSON.stringify({ type, payload }));
  } catch (e) {}
};

// ---------------------------------------------------------------------------
// Tiny synth audio (no asset files needed — placeholder SFX as the brief allows)
// ---------------------------------------------------------------------------
FG.Audio = (function () {
  let ctx = null;
  function ac() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
    }
    return ctx;
  }
  function blip(freq, dur, type, gain) {
    const c = ac(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'square'; o.frequency.value = freq;
    g.gain.value = gain == null ? 0.05 : gain;
    o.connect(g); g.connect(c.destination);
    const t = c.currentTime;
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t); o.stop(t + dur);
  }
  function noise(dur, gain) {
    const c = ac(); if (!c) return;
    const n = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, n, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = c.createBufferSource(); src.buffer = buf;
    const g = c.createGain(); g.gain.value = gain == null ? 0.18 : gain;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800;
    src.connect(f); f.connect(g); g.connect(c.destination);
    src.start();
  }
  return {
    resume() { const c = ac(); if (c && c.state === 'suspended') c.resume(); },
    click() { blip(660, 0.06, 'square', 0.06); },
    hover() { blip(440, 0.03, 'sine', 0.03); },
    gunshot() { noise(0.12, 0.22); blip(120, 0.08, 'sawtooth', 0.08); },
    reload() { blip(300, 0.05, 'square', 0.05); setTimeout(() => blip(220, 0.07, 'square', 0.05), 180); },
    hit() { blip(900, 0.04, 'sine', 0.05); },
    death() { blip(140, 0.4, 'sawtooth', 0.08); },
  };
})();

// ---------------------------------------------------------------------------
// Asset loader: prefers REAL GLBs (assets/models/*.glb), procedural otherwise.
// App.tsx passes any bundled model as base64 data-URIs in window.FG_ASSETS.
// ---------------------------------------------------------------------------
FG.Loader = (function () {
  const gltf = new GLTFLoader();
  try {
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/');
    gltf.setDRACOLoader(draco);
  } catch (e) {}
  const assets = (window.FG_ASSETS = window.FG_ASSETS || {});
  function has(key) { return !!assets[key]; }
  function load(key) {
    return new Promise((resolve, reject) => {
      if (!assets[key]) return reject(new Error('missing:' + key));
      gltf.load(assets[key], g => resolve(g), undefined, err => reject(err));
    });
  }
  return { has, load };
})();

// ---------------------------------------------------------------------------
// Renderer / clock shared across screens, plus a simple screen router.
// ---------------------------------------------------------------------------
FG.Engine = (function () {
  const canvas = document.getElementById('gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const clock = new THREE.Clock();
  let current = null; // active screen { update(dt), dispose(), scene, camera }

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    if (current && current.onResize) current.onResize();
  }
  window.addEventListener('resize', resize);

  // Cap to ~60 and keep dt sane to protect physics on slow frames.
  function frame() {
    requestAnimationFrame(frame);
    let dt = clock.getDelta();
    if (dt > 0.05) dt = 0.05;
    if (current && current.update) current.update(dt);
    if (current && current.scene && current.camera) renderer.render(current.scene, current.camera);
  }

  function setScreen(screen) {
    if (current && current.dispose) current.dispose();
    current = screen;
    if (current && current.onResize) current.onResize();
  }

  frame(); // start the single shared render loop

  return { renderer, clock, setScreen, get current() { return current; } };
})();

// Shared low-poly material helper (flat-shaded, stylised — "low poly" look).
FG.mat = function (color, opts) {
  opts = opts || {};
  return new THREE.MeshStandardMaterial({
    color, flatShading: opts.flat !== false,
    roughness: opts.rough == null ? 0.85 : opts.rough,
    metalness: opts.metal == null ? 0.05 : opts.metal,
    emissive: opts.emissive || 0x000000,
    emissiveIntensity: opts.emissiveIntensity || 0,
  });
};

FG.rand = (a, b) => a + Math.random() * (b - a);
FG.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
FG.lerp = (a, b, t) => a + (b - a) * t;
`;
