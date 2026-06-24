/**
 * GameScreen.js — the 4v4 battle. Wires the world, actors, player control,
 * third-person camera, HUD/joystick/chat, AI, scoring and round flow together.
 */
export default /* js */ `
FG.GameScreen = (function () {
  const THREE = FG.THREE;
  const T = FG.config.team;

  function show() {
    const ui = document.getElementById('ui');
    ui.innerHTML = '<div id="hud" class="fg-hud"><div id="fg-joy-zone" class="fg-joy-zone"></div></div>';
    const hud = document.getElementById('hud');

    const world = FG.SceneSetup.build();
    const scene = world.scene;
    FG.WeaponSystem.setScene(scene);

    // Camera: third-person over-the-shoulder.
    const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 400);

    // --- HUD / controls ---
    const crosshair = FG.CrosshairHUD.create(hud);
    const chat = FG.ChatPanel.create(hud);
    const joystick = FG.VirtualJoystick.create(document.getElementById('fg-joy-zone'));

    // --- actors ---
    const actors = [];
    const weapons = new Map();
    let nameN = { CT: 0, T: 0 };
    const CT_NAMES = ['Falcon', 'Viper', 'Ghost', 'Echo'];
    const T_NAMES = ['Cobra', 'Wraith', 'Reaper', 'Saber'];

    function spawnActor(team, pos, opts) {
      opts = opts || {};
      const color = team === T.ct ? 0x24407a : 0x7a3a1a;
      const rig = FG.SceneSetup.makeSoldier(color);
      rig.object.position.copy(pos);
      scene.add(rig.object);
      const name = team === T.ct ? CT_NAMES[nameN.CT++ % 4] : T_NAMES[nameN.T++ % 4];
      const actor = {
        team, rig, name, alive: true, health: FG.config.player.maxHealth,
        velocity: new THREE.Vector3(), lastHitTime: -99, lastPos: pos.clone(),
        skill: opts.skill == null ? FG.rand(0.45, 0.8) : opts.skill,
        role: opts.role, escortPlayer: opts.escort, home: pos.clone(),
        isPlayer: !!opts.player,
        takeDamage(dmg, by) {
          if (!this.alive) return false;
          this.health -= dmg; this.lastHitTime = performance.now() / 1000;
          if (this.isPlayer) crosshair.setHealth(this.health);
          if (this.health <= 0) { this.alive = false; this.die(by); return true; }
          return false;
        },
        die(by) {
          this.rig.play('death'); FG.Audio.death();
          if (by && by.name) { chat.aiLine(by, 'kill'); }
          setTimeout(() => { if (this.rig.object.parent) scene.remove(this.rig.object); }, 4000);
        },
      };
      actors.push(actor);
      const wpn = FG.WeaponSystem.create({
        scene, camera, owner: actor,
        getColliders: () => world.colliders,
        getActors: () => actors,
        onKill: (killer, victim, head) => { onKill(killer, victim, head); },
        onDamage: (hit, dmg) => { if (hit.actor && hit.actor.isPlayer) crosshair.setHealth(hit.actor.health); showDamageNumber(hit, dmg); },
      });
      weapons.set(actor, wpn);
      return actor;
    }

    // Player
    const player = spawnActor(T.ct, world.NAV.CT_SPAWN.clone().add(new THREE.Vector3(0,0,4)), { player: true, skill: 1 });
    world.player = player;
    const playerWeapon = weapons.get(player);

    // 3 CT teammates (escort / hold)
    spawnActor(T.ct, world.NAV.CT_SPAWN.clone().add(new THREE.Vector3(-3,0,2)), { escort: true });
    spawnActor(T.ct, world.NAV.CT_SPAWN.clone().add(new THREE.Vector3(3,0,2)), { escort: true });
    spawnActor(T.ct, world.NAV.CAT.clone(), { role: 'a' });

    // 4 T enemies: 2 hold A, 2 hold B
    spawnActor(T.t, world.NAV.A_SITE.clone(), { role: 'a' });
    spawnActor(T.t, world.NAV.A_LONG.clone(), { role: 'a' });
    spawnActor(T.t, world.NAV.B_SITE.clone(), { role: 'b' });
    spawnActor(T.t, world.NAV.B_TUNNEL.clone(), { role: 'b' });

    // AI controllers for everyone except the player.
    const brains = [];
    const aiWorld = {
      NAV: world.NAV, getActors: () => actors, getColliders: () => world.colliders,
      weaponFor: a => weapons.get(a), chat, player,
    };
    for (const a of actors) if (!a.isPlayer) brains.push(FG.AIController.create(a, aiWorld));

    chat.system('比赛开始 — Falcons Gun · 沙二 4v4');
    for (const a of actors) if (a.team === T.ct && !a.isPlayer && Math.random() < 0.6) setTimeout(() => chat.aiLine(a, 'spawn'), FG.rand(500, 2500));

    // --- scoring ---
    let score = { CT: 0, T: 0 };
    let roundActive = true;
    crosshair.setScore(0, 0);
    function onKill(killer, victim, head) {
      crosshair.killFeed(killer, victim, head);
      if (killer && killer.isPlayer) FG.Audio.killConfirm();
      checkRoundEnd();
    }
    function checkRoundEnd() {
      const ctAlive = actors.filter(a => a.team === T.ct && a.alive).length;
      const tAlive = actors.filter(a => a.team === T.t && a.alive).length;
      if (!roundActive) return;
      if (ctAlive === 0 || tAlive === 0) {
        roundActive = false;
        const winner = ctAlive > 0 ? 'CT' : 'T';
        score[winner]++;
        crosshair.setScore(score.CT, score.T);
        crosshair.setRound(winner === 'CT' ? '回合胜利 ROUND WON' : '回合失败 ROUND LOST');
        if (winner === 'CT') FG.Audio.roundWin(); else FG.Audio.roundLose();
        chat.system((winner === 'CT' ? '蓝队' : '红队') + ' 拿下本回合 (' + score.CT + ':' + score.T + ')');
        setTimeout(() => FG.toRN('roundEnd', { winner, score }), 200);
        setTimeout(resetRound, 4500);
      }
    }
    function resetRound() {
      // simple reset: revive everyone at spawns
      let ci = 0, ti = 0;
      for (const a of actors) {
        a.alive = true; a.health = FG.config.player.maxHealth;
        if (a.rig.reset) a.rig.reset(); else { a.rig.object.rotation.set(0,0,0); a.rig.object.position.y = 0; }
        if (!a.rig.object.parent) scene.add(a.rig.object);
        const base = a.team === T.ct ? world.NAV.CT_SPAWN : world.NAV.T_SPAWN;
        const off = a.team === T.ct ? new THREE.Vector3((ci++ -1.5)*2.5,0,4) : new THREE.Vector3((ti++ -1.5)*2.5,0,-4);
        a.rig.object.position.copy(base).add(off);
        a.rig.play('idle');
        const w = weapons.get(a); w.state.ammo = FG.config.ak47.magSize; w.state.reserve = 90; w.state.reloading = false;
      }
      crosshair.setHealth(player.health);
      roundActive = true; crosshair.setRound('ROUND ' + (score.CT + score.T + 1));
      chat.system('新回合开始！');
    }

    // --- player input wiring ---
    let firing = false, aiming = false, lastEmptyClick = 0;
    crosshair.onFireStart(() => { firing = true; });
    crosshair.onFireEnd(() => { firing = false; });
    crosshair.onAim(on => { aiming = on; });
    crosshair.onReload(() => { if (playerWeapon.startReload(performance.now()/1000)) chat.aiLine(player, 'reload'); });

    // camera yaw control via right-side drag (look) — separate from buttons
    let camYaw = Math.PI, camPitch = 0.25, lookId = null, lastLook = null;
    const lookZone = hud; // whole hud minus joystick/buttons; we filter by target
    hud.addEventListener('touchstart', e => {
      for (const t of e.changedTouches) {
        if (t.clientX > window.innerWidth * 0.4 && !isControl(t.target)) { lookId = t.identifier; lastLook = { x: t.clientX, y: t.clientY }; }
      }
    }, { passive: true });
    hud.addEventListener('touchmove', e => {
      for (const t of e.changedTouches) if (t.identifier === lookId && lastLook) {
        const sens = 0.005;
        camYaw -= (t.clientX - lastLook.x) * sens;
        camPitch = FG.clamp(camPitch - (t.clientY - lastLook.y) * sens, -0.5, 0.9);
        lastLook = { x: t.clientX, y: t.clientY };
      }
    }, { passive: true });
    hud.addEventListener('touchend', e => { for (const t of e.changedTouches) if (t.identifier === lookId) { lookId = null; lastLook = null; } });
    function isControl(el) { return el && el.closest && el.closest('.fg-controls, .fg-chat, .fg-joy-zone'); }

    // --- main loop ---
    const tmpV = new THREE.Vector3();
    const screen = {
      scene, camera,
      onResize() { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); },
      dispose() {},
      update(dt) {
        const now = performance.now() / 1000;

        // ----- player movement (relative to camera yaw) -----
        if (player.alive) {
          const fwd = new THREE.Vector3(Math.sin(camYaw), 0, Math.cos(camYaw));
          const right = new THREE.Vector3(fwd.z, 0, -fwd.x);
          const mv = new THREE.Vector3();
          mv.addScaledVector(right, joystick.x).addScaledVector(fwd, -joystick.y);
          const moving = joystick.magnitude > 0.08;
          if (moving) {
            mv.normalize();
            const spd = (aiming ? 3.5 : FG.config.player.moveSpeed) * joystick.magnitude;
            const next = player.rig.object.position.clone().addScaledVector(mv, spd * dt);
            if (!blocked(next)) {
              player.velocity.copy(next).sub(player.rig.object.position).multiplyScalar(1/dt);
              player.rig.object.position.copy(next);
            }
            player.rig.object.rotation.y = Math.atan2(mv.x, mv.z);
            player.rig.play('run');
            FG.Audio.footstep();
          } else { player.velocity.set(0,0,0); player.rig.play('idle'); }
          player.rig.update(dt, moving);
        } else { player.rig.update(dt, false); }

        // ----- player firing -----
        playerWeapon.state.firing = firing && player.alive;
        if (firing && player.alive) {
          const dir = cameraForward(camera);
          // fire from camera through crosshair; spread handled in weapon
          const hit = playerWeapon.fireOne(now, muzzleOrigin(player), dir, joystick.magnitude, aiming);
          if (hit && hit.type === 'actor') crosshair.flashHit();
          // dry-fire feedback + auto-reload prompt when the mag is empty
          if (!hit && playerWeapon.ammo === 0 && !playerWeapon.reloading) {
            if (now - lastEmptyClick > 0.4) { FG.Audio.empty(); lastEmptyClick = now; }
            if (playerWeapon.startReload(now)) chat.aiLine(player, 'reload');
          }
        }
        playerWeapon.update(dt, now, joystick.magnitude);

        // crosshair bloom from current spread + camera recoil applied to pitch
        camPitch = FG.clamp(camPitch + playerWeapon.state.recoil.x * 0.15, -0.5, 1.0);
        camYaw -= playerWeapon.state.recoil.y * 0.15;
        const sp = playerWeapon.currentSpread(joystick.magnitude, aiming);
        crosshair.setSpread(8 + sp * 1400);
        crosshair.setAmmo(playerWeapon.ammo, playerWeapon.reserve);
        crosshair.setReload(playerWeapon.reloadProgress(now));

        // ----- AI -----
        for (let i = 0; i < brains.length; i++) {
          const b = brains[i];
          // estimate velocity for target leading
          const a = b.ai.actor;
          a.velocity.copy(a.rig.object.position).sub(a.lastPos).multiplyScalar(1/Math.max(dt,0.001));
          a.lastPos.copy(a.rig.object.position);
          b.update(dt, now);
          weapons.get(a) && (weapons.get(a).state.firing = b.ai.state === 'engage' || b.ai.state === 'cover');
        }

        FG.WeaponSystem.updateFX(dt);

        // ----- third-person camera follow -----
        const tp = player.rig.object.position;
        const dist = aiming ? 2.6 : 4.4, hgt = aiming ? 1.9 : 2.2;
        const offset = new THREE.Vector3(
          Math.sin(camYaw) * -dist + Math.cos(camYaw) * (aiming ? 0.7 : 0.9),
          hgt + camPitch * 2,
          Math.cos(camYaw) * -dist - Math.sin(camYaw) * (aiming ? 0.7 : 0.9)
        );
        const desired = tp.clone().add(offset);
        camera.position.lerp(desired, Math.min(1, dt * 10));
        const lookAt = tp.clone(); lookAt.y += 1.5 - camPitch * 1.5;
        lookAt.addScaledVector(new THREE.Vector3(Math.sin(camYaw),0,Math.cos(camYaw)), 6);
        camera.lookAt(lookAt);
      },
    };

    function blocked(pos) {
      for (const c of world.colliders) {
        if (pos.x > c.box.min.x - 0.3 && pos.x < c.box.max.x + 0.3 &&
            pos.z > c.box.min.z - 0.3 && pos.z < c.box.max.z + 0.3 &&
            c.box.max.y > 0.5) return true;
      }
      return false;
    }
    function cameraForward(cam) { const d = new THREE.Vector3(); cam.getWorldDirection(d); return d; }
    function muzzleOrigin(p) { const o = p.rig.object.position.clone(); o.y += 1.5; return o; }

    function showDamageNumber(hit, dmg) {
      if (!hit.point) return;
      const v = hit.point.clone().project(camera);
      if (v.z > 1) return;
      const sx = (v.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-v.y * 0.5 + 0.5) * window.innerHeight;
      crosshair.damageNumber(sx, sy, dmg, hit.zone === 'head');
    }

    FG.Engine.setScreen(screen);
    FG.toRN('matchStart');
  }

  return { show };
})();
`;
