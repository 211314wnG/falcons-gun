# 🦅 Falcons Gun

A mobile **4v4 tactical shooter** on **Dust II** — built with React Native +
Three.js, packaged as a native Android APK.

> Console-style main menu, third-person over-the-shoulder gunplay, an AK-47 with
> real recoil/spread/falloff ballistics, behaviour-tree bots that take cover and
> hold sites, a live team-chat with AI banter, and a glassmorphism HUD with a
> custom virtual joystick.

---

## Architecture (read this first)

This repo is a **bare React Native 0.76** app — **not Expo**. There is no
`expo-gl`, `expo-three`, `react-three-fiber`, or `eas` here, and the Android APK
is produced by **Gradle** (see `.github/workflows/`), not `eas build`.

The entire game runs as a self-contained **Three.js application inside a
`react-native-webview`**:

```
index.js
└─ App.tsx                      RN host: landscape lock, WebView, RN⇄JS bridge
   └─ src/webgame/
      ├─ gameHtml.js            stitches every chunk into ONE WebView document
      ├─ core/
      │  ├─ core.js             FG namespace, renderer, loop/router, audio, loaders
      │  ├─ styles.js           all CSS (glass, gradients, glow, Russo One font)
      │  └─ bootstrap.js        preload assets → menu → game
      ├─ screens/
      │  ├─ MainMenuScreen.js   orbiting soldier, particles, glowing wordmark, buttons
      │  └─ GameScreen.js       the 4v4 battle: spawns, camera, input, rounds
      ├─ game/
      │  ├─ SceneSetup.js       Dust II world + soldier/AK-47 factories (GLB or procedural)
      │  ├─ WeaponSystem.js     AK-47 ballistics: spread, recoil, falloff, FX, reload
      │  └─ AIController.js      teammate/enemy behaviour FSM + cover nav points
      └─ components/
         ├─ VirtualJoystick.js  custom military/cyber touch stick
         ├─ CrosshairHUD.js     dynamic crosshair, ammo/HP, kill-feed, damage numbers
         └─ ChatPanel.js        team chat UI + event-driven AI lines
```

Each `src/webgame/**` file exports a **string of JavaScript**. `gameHtml.js`
concatenates them, in dependency order, into a single `<script type="module">`
that imports `three` via an import-map (CDN at runtime). This keeps the Gradle
build green with zero extra native modules while still giving us full CSS for a
non-"AI-looking" UI.

## Why the 3D models aren't committed

The brief asks for downloaded GLBs (`de_dust2`, a Mixamo soldier, an AK-47). The
automated environment that generated this game sits behind an **egress proxy that
only allows package registries** (npm/pypi/crates/go); every model host
(Sketchfab, Mixamo, threejs.org, GitHub raw) returns **HTTP 403**, so the
binaries genuinely could not be fetched here.

The game ships with **stylised low-poly procedural** models so it **builds and
runs today**, and it **auto-upgrades to real models** the moment they exist:

```bash
bash assets/download_assets.sh     # run on an open network; see the script for exact links/keywords
```

then wire them in `App.tsx` (see `assets/README.md`). `SceneSetup.js` switches
from procedural to real GLBs with no code change.

| Asset | File | Source / search keyword |
|------|------|--------------------------|
| Dust II map | `assets/models/dust2.glb` | Sketchfab — "de_dust2 low poly free" / "CS:GO Dust 2" |
| Soldier (rigged) | `assets/models/soldier.glb` | Mixamo "Y Bot"/"Soldier" (Idle/Run/Firing/Death) → Blender → glb |
| AK-47 | `assets/models/ak47.glb` | Sketchfab — "AK-47 free downloadable" (e.g. Lexyc16) |
| Font | `assets/fonts/RussoOne-Regular.ttf` | fonts.google.com/specimen/Russo+One |
| Joystick/HUD UI | `assets/ui/` | kenney.nl, OpenGameArt "Virtual Joystick Pack" |

## Gameplay & systems

- **AK-47 ballistics** (`WeaponSystem.js`): 34 base damage, linear falloff past
  30 m, **2× headshot / 0.7× limb**, 30-round mag, **2.5 s reload** (no firing
  mid-reload). Raycast bullets with a **randomised cone** that blooms from
  sustained fire + movement and recovers off-trigger; muzzle climb feeds the
  crosshair. Blood puffs on flesh, sparks on cover, floating damage numbers.
- **AI** (`AIController.js`): a hierarchical FSM — patrol/hold → engage (line of
  sight) → seek cover (taking fire / low HP) → peek/suppress. Uses named Dust II
  nav points (A/B sites, mid, long, tunnels), leads moving targets, fires in
  human-like 3–6 round bursts with reaction delay & per-skill inaccuracy. T-side
  defends A & B; CT escorts the player / pushes mid. Death anim → ragdoll → round
  reset.
- **Controls**: left-half custom **virtual joystick** to move, right-half drag to
  look, dedicated **FIRE / ADS / RELOAD** buttons with cooldown + reload ring.
- **Chat** (`ChatPanel.js`): translucent bottom-left log (expand/collapse) + type
  & send; bots auto-chatter on kills/help/taunts/round calls.

## Build & run

```bash
npm ci

# Dev (device/emulator + Metro)
npm start
npm run android

# Release APK is produced in CI:
#  • .github/workflows/android-build.yml   → debug APK artifact on every push/PR
#  • .github/workflows/android-release.yml → signed release APK on a v*.*.* tag
```

The app is **landscape-locked** (`AndroidManifest.xml`
`screenOrientation="sensorLandscape"`) and full-screen.

## Checks

```bash
npm run lint
npm test
npx tsc --noEmit
```

## Notes / known limitations

- Three.js is loaded from a CDN at runtime (import-map in `gameHtml.js`); the
  first launch needs internet. Bundling Three offline is a straightforward
  follow-up (inline `three.module.js` instead of the CDN import-map).
- Procedural models are intentionally stylised; drop in the real GLBs for the
  intended AAA look.
