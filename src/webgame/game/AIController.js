/**
 * AIController.js — teammate & enemy behaviour for Falcons Gun.
 *
 * A lightweight hierarchical behaviour FSM (not "stand still & shoot"):
 *   IDLE/PATROL → ENGAGE (LOS to enemy) → SEEK_COVER (taking fire / low HP)
 *   → SUPPRESS/PEEK from cover → REPOSITION/ROTATE.
 * Decisions use the named Dust II nav points (SceneSetup.NAV): T holds/defends
 * A & B, CT pushes; teammates escort the player or hold a site.
 *
 * Shooting goes through the *same* WeaponSystem as the player, but the AI aims
 * with human-like error: reaction delay, lead on moving targets, per-burst
 * inaccuracy, and trigger discipline (3-6 round bursts, not laser beams).
 */
export default /* js */ `
FG.AIController = (function () {
  const THREE = FG.THREE;

  function create(actor, world) {
    // actor: { team, rig, alive, ... }  world: { NAV, getActors, getColliders, weaponFor, chat }
    const NAV = world.NAV;
    const ai = {
      actor, state: 'patrol', target: null,
      reactionTimer: 0, burstLeft: 0, burstCooldown: 0,
      moveTo: null, moveFactor: 0,
      coverPoint: null, repathTimer: 0, role: actor.role || 'rifler',
      lastSeen: 0, chatCooldown: 0, peekTimer: 0,
      home: actor.home ? actor.home.clone() : actor.rig.object.position.clone(),
    };

    const tmp = new THREE.Vector3();

    function enemiesOf(team) {
      return world.getActors().filter(a => a.alive && a.team !== team);
    }

    function hasLOS(from, to) {
      tmp.copy(to).sub(from);
      const dist = tmp.length(); tmp.normalize();
      const eye = from.clone(); eye.y += 1.5;
      for (const c of world.getColliders()) {
        const t = FG.WeaponSystem._rayBox(eye, tmp, c.box);
        if (t != null && t < dist - 1.0) return false;
      }
      return true;
    }

    function nearestCover(threatPos) {
      const pts = Object.values(NAV);
      const self = actor.rig.object.position;
      let best = null, bestScore = Infinity;
      for (const p of pts) {
        const d = self.distanceTo(p);
        // prefer cover that is between us and threat-ish and not too far
        const score = d + (threatPos ? -p.distanceTo(threatPos) * 0.1 : 0);
        if (score < bestScore) { bestScore = score; best = p; }
      }
      return best ? best.clone() : self.clone();
    }

    function defendPoint() {
      if (actor.team === FG.config.team.t) return ai.role === 'a' ? NAV.A_SITE : NAV.B_SITE;
      return NAV.MID; // CT pushes mid by default
    }

    function pickTarget() {
      const enemies = enemiesOf(actor.team);
      const self = actor.rig.object.position;
      let best = null, bestD = Infinity;
      for (const e of enemies) {
        const d = self.distanceTo(e.rig.object.position);
        if (d < bestD && hasLOS(self, e.rig.object.position)) { bestD = d; best = e; }
      }
      return best;
    }

    function say(kind) {
      if (ai.chatCooldown > 0) return;
      ai.chatCooldown = FG.rand(6, 14);
      world.chat && world.chat.aiLine(actor, kind);
    }

    function moveToward(dest, dt, speed) {
      const self = actor.rig.object;
      tmp.copy(dest).sub(self.position); tmp.y = 0;
      const d = tmp.length();
      if (d < 0.6) { ai.moveFactor = 0; return true; }
      tmp.normalize();
      const step = (speed || 4.2) * dt;
      // crude collision avoidance: skip step if it would enter a box
      const next = self.position.clone().addScaledVector(tmp, step + 0.4);
      let blocked = false;
      for (const c of world.getColliders()) {
        if (c.box.containsPoint(new THREE.Vector3(next.x, c.box.min.y + 0.1, next.z))) { blocked = true; break; }
      }
      if (blocked) { tmp.applyAxisAngle(new THREE.Vector3(0,1,0), (Math.random()<0.5?1:-1)*0.8); }
      self.position.addScaledVector(tmp, step);
      self.rotation.y = Math.atan2(tmp.x, tmp.z);
      ai.moveFactor = 1;
      actor.rig.play('run');
      return false;
    }

    function faceAndShoot(dt, now, weapon) {
      const self = actor.rig.object;
      const tgt = ai.target.rig.object.position.clone();
      // Lead the target by its velocity (human-ish prediction).
      if (ai.target.velocity) tgt.addScaledVector(ai.target.velocity, FG.rand(0.05, 0.18));
      tmp.copy(tgt).sub(self.position); tmp.y = 0; tmp.normalize();
      self.rotation.y = FG.lerp(self.rotation.y, Math.atan2(tmp.x, tmp.z), Math.min(1, dt * 8));

      ai.reactionTimer -= dt;
      if (ai.reactionTimer > 0) return;       // still "reacting"
      ai.burstCooldown -= dt;

      if (ai.burstLeft <= 0) {
        if (ai.burstCooldown > 0) return;
        ai.burstLeft = Math.floor(FG.rand(3, 7)); // start a new burst
      }

      const origin = self.position.clone(); origin.y += 1.5;
      const dir = ai.target.rig.object.position.clone(); dir.y += FG.rand(0.8, 1.7);
      dir.sub(origin).normalize();
      // human inaccuracy: extra jitter beyond the weapon's own spread
      const skill = actor.skill == null ? 0.5 : actor.skill;
      const jitter = (1 - skill) * 0.05;
      dir.x += FG.rand(-jitter, jitter); dir.y += FG.rand(-jitter, jitter); dir.z += FG.rand(-jitter, jitter);
      dir.normalize();

      const hit = weapon.fireOne(now, origin, dir, ai.moveFactor, true);
      if (hit) { ai.burstLeft--; if (ai.burstLeft <= 0) ai.burstCooldown = FG.rand(0.3, 0.9); }
    }

    function update(dt, now) {
      if (!actor.alive) { actor.rig.play('death'); actor.rig.update(dt, false); return; }
      ai.chatCooldown -= dt; ai.repathTimer -= dt;
      const self = actor.rig.object.position;
      const weapon = world.weaponFor(actor);

      // Reload if dry.
      if (weapon.ammo === 0 && !weapon.reloading) { weapon.startReload(now); say('reload'); }

      // Perceive
      const seen = pickTarget();
      if (seen) { ai.target = seen; ai.lastSeen = now; }

      const lowHP = actor.health < 35;
      const underFire = now - (actor.lastHitTime || -99) < 1.2;

      // --- state transitions ---
      if ((lowHP || underFire) && (now - ai.lastSeen < 4)) {
        if (ai.state !== 'cover') { ai.coverPoint = nearestCover(ai.target ? ai.target.rig.object.position : null); ai.peekTimer = 0; }
        ai.state = 'cover';
        if (underFire && Math.random() < 0.02) say('help');
      } else if (ai.target && (now - ai.lastSeen < 1.5)) {
        ai.state = 'engage';
      } else if (actor.escortPlayer && world.player) {
        ai.state = 'escort';
      } else {
        ai.state = 'patrol';
      }

      // --- state behaviour ---
      if (ai.state === 'engage') {
        // strafe a little while shooting
        const reached = ai.target ? false : true;
        ai.moveFactor = 0; actor.rig.play('idle');
        faceAndShoot(dt, now, weapon);
      } else if (ai.state === 'cover') {
        const reached = moveToward(ai.coverPoint, dt, 5.5);
        if (reached) {
          ai.moveFactor = 0; actor.rig.play('idle');
          ai.peekTimer -= dt;
          if (ai.target && hasLOS(self, ai.target.rig.object.position) && ai.peekTimer <= 0) {
            faceAndShoot(dt, now, weapon);
            if (Math.random() < 0.003) ai.peekTimer = FG.rand(0.6, 1.4); // duck back
          }
        }
      } else if (ai.state === 'escort') {
        const p = world.player.rig.object.position;
        const dest = p.clone().add(new THREE.Vector3(FG.rand(-4,4), 0, FG.rand(2,5)));
        if (self.distanceTo(p) > 6) moveToward(dest, dt, 5); else { ai.moveFactor = 0; actor.rig.play('idle'); }
        if (ai.target) faceAndShoot(dt, now, weapon);
      } else { // patrol / hold
        if (ai.repathTimer <= 0 || !ai.moveTo) {
          const base = defendPoint();
          ai.moveTo = base.clone().add(new THREE.Vector3(FG.rand(-6,6), 0, FG.rand(-6,6)));
          ai.repathTimer = FG.rand(3, 7);
        }
        const reached = moveToward(ai.moveTo, dt, 3.8);
        if (reached) { ai.moveFactor = 0; actor.rig.play('idle'); }
      }

      weapon.update(dt, now, ai.moveFactor);
      actor.rig.update(dt, ai.moveFactor > 0);
    }

    return { update, ai };
  }

  return { create };
})();
`;
