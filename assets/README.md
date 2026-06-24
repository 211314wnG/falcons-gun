# Falcons Gun — assets

The game runs **without any of these files** using stylised low-poly procedural
models. Drop the real assets in and they are picked up automatically (no code
change) — see `download_assets.sh` for exact sources, and
`src/webgame/game/SceneSetup.js` for how each is detected/loaded.

```
assets/
├── models/
│   ├── dust2.glb      # CS:GO de_dust2, low poly  (Sketchfab: "de_dust2 low poly free")
│   ├── soldier.glb    # rigged soldier, clips: idle/run/shoot/death (Mixamo "Y Bot"/"Soldier")
│   └── ak47.glb       # AK-47 rifle, parented to each soldier's right hand (Sketchfab "AK-47 free")
├── fonts/
│   └── RussoOne-Regular.ttf   # game wordmark/HUD font (fonts.google.com/specimen/Russo+One)
└── ui/                # optional joystick / HUD sprites (kenney.nl, OpenGameArt "Virtual Joystick Pack")
```

## Enabling bundled models in the app

1. Place the `.glb` files above (Metro already treats `glb/gltf/bin` as assets — see `metro.config.js`).
2. In `App.tsx`, resolve and pass them:

   ```ts
   import {Image} from 'react-native';
   const dust2   = Image.resolveAssetSource(require('./assets/models/dust2.glb')).uri;
   const soldier = Image.resolveAssetSource(require('./assets/models/soldier.glb')).uri;
   const ak47    = Image.resolveAssetSource(require('./assets/models/ak47.glb')).uri;
   const html = buildGameHtml({dust2, soldier, ak47});
   ```

`FG.Loader` / `FG.SceneSetup` switch from procedural to the real models on the fly.

> Why aren't they committed? The session that authored this game runs behind an
> egress proxy that only permits package registries; every model host
> (Sketchfab / Mixamo / threejs.org / GitHub raw) returns **HTTP 403**, so the
> binaries could not be fetched here. Run `download_assets.sh` on an open network.
