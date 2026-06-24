#!/usr/bin/env bash
#
# download_assets.sh — fetch the real 3D / UI assets for Falcons Gun.
#
# WHY THIS IS A SCRIPT AND NOT PRE-BUNDLED FILES
# ----------------------------------------------
# The automated session that generated this game runs behind an egress proxy
# whose policy allows ONLY package registries (npm / pypi / crates / go).
# Every model host — Sketchfab, Mixamo, threejs.org, GitHub raw — returns
# HTTP 403, so the binary GLBs literally cannot be downloaded from there.
# The game therefore ships with stylised PROCEDURAL models and upgrades itself
# automatically the moment the real files below exist (see src/webgame/game/
# SceneSetup.js -> FG.Loader.has(...) and App.tsx -> buildGameHtml({...})).
#
# Run this on a normal network (no restrictive proxy). Most of these require a
# free login + a manual export, so the script documents the exact source and,
# where a stable direct URL exists, downloads it.
#
# Target layout:
#   assets/models/dust2.glb     CS:GO de_dust2 (low poly)
#   assets/models/soldier.glb   rigged soldier w/ idle/run/shoot/death clips
#   assets/models/ak47.glb      AK-47 rifle
#   assets/fonts/RussoOne-Regular.ttf
#   assets/ui/                  joystick + HUD icons (optional)
#
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p models fonts ui

echo "==> Falcons Gun asset fetcher"

# ---------------------------------------------------------------------------
# 1) Rigged soldier with animations  ->  assets/models/soldier.glb
# ---------------------------------------------------------------------------
# RECOMMENDED (free, rigged, has Idle/Walk/Run out of the box):
#   three.js example "Soldier.glb":
#     https://github.com/mrdoob/three.js/raw/dev/examples/models/gltf/Soldier.glb
# AAA-style alternative (needs free login + manual export to glb via Blender):
#   Mixamo  -> https://www.mixamo.com  (character "Y Bot" / "Soldier",
#              add animations: Idle, Run, Rifle Aiming, Firing Rifle, Death;
#              download FBX, import into Blender, File > Export > glTF 2.0 (.glb))
if [ ! -f models/soldier.glb ]; then
  echo "--> soldier.glb"
  curl -fL --retry 3 -o models/soldier.glb \
    "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Soldier.glb" \
    || echo "   [skip] could not auto-download; export one from Mixamo (see comments)."
fi

# ---------------------------------------------------------------------------
# 2) AK-47 rifle  ->  assets/models/ak47.glb
# ---------------------------------------------------------------------------
# Sketchfab free models (check the license allows redistribution, then export GLB):
#   search keyword:  "AK-47 free download"   e.g. models by "Lexyc16"
#   https://sketchfab.com/search?features=downloadable&licenses=...&q=ak47
echo "--> ak47.glb : download manually from Sketchfab (search 'AK-47 free downloadable'), export GLB into assets/models/ak47.glb"

# ---------------------------------------------------------------------------
# 3) de_dust2 map  ->  assets/models/dust2.glb
# ---------------------------------------------------------------------------
# Sketchfab free low-poly map:
#   search keyword:  "de_dust2 low poly free"  /  "CS:GO Dust 2"
#   https://sketchfab.com/search?features=downloadable&q=de_dust2
# After download, optimise & compress with gltf-transform (Draco):
#   npx @gltf-transform/cli optimize raw_dust2.glb assets/models/dust2.glb --compress draco
echo "--> dust2.glb : download manually from Sketchfab (search 'de_dust2 low poly free'), optimise with gltf-transform, place at assets/models/dust2.glb"

# ---------------------------------------------------------------------------
# 4) Russo One font  ->  assets/fonts/RussoOne-Regular.ttf
# ---------------------------------------------------------------------------
if [ ! -f fonts/RussoOne-Regular.ttf ]; then
  echo "--> RussoOne-Regular.ttf"
  curl -fL --retry 3 -o fonts/RussoOne-Regular.ttf \
    "https://github.com/google/fonts/raw/main/ofl/russoone/RussoOne-Regular.ttf" \
    || echo "   [skip] grab it from https://fonts.google.com/specimen/Russo+One"
fi

# ---------------------------------------------------------------------------
# 5) Joystick / HUD UI sprites (optional)  ->  assets/ui/
# ---------------------------------------------------------------------------
# Free game UI packs:
#   kenney.nl         -> https://kenney.nl/assets  ("Onscreen Controls", "Game Icons")
#   OpenGameArt.org   -> search "Virtual Joystick Pack"
echo "--> ui/ : optional. Drop joystick/HUD sprites from kenney.nl or OpenGameArt into assets/ui/"

echo "==> Done. Re-run the app; SceneSetup.js auto-detects any models present."
