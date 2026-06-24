/**
 * styles.js — all in-WebView CSS. Glassmorphism, gradient/stream borders, glow
 * text, the Russo One game font (loaded from assets/fonts if present, else the
 * Google Fonts CDN), custom joystick + HUD skins. No native UI libs needed.
 */
export default /* css */ `
@font-face {
  font-family: 'Russo One';
  src: url('RUSSO_FONT_SRC') format('truetype');
  font-display: swap;
}
* { margin:0; padding:0; box-sizing:border-box; -webkit-tap-highlight-color:transparent; user-select:none; }
html,body { width:100%; height:100%; overflow:hidden; background:#05060a; font-family:'Russo One','Segoe UI',sans-serif; color:#e7eefc; }
#gl { position:fixed; inset:0; width:100%; height:100%; display:block; z-index:0; }
#ui { position:fixed; inset:0; z-index:2; }
.hidden { display:none !important; }
button { font-family:inherit; cursor:pointer; outline:none; border:none; background:none; }

/* ===================== MAIN MENU ===================== */
.fg-menu { position:absolute; inset:0; }
.fg-menu-bg { position:absolute; inset:0;
  background:
    radial-gradient(120% 90% at 70% 10%, rgba(70,120,255,.16), transparent 60%),
    radial-gradient(120% 90% at 20% 90%, rgba(255,60,90,.14), transparent 55%),
    linear-gradient(160deg,#05070e 0%,#0a1020 45%,#070a14 100%);
  z-index:1; }
.fg-particles { position:absolute; inset:0; z-index:2; pointer-events:none; }
.fg-menu-content { position:absolute; inset:0; z-index:3; display:flex; flex-direction:column; justify-content:center; padding:0 6%; }
.fg-logo { margin-bottom:6vh; }
.fg-logo-sub { letter-spacing:6px; font-size:13px; color:#7fa6ff; opacity:.85; margin-bottom:6px; text-shadow:0 0 12px rgba(90,140,255,.6); }
.fg-title { font-size:min(13vw,86px); line-height:.92; letter-spacing:2px;
  background:linear-gradient(180deg,#fff 0%,#9fc0ff 55%,#3f6fd0 100%);
  -webkit-background-clip:text; background-clip:text; color:transparent;
  filter:drop-shadow(0 4px 18px rgba(70,120,255,.55)); }
.fg-title span { display:block; color:transparent;
  background:linear-gradient(180deg,#ffd27a 0%,#ff7a3c 60%,#c23a1a 100%); -webkit-background-clip:text; background-clip:text;
  filter:drop-shadow(0 4px 18px rgba(255,110,50,.5)); }
.fg-logo-line { width:120px; height:3px; margin-top:14px; background:linear-gradient(90deg,#5a8cff,transparent); border-radius:2px; }
.fg-menu-buttons { display:flex; flex-direction:column; gap:14px; max-width:340px; }
.fg-menu-btn { position:relative; padding:14px 22px; text-align:left; color:#dfe8ff;
  background:linear-gradient(135deg,rgba(20,30,55,.7),rgba(12,18,34,.55)); backdrop-filter:blur(8px);
  border:1px solid rgba(120,160,255,.25); border-radius:12px; overflow:hidden;
  transition:transform .08s ease, box-shadow .2s ease; box-shadow:0 6px 20px rgba(0,0,0,.4); }
.fg-menu-btn span { font-size:19px; letter-spacing:1px; display:block; }
.fg-menu-btn i { font-style:normal; font-size:11px; letter-spacing:3px; opacity:.5; }
.fg-menu-btn::before { content:''; position:absolute; inset:0; border-radius:12px; padding:1px;
  background:linear-gradient(120deg,transparent,rgba(120,170,255,.9),transparent) border-box;
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);
  -webkit-mask-composite:xor; mask-composite:exclude; background-size:200% 100%;
  animation:streamBorder 3s linear infinite; }
@keyframes streamBorder { 0%{background-position:200% 0;} 100%{background-position:-200% 0;} }
.fg-menu-btn.primary { background:linear-gradient(135deg,rgba(40,80,180,.65),rgba(20,40,100,.5)); }
.fg-menu-btn.primary span { color:#cfe0ff; text-shadow:0 0 14px rgba(110,160,255,.8); }
.fg-menu-btn.danger::before { background:linear-gradient(120deg,transparent,rgba(255,120,90,.9),transparent); background-size:200% 100%; }
.fg-menu-btn.press { transform:scale(.95); box-shadow:0 2px 8px rgba(0,0,0,.5); }
.fg-version { position:absolute; bottom:16px; left:6%; font-size:11px; letter-spacing:2px; opacity:.35; }

.fg-modal { position:absolute; inset:0; z-index:5; display:flex; align-items:center; justify-content:center; background:rgba(2,4,10,.6); backdrop-filter:blur(4px); }
.fg-modal-card { width:min(86%,420px); padding:26px; border-radius:18px; background:linear-gradient(150deg,rgba(18,26,48,.95),rgba(10,16,32,.92)); border:1px solid rgba(120,160,255,.25); box-shadow:0 20px 60px rgba(0,0,0,.6); }
.fg-modal-card h2 { font-size:22px; margin-bottom:18px; color:#bcd2ff; letter-spacing:2px; }
.fg-row { display:flex; align-items:center; justify-content:space-between; padding:12px 0; border-bottom:1px solid rgba(255,255,255,.06); font-size:14px; }
.fg-row select,.fg-row input { font-family:inherit; }

/* ===================== HUD ===================== */
.fg-hud { position:absolute; inset:0; z-index:2; }
.fg-joy-zone { position:absolute; left:0; top:0; width:50%; height:100%; z-index:3; }
.fg-joy-base { position:fixed; width:140px; height:140px; margin:-70px 0 0 -70px; border-radius:50%;
  background:radial-gradient(circle,rgba(40,70,140,.25),rgba(10,20,40,.15)); border:2px solid rgba(110,170,255,.5);
  box-shadow:0 0 24px rgba(80,140,255,.4),inset 0 0 20px rgba(80,140,255,.2); z-index:4; pointer-events:none; }
.fg-joy-base::before { content:''; position:absolute; inset:18px; border-radius:50%; border:1px dashed rgba(130,180,255,.35); }
.fg-joy-knob { position:absolute; left:50%; top:50%; width:58px; height:58px; margin:-29px 0 0 -29px; border-radius:50%;
  background:radial-gradient(circle at 35% 30%,#cfe2ff,#3a6fd0 70%,#1a3a80); box-shadow:0 0 18px rgba(90,150,255,.8),inset 0 -4px 8px rgba(0,0,0,.4); }

/* crosshair */
.fg-cross { position:absolute; left:50%; top:46%; width:0; height:0; z-index:3; pointer-events:none; }
.fg-cross .t { position:absolute; left:0; top:0; background:rgba(120,255,180,.95); box-shadow:0 0 6px rgba(120,255,180,.8); }
.fg-cross .top,.fg-cross .bottom { width:2px; height:10px; }
.fg-cross .left,.fg-cross .right { width:10px; height:2px; }
.fg-cross .dot { position:absolute; left:-1px; top:-1px; width:2px; height:2px; background:#fff; border-radius:50%; }
.fg-cross.hitmark .t { background:#ff5d5d; box-shadow:0 0 8px #ff5d5d; }

/* top score */
.fg-hud-top { position:absolute; top:8px; left:50%; transform:translateX(-50%); z-index:3; text-align:center; }
.fg-score { display:flex; gap:14px; align-items:center; font-size:20px; padding:6px 18px; border-radius:30px;
  background:linear-gradient(135deg,rgba(14,22,42,.75),rgba(8,14,28,.6)); backdrop-filter:blur(8px); border:1px solid rgba(120,160,255,.2); }
.fg-score .ct { color:#56b6ff; text-shadow:0 0 10px rgba(86,182,255,.7); }
.fg-score .t { color:#ffae42; text-shadow:0 0 10px rgba(255,174,66,.7); }
.fg-score .vs { font-size:12px; opacity:.5; }
.fg-round { margin-top:6px; font-size:12px; letter-spacing:3px; opacity:.6; }

/* health & ammo */
.fg-health { position:absolute; left:16px; bottom:16px; z-index:4; display:flex; align-items:center; gap:8px; }
.fg-health .bar { width:160px; height:12px; border-radius:8px; background:rgba(0,0,0,.5); border:1px solid rgba(255,255,255,.15); overflow:hidden; }
.fg-health .bar i { display:block; height:100%; width:100%; background:linear-gradient(90deg,#3fe08a,#7CFFB2); transition:width .15s ease; }
.fg-health span { font-size:22px; } .fg-health small { font-size:10px; opacity:.6; }
.fg-ammo { position:absolute; right:18px; bottom:120px; z-index:4; text-align:right; }
.fg-ammo b { font-size:34px; text-shadow:0 0 12px rgba(120,160,255,.5); }
.fg-ammo span { font-size:16px; opacity:.6; }
.fg-ammo .reload-ring { position:absolute; right:-6px; top:-6px; width:54px; height:54px; opacity:0; transition:opacity .2s; }
.fg-ammo .reload-ring svg { transform:rotate(-90deg); }
.fg-ammo .reload-ring .bg { fill:none; stroke:rgba(255,255,255,.12); stroke-width:3; }
.fg-ammo .reload-ring .fg { fill:none; stroke:#ffcc44; stroke-width:3; stroke-linecap:round; }

/* control buttons */
.fg-controls { position:absolute; right:18px; bottom:24px; z-index:5; display:flex; align-items:flex-end; gap:14px; }
.fg-btn { border-radius:50%; backdrop-filter:blur(6px); border:1px solid rgba(255,255,255,.2);
  display:flex; align-items:center; justify-content:center; color:#dfe8ff; transition:transform .07s; }
.fg-btn:active,.fg-btn.active { transform:scale(.9); }
.fg-btn.aim { width:64px; height:64px; font-size:14px; background:rgba(20,40,80,.45); }
.fg-btn.aim.on { background:rgba(80,140,255,.5); box-shadow:0 0 18px rgba(90,150,255,.7); }
.fg-btn.reload { width:64px; height:64px; font-size:30px; background:rgba(40,30,15,.45); }
.fg-btn.fire { width:96px; height:96px; position:relative; background:radial-gradient(circle,rgba(255,60,60,.25),rgba(120,10,10,.15)); border:2px solid rgba(255,90,90,.7); box-shadow:0 0 24px rgba(255,60,60,.4); }
.fg-btn.fire .ring { position:absolute; inset:14px; border-radius:50%; border:2px solid rgba(255,120,120,.8); }
.fg-btn.fire .core { width:14px; height:14px; border-radius:50%; background:#ff5d5d; box-shadow:0 0 12px #ff5d5d; }
.fg-btn.fire.active { background:radial-gradient(circle,rgba(255,90,90,.5),rgba(160,20,20,.3)); }

/* kill feed + damage numbers */
.fg-killfeed { position:absolute; right:16px; top:60px; z-index:4; display:flex; flex-direction:column; gap:6px; align-items:flex-end; }
.kf-row { font-size:13px; padding:5px 10px; border-radius:8px; background:rgba(8,12,24,.7); border:1px solid rgba(255,255,255,.08); opacity:0; transform:translateX(20px); transition:.3s; }
.kf-row.show { opacity:1; transform:translateX(0); }
.kf-row .hs { color:#ff5d5d; font-size:11px; }
.fg-dmgnum { position:absolute; inset:0; z-index:4; pointer-events:none; }
.fg-dmgnum .dmg { position:absolute; transform:translate(-50%,-50%); font-size:18px; color:#fff; text-shadow:0 1px 4px #000; transition:all .9s ease-out; opacity:1; }
.fg-dmgnum .dmg.head { color:#ff5d5d; font-size:24px; }
.fg-dmgnum .dmg.rise { transform:translate(-50%,-220%) scale(1.1); opacity:0; }

/* chat */
.fg-chat { position:absolute; left:12px; bottom:60px; z-index:6; width:min(38%,330px);
  background:linear-gradient(150deg,rgba(10,16,30,.55),rgba(6,10,20,.4)); backdrop-filter:blur(10px);
  border:1px solid rgba(120,160,255,.18); border-radius:12px; overflow:hidden; }
.fg-chat.collapsed .fg-chat-log,.fg-chat.collapsed .fg-chat-input { display:none; }
.fg-chat-head { display:flex; justify-content:space-between; align-items:center; padding:6px 10px; font-size:12px; letter-spacing:2px; color:#9fb8e8; border-bottom:1px solid rgba(255,255,255,.06); }
.fg-chat-head button { color:#9fb8e8; font-size:14px; }
.fg-chat-log { max-height:120px; overflow-y:auto; padding:8px 10px; display:flex; flex-direction:column; gap:4px; }
.fg-msg { font-size:13px; line-height:1.35; opacity:.92; }
.fg-msg.new { animation:msgFlash 1.4s ease; }
@keyframes msgFlash { 0%{background:rgba(120,170,255,.25);} 100%{background:transparent;} }
.fg-chat-input { display:flex; gap:6px; padding:6px; border-top:1px solid rgba(255,255,255,.06); }
.fg-chat-input input { flex:1; min-width:0; padding:7px 10px; border-radius:8px; border:1px solid rgba(255,255,255,.12); background:rgba(0,0,0,.35); color:#fff; font-size:13px; }
.fg-chat-input button { padding:0 14px; border-radius:8px; background:linear-gradient(135deg,#3a6fd0,#274d9a); color:#fff; font-size:13px; }

#fg-loading { position:fixed; inset:0; z-index:50; display:flex; flex-direction:column; align-items:center; justify-content:center; background:#05070e; color:#9fb8e8; gap:18px; }
#fg-loading .spin { width:48px; height:48px; border-radius:50%; border:3px solid rgba(120,170,255,.2); border-top-color:#6aa0ff; animation:spin 1s linear infinite; }
@keyframes spin { to { transform:rotate(360deg);} }
#fg-loading .tip { font-size:12px; opacity:.6; letter-spacing:2px; }
`;
