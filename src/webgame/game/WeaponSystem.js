/**
 * WeaponSystem.js — AK-47 ballistics for Falcons Gun (runs in the WebView).
 *
 * Implements the brief's "no instant-kill hitscan" requirements:
 *   • Spread that expands with sustained fire + movement, recovers when idle.
 *   • Recoil: muzzle climb + crosshair bloom, smooth recovery off-trigger.
 *   • Raycast bullets with a randomised cone offset; hit characters OR cover.
 *   • Damage 34, linear distance falloff past 30 m, 2x head, 0.7x limbs.
 *   • 30-round mag, 2.5 s reload (no firing mid-reload).
 *   • Blood puffs on flesh, sparks on cover, floating damage numbers.
 */
export default /* js */ `
FG.WeaponSystem = (function () {
  const THREE = FG.THREE;
  const C = FG.config.ak47;

  function create(opts) {
    // opts: { scene, camera, getColliders, getActors, owner, onKill, onDamage, isPlayer }
    const ray = new THREE.Raycaster();
    ray.far = 200;

    const state = {
      ammo: C.magSize, reserve: 90, reloading: false, reloadEnd: 0,
      lastShot: 0, firing: false,
      spread: 0.004,        // current cone half-angle (radians)
      baseSpread: 0.004,
      recoil: new THREE.Vector2(0, 0), // accumulated pitch/yaw kick (player cam)
      shotsInBurst: 0,
    };

    const fireDelay = 60 / C.rpm; // seconds per round

    function canFire(now) {
      return !state.reloading && state.ammo > 0 && (now - state.lastShot) >= fireDelay;
    }

    function startReload(now) {
      if (state.reloading || state.ammo === C.magSize || state.reserve <= 0) return false;
      state.reloading = true;
      state.reloadEnd = now + C.reloadTime;
      FG.Audio.reload();
      if (opts.owner && opts.owner.rig) opts.owner.rig.play('idle');
      return true;
    }

    function finishReloadIfDue(now) {
      if (state.reloading && now >= state.reloadEnd) {
        const need = C.magSize - state.ammo;
        const take = Math.min(need, state.reserve);
        state.ammo += take; state.reserve -= take;
        state.reloading = false;
      }
    }

    // moveFactor 0..1 from joystick/AI; aiming reduces spread.
    function currentSpread(moveFactor, aiming) {
      let s = state.spread;
      if (moveFactor) s += moveFactor * 0.02;
      if (aiming) s *= 0.45;
      return s;
    }

    // Fire one round from 'origin' toward 'dir' (unit). Returns hit info.
    function fireOne(now, origin, dir, moveFactor, aiming) {
      if (!canFire(now)) return null;
      state.lastShot = now;
      state.ammo -= 1;
      state.shotsInBurst += 1;

      // Bloom: each shot widens the cone; recovery handled in update().
      state.spread = Math.min(0.06, state.spread + 0.006);

      // Recoil kick (camera) — vertical climb + small horizontal wander.
      const climb = 0.012 + state.shotsInBurst * 0.0016;
      state.recoil.x += climb;                       // pitch up
      state.recoil.y += (Math.random() - 0.5) * 0.01; // yaw drift

      // Distant AI fire is attenuated so 8 simultaneous shooters stay readable.
      if (opts.owner && opts.owner.isPlayer) {
        FG.Audio.gunshot(1);
      } else if (opts.camera && opts.owner) {
        const d = opts.camera.position.distanceTo(opts.owner.rig.object.position);
        FG.Audio.gunshot(FG.clamp(1 - d / 60, 0.08, 0.7));
      }
      if (opts.owner && opts.owner.rig) { opts.owner.rig.play('shoot'); opts.owner.rig.kick && opts.owner.rig.kick(); }

      // Apply random cone offset to the direction.
      const cone = currentSpread(moveFactor, aiming);
      const d = applyCone(dir, cone);

      ray.set(origin, d);
      const hit = traceAndDamage(origin, d);
      spawnMuzzleFlash(origin, d);
      spawnTracer(origin, hit ? hit.point : origin.clone().addScaledVector(d, 60));
      return hit || { type: 'miss' };
    }

    function applyCone(dir, halfAngle) {
      const d = dir.clone().normalize();
      // Build orthonormal basis around d
      const up = Math.abs(d.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const right = new THREE.Vector3().crossVectors(d, up).normalize();
      const realUp = new THREE.Vector3().crossVectors(right, d).normalize();
      const a = Math.random() * Math.PI * 2;
      const r = Math.tan(halfAngle) * Math.sqrt(Math.random());
      return d.add(right.multiplyScalar(Math.cos(a) * r)).add(realUp.multiplyScalar(Math.sin(a) * r)).normalize();
    }

    function traceAndDamage(origin, dir) {
      const actors = opts.getActors().filter(a => a.alive && a !== opts.owner);
      const colliders = opts.getColliders();

      let best = null;

      // Characters: approximate with capsule-ish boxes + headshot zone.
      for (const a of actors) {
        const p = a.rig.object.position;
        const hitInfo = rayHitsActor(origin, dir, p);
        if (hitInfo && (!best || hitInfo.dist < best.dist)) {
          best = { type: 'actor', actor: a, dist: hitInfo.dist, zone: hitInfo.zone,
                   point: origin.clone().addScaledVector(dir, hitInfo.dist) };
        }
      }

      // Cover/world: nearest box intersection.
      for (const c of colliders) {
        const t = rayBox(origin, dir, c.box);
        if (t != null && t > 0 && (!best || t < best.dist)) {
          best = { type: 'cover', dist: t, point: origin.clone().addScaledVector(dir, t) };
        }
      }

      if (!best) return null;

      if (best.type === 'cover') { spawnSparks(best.point); return best; }

      // Apply damage model.
      let dmg = C.damage;
      if (best.zone === 'head') dmg *= C.headMult;
      else if (best.zone === 'limb') dmg *= C.limbMult;
      // distance falloff
      if (best.dist > C.falloffStart) {
        const t = FG.clamp((best.dist - C.falloffStart) / (C.falloffEnd - C.falloffStart), 0, 1);
        dmg *= FG.lerp(1, C.falloffMin, t);
      }
      dmg = Math.round(dmg);
      best.damage = dmg;

      spawnBlood(best.point);
      const dead = best.actor.takeDamage(dmg, opts.owner);
      // Hit feedback only for the local player's shots (kept readable).
      if (opts.owner && opts.owner.isPlayer) { best.zone === 'head' ? FG.Audio.headshot() : FG.Audio.hit(); }
      opts.onDamage && opts.onDamage(best, dmg);
      if (dead) opts.onKill && opts.onKill(opts.owner, best.actor, best.zone === 'head');
      return best;
    }

    // Capsule approximation: head sphere ~1.85m, body box, legs box.
    function rayHitsActor(o, d, base) {
      const head = base.clone(); head.y += 1.85;
      // head sphere
      const th = raySphere(o, d, head, 0.22);
      const bodyBox = new THREE.Box3(
        new THREE.Vector3(base.x - 0.35, base.y + 0.85, base.z - 0.3),
        new THREE.Vector3(base.x + 0.35, base.y + 1.75, base.z + 0.3)
      );
      const tb = rayBox(o, d, bodyBox);
      const legBox = new THREE.Box3(
        new THREE.Vector3(base.x - 0.3, base.y + 0.0, base.z - 0.3),
        new THREE.Vector3(base.x + 0.3, base.y + 0.85, base.z + 0.3)
      );
      const tl = rayBox(o, d, legBox);
      let best = null;
      if (th != null) best = { dist: th, zone: 'head' };
      if (tb != null && (!best || tb < best.dist)) best = { dist: tb, zone: 'body' };
      if (tl != null && (!best || tl < best.dist)) best = { dist: tl, zone: 'limb' };
      return best;
    }

    function update(dt, now, moveFactor) {
      finishReloadIfDue(now);
      // Spread recovery toward base when not firing.
      if (!state.firing) {
        state.spread = Math.max(state.baseSpread, state.spread - dt * 0.05);
        state.shotsInBurst = Math.max(0, state.shotsInBurst - dt * 14);
      }
      // Recoil recovery (camera kick eases back).
      state.recoil.x = FG.lerp(state.recoil.x, 0, Math.min(1, dt * 6));
      state.recoil.y = FG.lerp(state.recoil.y, 0, Math.min(1, dt * 6));
    }

    return {
      state, fireOne, startReload, update, canFire, currentSpread,
      get ammo() { return state.ammo; },
      get reserve() { return state.reserve; },
      get reloading() { return state.reloading; },
      reloadProgress(now) { return state.reloading ? FG.clamp(1 - (state.reloadEnd - now) / C.reloadTime, 0, 1) : 1; },
    };
  }

  // --- ray/primitive intersections ----------------------------------------
  function rayBox(o, d, box) {
    let tmin = (box.min.x - o.x) / d.x, tmax = (box.max.x - o.x) / d.x;
    if (tmin > tmax) { const t = tmin; tmin = tmax; tmax = t; }
    let tymin = (box.min.y - o.y) / d.y, tymax = (box.max.y - o.y) / d.y;
    if (tymin > tymax) { const t = tymin; tymin = tymax; tymax = t; }
    if (tmin > tymax || tymin > tmax) return null;
    if (tymin > tmin) tmin = tymin; if (tymax < tmax) tmax = tymax;
    let tzmin = (box.min.z - o.z) / d.z, tzmax = (box.max.z - o.z) / d.z;
    if (tzmin > tzmax) { const t = tzmin; tzmin = tzmax; tzmax = t; }
    if (tmin > tzmax || tzmin > tmax) return null;
    if (tzmin > tmin) tmin = tzmin;
    return tmin > 0 ? tmin : null;
  }
  function raySphere(o, d, c, r) {
    const oc = o.clone().sub(c);
    const b = oc.dot(d), cc = oc.dot(oc) - r * r;
    const disc = b * b - cc;
    if (disc < 0) return null;
    const t = -b - Math.sqrt(disc);
    return t > 0 ? t : null;
  }

  // --- transient FX (particles + tracers) ---------------------------------
  let _scene = null;
  const fxPool = [];
  function setScene(s) { _scene = s; }

  function burst(point, color, count, speed, life, size) {
    if (!_scene) return;
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3), vel = [];
    for (let i = 0; i < count; i++) {
      pos[i*3] = point.x; pos[i*3+1] = point.y; pos[i*3+2] = point.z;
      vel.push(new THREE.Vector3(FG.rand(-1,1), FG.rand(-0.2,1), FG.rand(-1,1)).normalize().multiplyScalar(speed * FG.rand(0.5,1)));
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({ color, size, transparent: true, depthWrite: false });
    const pts = new THREE.Points(g, m); _scene.add(pts);
    fxPool.push({ pts, vel, life, age: 0, max: life });
  }
  function spawnBlood(p) { burst(p, 0xaa1111, 18, 4, 0.4, 0.18); }
  function spawnSparks(p) { burst(p, 0xffcc44, 12, 6, 0.3, 0.12); }
  function spawnMuzzleFlash(o, d) {
    if (!_scene) return;
    const p = o.clone().addScaledVector(d, 0.6);
    const fl = new THREE.PointLight(0xffaa33, 6, 6); fl.position.copy(p); _scene.add(fl);
    setTimeout(() => _scene && _scene.remove(fl), 40);
    burst(p, 0xffdd66, 6, 3, 0.12, 0.2);
  }
  let tracerMat = null;
  function spawnTracer(a, b) {
    if (!_scene) return;
    if (!tracerMat) tracerMat = new THREE.LineBasicMaterial({ color: 0xffee99, transparent: true, opacity: 0.8 });
    const g = new THREE.BufferGeometry().setFromPoints([a, b]);
    const line = new THREE.Line(g, tracerMat.clone()); _scene.add(line);
    fxPool.push({ line, life: 0.06, age: 0, max: 0.06 });
  }

  function updateFX(dt) {
    for (let i = fxPool.length - 1; i >= 0; i--) {
      const f = fxPool[i]; f.age += dt;
      if (f.pts) {
        const pos = f.pts.geometry.attributes.position.array;
        for (let j = 0; j < f.vel.length; j++) {
          f.vel[j].y -= 9.8 * dt;
          pos[j*3]   += f.vel[j].x * dt;
          pos[j*3+1] += f.vel[j].y * dt;
          pos[j*3+2] += f.vel[j].z * dt;
        }
        f.pts.geometry.attributes.position.needsUpdate = true;
        f.pts.material.opacity = 1 - f.age / f.max;
      }
      if (f.line) f.line.material.opacity = 0.8 * (1 - f.age / f.max);
      if (f.age >= f.max) {
        if (f.pts) { _scene.remove(f.pts); f.pts.geometry.dispose(); f.pts.material.dispose(); }
        if (f.line) { _scene.remove(f.line); f.line.geometry.dispose(); f.line.material.dispose(); }
        fxPool.splice(i, 1);
      }
    }
  }

  return { create, setScene, updateFX, _rayBox: rayBox };
})();
`;
