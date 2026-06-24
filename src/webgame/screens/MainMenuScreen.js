/**
 * MainMenuScreen.js — console-grade main menu.
 *
 * Dark gradient + drifting smoke/particle field, a slowly orbiting fully-armed
 * soldier (real soldier.glb in idle if available, else the procedural rig), a
 * glowing "FALCONS GUN" wordmark in the Russo One game font, and stream-border
 * START / SETTINGS / EXIT buttons with press scale + click SFX.
 */
export default /* js */ `
FG.MainMenuScreen = (function () {
  const THREE = FG.THREE;

  function show(onStart) {
    const ui = document.getElementById('ui');
    ui.innerHTML = \`
      <div id="menu" class="fg-menu">
        <div class="fg-menu-bg"></div>
        <canvas id="fg-particles" class="fg-particles"></canvas>
        <div class="fg-menu-content">
          <div class="fg-logo">
            <div class="fg-logo-sub">TACTICAL · 4v4 · DUST II</div>
            <h1 class="fg-title">FALCONS<span>GUN</span></h1>
            <div class="fg-logo-line"></div>
          </div>
          <div class="fg-menu-buttons">
            <button class="fg-menu-btn primary" data-act="start"><span>开始战斗</span><i>START OPERATION</i></button>
            <button class="fg-menu-btn" data-act="settings"><span>设置</span><i>SETTINGS</i></button>
            <button class="fg-menu-btn danger" data-act="exit"><span>退出</span><i>EXIT</i></button>
          </div>
          <div class="fg-version">v1.0 · Falcons Gun · powered by Three.js</div>
        </div>
        <div id="fg-settings" class="fg-modal hidden">
          <div class="fg-modal-card">
            <h2>设置 SETTINGS</h2>
            <label class="fg-row"><span>音效 SFX</span><input type="checkbox" id="set-sfx" checked></label>
            <label class="fg-row"><span>画质 QUALITY</span>
              <select id="set-q"><option value="2">高 High</option><option value="1.5">中 Medium</option><option value="1">低 Low</option></select></label>
            <label class="fg-row"><span>灵敏度 SENS</span><input type="range" id="set-sens" min="0.5" max="3" step="0.1" value="1.4"></label>
            <button class="fg-menu-btn" id="set-close"><span>返回</span><i>BACK</i></button>
          </div>
        </div>
      </div>\`;

    // --- 3D: orbiting soldier on the canvas behind the UI ---
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(2.6, 1.8, 4.2); camera.lookAt(0, 1.1, 0);
    scene.add(new THREE.HemisphereLight(0x99bbff, 0x221100, 1.0));
    const key = new THREE.SpotLight(0x66aaff, 60, 30, 0.6, 0.5); key.position.set(4, 8, 6); key.castShadow = true; scene.add(key);
    const rim = new THREE.SpotLight(0xff5577, 40, 30, 0.7, 0.5); rim.position.set(-5, 4, -4); scene.add(rim);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 40), new THREE.MeshStandardMaterial({ color: 0x10131c, roughness: 0.6, metalness: 0.3 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

    const hero = FG.SceneSetup.makeSoldier(0x2a4a8a);
    hero.object.traverse(o => { if (o.isMesh) o.castShadow = true; });
    const pivot = new THREE.Group(); pivot.add(hero.object); scene.add(pivot);
    hero.play('idle');

    let t = 0;
    const screen = {
      scene, camera,
      update(dt) {
        t += dt; pivot.rotation.y += dt * 0.35;
        hero.update(dt, false);
        camera.position.x = Math.cos(t * 0.15) * 4.4; camera.position.z = Math.sin(t * 0.15) * 4.4;
        camera.lookAt(0, 1.1, 0);
      },
      onResize() { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); },
      dispose() { particles.stop(); },
    };
    FG.Engine.setScreen(screen);

    // --- 2D particles / smoke ---
    const particles = startParticles(document.getElementById('fg-particles'));

    // --- button wiring ---
    ui.querySelectorAll('.fg-menu-btn[data-act]').forEach(b => {
      b.addEventListener('pointerdown', () => { b.classList.add('press'); FG.Audio.resume(); FG.Audio.click(); });
      b.addEventListener('pointerup', () => b.classList.remove('press'));
      b.addEventListener('pointerleave', () => b.classList.remove('press'));
      b.addEventListener('click', () => {
        const act = b.dataset.act;
        if (act === 'start') onStart();
        else if (act === 'settings') ui.querySelector('#fg-settings').classList.remove('hidden');
        else if (act === 'exit') FG.toRN('exit');
      });
    });
    ui.querySelector('#set-close').addEventListener('click', () => { FG.Audio.click(); ui.querySelector('#fg-settings').classList.add('hidden'); });
    ui.querySelector('#set-q').addEventListener('change', e => {
      FG.Engine.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, parseFloat(e.target.value)));
    });
    ui.querySelector('#set-sfx').addEventListener('change', e => { FG.Audio.setMuted(!e.target.checked); });
  }

  function startParticles(canvas) {
    const ctx = canvas.getContext('2d');
    let raf = null, w = 0, h = 0;
    const P = [];
    function resize() { w = canvas.width = window.innerWidth; h = canvas.height = window.innerHeight; }
    resize(); window.addEventListener('resize', resize);
    for (let i = 0; i < 70; i++) P.push({ x: Math.random()*w, y: Math.random()*h, r: FG.rand(1,3), s: FG.rand(0.2,0.8), o: FG.rand(0.1,0.5) });
    function loop() {
      ctx.clearRect(0, 0, w, h);
      for (const p of P) {
        p.y -= p.s; if (p.y < -10) { p.y = h + 10; p.x = Math.random()*w; }
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7);
        ctx.fillStyle = 'rgba(120,170,255,' + p.o + ')'; ctx.fill();
      }
      raf = requestAnimationFrame(loop);
    }
    loop();
    return { stop() { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); } };
  }

  return { show };
})();
`;
