/**
 * CrosshairHUD.js — dynamic crosshair + combat HUD (fire / aim / reload),
 * ammo, health, kill-feed and floating damage numbers.
 *
 * The crosshair's four ticks expand/contract in real time from the weapon's
 * current spread (recoil bloom + movement), giving the player honest feedback
 * about where bullets will actually go.
 */
export default /* js */ `
FG.CrosshairHUD = (function () {
  function create(rootEl) {
    rootEl.insertAdjacentHTML('beforeend', \`
      <div id="fg-crosshair" class="fg-cross">
        <span class="t top"></span><span class="t bottom"></span>
        <span class="t left"></span><span class="t right"></span>
        <span class="dot"></span>
      </div>
      <div id="fg-hud-top" class="fg-hud-top">
        <div class="fg-score"><span class="ct" id="fg-ct">CT 0</span><span class="vs">VS</span><span class="t" id="fg-t">0 T</span></div>
        <div class="fg-round" id="fg-round">ROUND</div>
      </div>
      <div id="fg-health" class="fg-health">
        <div class="bar"><i id="fg-hp-fill"></i></div>
        <span id="fg-hp-num">100</span><small>HP</small>
      </div>
      <div id="fg-ammo" class="fg-ammo"><b id="fg-ammo-cur">30</b><span>/<i id="fg-ammo-res">90</i></span>
        <div class="reload-ring" id="fg-reload"><svg viewBox="0 0 36 36"><circle class="bg" cx="18" cy="18" r="16"/><circle class="fg" id="fg-reload-arc" cx="18" cy="18" r="16"/></svg></div>
      </div>
      <div id="fg-killfeed" class="fg-killfeed"></div>
      <div id="fg-dmgnum" class="fg-dmgnum"></div>
      <div id="fg-controls" class="fg-controls">
        <button class="fg-btn aim" id="fg-aim">ADS</button>
        <button class="fg-btn reload" id="fg-reload-btn">⟳</button>
        <button class="fg-btn fire" id="fg-fire"><span class="ring"></span><span class="core"></span></button>
      </div>
    \`);

    const els = {
      cross: rootEl.querySelector('#fg-crosshair'),
      ticks: rootEl.querySelectorAll('#fg-crosshair .t'),
      hpFill: rootEl.querySelector('#fg-hp-fill'),
      hpNum: rootEl.querySelector('#fg-hp-num'),
      ammoCur: rootEl.querySelector('#fg-ammo-cur'),
      ammoRes: rootEl.querySelector('#fg-ammo-res'),
      reloadArc: rootEl.querySelector('#fg-reload-arc'),
      reloadRing: rootEl.querySelector('#fg-reload'),
      killfeed: rootEl.querySelector('#fg-killfeed'),
      dmgnum: rootEl.querySelector('#fg-dmgnum'),
      ct: rootEl.querySelector('#fg-ct'),
      t: rootEl.querySelector('#fg-t'),
      round: rootEl.querySelector('#fg-round'),
      fire: rootEl.querySelector('#fg-fire'),
      aim: rootEl.querySelector('#fg-aim'),
      reloadBtn: rootEl.querySelector('#fg-reload-btn'),
    };

    const api = {
      els,
      setSpread(px) { // px = crosshair gap in pixels
        const g = FG.clamp(px, 4, 60);
        els.ticks[0].style.transform = 'translateX(-50%) translateY(' + (-g) + 'px)';
        els.ticks[1].style.transform = 'translateX(-50%) translateY(' + g + 'px)';
        els.ticks[2].style.transform = 'translateY(-50%) translateX(' + (-g) + 'px)';
        els.ticks[3].style.transform = 'translateY(-50%) translateX(' + g + 'px)';
      },
      setHealth(hp) {
        hp = Math.max(0, Math.round(hp));
        els.hpNum.textContent = hp;
        els.hpFill.style.width = hp + '%';
        els.hpFill.style.background = hp > 50 ? 'linear-gradient(90deg,#3fe08a,#7CFFB2)' : hp > 25 ? 'linear-gradient(90deg,#ffb347,#ffd27a)' : 'linear-gradient(90deg,#ff4d4d,#ff8080)';
      },
      setAmmo(cur, res) { els.ammoCur.textContent = cur; els.ammoRes.textContent = res; els.ammoCur.style.color = cur <= 5 ? '#ff5d5d' : '#fff'; },
      setReload(p) {
        if (p >= 1) { els.reloadRing.style.opacity = 0; return; }
        els.reloadRing.style.opacity = 1;
        const C = 2 * Math.PI * 16;
        els.reloadArc.style.strokeDasharray = C;
        els.reloadArc.style.strokeDashoffset = C * (1 - p);
      },
      setScore(ct, t) { els.ct.textContent = 'CT ' + ct; els.t.textContent = t + ' T'; },
      setRound(txt) { els.round.textContent = txt; },
      killFeed(killer, victim, head) {
        const row = document.createElement('div'); row.className = 'kf-row';
        row.innerHTML = '<b style="color:' + (killer.team==='CT'?'#56b6ff':'#ffae42') + '">' + killer.name + '</b> ' +
          (head ? '<span class="hs">HS</span>' : '') + ' ⟶ <b style="color:' + (victim.team==='CT'?'#56b6ff':'#ffae42') + '">' + victim.name + '</b>';
        els.killfeed.appendChild(row);
        setTimeout(() => row.classList.add('show'), 10);
        setTimeout(() => { row.classList.remove('show'); setTimeout(() => row.remove(), 400); }, 4000);
        while (els.killfeed.children.length > 5) els.killfeed.removeChild(els.killfeed.firstChild);
      },
      // Floating damage number at screen-space position (sx, sy in px).
      damageNumber(sx, sy, dmg, head) {
        const d = document.createElement('div'); d.className = 'dmg' + (head ? ' head' : '');
        d.textContent = head ? dmg + ' ✸' : dmg;
        d.style.left = sx + 'px'; d.style.top = sy + 'px';
        els.dmgnum.appendChild(d);
        setTimeout(() => d.classList.add('rise'), 10);
        setTimeout(() => d.remove(), 900);
      },
      flashHit() {
        els.cross.classList.add('hitmark');
        setTimeout(() => els.cross.classList.remove('hitmark'), 120);
      },
      onFireStart(cb) { bindHold(els.fire, cb, true); },
      onFireEnd(cb) { bindHold(els.fire, cb, false); },
      onAim(cb) { els.aim.addEventListener('touchstart', e => { e.preventDefault(); els.aim.classList.toggle('on'); cb(els.aim.classList.contains('on')); }); els.aim.addEventListener('click', () => { els.aim.classList.toggle('on'); cb(els.aim.classList.contains('on')); }); },
      onReload(cb) { const f = e => { e && e.preventDefault(); cb(); }; els.reloadBtn.addEventListener('touchstart', f); els.reloadBtn.addEventListener('click', f); },
    };

    function bindHold(el, cb, isStart) {
      if (isStart) { el.addEventListener('touchstart', e => { e.preventDefault(); el.classList.add('active'); FG.Audio.resume(); cb(); }, { passive: false });
                     el.addEventListener('mousedown', e => { e.preventDefault(); el.classList.add('active'); cb(); }); }
      else { ['touchend','touchcancel'].forEach(ev => el.addEventListener(ev, e => { e.preventDefault(); el.classList.remove('active'); cb(); }));
             el.addEventListener('mouseup', e => { el.classList.remove('active'); cb(); }); }
    }

    return api;
  }
  return { create };
})();
`;
