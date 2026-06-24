/**
 * VirtualJoystick.js — custom military/cyber styled twin-stick touch control.
 *
 * Left half of the screen drives movement. Skinned entirely with CSS (hex base
 * ring, neon accent, glow) so it does NOT look like a default system control —
 * satisfying the brief's "no default skin" rule without a native dependency.
 * (A downloaded sprite from OpenGameArt's "Virtual Joystick Pack" or kenney.nl
 * can be dropped in as a background-image; see assets/download_assets.sh.)
 */
export default /* js */ `
FG.VirtualJoystick = (function () {
  function create(zoneEl) {
    const base = document.createElement('div'); base.className = 'fg-joy-base';
    const knob = document.createElement('div'); knob.className = 'fg-joy-knob';
    base.appendChild(knob); zoneEl.appendChild(base);
    base.style.display = 'none';

    const out = { x: 0, y: 0, active: false, magnitude: 0 };
    let id = null, cx = 0, cy = 0;
    const R = 70;

    function start(e) {
      const t = e.changedTouches ? e.changedTouches[0] : e;
      id = e.changedTouches ? t.identifier : 'mouse';
      cx = t.clientX; cy = t.clientY;
      base.style.left = cx + 'px'; base.style.top = cy + 'px';
      base.style.display = 'block'; out.active = true;
      FG.Audio.resume();
      move(e);
    }
    function move(e) {
      if (!out.active) return;
      let t = null;
      if (e.changedTouches) { for (const c of e.changedTouches) if (c.identifier === id) t = c; }
      else t = e;
      if (!t) return;
      let dx = t.clientX - cx, dy = t.clientY - cy;
      const len = Math.hypot(dx, dy);
      const cl = Math.min(len, R);
      const ang = Math.atan2(dy, dx);
      const kx = Math.cos(ang) * cl, ky = Math.sin(ang) * cl;
      knob.style.transform = 'translate(' + kx + 'px,' + ky + 'px)';
      out.x = (kx / R); out.y = (ky / R); out.magnitude = cl / R;
    }
    function end(e) {
      if (e.changedTouches) { let f = false; for (const c of e.changedTouches) if (c.identifier === id) f = true; if (!f) return; }
      out.active = false; out.x = 0; out.y = 0; out.magnitude = 0;
      knob.style.transform = 'translate(0,0)';
      base.style.display = 'none'; id = null;
    }

    zoneEl.addEventListener('touchstart', start, { passive: true });
    zoneEl.addEventListener('touchmove', move, { passive: true });
    zoneEl.addEventListener('touchend', end);
    zoneEl.addEventListener('touchcancel', end);
    // mouse fallback for desktop testing
    zoneEl.addEventListener('mousedown', start);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', end);

    return out;
  }
  return { create };
})();
`;
