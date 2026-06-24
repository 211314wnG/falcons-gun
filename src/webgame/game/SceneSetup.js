/**
 * SceneSetup.js — builds the battle world (runs inside the WebView).
 *
 * Asset strategy
 * --------------
 * The brief asks for downloaded GLBs (de_dust2, Mixamo soldier, AK-47). This
 * session's network egress policy blocks every model host (Sketchfab / Mixamo /
 * threejs.org all return HTTP 403 — see README "Assets"), so we ship a
 * *stylised low-poly procedural* world that builds & runs today, and transparently
 * upgrade to real models the instant they exist:
 *
 *   assets/models/dust2.glb     →  CS:GO "Dust II" map
 *   assets/models/soldier.glb   →  rigged soldier w/ idle/run/shoot/death clips
 *   assets/models/ak47.glb      →  AK-47, parented to each soldier's right hand
 *
 * Drop those files in (see assets/download_assets.sh for exact source links /
 * search keywords) and FG.Loader.has(...) flips them on with zero code changes.
 */
export default /* js */ `
FG.SceneSetup = (function () {
  const THREE = FG.THREE;

  // -------------------------------------------------------------------------
  // Named navigation / cover points — the AI uses these to play Dust II.
  // Coordinates are in world metres on the XZ plane (Y up). Hand-tuned to the
  // procedural map below; they map 1:1 onto a real dust2.glb of similar scale.
  // -------------------------------------------------------------------------
  const NAV = {
    T_SPAWN:   new THREE.Vector3(-46, 0,  30),
    CT_SPAWN:  new THREE.Vector3( 46, 0, -30),
    MID:       new THREE.Vector3(  0, 0,   0),
    MID_DOORS: new THREE.Vector3( -4, 0,  -6),
    A_LONG:    new THREE.Vector3( 30, 0,  26),
    A_SITE:    new THREE.Vector3( 38, 0,  18),
    A_RAMP:    new THREE.Vector3( 22, 0,  20),
    B_TUNNEL:  new THREE.Vector3(-30, 0, -22),
    B_SITE:    new THREE.Vector3(-38, 0, -18),
    B_DOORS:   new THREE.Vector3(-18, 0, -10),
    CAT:       new THREE.Vector3( 12, 0,   8),
  };

  // -------------------------------------------------------------------------
  // World
  // -------------------------------------------------------------------------
  function build() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xb9956a);          // dusty haze
    scene.fog = new THREE.Fog(0xc9a877, 60, 150);

    // Sky dome (gradient)
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(300, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: { top: { value: new THREE.Color(0x5a86c4) }, bot: { value: new THREE.Color(0xe8c79a) } },
        vertexShader: 'varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: 'varying vec3 v; uniform vec3 top; uniform vec3 bot; void main(){ float h=normalize(v).y*0.5+0.5; gl_FragColor=vec4(mix(bot,top,smoothstep(0.0,0.7,h)),1.0); }',
      })
    );
    scene.add(sky);

    // Lighting — warm desert sun + sky fill.
    const sun = new THREE.DirectionalLight(0xfff0d0, 2.4);
    sun.position.set(40, 70, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const s = sun.shadow.camera; s.left = -80; s.right = 80; s.top = 80; s.bottom = -80; s.near = 1; s.far = 220;
    sun.shadow.bias = -0.0004;
    scene.add(sun);
    scene.add(new THREE.HemisphereLight(0x9fb8e0, 0x8a6a3a, 0.9));

    const colliders = []; // AABB cover/walls for raycasts + AI line-of-sight

    if (FG.Loader.has('dust2')) {
      FG.Loader.load('dust2').then(g => {
        const m = g.scene; m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        scene.add(m);
        // Real map: derive colliders from its bounding meshes.
        m.traverse(o => { if (o.isMesh) registerCollider(colliders, o); });
      }).catch(() => buildProceduralMap(scene, colliders));
    } else {
      buildProceduralMap(scene, colliders);
    }

    return { scene, sun, colliders, NAV };
  }

  function registerCollider(colliders, mesh) {
    mesh.updateWorldMatrix(true, false);
    const box = new THREE.Box3().setFromObject(mesh);
    colliders.push({ box, mesh });
  }

  // Procedural dust2-flavoured arena: sand ground + crates/walls/sites.
  function buildProceduralMap(scene, colliders) {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 90), FG.mat(0xc2a06a, { rough: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
    scene.add(ground);

    const sand = FG.mat(0xcaa86e), crate = FG.mat(0x7a5a32), wall = FG.mat(0xb89a66), metal = FG.mat(0x9aa0a6, { metal: 0.6, rough: 0.4 });

    function box(x, y, z, w, h, d, m) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      mesh.position.set(x, y + h / 2, z);
      mesh.castShadow = true; mesh.receiveShadow = true;
      scene.add(mesh);
      mesh.updateWorldMatrix(true, false);
      colliders.push({ box: new THREE.Box3().setFromObject(mesh), mesh });
      return mesh;
    }

    // Perimeter walls
    box(0, 0, -45, 120, 8, 2, wall);
    box(0, 0, 45, 120, 8, 2, wall);
    box(-60, 0, 0, 2, 8, 90, wall);
    box(60, 0, 0, 2, 8, 90, wall);

    // Mid divider with doorway gap (classic dust2 "mid doors")
    box(-2, 0, -25, 2, 6, 40, wall);
    box(-2, 0, 22, 2, 6, 30, wall);

    // A site (right): bomb-site platform + signature stacked crates
    box(38, 0, 18, 16, 1, 16, sand);
    box(34, 0, 14, 4, 4, 4, crate);
    box(34, 4, 14, 4, 4, 4, crate);
    box(42, 0, 22, 4, 4, 4, crate);
    box(30, 0, 22, 3, 3, 3, crate);
    box(22, 0, 20, 3, 5, 8, wall);          // A ramp wall

    // B site (left): platform + crates + tunnels mouth
    box(-38, 0, -18, 16, 1, 16, sand);
    box(-34, 0, -14, 4, 4, 4, crate);
    box(-42, 0, -22, 4, 4, 4, crate);
    box(-42, 4, -22, 4, 4, 4, crate);
    box(-30, 0, -22, 6, 5, 3, wall);        // B tunnel mouth

    // Mid scattered cover
    box(0, 0, 0, 3, 3, 3, crate);
    box(8, 0, 6, 3, 3, 3, crate);
    box(-8, 0, -6, 3, 3, 3, crate);
    box(12, 0, 8, 4, 4, 4, metal);
    box(-12, 0, 4, 2.5, 3, 6, wall);

    // A few barrels for sparks (cylinders are fine as cover props)
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 2.4, 12), metal);
      b.position.set(FG.rand(-40, 40), 1.2, FG.rand(-35, 35));
      b.castShadow = true; b.receiveShadow = true; scene.add(b);
      b.updateWorldMatrix(true, false);
      colliders.push({ box: new THREE.Box3().setFromObject(b), mesh: b });
    }
  }

  // -------------------------------------------------------------------------
  // Soldier factory. Real model (soldier.glb) cloned via SkeletonUtils with its
  // animation clips; procedural fallback is an articulated low-poly rig with
  // hand-authored idle/run/shoot/death "animations".
  // -------------------------------------------------------------------------
  let soldierGLB = null;
  function preload() {
    const jobs = [];
    if (FG.Loader.has('soldier')) jobs.push(FG.Loader.load('soldier').then(g => (soldierGLB = g)).catch(() => {}));
    return Promise.all(jobs);
  }

  function makeSoldier(teamColor) {
    if (soldierGLB) return makeRealSoldier(teamColor);
    return makeProceduralSoldier(teamColor);
  }

  function makeRealSoldier(teamColor) {
    // The free Mixamo "Vanguard" soldier (three.js example asset) is Z-up and in
    // centimetres (~183cm). Wrap it in a holder so heading (rotation.y) and the
    // cm->m + Z-up->Y-up correction never fight each other.
    const root = FG.SkeletonUtils.clone(soldierGLB.scene);
    root.scale.setScalar(0.01);
    root.rotation.x = -Math.PI / 2;
    root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });

    const holder = new THREE.Group();
    holder.add(root);

    // Team identity band on the chest (the base mesh has no separable vest).
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.14, 0.06),
      FG.mat(teamColor, { emissive: teamColor, emissiveIntensity: 0.6, rough: 0.5 })
    );
    band.position.set(0, 1.42, 0.16); band.castShadow = true; holder.add(band);

    const mixer = new THREE.AnimationMixer(root);
    const clips = {};
    soldierGLB.animations.forEach(c => { clips[c.name.toLowerCase()] = mixer.clipAction(c); });

    // AK-47 parented to the right-hand bone (animates with idle/run automatically).
    const gun = makeAK47();
    gun.scale.setScalar(65);           // 0.9u built * 65 * 0.01 root-scale ~= 0.6m
    gun.rotation.set(Math.PI / 2, 0, Math.PI / 2);
    let hand = null;
    root.traverse(o => { if (!hand && /righthand|hand_r|mixamorigrighthand/i.test(o.name)) hand = o; });
    if (hand) { hand.add(gun); } else { gun.scale.setScalar(1); gun.position.set(0.3, 1.2, 0.3); holder.add(gun); }
    const muzzle = new THREE.Object3D(); muzzle.position.set(0, 1.45, 0.6); holder.add(muzzle);

    return makeRigApi(holder, root, mixer, clips, muzzle);
  }

  function makeProceduralSoldier(teamColor) {
    const g = new THREE.Group();
    const skin = FG.mat(0xb98a63), gear = FG.mat(0x2c3138), body = FG.mat(teamColor, { rough: 0.7 });
    const dark = FG.mat(0x1a1d22);

    function part(geo, m, x, y, z) { const p = new THREE.Mesh(geo, m); p.position.set(x, y, z); p.castShadow = true; g.add(p); return p; }

    // Legs (animated)
    const hipY = 0.95;
    const legL = new THREE.Group(), legR = new THREE.Group();
    legL.position.set(0.18, hipY, 0); legR.position.set(-0.18, hipY, 0);
    const thighGeo = new THREE.BoxGeometry(0.22, 0.5, 0.24);
    const shinGeo = new THREE.BoxGeometry(0.2, 0.5, 0.22);
    [legL, legR].forEach(L => {
      const t = new THREE.Mesh(thighGeo, gear); t.position.y = -0.25; t.castShadow = true; L.add(t);
      const knee = new THREE.Group(); knee.position.y = -0.5; L.add(knee);
      const sh = new THREE.Mesh(shinGeo, gear); sh.position.y = -0.25; sh.castShadow = true; knee.add(sh);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.4), dark); foot.position.set(0, -0.5, 0.08); knee.add(foot);
      L.userData.knee = knee;
    });
    g.add(legL); g.add(legR);

    // Torso + vest
    part(new THREE.BoxGeometry(0.56, 0.62, 0.34), body, 0, 1.46, 0);
    part(new THREE.BoxGeometry(0.6, 0.4, 0.4), gear, 0, 1.4, 0);   // plate carrier
    part(new THREE.BoxGeometry(0.5, 0.2, 0.42), dark, 0, 1.18, 0); // belt

    // Head + helmet
    part(new THREE.SphereGeometry(0.17, 12, 10), skin, 0, 1.92, 0);
    const helmet = part(new THREE.SphereGeometry(0.2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 1.7), gear, 0, 1.95, 0);
    helmet.scale.y = 0.8;

    // Arms — right arm holds the gun (animated for shoot recoil)
    const armGeo = new THREE.BoxGeometry(0.16, 0.5, 0.16);
    const armL = new THREE.Group(); armL.position.set(0.4, 1.62, 0);
    const aL = new THREE.Mesh(armGeo, gear); aL.position.y = -0.25; aL.castShadow = true; armL.add(aL);
    g.add(armL);

    const armR = new THREE.Group(); armR.position.set(-0.4, 1.62, 0);
    const aR = new THREE.Mesh(armGeo, gear); aR.position.y = -0.25; aR.castShadow = true; armR.add(aR);
    armR.rotation.x = -1.1; // bring forward to aim
    g.add(armR);

    // Weapon parented to right hand
    const hand = new THREE.Group(); hand.position.set(0, -0.5, 0); armR.add(hand);
    const gun = makeAK47(); gun.position.set(-0.05, 0.0, 0.18); gun.rotation.y = Math.PI / 2; hand.add(gun);

    const api = {
      object: g, isReal: false, mixer: null,
      _legL: legL, _legR: legR, _armR: armR, _t: Math.random() * 10, _state: 'idle',
      _muzzle: (function () { const mz = new THREE.Object3D(); mz.position.set(0.7, 0, 0); gun.add(mz); return mz; })(),
      muzzle() { return this._muzzle; },
      play(state) { this._state = state; },
      update(dt, moving) {
        this._t += dt;
        const st = this._state;
        if (st === 'death') {
          // fall over toward Z
          g.rotation.x = FG.lerp(g.rotation.x, -Math.PI / 2, dt * 4);
          g.position.y = FG.lerp(g.position.y, -0.2, dt * 4);
          return;
        }
        const spd = moving ? 9 : 2.2, amp = moving ? 0.7 : 0.06;
        const sw = Math.sin(this._t * spd);
        legL.rotation.x = sw * amp; legR.rotation.x = -sw * amp;
        legL.userData.knee.rotation.x = Math.max(0, -sw) * amp * 1.2;
        legR.userData.knee.rotation.x = Math.max(0, sw) * amp * 1.2;
        // subtle breathing / aim sway
        armR.rotation.x = -1.1 + Math.sin(this._t * 1.5) * 0.02;
        if (st === 'shoot') { armR.rotation.x = -1.0; this._recoilKick = (this._recoilKick || 0); }
      },
      kick() { this._armR.rotation.x -= 0.12; setTimeout(() => { this._armR.rotation.x += 0.12; }, 60); },
      reset() { this._state = 'idle'; g.rotation.x = 0; g.position.y = 0; },
    };
    return api;
  }

  function makeRigApi(holder, root, mixer, clips, muzzle) {
    let active = null, dead = false;
    function fade(name) {
      const a = clips[name] || clips.idle || clips[Object.keys(clips)[0]];
      if (!a || a === active) return;
      if (active) active.fadeOut(0.2);
      a.reset().fadeIn(0.2).play(); active = a;
    }
    fade('idle');
    return {
      object: holder, isReal: true, mixer,
      muzzle() { return muzzle; },
      play(state) {
        if (dead) return;
        if (state === 'run') fade(clips.run ? 'run' : (clips.walk ? 'walk' : 'idle'));
        else if (state === 'death') { dead = true; if (clips.death) fade('death'); }
        else if (state === 'shoot') { /* no shoot clip in the free model; recoil is shown on the camera/crosshair */ }
        else fade('idle');
      },
      update(dt) {
        mixer.update(dt);
        if (dead) {
          // No death clip: fall forward + sink, then it is removed by GameScreen.
          holder.rotation.x = FG.lerp(holder.rotation.x, -1.45, Math.min(1, dt * 3));
          holder.position.y = FG.lerp(holder.position.y, -0.15, Math.min(1, dt * 3));
        }
      },
      reset() { dead = false; holder.rotation.x = 0; holder.position.y = 0; fade('idle'); },
      kick() {},
    };
  }

  // -------------------------------------------------------------------------
  // AK-47 factory (real ak47.glb if present, else a recognisable low-poly AK).
  // -------------------------------------------------------------------------
  function makeAK47() {
    if (FG.Loader.has('ak47') && FG._ak47cache) return FG._ak47cache.clone();
    const g = new THREE.Group();
    const wood = FG.mat(0x6e3d1f, { rough: 0.7 }), steel = FG.mat(0x23262b, { metal: 0.8, rough: 0.35 });
    function add(geo, m, x, y, z, rx, ry, rz) { const p = new THREE.Mesh(geo, m); p.position.set(x, y, z); if (rx) p.rotation.x = rx; if (ry) p.rotation.y = ry; if (rz) p.rotation.z = rz; p.castShadow = true; g.add(p); return p; }
    add(new THREE.BoxGeometry(0.9, 0.08, 0.07), steel, 0.1, 0, 0);          // receiver
    add(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 8), steel, 0.62, 0.02, 0, 0, 0, Math.PI / 2); // barrel
    add(new THREE.BoxGeometry(0.32, 0.07, 0.06), wood, -0.05, -0.01, 0);    // foregrip
    add(new THREE.BoxGeometry(0.3, 0.09, 0.06), wood, -0.45, -0.02, 0, 0, 0, 0.25); // stock
    // banana magazine
    const mag = add(new THREE.BoxGeometry(0.09, 0.26, 0.06), steel, 0.12, -0.18, 0, 0, 0, 0.3);
    add(new THREE.BoxGeometry(0.06, 0.13, 0.05), steel, 0.16, -0.12, 0, 0, 0, 0); // pistol grip
    add(new THREE.BoxGeometry(0.03, 0.05, 0.04), steel, 0.5, 0.06, 0);     // front sight
    g.scale.setScalar(1.0);
    return g;
  }

  // If real AK glb exists, cache a NORMALISED copy once for cloning so the same
  // hand-attachment code works for both the procedural and the real model:
  // recentre to the grip and scale so the longest axis ~= 0.9 units (matching
  // the procedural AK, whose barrel runs along +X).
  function preloadWeapon() {
    if (!FG.Loader.has('ak47')) return Promise.resolve();
    return FG.Loader.load('ak47').then(g => {
      const model = g.scene;
      model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const s = 0.9 / maxDim;
      const wrap = new THREE.Group();
      model.position.sub(center);            // origin at the gun's centre
      model.scale.setScalar(1);
      const inner = new THREE.Group();
      inner.add(model); inner.scale.setScalar(s);
      // longest axis -> X (procedural convention). If depth(Z) is longest, yaw it.
      if (size.z > size.x) inner.rotation.y = Math.PI / 2;
      wrap.add(inner);
      FG._ak47cache = wrap;
    }).catch(() => {});
  }

  return { build, makeSoldier, preload, preloadWeapon, NAV };
})();
`;
