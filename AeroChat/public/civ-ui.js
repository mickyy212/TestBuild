// civ-ui.js: the screens for "Star Colonies" (star map, home-world picker, colony).
// The page only draws and asks; every rule and number lives on the server (civ.js).
window.AeroCiv = function (A) {
  'use strict';
  const { $, el, sv, api, toast, S, tone, petSVG, closeGalaxy } = A;
  let ST = null;           // static catalogs from the server
  let me = null;           // { res, home, colonies, log }
  let colony = null;       // last colony view
  let colTab = 'overview';
  let sideHidden = (() => { try { return localStorage.cvSideHidden === '1'; } catch { return false; } })(); // colony panel hidden: see the whole world
  const setSideHidden = v => { sideHidden = !!v; try { localStorage.cvSideHidden = sideHidden ? '1' : '0'; } catch { /* private mode */ } };
  let mapCam = null;       // { x, y, k } so the map keeps its place between visits
  let mapSel = null;
  let live = [];           // functions run every second while a screen is open
  let current = null;      // 'map' | 'colony' | 'found'
  const muted = () => S.settings && S.settings.prefs && (S.settings.prefs.muted || S.status === 'busy');
  const ding = f => { if (!muted()) tone(f, { gap: .06, dur: .18, vol: .07 }); };

  // ---------- styles ----------
  document.head.appendChild(el('style', { text: `
  #galaxy.civ { background: radial-gradient(circle at 50% 40%, #3fb6e8 0, #1172c4 25%, #0a3f8f 55%, #061f55 85%, #03133a); }
  #galaxy.civ .gx-bar { width: max-content; flex-wrap: wrap; justify-content: center; max-width: calc(100vw - 20px); }
  .cv-nav { display: flex; gap: 4px; }
  .cv-nav .btn.on { box-shadow: 0 0 0 2px #fff, 0 0 12px rgba(255,255,255,.8); }
  .cv-res { position: absolute; top: 70px; left: 50%; transform: translateX(-50%); z-index: 3; display: flex; gap: 4px; flex-wrap: wrap; justify-content: center; max-width: calc(100vw - 20px); pointer-events: none; }
  .cv-res > * { pointer-events: auto; } /* the bar's empty box must not swallow clicks on the tabs under it */
  .cv-chip { background: rgba(255,255,255,.85); border: 1px solid rgba(255,255,255,.95); border-radius: 999px; padding: 1px 8px; font-size: 12px; font-weight: 700; color: var(--aqua-deep); box-shadow: 0 2px 8px rgba(0,30,80,.25); white-space: nowrap; }
  .cv-chip.dim { opacity: .55; }
  .cv-cost { display: inline-flex; gap: 3px; flex-wrap: wrap; justify-content: center; }
  .cv-cost span { font-size: 11px; background: rgba(25,167,224,.12); border-radius: 6px; padding: 0 4px; white-space: nowrap; }
  .cv-cost span.short { background: rgba(233,87,58,.16); color: #b3301a; }
  .cvp { position: relative; border-radius: 50%; flex: none; box-shadow: 0 4px 14px rgba(0,0,0,.35), inset -5px -7px 12px rgba(0,0,0,.2), inset 0 0 0 1px rgba(255,255,255,.5); }
  .cvp svg { position: absolute; inset: 0; overflow: visible; }
  .cvp.unknown { background: radial-gradient(circle at 35% 30%, #c9d6e3, #7d8fa3 60%, #4c5c70) !important; opacity: .55; box-shadow: 0 0 0 1px rgba(255,255,255,.35); }
  .cvp .q { position: absolute; inset: 0; display: grid; place-items: center; color: #fff; font-weight: 800; text-shadow: 0 1px 3px rgba(0,0,0,.5); }
  /* map */
  .cv-map { position: absolute; inset: 0; cursor: grab; touch-action: none; }
  .cv-map.drag { cursor: grabbing; }
  .cv-world { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
  .cv-sys { position: absolute; width: 0; height: 0; }
  .cv-sys .orbitring { position: absolute; border: 1px dashed rgba(255,255,255,.22); border-radius: 50%; transform: translate(-50%,-50%) scaleY(.8); pointer-events: none; }
  .cv-sys .star { position: absolute; width: 34px; height: 34px; left: -17px; top: -17px; border-radius: 50%; animation: cvPulse 4s ease-in-out infinite; }
  .cv-sys .star.gold { background: radial-gradient(circle at 35% 30%, #fffbe0, #ffd34d 50%, #ff9f1a); box-shadow: 0 0 28px 10px rgba(255,200,80,.55); }
  .cv-sys .star.blue { background: radial-gradient(circle at 35% 30%, #f0fbff, #7fd3ff 50%, #2f8fff); box-shadow: 0 0 28px 10px rgba(120,200,255,.55); }
  .cv-sys .star.pink { background: radial-gradient(circle at 35% 30%, #fff0f8, #ff9fd0 50%, #ff5fa8); box-shadow: 0 0 28px 10px rgba(255,140,200,.5); }
  .cv-sys .star.mint { background: radial-gradient(circle at 35% 30%, #f0fff8, #8ff0c8 50%, #2fcf8f); box-shadow: 0 0 28px 10px rgba(120,240,190,.5); }
  .cv-sys .lbl { position: absolute; top: 112px; transform: translateX(-50%); white-space: nowrap; color: rgba(255,255,255,.8); font-size: 13px; font-weight: 600; text-shadow: 0 1px 3px rgba(0,0,0,.6); pointer-events: none; }
  @keyframes cvPulse { 50% { transform: scale(1.08); } }
  .cv-pl { position: absolute; transform: translate(-50%,-50%); cursor: pointer; transition: filter .15s; }
  .cv-pl:hover { filter: brightness(1.15) drop-shadow(0 0 8px rgba(255,255,255,.8)); }
  .cv-pl.sel .cvp { box-shadow: 0 0 0 3px #fff, 0 0 18px 4px rgba(255,255,255,.8); }
  .cv-pl.mine .cvp { box-shadow: 0 0 0 3px #7ef05a, 0 0 18px 4px rgba(126,240,90,.7); }
  .cv-pl .tag { position: absolute; left: 50%; top: 100%; transform: translate(-50%, 4px); white-space: nowrap; font-size: 11px; font-weight: 700; padding: 0 6px; border-radius: 999px; background: rgba(255,255,255,.85); color: var(--aqua-deep); pointer-events: none; }
  .cv-pl.mine .tag { background: #c8ffb0; color: #23630f; }
  .cv-card { position: absolute; right: 16px; top: 110px; width: 300px; max-width: calc(100vw - 32px); z-index: 4; max-height: calc(100vh - 140px); }
  .cv-card .body { padding: 12px 14px; background: rgba(255,255,255,.72); overflow-y: auto; }
  .cv-card .pt { display: flex; gap: 12px; align-items: center; margin-bottom: 8px; }
  .cv-card .pt .nm { font-weight: 700; font-size: 17px; }
  .cv-badge { display: inline-block; font-size: 11px; font-weight: 700; padding: 1px 7px; border-radius: 999px; color: #fff; text-shadow: 0 1px 1px rgba(0,0,0,.3); }
  .cv-legend { position: absolute; left: 16px; bottom: 16px; z-index: 3; color: rgba(255,255,255,.85); font-size: 12px; text-shadow: 0 1px 2px rgba(0,0,0,.6); display: flex; flex-direction: column; gap: 3px; }
  .cv-zoom { position: absolute; right: 16px; bottom: 16px; z-index: 3; display: flex; gap: 4px; }
  /* found */
  .cv-found { position: absolute; inset: 100px 0 0; overflow-y: auto; display: flex; flex-direction: column; align-items: center; gap: 14px; padding: 10px 16px 30px; color: #fff; }
  .cv-found h2 { margin: 0; text-shadow: 0 2px 6px rgba(0,30,80,.6); font-size: 24px; }
  .cv-found .sub { opacity: .85; text-shadow: 0 1px 3px rgba(0,0,0,.5); text-align: center; max-width: 560px; }
  .cv-homes { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; width: min(900px, 100%); }
  .cv-home { color: var(--ink); padding: 14px; border-radius: 16px; background: rgba(255,255,255,.78); border: 2px solid rgba(255,255,255,.9); cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; transition: transform .15s; }
  .cv-home:hover { transform: translateY(-3px); }
  .cv-home.on { border-color: #61c235; box-shadow: 0 0 0 3px rgba(97,194,53,.5), 0 8px 24px rgba(0,0,0,.3); }
  .cv-home .nm { font-weight: 700; font-size: 16px; }
  .cv-home .ds { font-size: 12px; color: var(--ink-soft); }
  .cv-launch { display: flex; gap: 8px; align-items: center; background: rgba(255,255,255,.78); padding: 10px 14px; border-radius: 16px; color: var(--ink); flex-wrap: wrap; justify-content: center; }
  .cv-rocket { position: fixed; font-size: 60px; z-index: 20; left: 50%; bottom: -80px; animation: cvLaunch 1.6s ease-in forwards; pointer-events: none; }
  @keyframes cvLaunch { to { transform: translate(-50%, -120vh) rotate(-10deg); } }
  /* colony */
  .cv-colony { position: absolute; inset: 0; }
  .cv-scene { position: absolute; inset: 0; overflow: hidden; }
  .gx-bar .btn { white-space: nowrap; }
  .cv-scene.day { background: linear-gradient(#2a8fd8 0%, #6cc3f2 45%, #c9ecff 80%); }
  .cv-scene.sunset { background: linear-gradient(#5b3fa8 0%, #ff7fa0 45%, #ffd39a 80%); }
  .cv-scene.aurora { background: linear-gradient(#0d2a5c 0%, #2b7f8f 35%, #6ff0c6 60%, #3b2f9b 85%); }
  .cv-scene.starry { background: linear-gradient(#030f33 0%, #0a2a6b 55%, #1d4fa0 85%); }
  .cv-scene .cloud2 { position: absolute; border-radius: 50%; background: rgba(255,255,255,.7); filter: blur(14px); animation: cvDrift linear infinite; }
  @keyframes cvDrift { from { transform: translateX(-30vw); } to { transform: translateX(110vw); } }
  .cv-ground { position: absolute; border-radius: 50%; box-shadow: 0 -6px 30px rgba(255,255,255,.35), inset 0 18px 30px rgba(255,255,255,.35); }
  .cv-bld { position: absolute; transform: translate(-50%, -100%); display: flex; flex-direction: column; align-items: center; cursor: pointer; transition: transform .15s; }
  .cv-bld:hover { transform: translate(-50%, -100%) scale(1.08); }
  .cv-bld .bub { display: grid; place-items: center; border-radius: 50% 50% 46% 46%; background: radial-gradient(circle at 35% 25%, rgba(255,255,255,.95) 0 12%, rgba(255,255,255,.55) 30%, rgba(180,230,255,.35) 70%, rgba(255,255,255,.7)); border: 1px solid rgba(255,255,255,.9); box-shadow: 0 6px 14px rgba(0,40,90,.3), inset 0 -4px 8px rgba(0,90,160,.15); position: relative; }
  .cv-bld .lv { position: absolute; right: -4px; top: -4px; background: linear-gradient(#ffe58a, #ffb703); color: #6b3d00; font: 700 10px/16px sans-serif; min-width: 16px; height: 16px; border-radius: 8px; text-align: center; border: 1px solid #fff; padding: 0 3px; }
  .cv-bld .ring { position: absolute; inset: -5px; border-radius: 50%; -webkit-mask: radial-gradient(circle, transparent 62%, #000 64%); mask: radial-gradient(circle, transparent 62%, #000 64%); }
  .cv-bld .nm { font-size: 10px; font-weight: 700; color: #fff; text-shadow: 0 1px 2px rgba(0,0,0,.7); margin-top: 2px; white-space: nowrap; }
  .cv-bld.building .bub { animation: cvBob 1s ease-in-out infinite; }
  @keyframes cvBob { 50% { transform: translateY(-3px); } }
  .cv-colonist { position: absolute; width: 22px; height: 22px; animation: cvHop ease-in-out infinite; pointer-events: none; }
  @keyframes cvHop { 0%,100% { transform: translate(0,0); } 25% { transform: translate(8px,-6px); } 50% { transform: translate(16px,0); } 75% { transform: translate(8px,-4px) scaleX(-1); } }
  .cv-crops { position: absolute; display: flex; gap: 3px; transform: translateX(-50%); pointer-events: none; }
  .cv-crops span { display: inline-block; transform-origin: bottom center; filter: drop-shadow(0 2px 2px rgba(0,0,0,.3)); }
  .cv-pet { position: absolute; transform: translate(-50%, -100%); pointer-events: none; z-index: 4; }
  .cv-pet > svg { animation: cvBob 2.4s ease-in-out infinite; display: block; }
  .cv-scene .title { position: absolute; left: 16px; bottom: 14px; color: #fff; text-shadow: 0 2px 6px rgba(0,30,80,.7); z-index: 2; }
  .cv-scene .title .nm { font-size: 22px; font-weight: 700; }
  .cv-side { position: absolute; right: 12px; top: 110px; bottom: 12px; width: 430px; display: flex; flex-direction: column; min-height: 0; z-index: 3; }
  .cv-side .tabs .cv-hidebtn { margin-left: auto; opacity: .8; }
  .cv-reopen { position: absolute; right: 12px; top: 110px; z-index: 4; display: flex; flex-direction: column; align-items: flex-end; gap: 5px; max-width: 280px; }
  .cv-reopen .cv-showbtn { display: inline-flex; align-items: center; gap: 6px; }
  .cv-reopen .cnt { background: #ff5a5a; color: #fff; border-radius: 999px; padding: 0 7px; font-size: 11px; font-weight: 700; line-height: 17px; }
  .cv-reopen.ping .cv-showbtn { animation: cvPing .5s ease-in-out 3; }
  @keyframes cvPing { 50% { transform: scale(1.12); } }
  .cv-needs { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
  .cv-need { display: flex; align-items: center; gap: 6px; border: 1px solid rgba(255,255,255,.9); background: rgba(255,255,255,.82); color: #1d4f74; border-radius: 999px; padding: 3px 10px 3px 6px; font: 12px/1.3 inherit; cursor: pointer; box-shadow: 0 2px 6px rgba(0,40,90,.2); text-align: left; }
  .cv-need.hot { background: #fff6cf; border-color: #ffc861; color: #6b4300; font-weight: 600; }
  .cv-need.red { background: #ffe1dc; border-color: #ff8a75; color: #8a1d0c; }
  .cv-need:hover { filter: brightness(1.05); transform: translateX(-2px); }
  .cv-side .body { flex: 1; overflow-y: auto; padding: 10px 12px; background: rgba(255,255,255,.75); min-height: 0; }
  .cv-sec { margin-bottom: 12px; }
  .cv-sec > h4 { margin: 0 0 6px; color: var(--aqua-deep); font-size: 13px; display: flex; align-items: center; gap: 6px; }
  .cv-hab { position: relative; height: 18px; border-radius: 10px; background: rgba(0,60,120,.12); overflow: visible; margin: 18px 0 6px; }
  .cv-hab > i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 10px; background: linear-gradient(90deg, #7fd3ff, #61c235 50%, #ffd34d 80%, #ff7fd0); box-shadow: inset 0 1px 0 rgba(255,255,255,.7); transition: width .5s; }
  .cv-hab > b { position: absolute; top: -17px; transform: translateX(-50%); font-size: 10px; color: var(--ink-soft); white-space: nowrap; }
  .cv-hab > b::after { content: ""; position: absolute; left: 50%; top: 14px; width: 1px; height: 22px; background: rgba(0,60,120,.3); }
  .cv-fac { display: grid; grid-template-columns: 22px 92px 1fr 38px; gap: 3px 6px; align-items: center; font-size: 12px; }
  .cv-bar { height: 8px; border-radius: 5px; background: rgba(0,60,120,.12); overflow: hidden; }
  .cv-bar i { display: block; height: 100%; border-radius: 5px; background: linear-gradient(#b5f08f, #61c235); }
  .cv-bar.neg i { background: linear-gradient(#ffb19c, #e9573a); }
  .cv-bar.blue i { background: linear-gradient(#a8e4ff, #19a7e0); }
  .cv-warn { background: #fff3d6; border: 1px solid #ffc861; color: #7a4b00; border-radius: 8px; padding: 5px 8px; font-size: 12px; margin-bottom: 6px; }
  .cv-buf { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 5px; margin-bottom: 8px; }
  .cv-buf > div { background: rgba(255,255,255,.85); border: 1px solid rgba(160,200,230,.7); border-radius: 8px; padding: 3px 6px; font-size: 12px; }
  .cv-buf .cv-bar { margin-top: 2px; height: 5px; }
  .cv-row { display: flex; gap: 8px; align-items: center; padding: 6px 8px; border-radius: 10px; background: rgba(255,255,255,.85); border: 1px solid rgba(160,200,230,.7); margin-bottom: 5px; }
  .cv-row .ic { font-size: 24px; width: 32px; text-align: center; flex: none; }
  .cv-row .grow { flex: 1; min-width: 0; font-size: 12px; }
  .cv-row .grow b { font-size: 13px; }
  .cv-row .acts { display: flex; flex-direction: column; gap: 3px; align-items: flex-end; flex: none; }
  .cv-row.hl { border-color: var(--aqua); box-shadow: 0 0 0 2px rgba(25,167,224,.35); }
  .cv-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(124px, 1fr)); gap: 6px; }
  .cv-grid .item { padding: 7px 5px; }
  .cv-grid .item .prev { height: 40px; font-size: 30px; }
  .cv-grid .item.locked { opacity: .6; }
  .cv-plots { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 6px; margin-bottom: 8px; }
  .cv-plot { border-radius: 10px; padding: 6px 4px 5px; text-align: center; font-size: 11px; background: linear-gradient(#c9a27a, #9c7550); border: 1px solid #7a5535; color: #fff; text-shadow: 0 1px 1px rgba(0,0,0,.5); cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 2px; min-height: 84px; justify-content: flex-end; }
  .cv-plot .crop { font-size: 28px; line-height: 1; transform-origin: bottom center; transition: transform .5s; }
  .cv-plot.ready { box-shadow: 0 0 0 2px #ffe066, 0 0 12px 2px rgba(255,224,102,.8); animation: cvBob 1.2s ease-in-out infinite; }
  .cv-plot .cv-bar { width: 90%; height: 5px; }
  .cv-plot.empty { background: linear-gradient(#b68e66, #8a6542); opacity: .9; }
  .cv-float { position: fixed; z-index: 30; font-weight: 800; color: #fff; text-shadow: 0 1px 3px rgba(0,60,0,.8); pointer-events: none; animation: cvUp 1.4s ease-out forwards; font-size: 15px; }
  @keyframes cvUp { to { transform: translateY(-60px); opacity: 0; } }
  .cv-themes { display: flex; gap: 5px; flex-wrap: wrap; }
  .cv-sw { width: 54px; height: 34px; border-radius: 8px; border: 2px solid #fff; cursor: pointer; box-shadow: 0 1px 4px rgba(0,0,0,.25); position: relative; font-size: 14px; display: grid; place-items: center; flex: none !important; }
  .cv-sw.on { box-shadow: 0 0 0 3px #61c235; }
  .cv-sw.lock { filter: grayscale(.7) opacity(.6); cursor: default; }
  .cv-log { font-size: 12px; }
  .cv-log div { padding: 2px 0; border-bottom: 1px dotted rgba(0,60,120,.15); }
  .cv-log small { color: var(--ink-soft); }
  /* tutorial + tips */
  .cv-tip { position: fixed; z-index: 10001; max-width: 250px; padding: 6px 10px; border-radius: 10px; font: 12px/1.35 inherit; font-family: inherit; color: #10304f; background: linear-gradient(#ffffff, #e6f6ff); border: 1px solid #9fd6f2; box-shadow: 0 4px 14px rgba(0,40,90,.25); pointer-events: none; display: none; }
  .cv-tut-hi { position: fixed; z-index: 9998; border-radius: 12px; pointer-events: none; box-shadow: 0 0 0 4px #ffd34d, 0 0 0 9999px rgba(4,20,50,.45), 0 0 24px 8px rgba(255,211,77,.8); transition: all .25s ease; animation: cvTutGlow 1.4s ease-in-out infinite; }
  @keyframes cvTutGlow { 50% { box-shadow: 0 0 0 6px #ffe066, 0 0 0 9999px rgba(4,20,50,.45), 0 0 34px 12px rgba(255,211,77,.95); } }
  .cv-tut { position: fixed; z-index: 9999; width: min(320px, calc(100vw - 20px)); padding: 10px 12px; border-radius: 16px; background: linear-gradient(#ffffff, #e9f7ff); border: 2px solid #fff; box-shadow: 0 8px 28px rgba(0,30,80,.45), 0 0 0 2px #7fd0f5; font-size: 13px; color: #10304f; transition: left .25s ease, top .25s ease; }
  .cv-tut.busy { opacity: .6; }
  .cv-tut .hd { display: flex; align-items: center; gap: 6px; margin-bottom: 4px; }
  .cv-tut .ch { flex: 1; font-size: 11px; font-weight: 700; color: #7a5cf0; }
  .cv-tut .x { border: 0; background: none; font-size: 14px; cursor: pointer; color: #3d6584; padding: 0 2px; }
  .cv-tut .t { display: block; font-size: 15px; color: var(--aqua-deep); margin-bottom: 3px; }
  .cv-tut .tx { margin: 0 0 8px; line-height: 1.4; }
  .cv-tut .miss { display: none; margin: 0 0 8px; font-size: 12px; color: #b3301a; }
  .cv-tut.missing .miss { display: block; }
  .cv-tut .ft { display: flex; align-items: center; gap: 6px; }
  .cv-tut .ft .grow { flex: 1; }
  .cv-tut .dots { flex: 1; display: flex; gap: 3px; flex-wrap: wrap; }
  .cv-tut .dots i { width: 7px; height: 7px; border-radius: 50%; background: #cfe0ee; }
  .cv-tut .dots i.done { background: #61c235; }
  .cv-tut .dots i.on { background: #19a7e0; box-shadow: 0 0 0 2px rgba(25,167,224,.3); }
  .cv-tut .hint { margin-top: 6px; font-size: 11px; font-weight: 700; color: #b37a00; }
  .cv-tut::after { content: ''; position: absolute; width: 14px; height: 14px; background: #fff; transform: rotate(45deg); display: none; box-shadow: -1px -1px 0 1px #7fd0f5; }
  .cv-tut[data-arrow="up"]::after { display: block; top: -8px; left: calc(var(--ax) - 7px); }
  .cv-tut[data-arrow="down"]::after { display: block; bottom: -8px; left: calc(var(--ax) - 7px); background: #e9f7ff; box-shadow: 1px 1px 0 1px #7fd0f5; }
  .cv-tut[data-arrow="left"]::after { display: block; left: -8px; top: calc(var(--ay) - 7px); box-shadow: -1px 1px 0 1px #7fd0f5; }
  .cv-tut[data-arrow="right"]::after { display: block; right: -8px; top: calc(var(--ay) - 7px); box-shadow: 1px -1px 0 1px #7fd0f5; }
  .cv-tutmenu { position: fixed; z-index: 9990; top: 50%; left: 50%; transform: translate(-50%, -50%); width: min(460px, calc(100vw - 20px)); max-height: calc(100vh - 40px); }
  .cv-tutmenu .body { overflow-y: auto; padding: 10px 12px; background: rgba(255,255,255,.95); min-height: 0; }
  .cv-tutbtn { background: linear-gradient(#fff6c8, #ffd34d) !important; color: #6b4a00 !important; }
  /* phase 5-6 */
  .cv-scene.candy { background: linear-gradient(#ff9ed2 0%, #ffc4e6 40%, #a8e4ff 80%); }
  .cv-scene.sakura { background: linear-gradient(#ffd1e3 0%, #fff0f5 50%, #d6f0ff 85%); }
  .cv-scene.galaxy { background: radial-gradient(ellipse at 30% 20%, #b56dff 0%, transparent 45%), radial-gradient(ellipse at 75% 35%, #ff6fb5 0%, transparent 40%), linear-gradient(#170a3d 0%, #3b1a7a 55%, #5b3fc4 85%); }
  .cv-hub { position: absolute; top: 110px; bottom: 12px; left: 50%; transform: translateX(-50%); width: min(860px, calc(100vw - 24px)); z-index: 2; }
  .cv-pres .body { display: flex; gap: 14px; align-items: flex-start; }
  .cv-pres .pr-side { flex: 0 0 200px; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 10px 6px; border-radius: 10px; background: linear-gradient(#bfe6ff, #e9f7ff 60%, #b9e59a 60%, #8fcf6a); border: 1px solid #fff; box-shadow: inset 0 0 0 1px rgba(0,60,120,.15); }
  .cv-pres .pr-stage { display: flex; align-items: flex-end; gap: 10px; min-height: 200px; }
  .cv-pres .pr-main { flex: 1; min-width: 0; }
  .cv-pres .pr-row { margin: 0 0 10px; }
  .cv-pres .pr-lbl { display: block; font: 700 12px sans-serif; margin: 0 0 4px; color: #17406e; }
  .cv-pres .pr-opts { display: flex; flex-wrap: wrap; gap: 6px; }
  .cv-pres .pr-opts button { position: relative; padding: 3px 3px 14px; background: #fff; border: 2px solid #cfe2f5; border-radius: 7px; cursor: pointer; }
  .cv-pres .pr-opts button img { display: block; image-rendering: pixelated; }
  .cv-pres .pr-opts button.on { border-color: #2f7de0; box-shadow: 0 0 0 2px rgba(47,125,224,.3); }
  .cv-pres .pr-opts button .tag { position: absolute; left: 0; right: 0; bottom: 1px; font: 700 9px/12px sans-serif; text-align: center; color: #17406e; white-space: nowrap; overflow: hidden; }
  .cv-pres .pr-opts button.lock .tag { color: #8a5a00; }
  .cv-pres .pr-opts button.lock img { opacity: .75; }
  .cv-pres .pr-sw { display: flex; flex-wrap: wrap; gap: 5px; }
  .cv-pres .pr-sw button { width: 24px; height: 24px; border-radius: 50%; border: 2px solid #fff; box-shadow: 0 0 0 1px rgba(0,40,90,.35); cursor: pointer; }
  .cv-pres .pr-sw button.on { box-shadow: 0 0 0 3px #2f7de0; }
  .cv-pres .pr-buy { display: flex; flex-direction: column; gap: 4px; width: 100%; }
  .cv-pres .pr-note { font-size: 11px; text-align: center; color: #17406e; }
  .cv-tourist .cam { position: absolute; right: -6px; top: 2px; font-size: 11px; }
  .cv-tourist { z-index: 4; }
  .cv-tourist .who { position: absolute; left: 50%; bottom: 100%; margin-bottom: 2px; transform: translateX(-50%); white-space: nowrap; font-size: 10px; font-weight: bold; line-height: 1.3; color: #1b2033; background: #fff8d8; border: 2px solid #1b2033; padding: 0 4px; box-shadow: 2px 2px 0 #1b2033; }
  .cv-pres-in { position: absolute; transform: translate(-50%, -100%); z-index: 3; cursor: pointer; filter: drop-shadow(0 3px 2px rgba(0,30,60,.35)); }
  .cv-walker { position: absolute; transform: translate(-50%, -100%); z-index: 4; pointer-events: none; filter: drop-shadow(0 3px 2px rgba(0,30,60,.35)); }
  .cv-walker .who { position: absolute; left: 50%; top: -14px; transform: translateX(-50%); font: 700 9px sans-serif; color: #fff7c2; text-shadow: 0 1px 2px #000; white-space: nowrap; }
  .cv-walker .body { line-height: 0; }
  .cv-guest .who { color: #fff; }
  .cv-guest { pointer-events: auto; cursor: pointer; }
  .cv-walker.aimed .who, .cv-pres-in.aimed .who { color: #ffd84a; }
  .cv-walker.aimed .body, .cv-pres-in.aimed > :not(.who):not(.cv-pbub) { filter: drop-shadow(0 0 3px #ffd84a); }
  .cv-pbar { position: absolute; left: 50%; bottom: 12px; transform: translateX(-50%); z-index: 6; display: flex; gap: 5px; align-items: center; padding: 5px 7px; background: rgba(255,255,255,.92); border: 2px solid #1b2033; box-shadow: 3px 3px 0 rgba(0,0,0,.25); }
  .cv-pbar .aim { font: 700 11px sans-serif; color: #1b2033; white-space: nowrap; }
  .cv-pbar .cv-psay { width: 150px; font-size: 12px; padding: 3px 5px; border: 1px solid #7a8aa8; }
  .cv-pbub { position: absolute; left: 50%; bottom: calc(100% + 18px); transform: translateX(-50%); background: #fff; border: 2px solid #1b2033; padding: 2px 6px; font: 700 11px sans-serif; color: #1b2033; white-space: nowrap; max-width: 220px; overflow: hidden; text-overflow: ellipsis; box-shadow: 2px 2px 0 rgba(0,0,0,.25); animation: cvTvIn .25s ease-out; z-index: 7; }
  .cv-pbub.heart { background: none; border: 0; box-shadow: none; font-size: 16px; animation: cvHeart 1.4s ease-out forwards; }
  .cv-pbub.big { background: #ffe14a; color: #c0182a; font-size: 13px; }
  @keyframes cvHeart { from { transform: translate(-50%, 10px); opacity: 1; } to { transform: translate(calc(-50% + 14px), -40px); opacity: 0; } }
  .cv-walker.lunge .body, .cv-pres-in.lunge { animation: cvLunge .35s ease-out; }
  @keyframes cvLunge { 40% { margin-left: 14px; } }
  .cv-walker.slapped .body, .cv-pres-in.slapped { animation: cvSlapped .5s ease-out; }
  @keyframes cvSlapped { 20% { rotate: -18deg; } 45% { rotate: 12deg; } 70% { rotate: -6deg; } }
  .cv-walk-say { position: absolute; left: 50%; bottom: calc(100% + 16px); transform: translateX(-50%) scale(.6); opacity: 0; transition: .2s; background: #fff; border: 2px solid #1b2033; padding: 3px 7px; font: 700 11px sans-serif; color: #1b2033; white-space: nowrap; box-shadow: 2px 2px 0 rgba(0,0,0,.25); }
  .cv-walk-say.on { opacity: 1; transform: translateX(-50%) scale(1); }
  .cv-scene.cv-visiting { cursor: pointer; }
  .cv-hi { position: absolute; left: 50%; top: -20px; transform: translateX(-50%); font-size: 14px; animation: cvHop .5s ease-in-out 3; }
  .cv-tv { position: absolute; left: 14px; top: 64px; z-index: 5; width: 230px; background: #2a2f45; border: 3px solid #1b2033; padding: 5px 5px 3px; box-shadow: 3px 3px 0 rgba(0,0,0,.3); }
  .cv-tv .scr { position: relative; height: 70px; overflow: hidden; background: linear-gradient(#1d5fa8, #0b2f63); display: flex; align-items: flex-end; }
  .cv-tv .anc { flex: none; width: 48px; height: 66px; overflow: hidden; line-height: 0; margin-left: 4px; }
  .cv-tv .live { position: absolute; right: 4px; top: 3px; font: 700 9px sans-serif; color: #ff5a5a; }
  .cv-tv .txt { align-self: center; flex: 1; padding: 0 6px; font: 700 11px/1.25 sans-serif; color: #fff; text-shadow: 0 1px 0 #000; }
  .cv-tv .txt.roll { animation: cvTvIn .35s ease-out; }
  .cv-tv .cap { font: 700 9px sans-serif; color: #c9d6ff; text-align: center; padding-top: 2px; }
  @keyframes cvTvIn { from { transform: translateY(12px); opacity: 0; } to { transform: none; opacity: 1; } }
  .cv-pres-in .who { position: absolute; left: 50%; top: -14px; transform: translateX(-50%); font: 700 9px sans-serif; color: #fff; text-shadow: 0 1px 2px #000; white-space: nowrap; }
  .cv-logi table { border-collapse: collapse; width: 100%; font-size: 12px; background: #fff; }
  .cv-logi th, .cv-logi td { padding: 4px 8px; border-bottom: 1px solid #dbe9f5; text-align: right; white-space: nowrap; }
  .cv-logi th:first-child, .cv-logi td:first-child { text-align: left; }
  .cv-logi thead th { background: linear-gradient(#eaf6ff, #cfe7fa); color: #17406e; position: sticky; top: 0; }
  .cv-logi td.tot { font-weight: 700; background: #f3f9ff; }
  .cv-logi td.net { font-weight: 700; }
  .cv-logi .pos { color: #2c8a1e; } .cv-logi .neg { color: #c0303a; } .cv-logi .full { color: #c07a00; font-weight: 700; }
  .cv-logi .dim { color: #9ab; }
  .cv-hub .body { flex: 1; overflow-y: auto; padding: 10px 14px; background: rgba(255,255,255,.75); min-height: 0; }
  .cv-bub { font-size: 12px; font-weight: 700; background: rgba(255,255,255,.85); color: #4b2f9e; padding: 2px 10px; border-radius: 999px; }
  .cv-crate { display: flex; gap: 12px; align-items: center; padding: 10px; border-radius: 14px; background: rgba(255,255,255,.85); border: 1px solid rgba(160,200,230,.7); }
  .cv-crate.ready { background: linear-gradient(#fffbe6, #ffeeb0); border: 2px solid #ffc83d; }
  .cv-crate.ready .art { animation: cvBob 1.2s ease-in-out infinite; }
  .cv-crate .art { font-size: 44px; }
  .cv-crate .grow { flex: 1; min-width: 0; }
  .cv-crate h4 { margin: 0 0 3px; color: var(--aqua-deep); font-size: 14px; }
  .cv-streak { display: flex; gap: 4px; margin: 5px 0; }
  .cv-streak span { width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; font-size: 11px; font-weight: 700; background: #e3ecf4; color: #7d8fa3; border: 2px solid #fff; }
  .cv-streak span.on { background: linear-gradient(#ffe066, #ffb03a); color: #6b4a00; }
  .cv-event { padding: 10px; border-radius: 14px; border: 2px solid #b39bff; background: linear-gradient(#f6f0ff, #e8dcff); }
  .cv-event .h { display: flex; gap: 10px; align-items: center; }
  .cv-event .big { font-size: 36px; animation: cvBob 1.6s ease-in-out infinite; }
  .cv-event h4 { margin: 0; color: #4b2f9e; font-size: 15px; }
  .cv-event .grow { flex: 1; }
  .cv-bar.big { height: 14px; }
  .cv-give { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }
  .cv-give label { display: flex; align-items: center; gap: 3px; font-size: 12px; background: rgba(255,255,255,.8); padding: 3px 6px; border-radius: 8px; }
  .cv-give input { width: 64px; }
  .cv-give small { color: #7a5cf0; font-weight: 700; }
  .cv-row.dim { opacity: .55; }
  .cv-trow { display: flex; flex-direction: column; gap: 4px; margin-bottom: 6px; font-size: 12px; }
  .cv-trow .row, .cv-hub .row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; font-size: 12px; }
  .cv-trow input { width: 90px; }
  .cv-trow > .btn { align-self: flex-start; }
  .cv-trade { display: flex; gap: 8px; align-items: center; padding: 7px 10px; border-radius: 10px; background: rgba(255,255,255,.88); border: 1px solid rgba(160,200,230,.7); margin-bottom: 6px; font-size: 12px; }
  .cv-trade.forme { border: 2px solid #61c235; background: #f1ffe9; }
  .cv-trade.mine { background: #f2f7ff; }
  .cv-trade .grow { flex: 1; min-width: 0; }
  .cv-trade .swap { font-size: 13px; margin: 3px 0; }
  .cv-trade .swap .g { color: #2f7d14; font-weight: 700; }
  .cv-trade .swap .w { color: #b3301a; font-weight: 700; }
  .cv-trade .note { font-style: italic; color: #3d6584; }
  .cv-grid .item.owned { box-shadow: 0 0 0 2px #61c235; }
  .cv-grid .item .prev { display: grid; place-items: center; }
  .cv-hatprev { position: relative; width: 32px; height: 36px; }
  .cv-hatprev svg { position: absolute; bottom: 0; left: 5px; }
  .cv-hatprev .hat, .cv-colonist .hat { position: absolute; left: 50%; transform: translateX(-50%); font-size: 13px; line-height: 1; }
  .cv-hatprev .hat { top: 0; }
  .cv-colonist .hat { top: -9px; }
  .cv-flag { position: absolute; z-index: 2; pointer-events: none; transform: translate(-50%, -100%); }
  .cv-flag .pole { width: 3px; height: 50px; background: linear-gradient(90deg, #ccd6e0, #fff, #aab6c2); border-radius: 2px; margin-left: 0; }
  .cv-flag .cloth { position: absolute; left: 3px; top: 2px; padding: 2px 6px 2px 4px; font-size: 18px; background: rgba(255,255,255,.92); border-radius: 0 8px 8px 0; box-shadow: 0 2px 4px rgba(0,0,0,.2); animation: cvWave 2s ease-in-out infinite; transform-origin: left center; }
  @keyframes cvWave { 50% { transform: skewY(-6deg) scaleX(.94); } }
  .cv-lead { width: 100%; border-collapse: collapse; font-size: 12px; background: rgba(255,255,255,.85); border-radius: 10px; overflow: hidden; }
  .cv-lead th { background: rgba(25,167,224,.15); color: var(--aqua-deep); padding: 5px; text-align: center; }
  .cv-lead td { padding: 4px 6px; text-align: center; border-top: 1px solid rgba(0,60,120,.08); }
  .cv-lead td:nth-child(2) { text-align: left; font-weight: 700; }
  .cv-lead tr.me td { background: #fff7d6; }
  .cv-cheer { display: flex; gap: 8px; align-items: center; padding: 8px 10px; border-radius: 12px; background: linear-gradient(#fff0f7, #ffe0ef); border: 1px solid #ffb3d4; margin-bottom: 10px; font-size: 12px; }
  .cv-cheer .grow { flex: 1; }
  /* phase 3-4 */
  .cv-nav .badge { display: inline-block; margin-left: 3px; animation: cvPulse 1s ease-in-out infinite; }
  .cv-rpanel { position: absolute; top: 110px; left: 12px; right: 12px; bottom: 12px; z-index: 2; }
  .cv-rhead { display: flex; gap: 10px; align-items: center; padding: 8px 12px; background: rgba(255,255,255,.55); border-bottom: 1px solid rgba(255,255,255,.8); font-size: 12px; flex: none; }
  .cv-rhead .ic { font-size: 26px; }
  .cv-rhead .grow { flex: 1; min-width: 0; }
  .cv-tscroll { flex: 1; overflow: auto; background: rgba(255,255,255,.62); min-height: 0; }
  .cv-tree { position: relative; margin: 0 auto; }
  .cv-lines { position: absolute; left: 0; top: 0; pointer-events: none; }
  .cv-bhead { position: absolute; top: 8px; text-align: center; font-weight: 700; font-size: 13px; color: var(--aqua-deep); }
  .cv-tech { position: absolute; width: 124px; height: 64px; transform: translate(-50%, -50%); border-radius: 14px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; cursor: pointer; padding: 4px; border: 2px solid #fff; transition: transform .15s; box-shadow: 0 3px 10px rgba(0,40,90,.2); }
  .cv-tech:hover { transform: translate(-50%, -50%) scale(1.06); }
  .cv-tech .ti { font-size: 22px; line-height: 1.1; }
  .cv-tech .tn { font-size: 11px; font-weight: 700; line-height: 1.15; }
  .cv-tech.done { background: linear-gradient(#d8ffc4, #8fe06a); color: #1f5a0d; }
  .cv-tech.avail { background: linear-gradient(#ffffff, #d7f0ff); color: var(--aqua-deep); box-shadow: 0 0 0 2px rgba(25,167,224,.5), 0 0 14px rgba(25,167,224,.5); }
  .cv-tech.busy { background: linear-gradient(#fff6c8, #ffd34d); color: #6b4a00; animation: cvBob 1.2s ease-in-out infinite; }
  .cv-tech.locked { background: linear-gradient(#eef2f6, #cfd8e3); color: #7d8fa3; }
  .cv-tech.sel { outline: 3px solid #7a5cf0; }
  .cv-tcard { top: 120px; right: 24px; width: 280px; z-index: 5; }
  .cv-hangar { position: absolute; top: 110px; left: 12px; right: 12px; bottom: 12px; display: grid; grid-template-columns: 1fr 400px; gap: 12px; z-index: 2; }
  .cv-hangar > .win .body { flex: 1; overflow-y: auto; padding: 10px 12px; background: rgba(255,255,255,.72); min-height: 0; }
  .cv-shipcard { display: flex; gap: 10px; padding: 8px 10px; border-radius: 12px; background: rgba(255,255,255,.88); border: 1px solid rgba(160,200,230,.7); margin-bottom: 8px; font-size: 12px; }
  .cv-shipcard.broken { background: rgba(255,236,230,.9); }
  .cv-shipcard .art { display: flex; flex-direction: column; align-items: center; gap: 4px; flex: none; }
  .cv-shipcard .grow { flex: 1; min-width: 0; }
  .cv-shipcard .sst { color: #3d6584; margin: 2px 0; }
  .cv-ship { filter: drop-shadow(0 2px 3px rgba(0,40,90,.3)); overflow: visible; }
  .cv-stats { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; margin: 4px 0; }
  .cv-stats > div { font-size: 10px; text-align: center; }
  .cv-stats .cv-bar { height: 5px; margin: 1px 0; }
  .cv-hp { display: flex; gap: 6px; align-items: center; font-size: 11px; }
  .cv-hp .cv-bar { flex: 1; }
  .cv-sacts { display: flex; gap: 5px; flex-wrap: wrap; align-items: center; margin-top: 4px; }
  .cv-sacts select { font-size: 11px; max-width: 180px; }
  .cv-paints { display: flex; gap: 3px; flex-wrap: wrap; justify-content: center; max-width: 84px; }
  .cv-dot { width: 12px; height: 12px; border-radius: 50%; border: 2px solid #fff; cursor: pointer; box-shadow: 0 1px 2px rgba(0,0,0,.3); }
  .cv-dot.on { box-shadow: 0 0 0 2px #7a5cf0; }
  .cv-inv { display: flex; gap: 10px; padding: 8px 10px; border-radius: 12px; margin-bottom: 10px; background: linear-gradient(#fff3f0, #ffe1d8); border: 2px solid #ff9f80; animation: cvGlow 1.6s ease-in-out infinite; }
  @keyframes cvGlow { 50% { box-shadow: 0 0 14px rgba(255,120,90,.6); } }
  .cv-inv .h { font-weight: 700; color: #b3301a; font-size: 13px; }
  .cv-inv .grow { flex: 1; min-width: 0; }
  .cv-alien { animation: cvBob 1.4s ease-in-out infinite; overflow: visible; }
  .cv-vs { display: flex; gap: 6px; align-items: center; font-size: 12px; font-weight: 700; }
  .cv-vs .cv-bar { flex: 1; height: 10px; }
  .cv-rep { display: flex; gap: 8px; padding: 7px 9px; border-radius: 10px; margin-bottom: 6px; font-size: 12px; border: 1px solid; }
  .cv-rep.won { background: #eaffdf; border-color: #9ad67c; }
  .cv-rep.lost { background: #fff0ec; border-color: #ffb19c; }
  .cv-rep .grow { flex: 1; min-width: 0; }
  .cv-rep small { color: var(--ink-soft); }
  .cv-pl .alien { position: absolute; left: 50%; bottom: 100%; transform: translate(-50%, -2px); pointer-events: none; }
  .cv-pl.invaded .cvp { box-shadow: 0 0 0 3px #ff6b6b, 0 0 20px 6px rgba(255,90,90,.75) !important; animation: cvPulse 1s ease-in-out infinite; }
  .cv-pl.detected .cvp { opacity: .55; }
  .cv-traffic { position: absolute; transform: translate(-50%, -50%); pointer-events: none; z-index: 3; }
  .cv-traffic .who { position: absolute; left: 50%; top: 100%; transform: translateX(-50%); font-size: 9px; font-weight: 700; color: #fff; white-space: nowrap; text-shadow: 0 1px 2px rgba(0,0,0,.7); }
  .cv-pick { display: flex; flex-direction: column; gap: 4px; margin-top: 8px; }
  .cv-pick label { display: flex; gap: 6px; align-items: center; font-size: 12px; }
  @media (max-width: 860px) {
    .cv-nav .lbl, .cv-back .lbl, .cv-tutbtn .lbl { display: none; }
    #galaxy.civ .gx-bar .title { font-size: 14px; }
  }
  @media (max-width: 520px) {
    #galaxy.civ .gx-bar .title { display: none; }
    #galaxy.civ .gx-bar { gap: 6px; padding: 6px 8px; }
    .cv-hangar { grid-template-columns: 1fr; overflow-y: auto; top: 150px; }
    .cv-rpanel { top: 150px; }
    .cv-hub { top: 150px; }
    .cv-tcard { top: auto; bottom: 10px; left: 8px; right: 8px; width: auto; }
    .cv-colony { display: flex; flex-direction: column; }
    .cv-scene { position: relative; inset: auto; flex: none; height: 50vh; }
    .cv-side { position: relative; right: auto; top: auto; bottom: auto; width: auto; margin: 0 8px 8px; flex: 1; }
    .cv-res { top: 64px; }
    .cv-card { top: auto; bottom: 10px; right: 8px; left: 8px; width: auto; max-height: 55vh; }
  }
  ` }));

  // ---------- small helpers ----------
  const fmtN = n => { n = Math.floor(n || 0); return n >= 100000 ? Math.round(n / 1000) + 'k' : n >= 10000 ? (n / 1000).toFixed(1) + 'k' : String(n); };
  function fmtDur(ms) {
    ms = Math.max(0, ms); const s = Math.ceil(ms / 1000);
    if (s < 60) return s + 's';
    const m = Math.floor(s / 60), h = Math.floor(m / 60);
    if (h) return `${h}h ${m % 60}m`;
    return `${m}m ${s % 60 ? (s % 60) + 's' : ''}`.trim();
  }
  const now = () => A.serverNow();
  const R = k => ST.RES[k];
  const costEl = (cost, res = me && me.res) => el('span', { class: 'cv-cost' }, Object.entries(cost).map(([k, v]) => el('span', { class: res && (res[k] || 0) < v ? 'short' : '', title: R(k).name, text: `${R(k).icon} ${fmtN(v)}` })));
  const canPay = cost => Object.entries(cost).every(([k, v]) => (me.res[k] || 0) >= v);
  const scaleCost = (cost, L) => Object.fromEntries(Object.entries(cost).map(([k, v]) => [k, Math.round(v * ST.CFG.costGrowth ** (L - 1))]));
  const buildMs = (kind, L) => (colony && colony.buildMs ? colony.buildMs[kind][L - 1] : Math.round(ST.BUILD[kind].mins * 60000 * ST.CFG.timeGrowth ** (L - 1) / ST.CFG.speed));
  const amtList = obj => Object.entries(obj).filter(([, v]) => v).map(([k, v]) => `${R(k).icon} ${fmtN(v)}`).join('  ');
  const TYPE_COLOR = { lush: '#43b02a', crystal: '#a46bff', ocean: '#1f8fe0', desert: '#e39a2d', frozen: '#5fb8e0', volcanic: '#e2583c', mystery: '#8a4fd0' };
  const typeBadge = t => el('span', { class: 'cv-badge', style: { background: TYPE_COLOR[t] || '#19a7e0' }, text: ST.PTYPES[t].name });
  function floatText(text, x, y) {
    if (window.AeroScene) {
      const parts = String(text).replace(/^\+/, '').split(/\s{2,}/).filter(Boolean);
      parts.forEach((t, i) => setTimeout(() => AeroScene.float('+' + t, { x: x + 40 + (i % 2 ? 26 : -26) * Math.min(i, 1), y: y + 14 - i * 6 }), i * 180));
      for (let k = 0; k < 3; k++) AeroScene.pop(document.body, x + 40 + (Math.random() - .5) * 50, y + 20 + (Math.random() - .5) * 30, k * 120);
      return;
    }
    const f = el('div', { class: 'cv-float', text, style: { left: x + 'px', top: y + 'px' } });
    document.body.appendChild(f); setTimeout(() => f.remove(), 1500);
  }
  function setMe(m) { if (m) me = m; }

  // ---------- planet art ----------
  const PLANET_ART = {
    lush: 'radial-gradient(circle at 68% 64%, #2f8fd6 0 12%, transparent 13%), radial-gradient(circle at 30% 70%, #3e9f2a 0 15%, transparent 16%), radial-gradient(circle at 35% 30%, #d4ffad, #5cc23a 60%, #2f7d14)',
    crystal: 'conic-gradient(from 20deg at 50% 50%, rgba(255,255,255,.25), transparent 15%, rgba(255,255,255,.3) 30%, transparent 45%, rgba(255,255,255,.2) 60%, transparent 80%), radial-gradient(circle at 35% 30%, #fbeaff, #c39bff 55%, #7a4fd6)',
    ocean: 'radial-gradient(ellipse 28% 9% at 62% 60%, rgba(255,255,255,.55), transparent 70%), radial-gradient(circle at 30% 64%, #ffe7a3 0 7%, #7ed957 8% 11%, transparent 12%), radial-gradient(circle at 35% 30%, #a8ecff, #1f8fe0 60%, #0b4f9e)',
    desert: 'repeating-radial-gradient(ellipse at 40% 120%, rgba(255,255,255,.0) 0 7px, rgba(190,110,20,.25) 7px 10px), radial-gradient(circle at 35% 30%, #fff1c4, #f5b94e 55%, #c8761a)',
    frozen: 'radial-gradient(ellipse 60% 22% at 50% 4%, #fff 0 60%, transparent 62%), radial-gradient(ellipse 60% 18% at 50% 98%, #fff 0 60%, transparent 62%), radial-gradient(circle at 35% 30%, #ffffff, #bfeaff 55%, #6db8e6)',
    volcanic: 'radial-gradient(circle at 66% 66%, #ffd34d 0 5%, #ff7a2e 6% 9%, transparent 10%), radial-gradient(circle at 28% 62%, #ffb03a 0 4%, transparent 5%), radial-gradient(circle at 35% 30%, #ffb2a0, #e2583c 55%, #8f2a1c)',
    mystery: 'conic-gradient(from 0deg at 55% 55%, rgba(126,240,200,.55), rgba(178,123,255,.55), rgba(255,143,216,.55), rgba(126,240,200,.55)), radial-gradient(circle at 35% 30%, #f2e8ff, #9b6bff 60%, #4f2fa0)',
  };
  // photo, CSS filter, focus point for each planet type (Asadal stock in /img)
  const PLANET_PHOTO = {
    lush: ['a44', 'saturate(1.25)'], ocean: ['a58', 'saturate(1.2)', '35% 50%'], crystal: ['a5', 'hue-rotate(55deg) saturate(1.7)'],
    desert: ['a61', 'sepia(.75) saturate(1.9) hue-rotate(-12deg)', '40% 80%'], frozen: ['a5', 'saturate(.55) brightness(1.15)', '30% 50%'],
    volcanic: ['a79', 'hue-rotate(175deg) saturate(1.9)'], mystery: ['a28', 'saturate(1.3)', '60% 50%'], unknown: ['a43', 'grayscale(.85) blur(2px) brightness(.7)'],
  };
  // backdrop photo for each Star Colonies screen
  const SCREEN_PHOTO = { map: ['a28', true], found: ['a84', false], colony: ['a53', false], research: ['a28', true], hangar: ['a28', true], hub: ['a84', false], pres: ['a84', false], logi: ['a84', false] };
const framed = () => !!window.AeroScene && innerWidth > 860;
  // pixel stage 3: pixel sprites from tools/pixel-civ.js when the pixel look is on (html.px)
  const PX = () => document.documentElement.classList.contains('px');
  const pxImg = (name, w, h, cls = '') => el('img', { class: 'px-spr ' + cls, src: '/art/' + name + '.png', alt: '', draggable: 'false', style: { width: w + 'px', height: (h || w) + 'px' } });
  const PX_PLANETS = ['lush', 'ocean', 'crystal', 'desert', 'frozen', 'volcanic', 'mystery'];
  function planetArt(p, size = 40, { face = true } = {}) {
    if (PX()) {
      const d = el('div', { class: 'cvp pxp' + (p.explored === false ? ' unknown' : ''), style: { width: size + 'px', height: size + 'px', filter: p.hue && p.explored !== false ? `hue-rotate(${p.hue}deg)` : '' } });
      d.appendChild(pxImg('px-pl-' + (p.explored === false ? 'unknown' : PX_PLANETS.includes(p.type) ? p.type : 'ocean'), size));
      if (p.explored === false) { d.appendChild(el('div', { class: 'q', style: { fontSize: size * .45 + 'px' }, text: '?' })); return d; }
      if (p.ring) d.appendChild(el('div', { class: 'pxring', style: { width: size * 1.7 + 'px', height: size * .48 + 'px', borderWidth: Math.max(2, Math.round(size / 14)) + 'px' } }));
      if (p.moon) { const m = pxImg('px-moon', Math.round(size * .3)); Object.assign(m.style, { position: 'absolute', right: -size * .22 + 'px', top: -size * .12 + 'px' }); d.appendChild(m); }
      return d;
    }
    const d = el('div', { class: 'cvp' + (p.explored === false ? ' unknown' : ''), style: { width: size + 'px', height: size + 'px', background: PLANET_ART[p.type] || PLANET_ART.ocean, filter: p.hue && p.explored !== false ? `hue-rotate(${p.hue}deg)` : '' } });
    // Stage 4: a real photo wrapped round the sphere, with gloss and a rim (the gradient stays as a fallback)
    const ph = PLANET_PHOTO[p.explored === false ? 'unknown' : p.type] || PLANET_PHOTO.ocean;
    if (window.AeroScene) { d.classList.add('ph'); d.append(el('img', { class: 'cvp-ph', src: AeroScene.IMG(ph[0]), alt: '', style: { filter: ph[1], objectPosition: ph[2] || '50% 50%' } }), el('span', { class: 'cvp-gl' })); }
    if (p.explored === false) { d.appendChild(el('div', { class: 'q', style: { fontSize: size * .45 + 'px' }, text: '?' })); return d; }
    if (face) {
      d.appendChild(sv('svg', { viewBox: '0 0 40 40', width: size, height: size },
        sv('circle', { cx: 15, cy: 20, r: 1.9, fill: '#10304f' }), sv('circle', { cx: 25, cy: 20, r: 1.9, fill: '#10304f' }),
        sv('circle', { cx: 15.6, cy: 19.3, r: .6, fill: '#fff' }), sv('circle', { cx: 25.6, cy: 19.3, r: .6, fill: '#fff' }),
        sv('ellipse', { cx: 11, cy: 24, rx: 2.4, ry: 1.4, fill: '#ff8fb1', opacity: .65 }), sv('ellipse', { cx: 29, cy: 24, rx: 2.4, ry: 1.4, fill: '#ff8fb1', opacity: .65 }),
        sv('path', { d: 'M17.5 24 Q20 26.5 22.5 24', stroke: '#10304f', 'stroke-width': 1.3, fill: 'none', 'stroke-linecap': 'round' }),
        p.type === 'crystal' ? [sv('path', { d: 'M8 10 L11 4 L14 10 Z', fill: 'rgba(255,255,255,.75)' }), sv('path', { d: 'M27 33 L30 27 L33 33 Z', fill: 'rgba(255,255,255,.6)' })] : null,
        p.type === 'mystery' ? sv('text', { x: 30, y: 11, 'font-size': 8, fill: '#fff', opacity: .8 }, '✦') : null));
    }
    if (p.ring) d.appendChild(el('div', { style: { position: 'absolute', left: '50%', top: '50%', width: size * 1.7 + 'px', height: size * .48 + 'px', borderRadius: '50%', border: `${Math.max(2, size / 14)}px solid rgba(255,235,180,.85)`, transform: 'translate(-50%,-50%) rotate(-16deg)', pointerEvents: 'none' } }));
    if (p.moon) d.appendChild(el('div', { style: { position: 'absolute', right: -size * .22 + 'px', top: -size * .12 + 'px', width: size * .26 + 'px', height: size * .26 + 'px', borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%, #fff, #d4dbe6 60%, #9aa7b8)', boxShadow: '0 1px 3px rgba(0,0,0,.4)' } }));
    return d;
  }
  const colonistSVG = (hue = 190) => PX() ? pxImg('px-cn-' + (Math.floor(hue / 60) % 6), 18, 24, 'cv-cn') : sv('svg', { viewBox: '0 0 16 16', width: 22, height: 22 },
    sv('ellipse', { cx: 8, cy: 10, rx: 6, ry: 5.5, fill: `hsl(${hue} 80% 65%)`, stroke: '#fff', 'stroke-width': .8 }),
    sv('circle', { cx: 6, cy: 9.5, r: 1, fill: '#10304f' }), sv('circle', { cx: 10, cy: 9.5, r: 1, fill: '#10304f' }),
    sv('path', { d: 'M6.5 12 Q8 13 9.5 12', stroke: '#10304f', 'stroke-width': .7, fill: 'none' }),
    sv('line', { x1: 8, y1: 4.5, x2: 8, y2: 2, stroke: '#fff', 'stroke-width': .8 }), sv('circle', { cx: 8, cy: 1.8, r: 1, fill: '#ffe066' }));

  // ---------- frame shared by all screens ----------
  function frame(kind, title) {
    stopLive();
    current = kind;
    S.galaxyOwner = null; // the pet galaxy isn't showing
    const root = $('galaxy');
    root.className = 'on civ';
    root.innerHTML = '';
    const bg = SCREEN_PHOTO[kind];
    if (bg && PX()) root.classList.add('pxbg', bg[1] ? 'pxbg-space' : 'pxbg-wall');
    else if (bg && window.AeroScene) { AeroScene.photo(root, bg[0], { abs: true, space: bg[1], bubbles: bg[1] ? 0 : 7 }); root.classList.add('ph'); root.appendChild(el('div', { class: 'ph-gwin' })); }
    else for (let i = 0; i < 70; i++) {
      const s = Math.random() < .85 ? 1.5 + Math.random() * 1.5 : 3 + Math.random() * 2;
      root.appendChild(el('div', { class: 'gstar', style: { left: Math.random() * 100 + '%', top: Math.random() * 100 + '%', width: s + 'px', height: s + 'px', animationDuration: 2 + Math.random() * 4 + 's', animationDelay: -Math.random() * 5 + 's' } }));
    }
    root.appendChild(el('div', { class: 'gx-bar' }, el('span', { class: 'title', text: title }), nav(kind), el('button', { class: 'btn small cv-tutbtn', title: 'A guided tour of Star Colonies, with tips that point at the real buttons.', onclick: () => openTutMenu() }, '📖', el('span', { class: 'lbl', text: ' Tutorial' })), el('button', { class: 'btn small silver cv-back', title: 'Back to Chat', onclick: () => { current = null; closeGalaxy(); } }, '✕', el('span', { class: 'lbl', text: ' Back to Chat' }))));
    return root;
  }
  function nav(active) {
    const b = (k, label, fn) => { const i = label.indexOf(' '); return el('button', { class: 'btn small galaxy' + (k === active ? ' on' : ''), title: `${label.slice(i + 1)}: ${NAV_TIP[k] || ''}`, onclick: fn }, label.slice(0, i), el('span', { class: 'lbl', text: ' ' + label.slice(i + 1) })); };
    return el('span', { class: 'cv-nav' },
      b('galaxy', '🪐 My Galaxy', () => { stopLive(); current = null; A.showGalaxy(S.me.name, S.me.eco.galaxy); }),
      b('map', '🗺 Star Map', () => openMap()),
      b('colony', '🏡 Colony', () => openColony()),
      b('research', '🧪 Research', () => openResearch()),
      b('hangar', '🛸 Hangar', () => openHangar()),
      b('logi', '📦 Logistics', () => openLogistics()),
      b('hub', '🌟 Hub', () => openHub()),
      b('pres', '🎩 President', () => openPres()));
    // a little siren when one of your colonies is under threat
    setTimeout(() => {
      if (!me) return;
      me.invasions = me.invasions || [];
      const mineUnder = me.invasions.some(i => i.ownerKey === (S.me && S.me.name.toLowerCase()));
      const any = me.invasions.length;
      document.querySelectorAll('.cv-nav .btn').forEach(x => {
        if (mineUnder && x.textContent.includes('Colony')) x.appendChild(el('span', { class: 'badge', text: '🚨' }));
        if (any && x.textContent.includes('Star Map')) x.appendChild(el('span', { class: 'badge', text: '👾' }));
        if (x.textContent.includes('Hub') && (me.dailyReady || me.questsReady || me.event)) x.appendChild(el('span', { class: 'badge', text: me.event ? me.event.icon : '🎁' }));
      });
    });
  }
  function resBar(root) {
    const bar = el('div', { class: 'cv-res' });
    for (const k of Object.keys(ST.RES)) {
      const v = me.res[k] || 0;
      if (ST.RES[k].rare && v <= 0) continue;
      bar.appendChild(el('span', { class: 'cv-chip' + (v ? '' : ' dim'), title: `${ST.RES[k].icon} ${ST.RES[k].name}: ${RES_TIP[k] || ''}`, text: `${ST.RES[k].icon} ${fmtN(v)}` }));
    }
    root.appendChild(bar);
    requestAnimationFrame(fitUnderBar); setTimeout(fitUnderBar, 250); // again once the skins have restyled the chips
  }
  // When the resource bar wraps to more rows (narrow window), push the colony panel / reopen box down so the bar never covers the tabs.
  function fitUnderBar() {
    const bar = document.querySelector('#galaxy.civ .cv-res'); if (!bar) return;
    const bottom = bar.getBoundingClientRect().bottom + 6;
    for (const e of document.querySelectorAll('#galaxy.civ .cv-side, #galaxy.civ .cv-reopen')) {
      const cs = getComputedStyle(e); if (cs.position !== 'absolute') continue;
      e.style.top = ''; const r = e.getBoundingClientRect();
      if (r.top < bottom) e.style.top = (parseFloat(getComputedStyle(e).top) + bottom - r.top) + 'px';
    }
  }
  function stopLive() { live = []; }
  addEventListener('resize', () => { const sc = document.querySelector('#galaxy.civ .cv-scene'); if (sc && sc.relayout) sc.relayout(); fitUnderBar(); });
  setInterval(() => {
    if (!live.length) return;
    if (!$('galaxy').classList.contains('civ')) { live = []; return; }
    for (const f of live) try { f(); } catch { /* a removed element */ }
  }, 1000);

  async function ensure() {
    if (ST && me) return true;
    const r = await api('civ.state', { static: !ST });
    if (!r.ok) return false;
    if (r.body.static) ST = r.body.static;
    me = r.body.me;
    return true;
  }

  // ---------- home-world picker ----------
  function openFound() {
    const root = frame('found', '🚀 Star Colonies');
    let pick = 'lush';
    const homes = Object.entries(ST.PTYPES).filter(([, t]) => t.home);
    const box = el('div', { class: 'cv-homes' });
    const nameIn = el('input', { type: 'text', maxlength: 20, placeholder: 'Name your planet' });
    const draw = () => {
      box.innerHTML = '';
      for (const [k, t] of homes) {
        box.appendChild(el('div', { class: 'cv-home' + (k === pick ? ' on' : ''), onclick: () => { pick = k; draw(); } },
          planetArt({ type: k, ring: k === 'crystal', moon: k === 'ocean' }, 84),
          el('div', { class: 'nm', text: t.name + ' World' }), el('div', { class: 'ds', text: t.desc }),
          el('div', { class: 'ds', style: { color: '#2f7d14', fontWeight: 700 }, text: '★ ' + t.bonus }),
          el('div', { class: 'ds', text: 'Deposits: ' + t.deposits.map(([r]) => ST.RES[r].icon + ' ' + ST.RES[r].name).join(', ') })));
      }
    };
    draw();
    const go = el('button', { class: 'btn green', text: '🚀 Launch colony ship!', onclick: async () => {
      go.disabled = true;
      const r = await api('civ.found', { ptype: pick, name: nameIn.value });
      go.disabled = false;
      if (!r.ok) return;
      setMe(r.body.me); colony = r.body.colony;
      const rocket = el('div', { class: 'cv-rocket', text: '🚀' });
      document.body.appendChild(rocket); setTimeout(() => rocket.remove(), 1700);
      ding([523, 659, 784, 1047]);
      colTab = 'overview';
      drawColony();
    } });
    root.appendChild(el('div', { class: 'cv-found' },
      el('h2', { text: 'Choose your home world' }),
      el('div', { class: 'sub', text: 'Your colonists are packed and ready! Pick where to land. The galaxy is shared with everyone in AeroChat, so you can visit your friends’ colonies on the Star Map.' }),
      box,
      el('div', { class: 'cv-launch' }, el('span', { text: 'Planet name:' }), nameIn, go)));
    nameIn.focus();
  }

  // ---------- star map ----------
  async function openMap(focusId) {
    if (!(await ensure())) return;
    const r = await api('civ.map');
    if (!r.ok) return;
    setMe(r.body.me);
    const { systems, planets } = r.body;
    const root = frame('map', '🗺 Star Map');
    resBar(root);
    const view = el('div', { class: 'cv-map' });
    const world = el('div', { class: 'cv-world' });
    view.appendChild(world);
    root.insertBefore(view, root.querySelector('.gx-bar'));
    const xs = systems.map(s => s.x), ys = systems.map(s => s.y);
    const bx0 = Math.min(...xs) - 160, bx1 = Math.max(...xs) + 160, by0 = Math.min(...ys) - 150, by1 = Math.max(...ys) + 170;
    for (const s of systems) {
      const sys = el('div', { class: 'cv-sys', style: { left: s.x + 'px', top: s.y + 'px' } });
      for (const rr of [62, 84, 106]) sys.appendChild(el('div', { class: 'orbitring', style: { width: rr * 2 + 'px', height: rr * 2 + 'px' } }));
      sys.append(el('div', { class: 'star ' + s.star }), el('div', { class: 'lbl', text: s.name }));
      world.appendChild(sys);
    }
    const card = el('div', { class: 'win cv-card', style: { display: 'none' } });
    root.appendChild(card);
    const nodes = new Map();
    for (const p of planets) {
      const n = el('div', { class: 'cv-pl' + (p.mine ? ' mine' : '') + (p.invasion ? ' invaded' : '') + (!p.explored && p.type ? ' detected' : ''), style: { left: p.x + 'px', top: p.y + 'px' }, title: p.explored ? p.name : p.type ? `Unexplored ${ST.PTYPES[p.type].name} planet` : 'Unexplored planet' },
        planetArt(!p.explored && p.type ? { ...p, explored: true } : p, Math.round(32 * p.size), { face: p.explored }),
        p.invasion ? el('div', { class: 'alien' }, alienSVG(p.invasion.faction, 26)) : null,
        p.owner ? el('span', { class: 'tag', text: (p.flag && ST.COSMETICS['flag:' + p.flag] ? ST.COSMETICS['flag:' + p.flag].icon + ' ' : '') + (p.mine ? `🏡 ${p.name}` : p.owner) }) : null);
      n.onpointerdown = e => e.stopPropagation();
      n.onclick = e => { e.stopPropagation(); select(p); };
      nodes.set(p.id, n);
      world.appendChild(n);
    }
    function select(p) {
      mapSel = p.id;
      nodes.forEach((n, id) => n.classList.toggle('sel', id === p.id));
      card.style.display = '';
      card.innerHTML = '';
      const close = el('button', { class: 'xbtn', text: '✕', onclick: () => { card.style.display = 'none'; mapSel = null; nodes.forEach(n => n.classList.remove('sel')); } });
      card.appendChild(el('div', { class: 'titlebar' }, el('span', { class: 'orb' }), el('span', { class: 'grow', text: p.explored ? p.name : 'Unexplored planet' }), close));
      const body = el('div', { class: 'body' });
      const sysName = systems[p.sys] ? systems[p.sys].name : '';
      if (!p.explored) {
        body.append(el('div', { class: 'pt' }, planetArt(p, 70), el('div', {}, el('div', { class: 'nm', text: '???' }), el('div', { style: { fontSize: '12px', color: '#3d6584' }, text: sysName }))),
          el('p', { style: { fontSize: '12px', color: '#3d6584' }, text: p.type ? `Your sensors say it’s a ${ST.PTYPES[p.type].name} planet. Nobody has explored it yet.` : 'Nobody has explored this planet yet. What could be down there?' }),
          missionPicker(p, 'explore'));
      } else {
        const T = ST.PTYPES[p.type];
        body.append(el('div', { class: 'pt' }, planetArt(p, 70), el('div', {}, el('div', { class: 'nm', text: p.name }), typeBadge(p.type), el('div', { style: { fontSize: '12px', color: '#3d6584', marginTop: '3px' }, text: sysName }))),
          el('div', { style: { fontSize: '12px', marginBottom: '8px' }, text: T.desc }),
          el('div', { class: 'kv' },
            el('b', { text: 'Bonus' }), el('span', { text: T.bonus }),
            el('b', { text: 'Habitability' }), el('span', { text: p.owner ? `${p.hab} (${ST.CFG.tiers[p.tier].emoji} ${ST.CFG.tiers[p.tier].name})` : `starts at ${p.habBase}` }),
            el('b', { text: 'Deposits' }), el('span', {}, p.deposits.map(d => el('div', { text: `${R(d.res).icon} ${R(d.res).name} · ${ST.RICH[d.rich]}` }))),
            p.owner ? [el('b', { text: 'Colony' }), el('span', { text: `${p.mine ? 'Yours' : p.owner + '’s'} · ${p.pop} colonists · development ${p.dev}` })] : [el('b', { text: 'Colony' }), el('span', { text: 'Nobody lives here yet' })],
            p.discoveredBy ? [el('b', { text: 'Settled by' }), el('span', { text: p.discoveredBy })] : null));
        if (p.invasion) { const inv = (me.invasions || []).find(i => i.id === p.invasion.id); if (inv) body.appendChild(invasionBanner(inv, p.mine, true)); }
        if (p.mine) body.appendChild(el('button', { class: 'btn green small', text: '🏡 Open colony', onclick: () => openColony(p.id) }));
        else if (p.owner) body.appendChild(el('button', { class: 'btn small', text: `👋 Visit ${p.owner}’s colony`, onclick: () => openColony(p.id) }));
        if (p.invasion) body.appendChild(missionPicker(p, 'defend'));
        else if (p.mine) body.appendChild(missionPicker(p, 'station'));
        else if (!p.owner) body.appendChild(missionPicker(p, 'colonize'));
        if (p.owner && !p.mine) body.appendChild(missionPicker(p, 'tour'));
        if (!p.mine && !p.invasion && (p.explored || p.owner)) body.appendChild(missionPicker(p, 'guard'));
      }
      card.appendChild(body);
    }
    function missionPicker(p, kind) {
      const box = el('div', { class: 'cv-pick' });
      const ships = me.ships.filter(s => !s.mission && s.hp > 0 && s.at !== p.id && (kind === 'explore' ? ST.SHIPS[s.cls].explore : kind === 'colonize' ? ST.SHIPS[s.cls].colonize : kind === 'defend' ? ST.SHIPS[s.cls].combat : kind === 'tour' ? ST.SHIPS[s.cls].tour : kind === 'guard' ? ST.SHIPS[s.cls].combat : true));
      const head = { explore: '🔭 Send an explorer', colonize: `🏳️ Settle here (${me.colonies.length}/${me.maxColonies} colonies)`, defend: '🛡️ Send ships to help defend', station: '⚓ Station a ship here', guard: p.owner ? `🛡️ Park fighting ships here to guard ${p.owner}` : '🛡️ Move fighting ships here', tour: `🛳️ Send tourists (up to ${ST.CFG.tour.seats}) · fares 🪙 ${ST.CFG.tour.farePer} each` }[kind];
      box.appendChild(el('b', { style: { fontSize: '12px', marginTop: '6px' }, text: head }));
      if (!me.home) { box.appendChild(el('span', { style: { fontSize: '12px' }, text: 'Found your colony first.' })); return box; }
      if (!ships.length) {
        box.appendChild(el('span', { style: { fontSize: '12px', color: '#3d6584' }, text: {
          explore: 'No Explorer ready. Build one in the 🛸 Hangar (your colony needs a Spaceport).',
          colonize: 'You need a Colony Pod. Research Improved Scanners, then build one in the 🛸 Hangar.',
          defend: 'No fighting ships ready. Defenders, Interceptors and Star Cruisers can help.',
          station: 'No ships elsewhere to move here.',
          guard: 'No fighting ships free. Defenders, Interceptors and Star Cruisers can fly to any world you know.',
          tour: 'No Tourist Liner ready. Build one in the 🛸 Hangar (your colony needs a Spaceport).' }[kind] }));
        return box;
      }
      const inv = kind === 'defend' ? (me.invasions || []).find(i => i.planet === p.id) : null;
      const picks = [];
      for (const s of ships) {
        const from = mapPlanets.get(s.at), d = distP(from, p);
        const spd = s.stats.spd * (kind === 'explore' ? 1 + ((me.mods || {}).exploreSpeed || 0) : 1);
        const eta = travelMs(d, spd);
        const late = inv && now() + eta > inv.hitAt;
        const far = kind === 'explore' && !(me.mods || {}).deepSpace && d > ST.CFG.exploreRange;
        const cb = el('input', { type: kind === 'defend' ? 'checkbox' : 'radio', name: 'pick', value: s.id, disabled: late || far });
        if (!late && !far && !picks.some(x => !x.disabled && x.checked)) cb.checked = true;
        picks.push(cb);
        box.appendChild(el('label', { style: late || far ? { opacity: .55 } : {} }, cb, shipSVG(s.cls, s.paint, 30), `${s.name} · ${fmtDur(eta)}${late ? ' (too slow!)' : far ? ' (too far)' : ''}`));
      }
      const label = { explore: '🔭 Explore!', colonize: '🏳️ Send Colony Pod', defend: '🛡️ Send help', station: '⚓ Move here', guard: '🛡️ Fly here', tour: '🛳️ Bon voyage!' }[kind];
      box.appendChild(el('button', { class: 'btn small green', text: label, onclick: () => {
        const chosen = picks.filter(x => x.checked && !x.disabled).map(x => x.value);
        if (!chosen.length) return toast('Pick a ship first.');
        if (kind === 'defend') shipAct('defend', { invasion: inv.id, ships: chosen });
        else shipAct('send', { ship: chosen[0], mission: kind === 'guard' ? 'station' : kind, planet: p.id });
      } }));
      return box;
    }
    const fit = () => {
      const VW = view.clientWidth || innerWidth, VH = view.clientHeight || innerHeight, T0 = framed() ? 10 : 90;
      const k = Math.min(VW / (bx1 - bx0), (VH - T0) / (by1 - by0));
      return { k, x: (VW - (bx1 - bx0) * k) / 2 - bx0 * k, y: T0 + (VH - T0 - (by1 - by0) * k) / 2 - by0 * k };
    };
    let cam = mapCam || fit();
    const apply = () => { world.style.transform = `translate(${cam.x}px, ${cam.y}px) scale(${cam.k})`; mapCam = cam; };
    const zoomAt = (f, cx, cy) => { const k = Math.max(.25, Math.min(3, cam.k * f)); cam = { k, x: cx - (cx - cam.x) * (k / cam.k), y: cy - (cy - cam.y) * (k / cam.k) }; apply(); };
    view.addEventListener('wheel', e => { e.preventDefault(); const vr = view.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - vr.left, e.clientY - vr.top); }, { passive: false });
    const ptrs = new Map();
    let pinch = null;
    view.onpointerdown = e => {
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      view.setPointerCapture(e.pointerId); view.classList.add('drag');
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
    };
    view.onpointermove = e => {
      const p = ptrs.get(e.pointerId); if (!p) return;
      if (ptrs.size === 2 && pinch) {
        ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        const vr = view.getBoundingClientRect(); zoomAt(d / pinch, (a.x + b.x) / 2 - vr.left, (a.y + b.y) / 2 - vr.top); pinch = d; return;
      }
      cam = { ...cam, x: cam.x + e.clientX - p.x, y: cam.y + e.clientY - p.y };
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); apply();
    };
    view.onpointerup = view.onpointercancel = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (!ptrs.size) view.classList.remove('drag'); };
    apply();
    root.appendChild(el('div', { class: 'cv-zoom' },
      el('button', { class: 'btn small silver', text: '＋', onclick: () => zoomAt(1.25, view.clientWidth / 2, view.clientHeight / 2) }),
      el('button', { class: 'btn small silver', text: '－', onclick: () => zoomAt(.8, view.clientWidth / 2, view.clientHeight / 2) }),
      el('button', { class: 'btn small silver', text: '⌂ Fit', onclick: () => { cam = fit(); apply(); } }),
      me.home ? el('button', { class: 'btn small green', text: '🏡 My colony', onclick: () => openColony(me.home) }) : el('button', { class: 'btn small green', text: '🚀 Found a colony', onclick: openFound })));
    root.appendChild(el('div', { class: 'cv-legend' },
      el('span', {}, el('span', { class: 'lg lg-mine', text: '🟢 Your colonies' }), ' · ', el('span', { class: 'lg lg-friend', text: '🏷 Friends’ colonies' }), ' · ', el('span', { class: 'lg lg-unk', text: '❔ Unexplored' })),
      el('span', { text: (n => `${n} ${n === 1 ? 'colony' : 'colonies'}, ${planets.filter(p => p.explored).length} of ${planets.length} planets explored. Drag to move, scroll to zoom.`)(planets.filter(p => p.owner).length) })));
    mapPlanets = new Map(planets.map(p => [p.id, p]));
    for (const tr of r.body.traffic || []) {
      const node = el('div', { class: 'cv-traffic' }, shipSVG(tr.cls, tr.paint, 30), el('span', { class: 'who', text: tr.mine ? tr.name : tr.owner }));
      const at = () => {
        const t = now(), lerp = (a, b, f) => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
        let q, flip = false;
        if (t < tr.arrive) q = lerp(tr.from, tr.to, Math.max(0, (t - tr.depart) / (tr.arrive - tr.depart)));
        else if (tr.back && t >= tr.leave && t < tr.back) { q = lerp(tr.to, tr.from, (t - tr.leave) / (tr.back - tr.leave)); flip = true; }
        else q = tr.to;
        const goingLeft = flip ? tr.from.x < tr.to.x : tr.to.x < tr.from.x;
        node.style.left = q.x + 'px'; node.style.top = q.y - 18 + 'px';
        node.firstChild.style.transform = goingLeft ? 'scaleX(-1)' : '';
      };
      at(); live.push(at);
      world.appendChild(node);
    }
    if (window.AeroScene) mapFx(root, world, systems, planets, r.body.traffic || [], select);
    const sel = planets.find(p => p.id === (focusId || mapSel || (framed() && me.home)));
    if (sel) select(sel);
  }

  // ---------- Stage 4: star map life (visual only; positions and times come from the server) ----------
  function ufoArt(faction) {
    const box = el('div', { class: 'ph-ufo-art' });
    if (PX()) { box.appendChild(pxImg('px-ms-' + (ST.FACTIONS && ST.FACTIONS[faction] ? faction : 'blob'), 120, 75)); return box; }
    box.innerHTML = '<svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true"><defs><linearGradient id="phMg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3e8ff"/><stop offset=".48" stop-color="#a47cf6"/><stop offset=".52" stop-color="#7a4ae8"/><stop offset="1" stop-color="#b294ff"/></linearGradient></defs>'
      + '<ellipse class="beam" cx="60" cy="68" rx="26" ry="7" fill="#b8ffef" opacity=".55"/><ellipse cx="60" cy="44" rx="56" ry="15" fill="url(#phMg)" stroke="#4b23a0" stroke-width="1.5"/><ellipse cx="46" cy="38" rx="22" ry="4" fill="#fff" opacity=".7"/>'
      + '<circle class="lt" cx="22" cy="46" r="3.4" fill="#ffd84a"/><circle class="lt l2" cx="42" cy="51" r="3.4" fill="#7fe0ff"/><circle class="lt" cx="60" cy="53" r="3.4" fill="#ff8ad8"/><circle class="lt l2" cx="78" cy="51" r="3.4" fill="#7fe0ff"/><circle class="lt" cx="98" cy="46" r="3.4" fill="#ffd84a"/></svg>';
    box.append(el('span', { class: 'pilot' }, alienSVG(faction, 30)), el('span', { class: 'dome' }));
    return box;
  }
  // the prototype's docked side column: planet card, fleet, alien activity, galaxy log
  function mapSide(root, invs) {
    const card = root.querySelector('.cv-card');
    const side = el('div', { class: 'ph-side' });
    root.appendChild(side);
    if (card) side.appendChild(card);
    const ST_NAME = { explore: 'Exploring', colonize: 'Settling', station: 'Moving', defend: 'Defending', event: 'Striking', tour: 'Touring' };
    const ships = (me.ships || []).slice(0, 6);
    side.appendChild(el('div', { class: 'ph-scard' }, el('div', { class: 'ct', text: 'Fleet' }),
      ships.length ? ships.map(s => el('div', { class: 'frow', title: shipStatus(s) }, shipSVG(s.cls, s.paint, 24), el('b', { text: s.name }),
        el('span', { class: s.mission ? 'busy' : '', text: s.mission ? (ST_NAME[s.mission.type] || 'Flying') : s.hp > 0 ? 'Docked' : 'Repairs' })))
        : el('div', { class: 'small', text: 'No ships yet. Build a Spaceport, then ships in the Hangar.' })));
    const trophies = Object.values(me.trophies || {}).reduce((a, n) => a + (n || 0), 0);
    side.appendChild(el('div', { class: 'ph-scard' }, el('div', { class: 'ct' }, 'Alien activity', trophies ? el('span', { class: 'troph', text: '★ ' + trophies + (trophies > 1 ? ' trophies' : ' trophy') }) : null),
      el('div', { class: 'small', text: invs.length ? invs.map(i => (i.name || 'Aliens') + ' → ' + i.planetName + ' in ' + fmtDur(Math.max(0, i.hitAt - now()))).join(' · ') : 'No raids right now.' })));
    side.appendChild(el('div', { class: 'ph-scard grow' }, el('div', { class: 'ct', text: 'Galaxy log' }),
      el('div', { class: 'small ph-glog' }, (me.log || []).slice(0, 12).map(l => el('div', { text: l.icon + ' ' + l.text })))));
  }
  function mapFx(root, world, systems, planets, traffic, select) {
    const AS = window.AeroScene, byId = new Map(planets.map(p => [p.id, p]));
    // flowing lanes: each system to its two nearest neighbours, plus the routes of ships in flight
    const xs = systems.map(s => s.x), ys = systems.map(s => s.y);
    const x0 = Math.min(...xs) - 400, y0 = Math.min(...ys) - 400;
    const svg = sv('svg', { class: 'ph-lanes', width: Math.max(...xs) - x0 + 400, height: Math.max(...ys) - y0 + 400, style: `left:${x0}px;top:${y0}px` });
    const seen = new Set();
    systems.forEach((s, i) => systems.map((q, j) => [j, Math.hypot(q.x - s.x, q.y - s.y)]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, 2).forEach(([j]) => {
      const k = Math.min(i, j) + '-' + Math.max(i, j); if (seen.has(k)) return; seen.add(k);
      svg.appendChild(sv('line', { class: 'lane', x1: s.x - x0, y1: s.y - y0, x2: systems[j].x - x0, y2: systems[j].y - y0 }));
    }));
    for (const tr of traffic) svg.appendChild(sv('line', { class: 'route' + (tr.mine ? ' mine' : ''), x1: tr.from.x - x0, y1: tr.from.y - y0, x2: tr.to.x - x0, y2: tr.to.y - y0 }));
    world.insertBefore(svg, world.firstChild);
    // planets float gently, each on its own beat
    world.querySelectorAll('.cv-pl').forEach(n => { n.style.animationDelay = -Math.random() * 6 + 's'; });
    // docked ships circle your colonies
    for (const p of planets.filter(q => q.mine)) {
      const docked = (me.ships || []).filter(s => s.at === p.id && !s.mission && s.hp > 0).slice(0, 3);
      if (!docked.length) continue;
      const r = Math.round(16 * p.size) + 20, orb = el('div', { class: 'ph-orbit', style: { left: p.x + 'px', top: p.y + 'px' } });
      docked.forEach((s, i) => orb.appendChild(el('div', { class: 'ph-arm', style: { animationDelay: -(i * 12 / docked.length) + 's' } }, el('span', { style: { left: r + 'px' } }, shipSVG(s.cls, s.paint, 24)))));
      world.appendChild(orb);
    }
    // launch puffs and arrival pops for flights (explore, colonize, defend, station)
    const later = (ms, fn) => { if (ms >= 0 && ms < 15 * 60000) setTimeout(() => { if (world.isConnected) fn(); }, ms); };
    const burst = (q, n = 4) => { for (let k = 0; k < n; k++) AS.pop(world, q.x + (Math.random() - .5) * 40, q.y + (Math.random() - .5) * 40, k * 140); };
    for (const tr of traffic) {
      const t = now();
      if (t - tr.depart < 4000) burst(tr.from, 3);
      later(tr.arrive - t, () => burst(tr.to, tr.mine ? 6 : 3));
      if (tr.back) later(tr.back - t, () => burst(tr.from, 3));
    }
    // motherships drift toward the planet they want; defenders zap them as they get close
    const invs = (me.invasions || []).filter(i => byId.has(i.planet));
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    for (const inv of invs) {
      const P = byId.get(inv.planet), guards = inv.defense && inv.defense.ships > 0;
      const cd = el('span', { class: 'cd' });
      const u = el('div', { class: 'ph-ufo', title: `${inv.name || 'Aliens'} heading for ${P.name || 'a planet'}` }, ufoArt(inv.faction), cd,
        guards ? el('div', { class: 'ph-guards' }, el('span', {}, shipSVG('defender', 'aqua', 26)), el('span', {}, shipSVG('interceptor', 'aqua', 24))) : null);
      world.appendChild(u);
      // come in from the open side of the map, toward its middle
      const sx = P.x < cx ? 1 : -1, sy = P.y < cy ? 1 : -1;
      const A0 = { x: P.x + 320 * sx, y: P.y + 260 * sy }, A1 = { x: P.x + 46 * sx, y: P.y + (sy > 0 ? 64 : -64) };
      let pops = 0;
      const upd = () => {
        if (!u.isConnected) return;
        const t = now(), f = Math.max(0, Math.min(1, (t - inv.spawn) / Math.max(1, inv.hitAt - inv.spawn)));
        const x = A0.x + (A1.x - A0.x) * f, y = A0.y + (A1.y - A0.y) * f;
        u.style.left = x + 'px'; u.style.top = y + 'px';
        cd.textContent = inv.hitAt > t ? fmtDur(inv.hitAt - t) : 'battle!';
        if (guards && f > .7 && t < inv.hitAt + 8000) for (let k = 0; k < 2; k++) AS.zap(world, { x: x + (k ? -38 : 38), y: y + 30 }, { x: x + (Math.random() - .5) * 50, y: y + (Math.random() - .5) * 14 });
        if (t >= inv.hitAt && pops++ < 8) { u.classList.add('hit'); burst({ x: P.x, y: P.y }, 3); }
      };
      upd(); live.push(upd);
      requestAnimationFrame(() => u.classList.add('go')); // movement eases between the 1-second ticks
    }
    if (framed()) mapSide(root, invs);
    // an alert pill for the most urgent invasion (yours first)
    const key = S.me && S.me.name.toLowerCase();
    const top = invs.slice().sort((a, b) => (b.ownerKey === key) - (a.ownerKey === key) || a.hitAt - b.hitAt)[0];
    if (top) {
      const P = byId.get(top.planet), cd = el('b');
      const tick = () => { cd.textContent = top.hitAt > now() ? fmtDur(top.hitAt - now()) : 'now!'; };
      tick(); live.push(tick);
      root.appendChild(el('div', { class: 'ph-alert', role: 'status' }, el('span', { class: 'ufo-mini' }),
        el('span', {}, `The ${top.name || 'aliens'} are heading for ${top.ownerKey === key ? 'your colony ' : ''}${P.name || top.planetName}! `, cd),
        el('button', { class: 'defbtn', text: '🛡️ Defend', onclick: () => select(P) })));
    }
  }

  // ---------- colony ----------
  async function openColony(id) {
    if (!(await ensure())) return;
    id = id || me.home;
    if (!id) return openFound();
    const r = await api('civ.colony', { planet: id });
    if (!r.ok) return;
    setMe(r.body.me);
    if (!colony || colony.planet.id !== id) colTab = 'overview';
    colony = r.body.colony;
    drawColony();
  }
  async function act(type, data = {}, { sound = true } = {}) {
    const at = document.activeElement, rect = at && at.tagName === 'BUTTON' ? at.getBoundingClientRect() : null;
    const r = await api('civ.' + type, { planet: colony.planet.id, ...data });
    if (!r.ok) return null;
    if (rect && window.AeroScene && (type === 'build' || type === 'upgrade' || type === 'farmup')) AeroScene.float(type === 'build' ? '🏗️ Building!' : '⬆ Upgrading!', { x: rect.left + rect.width / 2, y: rect.top }, '#0b6fae');
    setMe(r.body.me);
    if (r.body.colony) colony = r.body.colony;
    if (sound) ding([660, 880]);
    drawColony();
    return r.body;
  }
  // the page's guess of a stockpile since the last read (the server decides what you really get)
  const bufNow = k => {
    const d = colony.derived, hrs = (now() - colony.t) / 3600000 * ST.CFG.speed;
    return Math.min(d.caps[k], (colony.buf[k] || 0) + (d.rates[k] || 0) * Math.max(0, hrs));
  };

  function drawColony() {
    const c = colony, P = c.planet;
    const keepScroll = document.querySelector('.cv-side .body')?.scrollTop || 0;
    const root = frame('colony', c.own ? `🏡 ${P.name}` : `👋 ${c.owner}’s colony`);
    if (c.own) resBar(root);
    const wrap = el('div', { class: 'cv-colony' });
    root.insertBefore(wrap, root.querySelector('.gx-bar'));
    wrap.classList.toggle('nopane', sideHidden);
    wrap.append(scene(c), sideHidden ? reopen(c) : side(c));
    const b = document.querySelector('.cv-side .body'); if (b) b.scrollTop = keepScroll;
  }

  const GROUND = {
    lush: 'radial-gradient(circle at 50% 2%, #b5f08f, #61c235 8%, #3e9f2a 20%, #2f7d14 40%)',
    crystal: 'radial-gradient(circle at 50% 2%, #f4e6ff, #c39bff 8%, #9b6bff 22%, #6d48d6 40%)',
    ocean: 'radial-gradient(circle at 50% 2%, #fff1c4, #f5d78e 6%, #5fd0ff 7.5%, #1f8fe0 20%, #0b4f9e 40%)',
    desert: 'radial-gradient(circle at 50% 2%, #fff1c4, #f5c76e 8%, #e39a2d 22%, #b86a15 40%)',
    frozen: 'radial-gradient(circle at 50% 2%, #ffffff, #e6f7ff 10%, #a8dcf5 24%, #6db8e6 40%)',
    volcanic: 'radial-gradient(circle at 50% 2%, #ffc2a8, #e2583c 8%, #a8341f 22%, #6b1d12 40%)',
    mystery: 'radial-gradient(circle at 50% 2%, #d8fff0, #7ef0c8 8%, #9b6bff 24%, #4f2fa0 40%)',
  };
  function scene(c) {
    const d = c.derived, P = c.planet;
    const sc = el('div', { class: 'cv-scene ' + (c.theme || 'day') });
    if (PX()) sc.classList.add('pxsc');
    else if (c.theme === 'starry' || c.theme === 'aurora') for (let i = 0; i < 40; i++) sc.appendChild(el('div', { class: 'gstar', style: { left: Math.random() * 100 + '%', top: Math.random() * 50 + '%', width: '2px', height: '2px', animationDuration: 2 + Math.random() * 3 + 's' } }));
    else [[10, 14, 160], [60, 8, 220], [35, 24, 120]].forEach(([x, y, w], i) => sc.appendChild(el('div', { class: 'cloud2', style: { top: y + '%', width: w + 'px', height: w / 3.5 + 'px', animationDuration: 70 + i * 25 + 's', animationDelay: -(x * 1.2) + 's' } })));
    const ground = el('div', { class: 'cv-ground', style: { background: GROUND[P.type] || GROUND.lush, filter: P.hue ? `hue-rotate(${P.hue}deg)` : '' } });
    const fx = window.AeroScene ? colonyFx(sc, ground, c) : null;
    sc.appendChild(ground);
    const placed = []; // [node, f (0-1 across), drop (px below the ground line)]
    const spots = { blds: [], cols: [] }; // for a visiting president: what's where
    const list = c.buildings, n = list.length;
    list.forEach((b, i) => {
      const def = ST.BUILD[b.kind];
      const f = n === 1 ? .5 : .07 + .86 * (i / (n - 1));
      const row = i % 2; // two rows so many buildings still fit
      const size = def.decor ? 38 : 40 + Math.min(4, b.level) * 4;
      const bub = el('div', { class: 'bub', style: { width: size + 'px', height: size + 'px', fontSize: size * .55 + 'px' } });
      if (b.kind === 'statue' && b.level && c.own) { const pet = petSVG({ ...S.me.eco.pet, hat: '' }, size * .8); pet.style.filter = 'grayscale(1) brightness(1.25) contrast(.9)'; bub.appendChild(pet); }
      else if (PX()) { const z = Math.round(size * 1.45); bub.classList.add('pxb'); Object.assign(bub.style, { width: z + 'px', height: z + 'px' }); bub.appendChild(pxImg('px-b-' + (b.level ? b.kind : 'build'), z)); }
      else bub.append(b.level ? def.icon : '🏗️');
      if (b.level && !def.decor) bub.appendChild(el('span', { class: 'lv', text: b.level }));
      if (b.done) {
        const ring = el('div', { class: 'ring' });
        bub.appendChild(ring);
        const upd = () => { const p = Math.min(1, (now() - b.started) / (b.done - b.started)); ring.style.background = `conic-gradient(#61c235 ${p * 360}deg, rgba(255,255,255,.35) 0)`; };
        upd(); live.push(upd);
      }
      const node = el('div', { class: 'cv-bld' + (b.done ? ' building' : ''), style: { zIndex: 2 + row }, title: `${def.name}${b.level ? (def.decor ? '' : ' · level ' + b.level) : ' · being built'}` },
        bub, el('span', { class: 'nm', text: def.name.replace(/^(Habitat|Farming|Mining|Energy|Resource|Research|Recreation|Climate|Environment|Water|Oxygen) /, '') }));
      if (c.own) node.onclick = () => { colTab = b.kind === 'farm' ? 'farm' : b.kind === 'mine' ? 'mine' : 'build'; drawColony(); setTimeout(() => document.querySelector(`[data-b="${b.id}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50); };
      sc.appendChild(node);
      placed.push([node, f, 10 + row * 46]);
      spots.blds.push({ f, b, def });
    });
    if (c.plots.length) {
      const crops = el('div', { class: 'cv-crops' });
      c.plots.slice(0, 10).forEach(p => {
        const s = PX() ? el('span', { class: 'pxcrop' }, pxImg('px-c-' + (p.crop || 'plot'), 24)) : el('span', { style: { fontSize: '20px' }, text: p.crop ? ST.CROPS[p.crop].icon : '🟫' });
        if (p.crop) { const upd = () => { const g = Math.min(1, (now() - p.planted) / (p.ready - p.planted)); s.style.transform = `scale(${.35 + .65 * g})`; }; upd(); live.push(upd); }
        else s.style.opacity = .5;
        crops.appendChild(s);
      });
      sc.appendChild(crops);
      placed.push([crops, .5, 150]);
    }
    const shown = Math.min(14, Math.floor(c.pop));
    for (let i = 0; i < shown; i++) { const n = el('div', { class: 'cv-colonist', style: { animationDuration: 2.5 + Math.random() * 3 + 's', animationDelay: -Math.random() * 3 + 's' } }, colonistSVG(Math.floor(Math.random() * 360)), c.hat && ST.COSMETICS['hat:' + c.hat] ? (PX() ? pxImg('px-hat-' + c.hat, 18, 11, 'hat pxhat') : el('span', { class: 'hat', text: ST.COSMETICS['hat:' + c.hat].icon })) : null); sc.appendChild(n); const cf = .1 + Math.random() * .8; placed.push([n, cf, 70 + Math.random() * 60]); spots.cols.push({ f: cf, n }); }
    if (c.own && S.me.eco) { const pet = el('div', { class: 'cv-pet' }, petSVG(S.me.eco.pet, 54)); sc.appendChild(pet); placed.push([pet, .5, 135]); }
    if (c.ownerPres && window.AeroPres && !c.own) { // your own president walks (visitLayer); a friend's stands here unless they're out walking
      const pr = el('div', { class: 'cv-pres-in', title: c.own ? 'Your president. Click to change the outfit.' : `President ${c.owner}` }, el('span', { class: 'who', text: c.own ? '🎩 You' : '🎩 ' + c.owner }), AeroPres.node(c.ownerPres, 2, 'wave'));
      if (c.own) pr.onclick = () => openPres();
      sc.appendChild(pr); placed.push([pr, .42, 128]); spots.pres = { f: .42, n: pr };
    }
    for (const g of c.tourists || []) for (let i = 0; i < Math.min(g.n, 6); i++) { const n = el('div', { class: 'cv-colonist cv-tourist', title: `Tourist from ${g.owner}’s colony`, style: { animationDuration: 2 + Math.random() * 2 + 's', animationDelay: -Math.random() * 3 + 's' } }, colonistSVG(Math.floor(Math.random() * 360)), el('span', { class: 'cam', text: '📸' }), i ? null : el('span', { class: 'who', text: `🧳 ${g.owner}’s tourists` })); sc.appendChild(n); const cf = .12 + Math.random() * .5; placed.push([n, cf, 75 + Math.random() * 50]); spots.cols.push({ f: cf, n }); }
    if (c.flag && ST.COSMETICS['flag:' + c.flag]) { const fl = el('div', { class: 'cv-flag' }, el('div', { class: 'pole' }), (PX() ? el('div', { class: 'cloth pxcloth' }, pxImg('px-fl-' + c.flag, 32)) : el('div', { class: 'cloth', text: ST.COSMETICS['flag:' + c.flag].icon }))); sc.appendChild(fl); placed.push([fl, .36, 118]); }
    const tier = ST.CFG.tiers[d.tier];
    // the ground is a huge circle centred under the open part of the screen (left of the panel)
    sc.relayout = () => {
      const W = sc.clientWidth, Hs = sc.clientHeight;
      if (!W) return;
      const area = innerWidth > 860 && !framed() && !sideHidden ? Math.max(320, W - 454) : W, cx = area / 2, R = area * .95, top = Hs * (innerWidth > 860 ? .56 : .66);
      Object.assign(ground.style, { left: cx - R + 'px', top: top + 'px', width: R * 2 + 'px', height: R * 2 + 'px' });
      const lineAt = x => top + R - Math.sqrt(Math.max(0, R * R - (x - cx) ** 2));
      const k = Math.min(1, Hs / 700);
      for (const [node, f, drop] of placed) { const x = f * area; node.style.left = x + 'px'; node.style.top = lineAt(x) + drop * k + 'px'; }
      if (fx) fx(area, top, lineAt);
      sc.geo = { area, top, lineAt, k };
      if (sc.onGeo) sc.onGeo();
    };
    requestAnimationFrame(sc.relayout);
    sc.appendChild(el('div', { class: 'title' }, el('div', { class: 'nm', text: P.name }), el('div', {}, typeBadge(P.type), ` ${tier.emoji} ${tier.name} colony · ${Math.floor(c.pop)} colonists`)));
    if (me && me.pres && window.AeroPres) visitLayer(sc, c, spots); // you walk on your own colonies and on friends'
    if (window.AeroPres) guestLayer(sc, c, spots);
    return sc;
  }

  // ---------- Stage C: walk a friend's colony as your president ----------
  // Click the ground (or use the arrow keys) to walk. Stop by a building to read its sign, walk up to colonists and they wave back,
  // walk up to the owner's president to shake hands (a small Money tip once a day: civ.greet). The owner sees you live (civ.walk)
  // and gets the Breaking News TV.
  let walkAt = null;   // { planet, f, d } so a redraw keeps the president where they were
  let visitData = null; // { planet, day, v } the server's visit for this colony today
  const dayNow = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const bldSign = b => `${b.def.icon} ${b.def.name}${b.b.level ? (b.def.decor ? '' : ' · level ' + b.b.level) : ' · being built'}`;
  const nearBld = (spots, f) => { let best = null, bd = .045; for (const s of spots.blds) { const dd = Math.abs(s.f - f); if (dd < bd) { bd = dd; best = s; } } return best; };
  function visitLayer(sc, c, spots) {
    const P = c.planet, myName = (S.me && S.me.name) || 'You';
    if (!walkAt || walkAt.planet !== P.id) walkAt = c.own ? { planet: P.id, f: .42, d: 128 } : { planet: P.id, f: .12, d: 110 };
    const W = walkAt;
    let tf = W.f, td = W.d, dir = 1, mode = '', keys = {}, waveUntil = 0, lastStop = null, greeting = false;
    const body = el('div', { class: 'body' });
    const label = el('div', { class: 'cv-walk-say' });
    const walker = el('div', { class: 'cv-walker', title: c.own ? 'Your president. Click the ground or use the arrow keys to walk. Click your president to change the outfit.' : 'Your president. Click the ground or use the arrow keys to walk.' }, el('span', { class: 'who', text: c.own ? '🎩 You' : '🎩 ' + myName }), body, label);
    if (c.own) walker.onclick = e => { e.stopPropagation(); openPres(); };
    const setMode = m => { if (m === mode) return; mode = m; body.replaceChildren(AeroPres.node(me.pres, 2, m)); };
    setMode('stand');
    sc.appendChild(walker);
    sc.classList.add('cv-visiting');
    sc.mine = { n: walker, f: () => W.f };
    const say = t => { label.textContent = t; label.classList.add('on'); };
    // tell the server we're here (tips the owner once a day); cached per colony per day so redraws don't ask again
    if (!c.own && !(visitData && visitData.planet === P.id && visitData.day === dayNow()))
      api('civ.visit', { planet: P.id }).then(r => { if (!r.ok) return; setMe(r.body.me); visitData = { planet: P.id, day: dayNow(), v: r.body.visit }; });
    async function greet(t) {
      if (c.own || greeting || !visitData || visitData.v.greeted) return;
      greeting = true;
      const r = await api('civ.greet', { planet: P.id }, { quiet: true });
      greeting = false;
      if (!r.ok) return;
      setMe(r.body.me); visitData.v = r.body.visit;
      const got = r.body.got || {}, txt = Object.entries(got).map(([k, n]) => `+${n} ${R(k).icon}`).join(' ');
      if (window.AeroScene) { const b = walker.getBoundingClientRect(); AeroScene.float('🤝 ' + (txt || 'Nice to meet you!'), { x: b.left + b.width / 2, y: b.top }, '#1f8a3a'); }
      ding([660, 990]);
    }
    // walking
    sc.addEventListener('click', e => {
      if (e.target.closest('.title, button, .cv-pbar, .cv-guest, .cv-walker')) return;
      const g = sc.geo; if (!g) return;
      const r = sc.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      tf = Math.max(.03, Math.min(fMax(), x / g.area));
      td = Math.max(20, Math.min(170, (y - g.lineAt(x)) / g.k + 44));
    });
    const onKey = e => {
      if (!sc.isConnected) return removeEventListener('keydown', onKey), removeEventListener('keyup', onKey);
      const t = e.target; if (t && (t.closest('input, textarea, select, [contenteditable]'))) return;
      if (!/^Arrow/.test(e.key)) return;
      keys[e.key] = e.type === 'keydown'; e.preventDefault();
    };
    addEventListener('keydown', onKey); addEventListener('keyup', onKey);
    // the walkable part: left of the colony panel when it's open
    const fMax = () => { const g = sc.geo, side = document.querySelector('.cv-colony .cv-side'); if (!g || !side || !side.offsetWidth) return .97; const x = side.getBoundingClientRect().left - sc.getBoundingClientRect().left - 40; return Math.max(.3, Math.min(.97, x / g.area)); };
    let last = performance.now(), sentAt = 0, sent = '';
    const tell = (t, force) => { // share where we are: while moving a few times a second, when standing every 10 s
      const k = `${W.f.toFixed(3)}|${Math.round(W.d)}|${mode === 'wave' ? 1 : 0}`;
      if (!force && (k === sent ? t - sentAt < 10000 : t - sentAt < 400)) return;
      sent = k; sentAt = t;
      api('civ.walk', { planet: P.id, f: W.f, d: W.d, wave: mode === 'wave' }, { quiet: true }).catch(() => {});
    };
    const leave = () => { removeEventListener('keydown', onKey); removeEventListener('keyup', onKey); api('civ.walk', { planet: P.id, leave: true }, { quiet: true }).catch(() => {}); };
    const step = t => {
      if (!sc.isConnected) { if (!document.querySelector('.cv-scene .cv-walker')) leave(); else removeEventListener('keydown', onKey), removeEventListener('keyup', onKey); return; }
      const dt = Math.min(.05, (t - last) / 1000); last = t;
      const g = sc.geo;
      if (g) {
        const sp = 260 / g.area; // fraction per second
        if (keys.ArrowLeft) tf = W.f - .05; if (keys.ArrowRight) tf = W.f + .05;
        if (keys.ArrowUp) td = W.d - 20; if (keys.ArrowDown) td = W.d + 20;
        const fm = fMax(); tf = Math.max(.03, Math.min(fm, tf)); td = Math.max(20, Math.min(170, td));
        const df = tf - W.f, dd = td - W.d, moving = Math.abs(df) > .002 || Math.abs(dd) > 1;
        if (moving) {
          W.f += Math.sign(df) * Math.min(Math.abs(df), sp * dt);
          W.d += Math.sign(dd) * Math.min(Math.abs(dd), 90 * dt);
          if (Math.abs(df) > .002) dir = df > 0 ? 1 : -1;
          setMode('walk'); label.classList.remove('on');
        } else if (t < waveUntil) setMode('wave');
        else {
          setMode('stand');
          // arrived: shake hands with the owner's president, read a building's sign, wave at colonists close by
          const of = !c.own && sc.ownerF ? sc.ownerF() : null; // the owner's president: standing, or walking around too
          const atPres = of != null && Math.abs(of - W.f) * g.area < 50;
          const b = atPres ? null : nearBld(spots, W.f);
          const stop = atPres ? 'pres' : b;
          if (stop && lastStop !== stop) {
            lastStop = stop;
            if (atPres) { say(`🤝 Hello, President ${c.owner}!`); waveUntil = t + 1800; greet(t); }
            else say(bldSign(b));
          } else if (!stop) lastStop = null;
          const close = spots.cols.filter(s => Math.abs(s.f - W.f) * g.area < 60 && !s.waved);
          if (close.length) {
            waveUntil = t + 1400;
            for (const s of close) { s.waved = true; const hi = el('span', { class: 'cv-hi', text: '👋' }); s.n.appendChild(hi); setTimeout(() => { hi.remove(); s.waved = false; }, 4000); }
          }
        }
        const x = W.f * g.area;
        walker.style.left = x + 'px'; walker.style.top = g.lineAt(x) + W.d * g.k + 'px'; walker.style.zIndex = 2 + Math.round(W.d / 30);
        body.style.transform = dir < 0 ? 'scaleX(-1)' : '';
        tell(t);
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // other players' presidents walking around this colony (the owner sees visitors; visitors see each other). Fed by civ 'walkers' events.
  // The owner also gets the Breaking News TV, which follows what each visitor walks up to.
  let guestFeed = null; // (planetId, list) -> updates the open scene
  let pactFeed = null;  // (event) -> a president said / flirted / slapped
  function guestLayer(sc, c, spots) {
    const P = c.planet, guests = new Map(); // id -> { n, body, name, f, d, tf, td, mode, dir, seen, stop }
    // the news TV (owner only), shown while someone is visiting
    let tv = null, tvText = null, tvQ = [], tvT = 0, tvOff = 0;
    const news = t => {
      if (!c.own) return;
      if (!tv) {
        const anchor = { skin: P.id.length % 6, hair: 1, hairC: 0, suit: 0, suitC: 1, hat: 0, acc: 0 };
        tvText = el('div', { class: 'txt' });
        tv = el('div', { class: 'cv-tv', title: 'Galaxy News, live' }, el('div', { class: 'scr' }, el('div', { class: 'anc' }, AeroPres.node(anchor, 2, 'stand')), el('div', { class: 'live', text: '● LIVE' }), tvText), el('div', { class: 'cap', text: '📺 Galaxy News' }));
        sc.appendChild(tv);
      }
      tvQ.push(t); tvOff = 0;
    };
    const upd = list => {
      const t = performance.now(), ids = new Set();
      for (const w of list) {
        ids.add(w.id);
        let g = guests.get(w.id);
        if (!g) {
          const body = el('div', { class: 'body' });
          const n = el('div', { class: 'cv-walker cv-guest', title: w.id === c.ownerKey ? `President ${w.name}, at home` : `President ${w.name} is visiting` }, el('span', { class: 'who', text: '🎩 ' + w.name }), body);
          n.dataset.id = w.id;
          g = { n, body, name: w.name, f: w.f, d: w.d, mode: '', dir: 1, pres: w.pres, stop: null };
          guests.set(w.id, g); sc.appendChild(n);
          news(`BREAKING: President ${w.name} lands on ${P.name}!`);
        }
        Object.assign(g, { tf: w.f, td: w.d, wave: w.wave, seen: t, pres: w.pres });
      }
      for (const [id, g] of guests) if (!ids.has(id)) gone(id, g);
    };
    const gone = (id, g) => { g.n.remove(); guests.delete(id); news(`President ${g.name} has left ${P.name}. Back to you in the studio.`); };
    let ownerHere = c.ownerHere !== false;
    const showHost = () => { if (spots.pres) spots.pres.n.style.display = ownerHere && !guests.has(c.ownerKey) ? '' : 'none'; };
    sc.ownerF = () => { const g = guests.get(c.ownerKey); if (g) return g.f; return spots.pres && spots.pres.n.style.display !== 'none' ? spots.pres.f : null; };
    upd(c.walkers || []); showHost();
    guestFeed = (pid, list, here) => { if (pid === P.id && sc.isConnected) { if (here != null) ownerHere = here; upd(list); showHost(); } };
    // ----- talk, flirt, slap -----
    // who is who: 'me' = my president here (walker if visiting, my standing president if it's my colony); owner key = standing president; others = guests
    const nodeOf = id => id === 'me' ? sc.mine && sc.mine.n : id === c.ownerKey ? (guests.get(id) || {}).n || (spots.pres && spots.pres.n) : (guests.get(id) || {}).n;
    const fOf = id => id === 'me' ? sc.mine && sc.mine.f() : id === c.ownerKey ? sc.ownerF() : (guests.get(id) || {}).f;
    const nameOf = id => id === c.ownerKey ? c.owner : (guests.get(id) || {}).name || 'someone';
    let picked = null; // the president my buttons are aimed at
    const target = () => {
      const g0 = sc.geo, mf = fOf('me');
      if (!g0 || mf == null) return null;
      const cands = [...(c.own ? [] : [c.ownerKey]), ...guests.keys()];
      if (picked && cands.includes(picked)) return picked;
      let best = null, bd = c.own ? 9 : 90 / g0.area; // visitors must walk close; the owner (who can't walk) reaches anyone
      for (const id of cands) { const f = fOf(id); if (f != null && Math.abs(f - mf) < bd) { bd = Math.abs(f - mf); best = id; } }
      return best;
    };
    const bubble = (node, text, cls = '') => { if (!node) return; const b = el('div', { class: 'cv-pbub ' + cls, text }); node.appendChild(b); setTimeout(() => b.remove(), cls === 'big' ? 1600 : 4200); };
    const emote = async (kind, text) => {
      const to = target();
      if (kind !== 'say' && !to) return toast(c.own ? 'Click a visiting president first.' : 'Walk up to a president first.', { ms: 2500 });
      await api('civ.emote', { planet: P.id, kind, to, text }, { quiet: kind === 'say' ? false : true });
    };
    pactFeed = ev => {
      if (ev.planet !== P.id || !sc.isConnected) return;
      const from = nodeOf(ev.from), to = ev.to ? nodeOf(ev.to) : null, who = ev.from === 'me' ? 'You' : ev.fromName;
      if (ev.act === 'say') bubble(from, ev.text);
      else if (ev.act === 'flirt') {
        bubble(from, ['😘', '😍 Hey there…', '💕 Nice hat.', '😉 Come here often?'][Math.floor(Math.random() * 4)]);
        if (to) { for (let i = 0; i < 5; i++) setTimeout(() => bubble(to, '💗', 'heart'), i * 160); setTimeout(() => bubble(to, '☺️'), 900); }
        ding([784, 988, 1175]);
        if (ev.to === 'me') toast(`💕 ${who} is flirting with you!`, { ms: 3000 });
      } else if (ev.act === 'slap') {
        if (from) { from.classList.remove('lunge'); void from.offsetWidth; from.classList.add('lunge'); }
        if (to) { to.classList.remove('slapped'); void to.offsetWidth; to.classList.add('slapped'); bubble(to, '💥 SLAP!', 'big'); setTimeout(() => bubble(to, 'Ouch!'), 700); }
        ding([220, 160]);
        if (ev.to === 'me') toast(`🖐 ${who} slapped you!`, { ms: 3000 });
      }
      if (c.own && ev.from !== 'me') news(ev.act === 'say' ? `President ${ev.fromName} says: “${ev.text}”` : ev.act === 'flirt' ? `Scandal! President ${ev.fromName} flirts with ${ev.to === 'me' ? 'President ' + c.owner : 'President ' + nameOf(ev.to)}!` : `Diplomatic incident! President ${ev.fromName} slaps ${ev.to === 'me' ? 'President ' + c.owner : 'President ' + nameOf(ev.to)}!`);
    };
    const sayIn = el('input', { class: 'cv-psay', maxlength: 60, placeholder: 'Say something…', onkeydown: e => { if (e.key === 'Enter' && sayIn.value.trim()) { emote('say', sayIn.value.trim()); sayIn.value = ''; } e.stopPropagation(); } });
    const aim = el('span', { class: 'aim' });
    const bar = el('div', { class: 'cv-pbar' }, aim, sayIn,
      el('button', { class: 'btn tiny', title: 'Say it', text: '💬 Talk', onclick: () => { if (sayIn.value.trim()) { emote('say', sayIn.value.trim()); sayIn.value = ''; } else sayIn.focus(); } }),
      el('button', { class: 'btn tiny', title: 'Flirt with the president next to you', text: '😘 Flirt', onclick: () => emote('flirt') }),
      el('button', { class: 'btn tiny', title: 'Slap the president next to you (just for fun, nobody gets hurt)', text: '🖐 Slap', onclick: () => emote('slap') }));
    sc.appendChild(bar);
    sc.addEventListener('click', e => { const g = e.target.closest('.cv-guest'); if (g) picked = g.dataset.id || null; });
    let last = performance.now();
    const step = t => {
      if (!sc.isConnected) return;
      const dt = Math.min(.05, (t - last) / 1000); last = t;
      const g0 = sc.geo;
      if (g0) for (const [id, g] of guests) {
        if (t - g.seen > 35000) { gone(id, g); continue; }
        const sp = 260 / g0.area, df = g.tf - g.f, dd = g.td - g.d, moving = Math.abs(df) > .002 || Math.abs(dd) > 1;
        if (moving) { g.f += Math.sign(df) * Math.min(Math.abs(df), sp * dt); g.d += Math.sign(dd) * Math.min(Math.abs(dd), 90 * dt); if (Math.abs(df) > .002) g.dir = df > 0 ? 1 : -1; }
        else { // what did they walk up to? (for the news)
          const atPres = spots.pres && Math.abs(spots.pres.f - g.f) * g0.area < 50, b = atPres ? null : nearBld(spots, g.f);
          const cols = spots.cols.some(s => Math.abs(s.f - g.f) * g0.area < 60);
          const stop = atPres ? 'pres' : b || (cols ? 'cols' : null);
          if (stop && stop !== g.stop) news(atPres ? `President ${g.name} shakes hands with President ${c.owner}!` : b ? `President ${g.name} inspects ${c.owner}’s ${b.def.name}.` : `President ${g.name} greets ${c.owner}’s colonists.`);
          g.stop = stop;
        }
        const m = moving ? 'walk' : g.wave ? 'wave' : 'stand';
        if (m !== g.mode) { g.mode = m; g.body.replaceChildren(AeroPres.node(g.pres, 2, m)); }
        const x = g.f * g0.area;
        g.n.style.left = x + 'px'; g.n.style.top = g0.lineAt(x) + g.d * g0.k + 'px'; g.n.style.zIndex = 2 + Math.round(g.d / 30);
        g.body.style.transform = g.dir < 0 ? 'scaleX(-1)' : '';
      }
      { // the action bar: visitors always have it; the owner only while someone is visiting
        const show = !c.own || guests.size > 0, to = show ? target() : null;
        bar.style.display = show ? '' : 'none';
        aim.textContent = to ? `🎯 ${nameOf(to)}` : c.own ? '🎯 click a visitor' : '';
        for (const [id, g] of guests) g.n.classList.toggle('aimed', id === to);
        if (spots.pres) spots.pres.n.classList.toggle('aimed', !c.own && to === c.ownerKey);
      }
      if (tv) {
        if (t > tvT && tvQ.length) { tvText.textContent = tvQ.shift(); tvText.classList.remove('roll'); void tvText.offsetWidth; tvText.classList.add('roll'); tvT = t + 4500; }
        else if (t > tvT && !tvQ.length && !guests.size) { if (!tvOff) tvOff = t + 2000; else if (t > tvOff) { tv.remove(); tv = null; } }
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // ---------- Stage 4: colony scene life (visual only) ----------
  const BLD_PHOTO = { dome: 'a84', farm: 'a96', mine: 'a79', solar: 'a19', storage: 'a36', spaceport: 'a27', oxygen: 'a44', water: 'a58', lab: 'a108', turret: 'a76', park: 'a105', climate: 'a5', shield: 'a6', flowers: 'a99', fountain: 'a57', statue: 'a21' };
  const THEME_PHOTO = { day: ['a61', 'saturate(1.15)', '50% 0%'], sunset: ['a5', 'sepia(.45) hue-rotate(-40deg) saturate(1.9)', '50% 20%'], aurora: ['a28', 'hue-rotate(-50deg) saturate(1.4) brightness(.85)', '40% 30%'], starry: ['a28', 'brightness(.55) saturate(1.2)', '60% 20%'] };
  // surface strips for the ground (bottom of the photo: grass, water, sand)
  const GROUND_PHOTO = { lush: ['a61', 'saturate(1.25)'], ocean: ['a58', 'saturate(1.2)'], desert: ['a61', 'sepia(.8) saturate(1.8) hue-rotate(-14deg)'] };
  function colonyFx(sc, ground, c) {
    const P = c.planet, th = THEME_PHOTO[c.theme || 'day'] || THEME_PHOTO.day, gp = GROUND_PHOTO[P.type] || PLANET_PHOTO[P.type] || PLANET_PHOTO.lush;
    const IMG = AeroScene.IMG, px = PX();
    if (px) {
      sc.insertBefore(el('img', { class: 'ph-sky px-sky', src: '/art/px-sky-' + (['day', 'sunset', 'aurora', 'starry', 'candy', 'sakura', 'galaxy'].includes(c.theme) ? c.theme : 'day') + '.png', alt: '' }), sc.firstChild);
      ground.classList.add('pxg'); ground.style.background = `url(/art/px-gr-${PX_PLANETS.includes(P.type) ? P.type : 'lush'}.png) 0 0 / 192px 192px`;
    }
    // photo sky behind everything, photo surface on the big round ground (it pans slowly: the planet turns)
    let gimg = null;
    if (!px) {
      sc.insertBefore(el('img', { class: 'ph-sky', src: IMG(th[0]), alt: '', style: { filter: th[1], objectPosition: th[2] } }), sc.firstChild);
      ground.classList.add('ph');
      gimg = el('img', { class: 'cvg-ph', src: IMG(gp[0]), alt: '', style: { filter: gp[1] } });
      ground.append(gimg, el('span', { class: 'cvg-gl' }));
    }
    // a little moon on a tilted orbit, and a supply shuttle that keeps landing
    const moon = el('div', { class: 'ph-moon' + (px ? ' pxmoon' : '') }, px ? pxImg('px-moon', 40) : el('img', { src: IMG('a43'), alt: '' }));
    const shuttle = el('div', { class: 'ph-shuttle' }, shipSVG('colony', 'aqua', 36));
    sc.append(moon, shuttle);
    // aliens on their way: the mothership grows in the sky as it gets closer
    let ufo = null;
    if (c.invasion) {
      const inv = c.invasion, cd = el('span', { class: 'cd' });
      ufo = el('div', { class: 'ph-ufo go sky' }, ufoArt(inv.faction), cd);
      sc.appendChild(ufo);
      const upd = () => {
        const t = now(), f = Math.max(0, Math.min(1, (t - (inv.spawn || t)) / Math.max(1, inv.hitAt - (inv.spawn || t))));
        ufo.style.setProperty('--f', f.toFixed(3));
        cd.textContent = inv.hitAt > t ? fmtDur(inv.hitAt - t) : 'battle!';
        ufo.classList.toggle('hit', t >= inv.hitAt);
      };
      upd(); live.push(upd);
      const cdb = el('b'), tick = () => { cdb.textContent = inv.hitAt > now() ? fmtDur(inv.hitAt - now()) : 'now!'; };
      tick(); live.push(tick);
      sc.appendChild(el('div', { class: 'ph-alert top', role: 'status' }, el('span', { class: 'ufo-mini' }),
        el('span', {}, `${ST.FACTIONS[inv.faction] ? ST.FACTIONS[inv.faction].name : 'Aliens'} incoming! `, cdb),
        el('button', { class: 'defbtn', text: c.own ? '🛸 Defend' : '🛡️ Send help', onclick: () => (c.own ? openHangar() : openMap(P.id)) })));
    }
    return (area, top, lineAt) => {
      const cx = area / 2;
      if (gimg) gimg.style.height = Math.max(120, sc.clientHeight - top + 10) + 'px'; // only the strip you can see, so it shows the photo's ground
      Object.assign(moon.style, { left: area * .78 + 'px', top: top * .32 + 'px' });
      for (const [k, v] of Object.entries({ '--sx': area * .08, '--sy': top * .12, '--ex': cx + 70, '--ey': lineAt(cx + 70) - 14 })) shuttle.style.setProperty(k, v + 'px');
      if (ufo) Object.assign(ufo.style, { left: area * .64 + 'px', top: top * .66 + 'px' });
    };
  }

  function side(c) {
    const box = el('div', { class: 'win cv-side' });
    const tabs = el('div', { class: 'tabs' });
    const T = c.own ? [['overview', '🏡 Overview'], ['build', '🔨 Build'], ['farm', '🌱 Farm'], ['mine', '⛏️ Mine'], ['log', '📜 Log']] : [['overview', '🏡 Overview']];
    if (!T.some(([k]) => k === colTab)) colTab = 'overview';
    for (const [k, label] of T) tabs.appendChild(el('button', { class: 'tab' + (k === colTab ? ' on' : ''), text: label, onclick: () => { colTab = k; drawColony(); document.querySelector('.cv-side .body').scrollTop = 0; } }));
    tabs.appendChild(el('button', { class: 'tab cv-hidebtn', title: 'Hide this panel and see your whole colony. A bell shows up when something needs you.', text: '⟩ Hide', onclick: () => { setSideHidden(true); drawColony(); } }));
    const body = el('div', { class: 'body' });
    ({ overview, build, farm, mine, log })[colTab](body, c);
    box.append(tabs, body);
    return box;
  }

  // What needs the player while the panel is hidden. hot = counts on the bell; the rest are gentle hints.
  function colonyNeeds(c) {
    const out = [], t = now();
    if (c.invasion) out.push({ k: 'raid', icon: '🚨', text: `${ST.FACTIONS[c.invasion.faction] ? ST.FACTIONS[c.invasion.faction].name : 'Raiders'} incoming!`, tab: 'overview', hot: true, red: true });
    if (!c.own) return out;
    const ripe = c.plots.filter(p => p.crop && p.ready && p.ready <= t).length;
    if (ripe) out.push({ k: 'ripe', icon: '🌾', text: `${ripe} crop${ripe > 1 ? 's' : ''} ready to harvest`, tab: 'farm', hot: true });
    const done = c.buildings.filter(b => b.done && b.done <= t).length;
    if (done) out.push({ k: 'done', icon: '🏗️', text: `${done} construction${done > 1 ? 's' : ''} finished`, tab: 'build', hot: true });
    const d = c.derived, keys = Object.keys(d.rates || {}).filter(k => d.rates[k] > 0);
    const full = keys.filter(k => bufNow(k) >= d.caps[k] * .98), most = keys.filter(k => !full.includes(k) && bufNow(k) >= d.caps[k] * .6);
    if (full.length) out.push({ k: 'full', icon: '📦', text: `Storage full: ${full.map(k => ST.RES[k].icon).join(' ')} collect now`, tab: 'overview', hot: true });
    else if (most.length) out.push({ k: 'most', icon: '🧺', text: `Plenty to collect: ${most.map(k => ST.RES[k].icon).join(' ')}`, tab: 'overview' });
    const empty = c.plots.filter(p => !p.crop).length;
    if (empty) out.push({ k: 'empty', icon: '🌱', text: `${empty} empty plot${empty > 1 ? 's' : ''}`, tab: 'farm' });
    const busy = c.buildings.filter(b => b.done && b.done > t).length;
    if (busy < (d.builders || 1)) out.push({ k: 'idle', icon: '🔨', text: 'Builders are free', tab: 'build' });
    return out;
  }
  function reopen(c) {
    const box = el('div', { class: 'cv-reopen' });
    const open = tab => { setSideHidden(false); if (tab) colTab = tab; drawColony(); };
    const bell = el('span', { class: 'cnt' });
    const btn = el('button', { class: 'btn small cv-showbtn', title: 'Show the colony panel again', onclick: () => open() }, '⟨ Show panel', bell);
    const list = el('div', { class: 'cv-needs' });
    box.append(btn, list);
    let sig = null, hotN = -1;
    const upd = () => {
      const n = colonyNeeds(c), s = n.map(x => x.k + x.text).join('|');
      if (s === sig) return;
      sig = s;
      const hot = n.filter(x => x.hot).length;
      bell.textContent = hot ? '🔔 ' + hot : '';
      bell.style.display = hot ? '' : 'none';
      if (hotN >= 0 && hot > hotN) { box.classList.remove('ping'); void box.offsetWidth; box.classList.add('ping'); ding([880, 1100]); }
      hotN = hot;
      list.innerHTML = '';
      for (const x of n) list.appendChild(el('button', { class: 'cv-need' + (x.hot ? ' hot' : '') + (x.red ? ' red' : ''), title: 'Open the panel there', onclick: () => open(x.tab) }, el('span', { class: 'ic', text: x.icon }), el('span', { text: x.text })));
    };
    upd(); live.push(upd);
    return box;
  }

  const FACT = [['housing', '🏠', 'Housing'], ['food', '🌱', 'Food'], ['energy', '⚡', 'Energy'], ['env', '🌿', 'Environment'], ['tech', '🧪', 'Technology'], ['infra', '🏗️', 'Infrastructure']];
  const FACT_CAP = { housing: 20, food: 20, energy: 10, env: 32, tech: 12, infra: 20 };
  function overview(body, c) {
    const d = c.derived, tiers = ST.CFG.tiers, tier = tiers[d.tier], next = tiers[d.tier + 1];
    if (c.invasion) body.appendChild(invasionBanner(c.invasion, c.own));
    const hab = el('div', { class: 'cv-hab', title: 'Habitability, from 0 to 100. Settled at 40, Thriving at 65, Paradise at 85. Each tier adds building spots and production, and unlocks new buildings and skies.' }, el('i', { style: { width: d.habTotal + '%' } }), tiers.slice(1).map(t => el('b', { style: { left: t.min + '%' }, text: `${t.emoji} ${t.name}` })));
    const sec = el('div', { class: 'cv-sec' }, el('h4', {}, `💖 Habitability: ${d.habTotal} / 100`, el('span', { style: { fontWeight: 400, color: '#3d6584' }, text: `· ${tier.emoji} ${tier.name}` })), hab);
    if (next) {
      const unlock = Object.values(ST.BUILD).filter(b => (b.tier || 0) === d.tier + 1).map(b => b.icon + ' ' + b.name);
      const sky = Object.values(ST.THEMES).filter(t => !t.shop && t.tier === d.tier + 1).map(t => t.name + ' sky');
      sec.appendChild(el('p', { style: { fontSize: '12px', color: '#3d6584', margin: '4px 0 8px' }, text: `${next.min - d.habTotal} more to reach ${next.emoji} ${next.name}: ${next.slots} building spots, +${Math.round(next.bonus * 100)}% production${[...unlock, ...sky].length ? ', ' + [...unlock, ...sky].join(', ') : ''}.` }));
    } else sec.appendChild(el('p', { style: { fontSize: '12px', margin: '4px 0 8px' }, text: '✨ Paradise! Your colonists couldn’t be happier.' }));
    const fac = el('div', { class: 'cv-fac' });
    fac.append(el('span', { text: '🪐' }), el('span', { text: 'Planet', title: FACT_TIP.planet }), el('div', { class: 'cv-bar blue' }, el('i', { style: { width: Math.min(100, c.planet.habBase / 40 * 100) + '%' } })), el('span', { text: `+${c.planet.habBase}` }));
    for (const [k, ic, label] of FACT) {
      const v = d.hab[k];
      fac.append(el('span', { text: ic }), el('span', { text: label, title: FACT_TIP[k] }), el('div', { class: 'cv-bar' + (v < 0 ? ' neg' : '') }, el('i', { style: { width: Math.min(100, Math.abs(v) / FACT_CAP[k] * 100) + '%' } })), el('span', { text: (v >= 0 ? '+' : '') + v }));
    }
    sec.appendChild(fac);
    body.appendChild(sec);

    const pp = el('div', { class: 'cv-sec' }, el('h4', { text: '👾 Colonists & ⚡ Power' }));
    pp.append(el('div', { class: 'kv' },
      el('b', { text: 'Colonists' }), el('span', { text: `${Math.floor(c.pop)} / ${d.housing}${c.own ? ' (they move in over time; domes make room)' : ''}` }),
      el('b', { text: 'Jobs' }), el('span', { text: `${d.crew} needed · buildings at ${Math.round(d.crewEff * 100)}%` }),
      el('b', { text: 'Power' }), el('span', { text: `${d.supply} made / ${d.demand} used${d.powerEff < 1 ? ` · buildings at ${Math.round(d.powerEff * 100)}%` : ''}` }),
      el('b', { text: 'Spots' }), el('span', { text: `${d.slotsUsed} / ${d.slots} buildings` })));
    if (c.own && d.powerEff < 1) pp.appendChild(el('div', { class: 'cv-warn', text: '⚡ Not enough power! Build or upgrade an Energy Generator.' }));
    if (c.own && d.crewEff < 1) pp.appendChild(el('div', { class: 'cv-warn', text: '👾 Not enough colonists for every job. More move in over time, faster when habitability is high.' }));
    body.appendChild(pp);

    body.appendChild(defenseSec(c));
    if (!c.own) {
      body.appendChild(el('div', { class: 'cv-cheer' }, el('span', { style: { fontSize: '26px' }, text: '💖' }), el('div', { class: 'grow' }, el('b', { text: `${c.cheers} cheer${c.cheers === 1 ? '' : 's'}` }), el('div', { text: c.cheered ? `You cheered for ${c.owner}’s colonists today. Come back tomorrow!` : `Cheer for ${c.owner}’s colonists! You both get a little something, once a day.` })),
        el('button', { class: 'btn small green', disabled: c.cheered, text: c.cheered ? '💖 Cheered' : '📣 Cheer', onclick: () => act('cheer') })));
      body.appendChild(el('div', { class: 'cv-sec' }, el('h4', { text: '🏗️ Buildings' }), el('div', { style: { fontSize: '12px' }, text: c.buildings.map(b => `${ST.BUILD[b.kind].icon} ${ST.BUILD[b.kind].name}${b.level > 1 ? ' ' + b.level : ''}`).join(' · ') })));
      body.appendChild(el('p', { style: { fontSize: '12px', color: '#3d6584' }, text: `Founded ${new Date(c.founded).toLocaleDateString()}. Say hi to ${c.owner} in chat! 👋` }));
      return;
    }

    const prod = el('div', { class: 'cv-sec' }, el('h4', { text: '📦 Ready to collect' }));
    const keys = Object.keys(ST.RES).filter(k => d.rates[k] || (c.buf[k] || 0) >= 1);
    if (!keys.length) prod.appendChild(el('p', { style: { fontSize: '12px' }, text: 'Nothing is being made yet. Build mines, generators or labs.' }));
    const grid = el('div', { class: 'cv-buf' });
    for (const k of keys) {
      const num = el('b'), bar = el('i');
      const cell = el('div', { title: `${R(k).name}: holds up to ${d.caps[k]}` }, `${R(k).icon} `, num, el('span', { style: { color: '#3d6584' }, text: ` +${d.rates[k] || 0}/h` }), el('div', { class: 'cv-bar' + (k === 'energy' ? ' blue' : '') }, bar));
      const upd = () => { const v = bufNow(k); num.textContent = fmtN(v); bar.style.width = Math.min(100, v / d.caps[k] * 100) + '%'; };
      upd(); live.push(upd);
      grid.appendChild(cell);
    }
    prod.appendChild(grid);
    if (keys.some(k => bufNow(k) >= d.caps[k] - .5)) prod.appendChild(el('div', { class: 'cv-warn', text: '📦 Storage is full, so some production is going to waste. Collect, or build Resource Storage.' }));
    prod.appendChild(el('button', { class: 'btn green', text: '✨ Collect everything', onclick: async e => {
      const x = e.clientX, y = e.clientY;
      const r = await act('collect', {}, { sound: false });
      if (!r) return;
      const txt = amtList(r.got);
      if (txt) { floatText('+' + txt, x - 60, y - 20); ding([784, 988, 1319]); } else toast('Nothing to collect yet.');
      if (r.find) toast(`🔮 A curious find: ${r.find}!`, { ms: 5000 });
    } }));
    body.appendChild(prod);

    const cust = el('div', { class: 'cv-sec' }, el('h4', { text: '🎨 Colony looks' }));
    const th = el('div', { class: 'cv-themes' });
    for (const [k, t] of Object.entries(ST.THEMES)) {
      if (t.shop && !owned(t.shop)) continue;
      const locked = d.tier < t.tier;
      th.appendChild(el('div', { class: `cv-sw cv-scene ${k}${(c.theme || 'day') === k ? ' on' : ''}${locked ? ' lock' : ''}`, title: locked ? `${t.name}: unlocks at ${ST.CFG.tiers[t.tier].name}` : t.name, text: locked ? '🔒' : '', onclick: () => { if (!locked && c.theme !== k) act('theme', { theme: k }); } }));
    }
    const pickCos = (kind, label, cur) => {
      const mineK = (me.cosmetics || []).filter(x => x.startsWith(kind + ':'));
      if (!mineK.length) return null;
      return el('label', { style: { fontSize: '12px', display: 'flex', gap: '4px', alignItems: 'center' } }, label, el('select', { onchange: e => act(kind, { [kind]: e.target.value }) },
        el('option', { value: '', text: 'none' }), mineK.map(x => el('option', { value: x.split(':')[1], selected: cur === x.split(':')[1], text: `${ST.COSMETICS[x].icon} ${ST.COSMETICS[x].name}` }))));
    };
    const cosRow = el('div', { class: 'row', style: { marginTop: '8px', gap: '10px', flexWrap: 'wrap' } }, pickCos('flag', '🚩 Flag', c.flag), pickCos('hat', '🎩 Hats', c.hat),
      el('button', { class: 'btn tiny galaxy', text: '🛍️ More in the shop', onclick: () => openHub('shop') }));
    cust.append(th, cosRow, el('div', { style: { marginTop: '8px' } }, el('button', { class: 'btn tiny silver', text: '✎ Rename planet', onclick: async () => {
      const name = await A.ask({ title: 'Rename planet', label: 'New name for your planet', value: c.planet.name, ok: 'Rename' });
      if (name) act('rename', { name });
    } })));
    body.appendChild(cust);
  }

  function effectText(kind, L, P) {
    const b = ST.BUILD[kind], T = ST.PTYPES[P.type], parts = [];
    if (b.housing) parts.push(`🏠 room for ${b.housing * L}`);
    if (b.plots) parts.push(`🌱 ${b.plots * L} plots`);
    if (b.supply) parts.push(`⚡ ${Math.round(6 * L * T.energy)} power, ${Math.round(10 * L * T.energy)} Energy/h`);
    if (b.science) parts.push(`🧪 ${Math.round(b.science * L * T.science)} Science/h`);
    if (kind === 'storage') parts.push(`📦 +${300 * L} storage`);
    if (kind === 'mine') parts.push('⛏️ digs a deposit');
    const hab = Object.values(b.hab || {}).reduce((a, v) => a + v, 0) * L * (T.doubleHab === kind ? 2 : 1);
    if (hab) parts.push(`💖 +${hab} habitability`);
    if (b.power) parts.push(`uses ${b.power * L} power`);
    if (b.crew) parts.push(`${b.crew * L} jobs`);
    return parts.join(' · ');
  }
  function build(body, c) {
    const d = c.derived, P = c.planet, busy = c.buildings.filter(b => b.done).length >= d.builders;
    body.appendChild(el('p', { style: { fontSize: '12px', color: '#3d6584', marginTop: 0 }, text: `${d.slotsUsed} of ${d.slots} building spots used. Raise habitability for more spots. Your builders work on one thing at a time.` }));
    for (const b of c.buildings.filter(x => x.done)) {
      const def = ST.BUILD[b.kind], bar = el('i'), left = el('span');
      const rushCost = () => Math.max(ST.CFG.rushMin || 5, Math.ceil(Math.max(0, b.done - now()) / 60000 * ST.CFG.speed * (ST.CFG.rushPerMin || 2)));
      const rush = el('button', { class: 'btn tiny green', title: 'Pay Money to finish it right now', onclick: () => act('rush', { building: b.id }) });
      const upd = () => {
        const rc = rushCost(), can = canPay({ money: rc });
        if (rush._rc !== rc) { rush._rc = rc; rush.textContent = `⏩ Finish now · 🪙 ${rc}`; } // only touch the DOM when the cost changes
        if (rush.disabled === can) rush.disabled = !can;
        const p = Math.min(1, (now() - b.started) / (b.done - b.started)); bar.style.width = p * 100 + '%';
        left.textContent = b.done > now() ? fmtDur(b.done - now()) + ' left' : 'finishing…';
        if (b.done <= now() - 3000 && !upd.asked) { upd.asked = true; openColony(c.planet.id); } // the server finishes it on read
      };
      body.appendChild(el('div', { class: 'cv-row hl', 'data-b': b.id }, el('div', { class: 'ic', text: '🏗️' }),
        el('div', { class: 'grow' }, el('b', { text: b.level ? `${def.name} → level ${b.level + 1}` : `Building ${def.name}` }), el('div', { class: 'cv-bar', style: { margin: '4px 0' } }, bar), left),
        el('div', { class: 'acts' }, rush, el('button', { class: 'btn tiny red', text: 'Cancel', title: 'Stop and get everything back', onclick: () => act('cancel', { building: b.id }) }))));
      upd(); live.push(upd);
    }
    body.appendChild(el('div', { class: 'pane-title', style: { padding: '6px 0 4px' }, text: 'Your buildings' }));
    const yours = el('div', { class: window.AeroScene ? 'ph-bgrid' : '' });
    body.appendChild(yours);
    for (const b of c.buildings.filter(x => !x.done)) {
      const def = ST.BUILD[b.kind];
      const acts = el('div', { class: 'acts' });
      if (!def.decor && b.level < ST.CFG.maxLevel) {
        const cost = scaleCost(def.cost, b.level + 1);
        acts.append(el('button', { class: 'btn tiny green', disabled: busy || !canPay(cost), text: `⬆ Level ${b.level + 1} · ${fmtDur(buildMs(b.kind, b.level + 1))}`, onclick: () => act('upgrade', { building: b.id }) }), costEl(cost));
      } else if (!def.decor) acts.append(el('span', { style: { fontSize: '11px', color: '#2f7d14', fontWeight: 700 }, text: 'Max level ✨' }));
      acts.append(el('button', { class: 'btn tiny silver', text: 'Remove', title: `Get back ${Math.round(ST.CFG.demolishRefund * 100)}% of what it cost`, onclick: async () => {
        const yes = await A.ask({ title: 'Remove building', label: `Remove your ${def.name}? You get back ${Math.round(ST.CFG.demolishRefund * 100)}% of what it cost. Type YES to confirm.`, ok: 'Remove' });
        if (yes && /^yes$/i.test(yes.trim())) act('demolish', { building: b.id });
      } }));
      yours.appendChild(el('div', { class: 'cv-row' + (window.AeroScene ? ' ph-bcard' : ''), 'data-b': b.id }, window.AeroScene && !PX() ? el('img', { class: 'ph-bimg', src: AeroScene.IMG(BLD_PHOTO[b.kind] || 'a43'), alt: '' }) : null, PX() ? el('div', { class: 'ic' }, pxImg('px-b-' + b.kind, 40)) : el('div', { class: 'ic', text: def.icon }),
        el('div', { class: 'grow' }, el('b', { text: def.name + (def.decor ? '' : ` · Lv ${b.level}`) }), el('div', { text: effectText(b.kind, b.level, P) })), acts));
    }
    body.appendChild(el('div', { class: 'pane-title', style: { padding: '10px 0 4px' }, text: 'Build something new' }));
    const grid = el('div', { class: 'cv-grid' });
    for (const [k, def] of Object.entries(ST.BUILD)) {
      const tierLock = (def.tier || 0) > d.tier, have = def.decor && c.buildings.some(b => b.kind === k);
      let why = '';
      if (def.trophy && !(me.trophies || {})[def.trophy]) why = `🏆 Beat the ${ST.FACTIONS[def.trophy].name}`;
      else if (tierLock) why = `🔒 ${ST.CFG.tiers[def.tier].name} colony`;
      else if (have) why = 'Built ✓';
      else if (d.slotsUsed >= d.slots) why = 'No spots left';
      else if (busy) why = 'Builders busy';
      grid.appendChild(el('div', { class: 'item' + (tierLock || (def.trophy && !(me.trophies || {})[def.trophy]) ? ' locked' : ''), title: def.desc },
        PX() ? el('div', { class: 'prev' }, pxImg('px-b-' + k, 56)) : el('div', { class: 'prev', text: def.icon }), el('div', { class: 'nm', text: def.name }),
        el('div', { class: 'ds', text: def.desc }), costEl(def.cost),
        why ? el('div', { class: 'ds', style: { fontWeight: 700, minHeight: 0 }, text: why })
          : el('button', { class: 'btn tiny green', disabled: !canPay(def.cost), text: `Build · ${fmtDur(buildMs(k, 1))}`, onclick: () => act('build', { kind: k }) })));
    }
    body.appendChild(grid);
  }

  function farm(body, c) {
    const d = c.derived;
    if (!c.plots.length) {
      body.append(el('p', { text: 'You need a Farming Station to grow crops.' }), el('button', { class: 'btn small green', text: '🔨 Go to Build', onclick: () => { colTab = 'build'; drawColony(); } }));
      return;
    }
    const ready = c.plots.filter(p => p.crop && p.ready <= now()).length, empty = c.plots.filter(p => !p.crop).length;
    const seeds = Object.entries(ST.CROPS).filter(([k]) => !c.yields[k].locked);
    let chosen = localStorage.cvSeed && c.yields[localStorage.cvSeed] && !c.yields[localStorage.cvSeed].locked ? localStorage.cvSeed : seeds[0][0];
    const seedSel = el('select', { onchange: e => { chosen = e.target.value; localStorage.cvSeed = chosen; } }, seeds.map(([k, cr]) => el('option', { value: k, selected: k === chosen, text: `${cr.icon} ${cr.name} (${fmtDur(c.yields[k].ms)})` })));
    body.appendChild(el('div', { class: 'row' },
      el('button', { class: 'btn small green', disabled: !ready, text: `🧺 Harvest all (${ready})`, onclick: async e => {
        const x = e.clientX, y = e.clientY;
        const r = await act('harvest', { plot: 'all' }, { sound: false });
        if (r) { floatText('+' + amtList(r.got), x - 40, y - 20); ding([784, 988, 1175, 1568]); if (r.replanted) toast(`🔁 Replanted ${r.replanted} plot${r.replanted === 1 ? '' : 's'}.`); }
      } }),
      el('button', { class: 'btn small', disabled: !empty, text: `🌱 Plant all empty (${empty})`, onclick: () => act('plant', { plot: 'all', crop: chosen }) }), seedSel));
    const plots = el('div', { class: 'cv-plots' });
    c.plots.forEach((p, i) => {
      if (!p.crop) {
        plots.appendChild(el('div', { class: 'cv-plot empty', title: 'Plant the chosen seed here', onclick: () => act('plant', { plot: i, crop: chosen }) }, el('div', { class: 'crop', style: { opacity: .5 }, text: '🕳️' }), el('b', { text: 'Empty' }), el('span', { text: 'Click to plant' })));
        return;
      }
      const cr = ST.CROPS[p.crop], bar = el('i'), left = el('span'), icon = el('div', { class: 'crop', text: cr.icon });
      const tile = el('div', { class: 'cv-plot' }, icon, el('b', { text: cr.name }), el('div', { class: 'cv-bar' }, bar), left);
      const upd = () => {
        const g = Math.min(1, (now() - p.planted) / (p.ready - p.planted));
        bar.style.width = g * 100 + '%'; icon.style.transform = `scale(${.4 + .6 * g})`;
        const isReady = p.ready <= now();
        tile.classList.toggle('ready', isReady);
        left.textContent = isReady ? '✨ Ready!' : fmtDur(p.ready - now());
      };
      tile.onclick = async e => {
        if (p.ready > now()) return toast(`${cr.name} needs ${fmtDur(p.ready - now())} more.`);
        const x = e.clientX, y = e.clientY;
        const r = await act('harvest', { plot: i }, { sound: false });
        if (r) { floatText('+' + amtList(r.got), x - 30, y - 20); ding([784, 1175]); }
      };
      upd(); live.push(upd);
      plots.appendChild(tile);
    });
    body.appendChild(plots);
    body.appendChild(el('div', { class: 'pane-title', style: { padding: '6px 0 4px' }, text: 'Seeds' }));
    for (const [k, cr] of Object.entries(ST.CROPS)) {
      const y = c.yields[k];
      body.appendChild(el('div', { class: 'cv-row', style: y.locked ? { opacity: .6 } : {} }, el('div', { class: 'ic', text: cr.icon }),
        el('div', { class: 'grow' }, el('b', { text: cr.name }), cr.likes.includes(c.planet.type) ? el('span', { style: { color: '#2f7d14', fontWeight: 700 }, text: ' · loves this planet!' }) : null,
          el('div', { text: `⏱ ${fmtDur(y.ms)} · gives ${amtList(y.yield)}` }),
          el('div', { style: { color: '#3d6584' }, text: y.locked ? '🔒 ' + y.locked : Object.keys(cr.seed).length ? 'Seeds: ' + amtList(cr.seed) : 'Free seeds' }))));
    }
    body.appendChild(el('div', { class: 'pane-title', style: { padding: '10px 0 4px' }, text: 'Farm upgrades' }));
    for (const [k, u] of Object.entries(ST.FARM_UP)) {
      const have = c.farmUp.includes(k);
      const need = u.need.farm && d.farmLevel < u.need.farm ? `Needs farm level ${u.need.farm}` : u.need.tier && d.tier < u.need.tier ? `Needs a ${ST.CFG.tiers[u.need.tier].name} colony` : '';
      body.appendChild(el('div', { class: 'cv-row' }, el('div', { class: 'ic', text: u.icon }),
        el('div', { class: 'grow' }, el('b', { text: u.name }), el('div', { text: u.desc }), need && !have ? el('div', { style: { color: '#3d6584' }, text: '🔒 ' + need }) : null),
        el('div', { class: 'acts' }, have ? el('span', { style: { color: '#2f7d14', fontWeight: 700, fontSize: '12px' }, text: 'Installed ✓' })
          : [el('button', { class: 'btn tiny green', disabled: !!need || !canPay(u.cost), text: 'Install', onclick: () => act('farmup', { up: k }) }), costEl(u.cost)])));
    }
  }

  function mine(body, c) {
    const P = c.planet, d = c.derived;
    body.appendChild(el('div', { class: 'pane-title', style: { padding: '0 0 4px' }, text: `Deposits on ${P.name}` }));
    for (const dep of P.deposits) {
      const m = ST.MINE[dep.res];
      body.appendChild(el('div', { class: 'cv-row' }, el('div', { class: 'ic', text: R(dep.res).icon }),
        el('div', { class: 'grow' }, el('b', { text: R(dep.res).name }), ` · ${'★'.repeat(dep.rich)}${'☆'.repeat(3 - dep.rich)} ${ST.RICH[dep.rich]}`,
          el('div', { style: { color: '#3d6584' }, text: `${mineReq(dep.res) > 1 ? `Needs a level ${mineReq(dep.res)} mine · ` : ''}about ${Math.round(m.rate * dep.rich * (ST.PTYPES[P.type].mine[dep.res] || 1))}/h per mine level` }))));
    }
    const mines = c.buildings.filter(b => b.kind === 'mine');
    body.appendChild(el('div', { class: 'pane-title', style: { padding: '10px 0 4px' }, text: 'Your mines' }));
    if (!mines.length) body.append(el('p', { text: 'No Mining Facility yet.' }), el('button', { class: 'btn small green', text: '🔨 Go to Build', onclick: () => { colTab = 'build'; drawColony(); } }));
    const busy = c.buildings.filter(b => b.done).length >= d.builders;
    for (const b of mines) {
      const sel = el('select', { disabled: !b.level, onchange: e => act('mine', { building: b.id, deposit: Number(e.target.value) }) },
        P.deposits.map((dep, i) => el('option', { value: i, selected: b.dep === i, disabled: b.level < mineReq(dep.res), text: `${R(dep.res).icon} ${R(dep.res).name}${b.level < mineReq(dep.res) ? ` (needs Lv ${mineReq(dep.res)})` : ''}` })));
      const dep = b.dep != null ? P.deposits[b.dep] : null;
      const acts = el('div', { class: 'acts' });
      if (b.done) acts.appendChild(el('span', { style: { fontSize: '11px' }, text: '🏗️ building…' }));
      else if (b.level < ST.CFG.maxLevel) { const cost = scaleCost(ST.BUILD.mine.cost, b.level + 1); acts.append(el('button', { class: 'btn tiny green', disabled: busy || !canPay(cost), text: `⬆ Level ${b.level + 1}`, onclick: () => act('upgrade', { building: b.id }) }), costEl(cost)); }
      const rate = dep && b.level ? Math.round(ST.MINE[dep.res].rate * dep.rich * b.level * (ST.PTYPES[P.type].mine[dep.res] || 1) * d.powerEff * d.crewEff * (1 + ST.CFG.tiers[d.tier].bonus)) : 0;
      body.appendChild(el('div', { class: 'cv-row', 'data-b': b.id }, el('div', { class: 'ic', text: '⛏️' }),
        el('div', { class: 'grow' }, el('b', { text: `Mining Facility · Lv ${b.level}` }), el('div', { style: { margin: '3px 0' } }, 'Digging: ', sel),
          dep && b.level ? el('div', { style: { color: '#3d6584' }, text: `Making about ${rate} ${R(dep.res).name}/h` }) : null),
        acts));
    }
    body.appendChild(el('p', { style: { fontSize: '12px', color: '#3d6584' }, text: 'Mines keep digging while you’re away, until storage is full. Collect on the Overview tab. Several mines on one deposit add up.' }));
  }

  function log(body) {
    if (me.reports && me.reports.length) {
      body.appendChild(el('div', { class: 'pane-title', style: { padding: '0 0 4px' }, text: '⚔️ Battle reports' }));
      me.reports.slice(0, 6).forEach(rp => body.appendChild(reportCard(rp)));
      body.appendChild(el('div', { class: 'pane-title', style: { padding: '8px 0 4px' }, text: '📜 Space log' }));
    }
    const box = el('div', { class: 'cv-log' });
    if (!me.log.length) box.appendChild(el('i', { text: 'Nothing has happened yet.' }));
    for (const l of me.log) box.appendChild(el('div', {}, `${l.icon} ${l.text} `, el('small', { text: new Date(l.ts).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) })));
    body.appendChild(box);
  }

  // =====================================================================
  // Phase 3-4 screens: research, hangar, aliens
  // =====================================================================
  const mineReq = res => Math.max(1, ST.MINE[res].level + ((me.mods || {}).mineReq || 0));
  let mapPlanets = new Map(); // id -> planet view, from the last map load
  const planetName = id => (colony && colony.planet.id === id ? colony.planet.name : (mapPlanets.get(id) || {}).name) || 'an unknown planet';
  async function loadPlanets() { const r = await api('civ.map', {}, { quiet: true }); if (r.ok) { mapPlanets = new Map(r.body.planets.map(p => [p.id, p])); setMe(r.body.me); return r.body; } return null; }
  const travelMs = (d, spd) => Math.round((ST.CFG.travelBaseMin + d / (Math.max(1, spd) * ST.CFG.travelUnit)) * 60000 / ST.CFG.speed);
  const distP = (a, b) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0);

  let svgN = 0;
  function shipSVG(cls, paint = 'aqua', size = 56) {
    if (PX()) return pxImg(`px-sh-${ST.SHIPS && ST.SHIPS[cls] ? cls : 'explorer'}-${(ST.PAINTS || {})[paint] ? paint : 'aqua'}`, size, Math.round(size * 22 / 32), 'cv-ship');
    const col = (ST.PAINTS || {})[paint] || '#4fc3f7', gid = 'sg' + (++svgN);
    const stops = paint === 'rainbow' ? [[0, '#ff6b6b'], [.25, '#ffd34d'], [.5, '#5fe0a8'], [.75, '#4fc3f7'], [1, '#b39bff']] : paint === 'galaxy' ? [[0, '#ff9ed2'], [.4, '#6a4cff'], [1, '#1d0f5a']] : paint === 'gold' ? [[0, '#fff6c8'], [.4, '#ffc83d'], [1, '#d18b00']] : [[0, '#fff', .9], [.45, col], [1, col]];
    const parts = [
      sv('defs', {}, sv('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 }, stops.map(([o, c, op]) => sv('stop', { offset: o, 'stop-color': c, 'stop-opacity': op ?? 1 })))),
      sv('ellipse', { cx: 8, cy: 20, rx: 6, ry: 3.5, fill: '#ffb03a', opacity: .9 }), sv('ellipse', { cx: 6, cy: 20, rx: 3, ry: 2, fill: '#fff3b0' }),
      sv('path', { d: 'M16 12 L8 4 L14 4 L24 12 Z', fill: col, stroke: '#fff', 'stroke-width': 1 }),
      sv('path', { d: 'M16 28 L8 36 L14 36 L24 28 Z', fill: col, stroke: '#fff', 'stroke-width': 1 }),
    ];
    const big = cls === 'cruiser';
    parts.push(sv('ellipse', { cx: 31, cy: 20, rx: big ? 24 : 20, ry: big ? 11 : 9, fill: `url(#${gid})`, stroke: '#fff', 'stroke-width': 1.4 }));
    parts.push(sv('circle', { cx: 39, cy: 18, r: 5.5, fill: '#c9f3ff', stroke: '#fff', 'stroke-width': 1.2 }), sv('circle', { cx: 37.5, cy: 16.5, r: 1.6, fill: '#fff' }));
    parts.push(sv('circle', { cx: 37, cy: 19, r: 1, fill: '#10304f' }), sv('circle', { cx: 41, cy: 19, r: 1, fill: '#10304f' }), sv('path', { d: 'M37.5 21 Q39 22.3 40.5 21', stroke: '#10304f', 'stroke-width': .8, fill: 'none' }));
    if (cls === 'explorer') parts.push(sv('line', { x1: 28, y1: 11, x2: 28, y2: 4, stroke: '#fff', 'stroke-width': 1.2 }), sv('path', { d: 'M23 5 Q28 1 33 5', stroke: '#fff', 'stroke-width': 1.5, fill: 'none' }), sv('circle', { cx: 28, cy: 3.5, r: 1.6, fill: '#ffe066' }));
    if (cls === 'defender') parts.push(sv('ellipse', { cx: 31, cy: 20, rx: 26, ry: 15, fill: 'none', stroke: '#a8ecff', 'stroke-width': 1.5, 'stroke-dasharray': '3 2', opacity: .9 }));
    if (cls === 'colony') parts.push(sv('line', { x1: 26, y1: 11, x2: 26, y2: 1, stroke: '#fff', 'stroke-width': 1.2 }), sv('path', { d: 'M26 1 L34 3.5 L26 6 Z', fill: '#61c235' }));
    if (cls === 'cargo') parts.push(sv('rect', { x: 18, y: 6, width: 12, height: 8, rx: 2, fill: '#d9a066', stroke: '#fff', 'stroke-width': 1 }));
    if (cls === 'miner') parts.push(sv('path', { d: 'M50 15 L58 20 L50 25 Z', fill: '#c0c8d4', stroke: '#fff', 'stroke-width': 1 }));
    if (cls === 'interceptor') parts.push(sv('path', { d: 'M22 20 L4 28 L18 22 Z M22 20 L4 12 L18 18 Z', fill: '#ff8a65', stroke: '#fff', 'stroke-width': .8 }));
    if (cls === 'cruiser') parts.push(sv('text', { x: 20, y: 24, 'font-size': 9, fill: '#fff' }, '★'), sv('circle', { cx: 48, cy: 20, r: 3, fill: '#c9f3ff', stroke: '#fff' }));
    return sv('svg', { viewBox: '0 0 60 40', width: size, height: Math.round(size * 2 / 3), class: 'cv-ship' }, parts);
  }
  function alienSVG(f, size = 56) {
    if (PX()) return pxImg('px-al-' + (ST.FACTIONS && ST.FACTIONS[f] ? f : 'blob'), size, size, 'cv-alien');
    const face = (y = 21, c = '#10304f') => [sv('circle', { cx: 15, cy: y, r: 2.2, fill: c }), sv('circle', { cx: 25, cy: y, r: 2.2, fill: c }), sv('circle', { cx: 15.7, cy: y - .8, r: .7, fill: '#fff' }), sv('circle', { cx: 25.7, cy: y - .8, r: .7, fill: '#fff' }), sv('path', { d: `M16.5 ${y + 4} Q20 ${y + 7} 23.5 ${y + 4}`, stroke: c, 'stroke-width': 1.4, fill: 'none', 'stroke-linecap': 'round' })];
    let body;
    if (f === 'blob') body = [sv('path', { d: 'M6 32 Q4 14 20 9 Q36 14 34 32 Q30 36 26 33 Q22 37 18 33 Q13 37 6 32 Z', fill: '#7fe36b', stroke: '#fff', 'stroke-width': 1.2 }), sv('ellipse', { cx: 14, cy: 15, rx: 3.5, ry: 2, fill: '#fff', opacity: .7 }), ...face()];
    else if (f === 'gremlin') body = [sv('path', { d: 'M9 18 L0 7 L13 13 Z M31 18 L40 7 L27 13 Z', fill: '#4fd16b', stroke: '#fff', 'stroke-width': 1 }), sv('circle', { cx: 20, cy: 22, r: 12, fill: '#5be07a', stroke: '#fff', 'stroke-width': 1.2 }), sv('circle', { cx: 15, cy: 20, r: 2.8, fill: '#fff' }), sv('circle', { cx: 25, cy: 20, r: 2.8, fill: '#fff' }), sv('circle', { cx: 15.5, cy: 20.5, r: 1.5, fill: '#10304f' }), sv('circle', { cx: 25.5, cy: 20.5, r: 1.5, fill: '#10304f' }), sv('path', { d: 'M13 26 Q20 31 27 26 Z', stroke: '#10304f', 'stroke-width': 1.2, fill: '#fff' })];
    else if (f === 'mushroom') body = [sv('rect', { x: 12, y: 17, width: 16, height: 18, rx: 6, fill: '#fff1d6', stroke: '#fff' }), sv('path', { d: 'M3 20 Q4 4 20 4 Q36 4 37 20 Z', fill: '#ff6b6b', stroke: '#fff', 'stroke-width': 1.2 }), sv('circle', { cx: 12, cy: 12, r: 2.5, fill: '#fff' }), sv('circle', { cx: 24, cy: 9, r: 2, fill: '#fff' }), sv('circle', { cx: 30, cy: 15, r: 1.8, fill: '#fff' }), ...face(25)];
    else if (f === 'crystal') body = [sv('path', { d: 'M20 3 L33 14 L28 35 L12 35 L7 14 Z', fill: '#c39bff', stroke: '#fff', 'stroke-width': 1.2 }), sv('path', { d: 'M20 3 L20 12 M7 14 L33 14', stroke: 'rgba(255,255,255,.6)', 'stroke-width': .8 }), ...face(22)];
    else body = [sv('line', { x1: 20, y1: 8, x2: 20, y2: 2, stroke: '#9aa7b8', 'stroke-width': 1.5 }), sv('circle', { cx: 20, cy: 2.5, r: 2, fill: '#ff5b5b' }), sv('rect', { x: 7, y: 8, width: 26, height: 26, rx: 7, fill: '#cfd8e3', stroke: '#fff', 'stroke-width': 1.2 }), sv('rect', { x: 11, y: 16, width: 6, height: 5, rx: 1.5, fill: '#5fe0ff' }), sv('rect', { x: 23, y: 16, width: 6, height: 5, rx: 1.5, fill: '#5fe0ff' }), sv('rect', { x: 13, y: 26, width: 14, height: 3, rx: 1.5, fill: '#7d8fa3' }), sv('ellipse', { cx: 10, cy: 25, rx: 2, ry: 1.2, fill: '#ff8fb1', opacity: .7 }), sv('ellipse', { cx: 30, cy: 25, rx: 2, ry: 1.2, fill: '#ff8fb1', opacity: .7 })];
    return sv('svg', { viewBox: '0 0 40 40', width: size, height: size, class: 'cv-alien' }, body);
  }
  function shipStatus(s) {
    const m = s.mission, t = now();
    if (!m) return s.hp <= 0 ? '🔧 Needs repairs' : `⚓ Docked at ${planetName(s.at)}`;
    const verb = { explore: 'Exploring', colonize: 'Flying to settle', station: 'Moving to', defend: 'Flying to defend', tour: `Taking ${m.tourists} tourists to` }[m.type] || 'Flying to';
    if (m.type === 'event') return `🛸 Striking the mothership · back in ${fmtDur(Math.max(0, m.back - t))}`;
    if (t < m.arrive) return `🚀 ${verb} ${planetName(m.to)} · arrives in ${fmtDur(m.arrive - t)}`;
    if (m.type === 'tour' && t < m.leave) return `📸 ${m.tourists} tourists on holiday at ${planetName(m.to)} · home in ${fmtDur(m.back - t)}`;
    if (m.type === 'defend' && t < m.leave) return `🛡️ Guarding ${planetName(m.to)} · battle in ${fmtDur(m.leave - t)}`;
    if (m.back && t < m.back) return `↩️ Flying home · ${fmtDur(m.back - t)}`;
    return '⏳ Landing…';
  }
  const statBars = st => el('div', { class: 'cv-stats' }, [['ATK', st.atk, 30], ['DEF', st.def, 30], ['SPD', st.spd, 12], ['SHD', st.shd, 40], ['CARGO', st.cargo, 300]].map(([k, v, max]) =>
    el('div', { title: STAT_TIP[k] }, el('span', { text: k }), el('div', { class: 'cv-bar' }, el('i', { style: { width: Math.min(100, v / max * 100) + '%' } })), el('b', { text: Math.round(v) }))));

  // ---------- research ----------
  async function openResearch() {
    if (!(await ensure())) return;
    const r = await api('civ.state');
    if (!r.ok) return;
    setMe(r.body.me);
    drawResearch();
  }
  let techSel = null;
  function drawResearch() {
    const keep = document.querySelector('.cv-tscroll'), sx = keep ? keep.scrollLeft : 0, sy = keep ? keep.scrollTop : 0;
    const root = frame('research', '🧪 Research');
    resBar(root);
    const wrap = el('div', { class: 'win cv-rpanel' });
    const head = el('div', { class: 'cv-rhead' });
    if (me.research) {
      const t = ST.TECH[me.research.id], bar = el('i'), left = el('span');
      head.append(el('span', { class: 'ic', text: t.icon }), el('div', { class: 'grow' }, el('b', { text: `Researching ${t.name}` }), el('div', { class: 'cv-bar', style: { margin: '3px 0' } }, bar), left),
        el('button', { class: 'btn tiny red', text: 'Cancel', title: 'Stop and get everything back', onclick: async () => { const x = await api('civ.cancelresearch'); if (x.ok) { setMe(x.body.me); drawResearch(); } } }));
      const upd = () => { const p = Math.min(1, (now() - me.research.started) / (me.research.done - me.research.started)); bar.style.width = p * 100 + '%'; left.textContent = me.research.done > now() ? fmtDur(me.research.done - now()) + ' left' : 'finishing…'; if (me.research.done <= now() - 3000 && !upd.asked) { upd.asked = true; openResearch(); } };
      upd(); live.push(upd);
    } else head.append(el('span', { class: 'ic', text: '🧑‍🔬' }), el('div', { class: 'grow', text: `Pick something to research. Science comes from Research Labs, Moonberries and exploring. You have 🧪 ${fmtN(me.res.science)}.` }));
    const COLW = 150, ROWH = 104, TOP = 46;
    const branches = Object.keys(ST.BRANCHES);
    const W = branches.length * COLW, Ht = TOP + 5 * ROWH;
    const tree = el('div', { class: 'cv-tree', style: { width: W + 'px', height: Ht + 'px' } });
    const pos = id => { const t = ST.TECH[id]; return { x: branches.indexOf(t.b) * COLW + COLW / 2, y: TOP + (t.t - 1) * ROWH + 40 }; };
    const lines = sv('svg', { class: 'cv-lines', width: W, height: Ht });
    for (const [id, t] of Object.entries(ST.TECH)) for (const req of t.req) {
      const a = pos(req), b = pos(id), same = ST.TECH[req].b === t.b, done = me.tech.includes(req);
      lines.appendChild(sv('path', { d: same ? `M${a.x} ${a.y + 32} L${b.x} ${b.y - 32}` : `M${a.x} ${a.y + 32} C${a.x} ${b.y - 4}, ${b.x} ${a.y + 36}, ${b.x} ${b.y - 32}`, stroke: done ? '#61c235' : 'rgba(61,101,132,.45)', 'stroke-width': same ? 3 : 2, 'stroke-dasharray': same ? '' : '5 4', fill: 'none' }));
    }
    tree.appendChild(lines);
    branches.forEach((b, i) => tree.appendChild(el('div', { class: 'cv-bhead', style: { left: i * COLW + 'px', width: COLW + 'px' }, text: `${ST.BRANCHES[b].icon} ${ST.BRANCHES[b].name}` })));
    for (const [id, t] of Object.entries(ST.TECH)) {
      const done = me.tech.includes(id), busy = me.research && me.research.id === id, avail = !done && t.req.every(x => me.tech.includes(x));
      const p = pos(id);
      const node = el('div', { class: `cv-tech ${done ? 'done' : busy ? 'busy' : avail ? 'avail' : 'locked'}${techSel === id ? ' sel' : ''}`, style: { left: p.x + 'px', top: p.y + 'px' }, title: t.desc, onclick: () => { techSel = id; drawResearch(); } },
        el('div', { class: 'ti', text: done ? '✅' : avail || busy ? t.icon : '🔒' }), el('div', { class: 'tn', text: t.name }));
      tree.appendChild(node);
    }
    const scroller = el('div', { class: 'body cv-tscroll' }, tree);
    wrap.append(el('div', { class: 'titlebar' }, el('span', { class: 'orb' }), el('span', { class: 'grow', text: `Technology Tree · ${me.tech.length} / ${Object.keys(ST.TECH).length} researched` })), head, scroller);
    root.appendChild(wrap);
    scroller.scrollLeft = sx; scroller.scrollTop = sy;
    if (techSel) {
      const t = ST.TECH[techSel], id = techSel, done = me.tech.includes(id), cost = ST.TIER_COST[t.t].cost, mins = ST.TIER_COST[t.t].mins;
      const missing = t.req.filter(x => !me.tech.includes(x));
      root.appendChild(el('div', { class: 'win cv-card cv-tcard' },
        el('div', { class: 'titlebar' }, el('span', { class: 'orb' }), el('span', { class: 'grow', text: t.name }), el('button', { class: 'xbtn', text: '✕', onclick: () => { techSel = null; drawResearch(); } })),
        el('div', { class: 'body' },
          el('div', { style: { fontSize: '40px', textAlign: 'center' }, text: t.icon }),
          el('div', { style: { textAlign: 'center', marginBottom: '8px' } }, el('span', { class: 'cv-badge', style: { background: '#7a5cf0' }, text: `${ST.BRANCHES[t.b].icon} ${ST.BRANCHES[t.b].name} · tier ${t.t}` })),
          el('p', { style: { fontSize: '13px', margin: '0 0 8px' }, text: t.desc }),
          t.req.length ? el('div', { style: { fontSize: '12px', marginBottom: '6px' } }, 'Needs: ', t.req.map((x, i) => [i ? ', ' : '', el('b', { style: { color: me.tech.includes(x) ? '#2f7d14' : '#b3301a' }, text: (me.tech.includes(x) ? '✓ ' : '') + ST.TECH[x].name })])) : null,
          done ? el('div', { style: { color: '#2f7d14', fontWeight: 700 }, text: '✅ Researched' }) : [
            el('div', { style: { fontSize: '12px', marginBottom: '8px' } }, 'Costs ', costEl(cost), ` · takes ${fmtDur(mins * 60000 / ST.CFG.speed)}`),
            el('button', { class: 'btn small green', disabled: !!missing.length || !!me.research || !canPay(cost), text: me.research ? 'Scientists busy' : missing.length ? '🔒 Locked' : '🔬 Research', onclick: async () => { const x = await api('civ.research', { tech: id }); if (x.ok) { setMe(x.body.me); ding([660, 880, 1100]); drawResearch(); } } })])));
    }
  }

  // ---------- hangar ----------
  async function openHangar() {
    if (!(await ensure())) return;
    if (!me.home) return openFound();
    await loadPlanets();
    drawHangar();
  }
  let yardAt = null;
  function drawHangar() {
    const keep = document.querySelector('.cv-hangar .body'), sy = keep ? keep.scrollTop : 0;
    const root = frame('hangar', '🛸 Hangar');
    resBar(root);
    const grid = el('div', { class: 'cv-hangar' });
    const fleet = el('div', { class: 'body' });
    if (!me.ships.length) fleet.appendChild(el('p', { style: { fontSize: '13px' }, text: 'No ships yet! Build a Spaceport in your colony, then build an Explorer to discover new planets, or a Defender to guard against aliens.' }));
    const myCols = me.colonies.map(id => mapPlanets.get(id)).filter(Boolean);
    for (const s of me.ships) {
      const c = ST.SHIPS[s.cls], st = s.stats, status = el('div', { class: 'sst' });
      const upd = () => { status.textContent = shipStatus(s); }; upd(); live.push(upd);
      const acts = el('div', { class: 'cv-sacts' });
      if (!s.mission) {
        if (s.lvl < ST.CFG.maxLevel) { const cost = Object.fromEntries(Object.entries(c.cost).map(([k, v]) => [k, Math.max(1, Math.round(v * .6 * ST.CFG.shipUpgradeGrowth ** (s.lvl - 1)))])); acts.append(el('button', { class: 'btn tiny green', disabled: !canPay(cost), text: `⬆ Level ${s.lvl + 1}`, onclick: () => shipAct('shipupgrade', { ship: s.id }) }), costEl(cost)); }
        const miss = Math.ceil(st.maxHp - s.hp);
        if (miss > 0) acts.append(el('button', { class: 'btn tiny', disabled: !canPay({ metal: miss * ST.CFG.repairCostPerHp }), text: `🔧 Repair now · 🔩 ${miss * ST.CFG.repairCostPerHp}`, onclick: () => shipAct('shiprepair', { ship: s.id }) }));
        if (miss > 0) { const mc = Math.max(1, Math.ceil(miss * (ST.CFG.repairMoneyPerHp || 0.5))); acts.append(el('button', { class: 'btn tiny', disabled: !canPay({ money: mc }), title: 'Pay with Money instead of Metal', text: `🔧 Repair · 🪙 ${mc}`, onclick: () => shipAct('shiprepair', { ship: s.id, pay: 'money' }) })); }
        const others = myCols.filter(p => p.id !== s.at);
        if (others.length && s.hp > 0) acts.append(el('select', { onchange: e => { if (e.target.value) shipAct('send', { ship: s.id, mission: 'station', planet: e.target.value }); } }, el('option', { value: '', text: '⚓ Station at…' }), others.map(p => el('option', { value: p.id, text: `${p.name} (${fmtDur(travelMs(distP(mapPlanets.get(s.at), p), st.spd))})` }))));
        if (c.combat && s.hp > 0) acts.append(el('button', { class: 'btn tiny galaxy', text: '🛡️ Fly to any world', onclick: () => { toast('Click any discovered world on the Star Map, then 🛡️ Fly here.'); openMap(); } }));
        if (c.tour && s.hp > 0) acts.append(el('button', { class: 'btn tiny galaxy', text: '🛳️ Pick a friend’s colony', onclick: () => { toast('Click a friend’s colony on the Star Map.'); openMap(); } }));
        if ((c.explore || c.colonize) && s.hp > 0) acts.append(el('button', { class: 'btn tiny galaxy', text: c.colonize ? '🏳️ Pick a planet' : '🔭 Pick a planet', onclick: () => { toast(c.colonize ? 'Click an explored, empty planet on the Star Map.' : 'Click a “?” planet on the Star Map.'); openMap(); } }));
      }
      const sw = el('div', { class: 'cv-paints' }, Object.entries(ST.PAINTS).filter(([k]) => !ST.COSMETICS['paint:' + k] || owned('paint:' + k)).map(([k, v]) => el('span', { class: 'cv-dot' + (s.paint === k ? ' on' : ''), title: k, style: { background: k === 'rainbow' ? 'linear-gradient(90deg,#ff6b6b,#ffd34d,#5fe0a8,#4fc3f7,#b39bff)' : k === 'galaxy' ? 'linear-gradient(#ff9ed2,#6a4cff,#1d0f5a)' : v }, onclick: () => { if (s.paint !== k) shipAct('shippaint', { ship: s.id, paint: k }, false); } })));
      fleet.appendChild(el('div', { class: 'cv-shipcard' + (s.hp <= 0 ? ' broken' : '') },
        el('div', { class: 'art' }, shipSVG(s.cls, s.paint, 84), sw),
        el('div', { class: 'grow' },
          el('div', {}, el('b', { text: s.name }), ` · ${c.name} · Lv ${s.lvl} `, el('button', { class: 'linkish', text: '✎', title: 'Rename', onclick: async () => { const n = await A.ask({ title: 'Rename ship', label: 'New name', value: s.name, ok: 'Rename' }); if (n) shipAct('shiprename', { ship: s.id, name: n }, false); } })),
          status,
          el('div', { class: 'cv-hp' }, el('span', { text: `❤ ${s.hp}/${st.maxHp}` }), el('div', { class: 'cv-bar' + (s.hp < st.maxHp / 3 ? ' neg' : '') }, el('i', { style: { width: Math.max(0, s.hp / st.maxHp * 100) + '%' } }))),
          statBars(st), acts),
        !s.mission ? el('button', { class: 'btn tiny silver', title: 'Scrap (get 25% back)', text: '🗑', style: { alignSelf: 'flex-start' }, onclick: async () => { const y = await A.ask({ title: 'Scrap ship', label: `Scrap ${s.name}? You get back 25% of what it cost. Type YES to confirm.`, ok: 'Scrap' }); if (y && /^yes$/i.test(y.trim())) shipAct('shipscrap', { ship: s.id }); } }) : null));
    }
    const left = el('div', { class: 'win' }, el('div', { class: 'titlebar' }, el('span', { class: 'orb' }), el('span', { class: 'grow', text: `My Fleet · ${me.ships.length} / ${me.fleetCap} ships` })), fleet);
    const yard = el('div', { class: 'body' });
    if (me.yard) {
      const c = ST.SHIPS[me.yard.cls], bar = el('i'), lt = el('span');
      const upd = () => { const p = Math.min(1, (now() - me.yard.started) / (me.yard.done - me.yard.started)); bar.style.width = p * 100 + '%'; lt.textContent = me.yard.done > now() ? fmtDur(me.yard.done - now()) + ' left' : 'finishing…'; if (me.yard.done <= now() - 3000 && !upd.asked) { upd.asked = true; openHangar(); } };
      yard.appendChild(el('div', { class: 'cv-row hl' }, el('div', { class: 'ic', style: { width: '46px' } }, shipSVG(me.yard.cls, 'aqua', 42)), el('div', { class: 'grow' }, el('b', { text: `Building a ${c.name} at ${planetName(me.yard.at)}` }), el('div', { class: 'cv-bar', style: { margin: '4px 0' } }, bar), lt),
        el('div', { class: 'acts' }, el('button', { class: 'btn tiny red', text: 'Cancel', onclick: () => shipAct('shipcancel', {}) }))));
      upd(); live.push(upd);
    }
    if (!yardAt || !me.colonies.includes(yardAt)) yardAt = me.home;
    yard.appendChild(el('div', { class: 'row', style: { fontSize: '12px' } }, 'Build at: ', el('select', { onchange: e => { yardAt = e.target.value; drawHangar(); } }, myCols.map(p => el('option', { value: p.id, selected: p.id === yardAt, text: p.name })))));
    yard.appendChild(el('p', { style: { fontSize: '12px', color: '#3d6584', margin: '0 0 8px' }, text: 'Ships are built at a colony with a Spaceport. Each Spaceport level adds 2 fleet slots and builds a bit faster.' }));
    for (const [k, c] of Object.entries(ST.SHIPS)) {
      const lock = c.tech && !me.tech.includes(c.tech) ? `🔒 Needs ${ST.TECH[c.tech].name}` : me.ships.length >= me.fleetCap ? 'Fleet full' : me.yard ? 'Shipyard busy' : '';
      yard.appendChild(el('div', { class: 'cv-row', style: lock.startsWith('🔒') ? { opacity: .6 } : {} }, el('div', { class: 'ic', style: { width: '62px' } }, shipSVG(k, 'aqua', 58)),
        el('div', { class: 'grow' }, el('b', { text: c.name }), el('div', { text: c.role }), el('div', { style: { color: '#3d6584' }, text: `ATK ${c.atk} · DEF ${c.def} · SPD ${c.spd} · SHD ${c.shd}${c.cargo ? ' · CARGO ' + c.cargo : ''} · ⏱ ${fmtDur(c.mins * 60000 / ST.CFG.speed)}` }), costEl(c.cost)),
        el('div', { class: 'acts' }, lock ? el('span', { style: { fontSize: '11px', fontWeight: 700, maxWidth: '90px', textAlign: 'right' }, text: lock }) : el('button', { class: 'btn tiny green', disabled: !canPay(c.cost), text: '🔨 Build', onclick: () => shipAct('shipbuild', { cls: k, planet: yardAt }) }))));
    }
    const right = el('div', { class: 'win' }, el('div', { class: 'titlebar' }, el('span', { class: 'orb' }), el('span', { class: 'grow', text: '🛠 Shipyard' })), yard);
    grid.append(left, right);
    root.insertBefore(grid, root.querySelector('.gx-bar'));
    fleet.scrollTop = sy;
  }
  async function shipAct(type, data, sound = true) {
    const r = await api('civ.' + type, data);
    if (!r.ok) return null;
    setMe(r.body.me);
    if (sound) ding([660, 880]);
    if (r.body.eta) toast(`🚀 On the way! Arrives in ${fmtDur(r.body.eta)}.`);
    if (r.body.sent) toast(`🛡️ ${r.body.sent} ship${r.body.sent > 1 ? 's are' : ' is'} on the way to help!`);
    if (current === 'hangar') drawHangar(); else if (current === 'map') openMap(mapSel);
    return r.body;
  }

  // ---------- aliens in the colony screen ----------
  function invasionBanner(inv, own, onMap) {
    const f = ST.FACTIONS[inv.faction], cd = el('b');
    const upd = () => { cd.textContent = inv.hitAt > now() ? fmtDur(inv.hitAt - now()) : 'any second now…'; if (inv.hitAt <= now() - 5000 && !upd.asked && colony && current === 'colony') { upd.asked = true; openColony(colony.planet.id); } };
    upd(); live.push(upd);
    const winning = inv.defense.total >= inv.strength;
    return el('div', { class: 'cv-inv' },
      el('div', { class: 'art' }, alienSVG(inv.faction, 64)),
      el('div', { class: 'grow' },
        el('div', { class: 'h' }, `🚨 ${f.name} inbound! `, el('span', { text: 'Contact in ' }), cd),
        el('div', { style: { fontSize: '12px', margin: '2px 0 4px' }, text: f.desc }),
        el('div', { class: 'cv-vs' }, el('span', { text: `👾 ${inv.strength}` }), el('div', { class: 'cv-bar ' + (winning ? '' : 'neg') }, el('i', { style: { width: Math.min(100, inv.defense.total / Math.max(1, inv.strength) * 50) + '%' } })), el('span', { text: `🛡️ ${inv.defense.total}` })),
        el('div', { style: { fontSize: '11px', color: '#3d6584' }, text: `${winning ? 'You have the edge, but battles carry risk. Damaged ships can still be lost if the line breaks.' : (own ? 'They outgun you. If they break through they take supplies, kill colonists and wreck buildings' + (inv.wipeRisk ? ', and an undefended outpost can be wiped out' : '') + '. Build turrets, station fighting ships here, or call for help.' : 'This colony is outgunned. Send ships to hold the line.')}${inv.helpers.length ? ' Helping: ' + inv.helpers.join(', ') + '.' : ''}` }),
        onMap ? null : own ? el('button', { class: 'btn tiny galaxy', style: { marginTop: '4px' }, text: '🛸 Go to Hangar', onclick: openHangar })
          : el('button', { class: 'btn tiny green', style: { marginTop: '4px' }, text: '🛡️ Send help', onclick: () => openMap(inv.planet) })));
  }
  function defenseSec(c) {
    const d = c.derived;
    const sec = el('div', { class: 'cv-sec' }, el('h4', { text: '🛡️ Defense' }));
    sec.append(el('div', { class: 'kv' },
      el('b', { text: 'Colony' }), el('span', { text: `${d.defense} (turrets, shields and colonists)` }),
      el('b', { text: 'Ships here' }), el('span', {}, c.docked.length ? c.docked.map(s => el('span', { title: s.name, style: { marginRight: '4px' } }, shipSVG(s.cls, s.paint, 30))) : 'none')));
    if (c.own && !c.invasion && d.defense < 30 && c.buildings.reduce((a, b) => a + b.level, 0) >= 6) sec.appendChild(el('div', { class: 'cv-warn', text: '☠️ Raiders hit growing colonies. Lost raids cost supplies, colonists and buildings, and an undefended outpost can be wiped out. Build Defense Turrets and station a Defender.' }));
    if (c.own && me.protectedUntil > now()) sec.appendChild(el('div', { class: 'cv-warn', style: { background: '#e6f6ff' }, text: `🛡️ New-arrival protection: no raids for ${fmtDur(me.protectedUntil - now())}. Use it to build defenses.` }));
    const tr = Object.entries(c.trophies || {}).filter(([, n]) => n > 0);
    if (tr.length) sec.appendChild(el('div', { style: { fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' } }, '🏆 Trophies: ', tr.map(([f, n]) => el('span', { title: `${ST.FACTIONS[f].name} ×${n}` }, alienSVG(f, 24), n > 1 ? `×${n}` : ''))));
    return sec;
  }
  function reportCard(rp) {
    const f = ST.FACTIONS[rp.faction];
    return el('div', { class: 'cv-rep ' + (rp.won ? 'won' : 'lost') },
      el('div', { class: 'art' }, alienSVG(rp.faction, 40)),
      el('div', { class: 'grow' },
        el('b', { text: `${rp.won ? '🛡️ Held' : rp.wiped ? '☠️ Colony lost' : '💥 Raided'} at ${rp.planet}${rp.helped ? ` (helping ${rp.owner})` : ''}` }),
        el('div', { text: `${f.name}: strength ${rp.strength}, rolled ${rp.alienRoll}. Defense ${rp.base} + ships ${rp.shipPower}, rolled ${rp.defRoll}.` }),
        rp.ships.length ? el('div', { text: 'Ships: ' + rp.ships.map(s => `${s.name} (${s.owner}) ${s.destroyed ? '💀 destroyed' : `−${s.dmg}❤`}`).join(', ') }) : el('div', { text: 'No ships defended.' }),
        rp.helpers.length ? el('div', { text: '🤝 Helpers: ' + rp.helpers.join(', ') }) : null,
        rp.won ? el('div', { style: { color: '#2f7d14' }, text: `Rewards: ${amtList(rp.loot || {})}  🫧 ${rp.bubbles || 0}${rp.trophy ? '  🏆 trophy!' : ''}` })
          : el('div', { style: { color: '#b3301a' } }, rp.wiped ? el('div', { text: `The colony was overrun. ${rp.killed || 0} colonists lost. Settle it again with a Colony Pod.` }) : null,
            el('div', { text: rp.lost && Object.keys(rp.lost).length ? `Taken: ${amtList(rp.lost)}` : 'Nothing was taken.' }),
            rp.killed && !rp.wiped ? el('div', { text: `Colonists killed: ${rp.killed}` }) : null,
            rp.damaged && rp.damaged.length ? el('div', { text: 'Wrecked: ' + rp.damaged.map(d => `${d.icon} ${d.name} → ${d.level ? 'L' + d.level : 'destroyed'}`).join(', ') }) : null,
            rp.shipsLost && rp.shipsLost.length ? el('div', { text: 'Ships lost: ' + rp.shipsLost.map(x => `${x.name} (${x.owner})`).join(', ') }) : null,
            rp.mercy ? el('div', { style: { color: '#3d6584' }, text: 'You were away, so the damage was limited.' }) : null),
        el('small', { text: new Date(rp.ts).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) })));
  }

  // =====================================================================
  // Phase 5-6: the Hub (daily crate, galaxy event, goals, trading, shop, leaders, news)
  // =====================================================================
  let hub = null, hubTab = 'today';
  const bubbles = () => (S.me && S.me.eco ? S.me.eco.points : 0);
  const COS = () => ST.COSMETICS;
  const owned = id => (me.cosmetics || []).includes(id);
  async function openHub(tab) {
    if (!(await ensure())) return;
    if (tab) hubTab = tab;
    const r = await api('civ.hub', {}, { quiet: true });
    if (!r.ok) return;
    setMe(r.body.me); hub = r.body.hub;
    drawHub();
  }
  async function hubAct(type, data, after) {
    const r = await api('civ.' + type, data);
    if (!r.ok) return null;
    setMe(r.body.me);
    if (r.body.hub) hub = r.body.hub;
    if (after) after(r.body);
    if (!r.body.hub) { const h = await api('civ.hub', {}, { quiet: true }); if (h.ok) hub = h.body.hub; }
    if (current === 'hub') drawHub();
    return r.body;
  }
  function drawHub() {
    const keep = document.querySelector('.cv-hub .body'), sy = keep ? keep.scrollTop : 0;
    const root = frame('hub', '🌟 Hub');
    resBar(root);
    const tabs = el('div', { class: 'tabs' });
    const T = [['today', '📦 Today'], ['trade', '🤝 Trade'], ['shop', '🛍️ Shop'], ['galaxy', '🏆 Galaxy']];
    for (const [k, label] of T) {
      const badge = k === 'today' && (me.dailyReady || me.questsReady) ? ' •' : k === 'trade' && hub.trades.some(t => t.forMe) ? ' •' : '';
      tabs.appendChild(el('button', { class: 'tab' + (hubTab === k ? ' on' : ''), text: label + badge, onclick: () => { hubTab = k; drawHub(); } }));
    }
    const body = el('div', { class: 'body' });
    ({ today: hubToday, trade: hubTrade, shop: hubShop, galaxy: hubGalaxy })[hubTab](body);
    const win = el('div', { class: 'win cv-hub' }, el('div', { class: 'titlebar' }, el('span', { class: 'orb' }), el('span', { class: 'grow', text: 'Star Colonies Hub' }), el('span', { class: 'cv-bub', text: `🫧 ${fmtN(bubbles())} Bubbles` })), tabs, body);
    root.insertBefore(win, root.querySelector('.gx-bar'));
    body.scrollTop = sy;
  }

  // ---------- today: crate, event, goals ----------
  function hubToday(body) {
    const dy = hub.daily;
    const doneDays = dy.opened ? dy.streak : dy.streak - 1, filled = doneDays <= 0 ? 0 : ((doneDays - 1) % 7) + 1;
    const dots = el('div', { class: 'cv-streak' }, [1, 2, 3, 4, 5, 6, 7].map(i => el('span', { class: i <= filled ? 'on' : '', text: i === 7 ? '🎁' : String(i) })));
    body.appendChild(el('div', { class: 'cv-sec cv-crate' + (dy.opened ? '' : ' ready') },
      el('div', { class: 'art', text: dy.opened ? '📭' : '📦' }),
      el('div', { class: 'grow' },
        el('h4', { text: dy.opened ? 'Supply crate opened' : 'Your daily supply crate is here!' }),
        el('div', { style: { fontSize: '12px' }, text: dy.opened ? `Day ${dy.streak} streak. Tomorrow's crate: ${amtList(dy.reward)}` : `Day ${dy.streak} of your streak: ${amtList(dy.reward)}` }),
        dots,
        el('div', { style: { fontSize: '11px', color: '#3d6584' }, text: 'Open one every day for a bigger crate. Day 7 includes Quantum Cores.' })),
      dy.opened ? null : el('button', { class: 'btn green', text: '📦 Open', onclick: () => hubAct('daily', {}, b => { ding([523, 659, 784, 1047]); toast(`📦 Day ${b.streak}! You got ${amtList(b.got)}`, { ms: 5000 }); }) })));
    body.appendChild(eventCard());
    if ((me.tut || []).length < CHAPTERS.length) body.appendChild(el('div', { class: 'cv-row', style: { marginBottom: '12px' } }, el('div', { class: 'ic', text: '📖' }), el('div', { class: 'grow' }, el('b', { text: 'New here, or forgot something?' }), el('div', { style: { color: '#3d6584' }, text: `The tutorial walks you through everything, with a small reward per chapter. ${(me.tut || []).length} / ${CHAPTERS.length} done.` })), el('div', { class: 'acts' }, el('button', { class: 'btn tiny green', text: '📖 Tutorial', onclick: () => openTutMenu() }))));
    const sec = el('div', { class: 'cv-sec' }, el('h4', { text: `🧭 Captain’s Guide · ${hub.quests.filter(q => q.claimed).length} / ${hub.quests.length}` }));
    const sorted = [...hub.quests].sort((a, b) => (a.claimed - b.claimed) || (b.done - a.done));
    for (const q of sorted) {
      sec.appendChild(el('div', { class: 'cv-row' + (q.claimed ? ' dim' : q.done ? ' hl' : '') },
        el('div', { class: 'ic', text: q.claimed ? '✅' : q.icon }),
        el('div', { class: 'grow' }, el('b', { text: q.name }), el('div', { style: { color: '#3d6584' }, text: `Reward: ${amtList(q.reward)}${q.bubbles ? `  🫧 ${q.bubbles}` : ''}` })),
        el('div', { class: 'acts' }, q.claimed ? el('span', { style: { fontSize: '11px' }, text: 'Claimed' })
          : el('button', { class: 'btn tiny green', disabled: !q.done, text: q.done ? '🎁 Claim' : 'Not yet', onclick: () => hubAct('quest', { quest: q.id }, b => { ding([660, 880, 1100]); toast(`🎁 ${amtList(b.got)}${b.bubbles ? `  🫧 ${b.bubbles}` : ''}`); }) }))));
    }
    body.appendChild(sec);
  }
  function eventCard() {
    const ev = hub.event;
    if (!ev) {
      const next = hub.nextEventAt && hub.nextEventAt > now() ? `The next one starts in about ${fmtDur(hub.nextEventAt - now())}.` : 'The next one starts soon.';
      const last = hub.lastEvent ? ` Last time: ${ST.EVENTS[hub.lastEvent.kind].icon} ${ST.EVENTS[hub.lastEvent.kind].name}${ST.EVENTS[hub.lastEvent.kind].coop ? (hub.lastEvent.success ? ' (the galaxy won!)' : ' (so close!)') : ''}.` : '';
      return el('div', { class: 'cv-sec' }, el('h4', { text: '🌟 Galaxy events' }), el('div', { style: { fontSize: '12px' }, text: `No event right now. ${next}${last} Events give everyone bonuses, or ask the whole galaxy to work together.` }));
    }
    const left = el('b');
    const upd = () => { left.textContent = ev.end > now() ? fmtDur(ev.end - now()) : 'ending…'; }; upd(); live.push(upd);
    const card = el('div', { class: 'cv-sec cv-event ' + ev.kind },
      el('div', { class: 'h' }, el('span', { class: 'big', text: ev.icon }), el('div', { class: 'grow' }, el('h4', { text: ev.name }), el('div', { style: { fontSize: '12px' } }, 'Ends in ', left))),
      el('p', { style: { fontSize: '12px', margin: '4px 0 6px' }, text: ev.desc }));
    if (ev.coop) {
      const pct = Math.min(100, ev.progress / ev.goal * 100);
      card.append(el('div', { class: 'cv-vs' }, el('span', { text: ev.kind === 'drive' ? '🏮' : '🛸' }), el('div', { class: 'cv-bar big' }, el('i', { style: { width: pct + '%' } })), el('span', { text: `${fmtN(ev.progress)} / ${fmtN(ev.goal)}` })),
        el('div', { style: { fontSize: '11px', color: '#3d6584', margin: '2px 0 6px' }, text: `${ev.helpers} helper${ev.helpers === 1 ? '' : 's'} so far · your share: ${fmtN(ev.mine)}` }));
      if (ev.kind === 'drive') card.appendChild(driveForm());
      else card.appendChild(bonkForm(ev));
    }
    return card;
  }
  function driveForm() {
    const keys = Object.keys(ST.EV_POINTS).filter(k => (me.res[k] || 0) >= 1);
    const inputs = {};
    const box = el('div', { class: 'cv-give' });
    for (const k of keys) {
      const inp = el('input', { type: 'number', min: 0, max: Math.floor(me.res[k]), placeholder: '0' });
      inputs[k] = inp;
      box.appendChild(el('label', { title: `${R(k).name}: ${ST.EV_POINTS[k]} point${ST.EV_POINTS[k] > 1 ? 's' : ''} each` }, `${R(k).icon} `, inp, el('small', { text: `×${ST.EV_POINTS[k]}` })));
    }
    return el('div', {}, box, el('button', { class: 'btn small green', text: '🏮 Give to the Lantern', onclick: () => {
      const give = {};
      for (const [k, inp] of Object.entries(inputs)) { const v = Math.floor(Number(inp.value) || 0); if (v > 0) give[k] = v; }
      if (!Object.keys(give).length) return toast('Type how much you want to give.');
      hubAct('eventgive', { give }, b => { ding([523, 784]); toast(`🏮 Thank you! +${b.points} points for the Lantern.`); });
    } }));
  }
  function bonkForm(ev) {
    const ready = me.ships.filter(s => ST.SHIPS[s.cls].combat && !s.mission && s.hp > 0);
    const box = el('div', { class: 'cv-pick' });
    if (!ready.length) { box.appendChild(el('span', { style: { fontSize: '12px', color: '#3d6584' }, text: 'You need a fighting ship at home (Defender, Interceptor or Star Cruiser). Build one in the 🛸 Hangar!' })); return box; }
    const picks = [];
    for (const s of ready) {
      const done = ev.attacked.includes(`${S.me.name.toLowerCase()}:${s.id}`);
      const cb = el('input', { type: 'checkbox', value: s.id, disabled: done, checked: !done });
      picks.push(cb);
      box.appendChild(el('label', { style: done ? { opacity: .5 } : {} }, cb, shipSVG(s.cls, s.paint, 30), `${s.name} · power ${Math.round(s.stats.power)}${done ? ' (already struck)' : ''}`));
    }
    box.appendChild(el('button', { class: 'btn small green', text: '🛸 Strike!', onclick: () => {
      const ships = picks.filter(x => x.checked && !x.disabled).map(x => x.value);
      if (!ships.length) return toast('Pick a ship first.');
      hubAct('eventattack', { ships }, b => { ding([880, 660, 990]); toast(`💥 Hit! ${b.dealt} damage.`); });
    } }));
    return box;
  }

  // ---------- trading ----------
  function hubTrade(body) {
    const resKeys = Object.keys(ST.RES);
    const rows = (label) => {
      const wrap = el('div', { class: 'cv-trow' }, el('b', { text: label }));
      const list = [];
      const add = () => {
        if (list.length >= 4) return;
        const sel = el('select', {}, resKeys.map(k => el('option', { value: k, text: `${R(k).icon} ${R(k).name}` })));
        sel.value = resKeys[list.length] || 'metal';
        const n = el('input', { type: 'number', min: 1, placeholder: 'how many' });
        list.push([sel, n]);
        wrap.insertBefore(el('div', { class: 'row' }, sel, n), plus);
      };
      const plus = el('button', { class: 'btn tiny silver', text: '+ another', onclick: add });
      wrap.appendChild(plus);
      add();
      return { wrap, read: () => { const o = {}; for (const [sel, n] of list) { const v = Math.floor(Number(n.value) || 0); if (v > 0) o[sel.value] = (o[sel.value] || 0) + v; } return o; } };
    };
    const give = rows('I give'), want = rows('I want');
    const to = el('select', {}, el('option', { value: '', text: '🌍 Everyone' }), hub.players.map(n => el('option', { value: n, text: `👤 ${n}` })));
    const note = el('input', { type: 'text', maxlength: 60, placeholder: 'Note (optional)' });
    body.appendChild(el('div', { class: 'cv-sec' }, el('h4', { text: '🤝 Make an offer' }), give.wrap, want.wrap,
      el('div', { class: 'row' }, 'Offer to: ', to, note),
      el('div', { style: { fontSize: '11px', color: '#3d6584', margin: '4px 0' }, text: `What you give is held until someone accepts, or you cancel. Offers last ${ST.tradeHours} hours. Leave "I want" empty and pick a friend to send a gift (${ST.giftsPerDay} a day).` }),
      el('button', { class: 'btn small green', text: '📮 Post offer / send gift', onclick: () => {
        const g = give.read(), w = want.read();
        if (!Object.keys(g).length) return toast('Add something to give.');
        hubAct('tradeoffer', { give: g, want: w, to: to.value, note: note.value }, b => { ding([660, 880]); if (!b.gift) toast('📮 Offer posted!'); });
      } })));
    const open = el('div', { class: 'cv-sec' }, el('h4', { text: `📋 Offers (${hub.trades.length})` }));
    if (!hub.trades.length) open.appendChild(el('p', { style: { fontSize: '12px' }, text: 'No offers right now. Post one above!' }));
    const sorted = [...hub.trades].sort((a, b) => (b.forMe - a.forMe) || (a.mine - b.mine) || b.made - a.made);
    for (const t of sorted) {
      const can = !t.mine && canPay(t.want);
      const left = el('small');
      const upd = () => { left.textContent = `· ${fmtDur(t.expires - now())} left`; }; upd(); live.push(upd);
      open.appendChild(el('div', { class: 'cv-trade' + (t.forMe ? ' forme' : t.mine ? ' mine' : '') },
        el('div', { class: 'grow' },
          el('div', {}, el('b', { text: t.mine ? 'Your offer' : t.fromName }), t.toName ? ` → ${t.mine ? t.toName : 'you'}` : ' → everyone', ' ', left),
          el('div', { class: 'swap' }, el('span', { class: 'g', text: amtList(t.give) }), ' ⇄ ', el('span', { class: 'w', text: amtList(t.want) })),
          t.note ? el('div', { class: 'note', text: `“${t.note}”` }) : null),
        el('div', { class: 'acts' }, t.mine ? el('button', { class: 'btn tiny red', text: 'Cancel', onclick: () => hubAct('tradecancel', { trade: t.id }, () => toast('Offer cancelled. Everything came back.')) })
          : el('button', { class: 'btn tiny green', disabled: !can, title: can ? '' : 'You don’t have enough', text: '✅ Accept', onclick: () => hubAct('tradeaccept', { trade: t.id }, () => ding([660, 880, 1100])) }))));
    }
    body.appendChild(open);
    hubContracts(body, resKeys, rows);
  }
  // output contracts: pay now, get a share of someone's production of one resource for a while
  function hubContracts(body, resKeys, rows) {
    const K = ST.contract, cs = hub.contracts || [];
    const payRows = rows('I pay now');
    const res = el('select', {}, resKeys.map(k => el('option', { value: k, text: `${R(k).icon} ${R(k).name}` }))); res.value = 'metal';
    const share = el('input', { type: 'number', min: K.minShare, max: K.maxShare, value: 20, style: { width: '60px' } });
    const hours = el('input', { type: 'number', min: K.minHours, max: K.maxHours, value: 4, style: { width: '60px' } });
    const to = el('select', {}, el('option', { value: '', text: '🌍 Everyone' }), hub.players.map(n => el('option', { value: n, text: `👤 ${n}` })));
    body.appendChild(el('div', { class: 'cv-sec cv-contract' }, el('h4', { text: '📜 Output contracts' }),
      el('div', { style: { fontSize: '11px', color: '#3d6584', margin: '0 0 6px' }, text: `Pay upfront, and get a share of the other player's production of one resource for a while. They get ${K.graceMin} minutes to use your payment before the share starts. A player can sell at most ${K.maxTotal}% of one resource at once. Unsigned offers come back after ${ST.tradeHours} hours.` }),
      payRows.wrap,
      el('div', { class: 'row' }, 'For ', share, '% of their ', res, ' for ', hours, ' hours'),
      el('div', { class: 'row' }, 'Offer to: ', to),
      el('button', { class: 'btn small green', text: '📜 Post contract', onclick: () => {
        const g = payRows.read();
        if (!Object.keys(g).length) return toast('Add what you pay upfront.');
        hubAct('contractoffer', { pay: g, res: res.value, share: Number(share.value), hours: Number(hours.value), to: to.value }, () => { ding([660, 880]); toast('📜 Contract posted!'); });
      } })));
    const list = el('div', { class: 'cv-sec' }, el('h4', { text: `📋 Contracts (${cs.length})` }));
    if (!cs.length) list.appendChild(el('p', { style: { fontSize: '12px' }, text: 'No contracts right now.' }));
    const rank = c => (c.forMe ? 0 : c.status === 'active' ? 1 : c.status === 'open' ? 2 : 3);
    for (const c of [...cs].sort((a, b) => rank(a) - rank(b) || b.made - a.made)) {
      const what = `${c.share}% of ${R(c.res).icon} ${R(c.res).name} for ${c.hours}h`;
      const who = c.mine ? (c.sellerName ? `You ⇄ ${c.sellerName}` : `Your offer → ${c.toName || 'everyone'}`) : c.selling ? `${c.buyerName} ⇄ you` : `${c.buyerName} → ${c.toName ? 'you' : 'everyone'}`;
      const stat = el('small');
      const upd = () => {
        const t = now();
        stat.textContent = c.cancelled ? '· cancelled' : c.status === 'open' ? `· ${fmtDur(c.expires - t)} to sign`
          : c.status === 'active' ? (t < c.taxFrom ? `· grace: share starts in ${fmtDur(c.taxFrom - t)}` : `· running, ${fmtDur(c.end - t)} left · ${c.mine ? 'you got' : 'paid'} ${fmtN(c.got)} ${R(c.res).icon}`)
          : `· ended · ${c.mine ? 'you got' : 'paid'} ${fmtN(c.got)} ${R(c.res).icon}`;
      }; upd(); live.push(upd);
      const can = c.status === 'open' && !c.mine;
      list.appendChild(el('div', { class: 'cv-trade' + (c.forMe ? ' forme' : c.mine ? ' mine' : '') },
        el('div', { class: 'grow' }, el('div', {}, el('b', { text: who }), ' ', stat),
          el('div', { class: 'swap' }, el('span', { class: 'g', text: amtList(c.pay) }), ' ⇄ ', el('span', { class: 'w', text: what }))),
        el('div', { class: 'acts' }, c.status === 'active' ? (
            c.selling ? (c.cancelReq ? el('small', { text: '⏳ Cancel asked' }) : el('button', { class: 'btn tiny', text: '🙏 Ask to cancel', title: `Ask ${c.buyerName} to end it early. If they agree, the share stops; nothing is paid back.`, onclick: () => hubAct('contractcancelask', { contract: c.id }, () => toast(`Asked ${c.buyerName} to cancel.`)) }))
            : c.mine && c.cancelReq ? el('span', {}, el('small', { text: `${c.sellerName} asks to cancel ` }),
                el('button', { class: 'btn tiny green', text: '✅ Agree', title: 'End it now: their share stops. What you paid is not refunded.', onclick: () => hubAct('contractcancelanswer', { contract: c.id, agree: true }, () => toast('Contract cancelled.')) }),
                el('button', { class: 'btn tiny red', text: '❌ Refuse', onclick: () => hubAct('contractcancelanswer', { contract: c.id, agree: false }, () => toast('Refused. The contract keeps running.')) }))
            : null)
          : c.status !== 'open' ? null : c.mine ? el('button', { class: 'btn tiny red', text: 'Cancel', onclick: () => hubAct('contractcancel', { contract: c.id }, () => toast('Contract cancelled. Your payment came back.')) })
          : el('button', { class: 'btn tiny green', disabled: !can, text: '✍️ Sign', title: `You get the payment now. After ${K.graceMin} minutes, ${c.share}% of your ${R(c.res).name} production goes to ${c.buyerName} for ${c.hours}h.`, onclick: () => hubAct('contractaccept', { contract: c.id }, () => { ding([660, 880, 1100]); toast(`📜 Signed! ${K.graceMin} minutes until the share starts.`); }) }))));
    }
    body.appendChild(list);
  }

  // ---------- shop ----------
  function cosPreview(id, c) {
    const k = id.split(':')[1];
    if (c.kind === 'sky' && PX()) return el('div', { class: 'cv-sw pxsw', style: { width: '64px', height: '40px', backgroundImage: `url(/art/px-sky-${k}.png)` } });
    if (c.kind === 'hat' && PX()) return el('div', { class: 'cv-hatprev' }, pxImg('px-hat-' + k, 26, 16, 'hat pxhat'), colonistSVG(200));
    if (c.kind === 'flag' && PX()) return pxImg('px-fl-' + k, 40);
    if (c.kind === 'sky') return el('div', { class: `cv-sw cv-scene ${k}`, style: { width: '64px', height: '40px' } });
    if (c.kind === 'paint') return shipSVG('defender', k, 64);
    if (c.kind === 'hat') return el('div', { class: 'cv-hatprev' }, el('span', { class: 'hat', text: c.icon }), colonistSVG(200));
    return el('div', { style: { fontSize: '30px' }, text: c.icon });
  }
  function hubShop(body) {
    body.appendChild(el('p', { style: { fontSize: '12px', margin: '0 0 8px' }, text: 'Spend Bubbles on looks for your colonies and ships. These never change how strong you are: Bubbles can’t buy resources or power. Get Bubbles from daily logins, chatting, raids and events.' }));
    for (const [kind, title] of [['sky', '🎨 Colony skies'], ['paint', '🖌️ Ship paints'], ['hat', '🎩 Colonist hats'], ['flag', '🚩 Colony flags']]) {
      const grid = el('div', { class: 'cv-grid' });
      for (const [id, c] of Object.entries(COS()).filter(([, c]) => c.kind === kind)) {
        const have = owned(id);
        grid.appendChild(el('div', { class: 'item' + (have ? ' owned' : '') }, el('div', { class: 'prev' }, cosPreview(id, c)), el('div', { class: 'nm', text: c.name }), el('div', { class: 'ds', text: c.desc }),
          have ? el('span', { class: 'cv-badge', style: { background: '#61c235' }, text: '✓ Yours' })
            : c.price ? el('button', { class: 'btn tiny green', disabled: bubbles() < c.price, text: `🫧 ${c.price}`, onclick: async () => {
              const b = await hubAct('shopbuy', { item: id }, b => { if (S.me.eco && typeof b.bubbles === 'number') S.me.eco.points = b.bubbles; ding([784, 988, 1319]); });
              return b;
            } }) : el('span', { class: 'cv-badge', style: { background: '#7a5cf0' }, text: '🌟 Event reward' })));
      }
      body.append(el('div', { class: 'pane-title', style: { padding: '6px 0 4px' }, text: title }), grid);
    }
  }

  // ---------- logistics: total output across colonies ----------
  async function openLogistics() {
    if (!(await ensure())) return;
    const r = await api('civ.logistics', {}, { quiet: true });
    if (!r.ok) return;
    setMe(r.body.me);
    const L = r.body.logistics, cols = L.colonies;
    const root = frame('logi', '📦 Logistics');
    resBar(root);
    const n1 = v => (Math.abs(v) < 0.05 ? '–' : (v > 0 ? '+' : '') + (Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10));
    const keys = Object.keys(ST.RES).filter(k => cols.some(c => c.rates[k] || (c.buf[k] || 0) >= 1) || L.flows.some(f => f.res === k));
    const body = el('div', { class: 'body' });
    if (!cols.length) body.appendChild(el('p', { text: 'Found a colony first.' }));
    else {
      const head = el('tr', {}, el('th', { text: 'Per hour' }), cols.map(c => el('th', { title: `${c.name} · ${c.pop} colonists`, text: c.name })), el('th', { text: 'Total' }), el('th', { text: 'Contracts', title: 'Running contracts: + what you get from others, − what goes to buyers (after the grace time)' }), el('th', { text: 'Net' }), el('th', { text: 'Stored / room', title: 'Waiting in your colonies to be collected' }));
      const tb = el('tbody');
      for (const k of keys) {
        const tot = cols.reduce((a, c) => a + (c.rates[k] || 0), 0);
        const flow = L.flows.filter(f => f.res === k && f.started).reduce((a, f) => a + (f.out ? -f.perHour : f.perHour), 0);
        const buf = cols.reduce((a, c) => a + (c.buf[k] || 0), 0), cap = cols.reduce((a, c) => a + (c.caps[k] || 0), 0);
        const full = cols.some(c => c.caps[k] && (c.buf[k] || 0) >= c.caps[k] - 0.5);
        tb.appendChild(el('tr', {}, el('td', { text: `${R(k).icon} ${R(k).name}` }),
          cols.map(c => el('td', { class: c.rates[k] ? '' : 'dim', text: n1(c.rates[k] || 0) })),
          el('td', { class: 'tot', text: n1(tot) }),
          el('td', { class: flow > 0 ? 'pos' : flow < 0 ? 'neg' : 'dim', text: n1(flow) }),
          el('td', { class: 'net ' + (tot + flow > 0 ? 'pos' : tot + flow < 0 ? 'neg' : 'dim'), text: n1(tot + flow) }),
          el('td', { class: full ? 'full' : '', title: full ? 'A colony is full: collect it or production is wasted' : '', text: `${fmtN(Math.floor(buf))} / ${fmtN(Math.round(cap))}${full ? ' ⚠' : ''}` })));
      }
      body.appendChild(el('table', {}, el('thead', {}, head), tb));
      body.appendChild(el('p', { style: { fontSize: '11px', color: '#3d6584' }, text: 'Production per hour from buildings and mines (crops come at harvest). Stored = waiting in your colonies to be collected; ⚠ = a colony is full.' }));
      if (L.flows.length) {
        const fl = el('div', { class: 'cv-sec' }, el('h4', { text: '📜 Running contracts' }));
        for (const f of L.flows) fl.appendChild(el('div', { style: { fontSize: '12px', margin: '2px 0' } }, `${f.out ? '➖ To' : '➕ From'} ${f.other}: ${f.share}% of ${R(f.res).icon} ${R(f.res).name} ≈ ${n1(f.out ? -f.perHour : f.perHour)}/h · ${f.started ? `ends in ${fmtDur(f.end - now())}` : `starts in ${fmtDur(f.taxFrom - now())} (grace)`}`));
        body.appendChild(fl);
      }
    }
    const win = el('div', { class: 'win cv-hub cv-logi' }, el('div', { class: 'titlebar' }, el('span', { class: 'orb' }), el('span', { class: 'grow', text: 'Logistics: all colonies' }), el('button', { class: 'btn tiny silver', text: '↻ Refresh', onclick: () => openLogistics() })), body);
    root.insertBefore(win, root.querySelector('.gx-bar'));
  }

  // ---------- president (stage B): dress-up screen ----------
  let presDraft = null, presTab = 'look';
  const PRES_TABS = [['look', '🙂 Look'], ['outfit', '👔 Outfit'], ['hat', '🎩 Hat'], ['extras', '🎗️ Extras']];
  const presKeys = () => Object.keys(ST.PRES.parts);
  const presOwned = (k, v) => !(ST.PRES.prices[k] || [])[v] || (me.pres.owned || []).includes(k + ':' + v);
  const presClean = p => Object.fromEntries(presKeys().map(k => [k, p[k] || 0]));
  async function openPres() {
    if (!(await ensure())) return;
    if (!window.AeroPres) return toast('The president art didn’t load. Try reopening AeroChat.');
    const r = await api('civ.state', {}, { quiet: true });
    if (r.ok) setMe(r.body.me);
    presDraft = presClean(me.pres);
    drawPres();
  }
  function drawPres() {
    const keep = document.querySelector('.cv-pres .body'), sy = keep ? keep.scrollTop : 0;
    const root = frame('pres', '🎩 President');
    resBar(root);
    const P = AeroPres, d = presDraft, saved = presClean(me.pres);
    const unowned = presKeys().filter(k => !presOwned(k, d[k]));
    const changed = JSON.stringify(d) !== JSON.stringify(saved);
    // left: the president, standing and walking, and the buttons
    const side = el('div', { class: 'pr-side' },
      el('div', { class: 'pr-stage' }, P.node(d, 5, 'wave'), P.node(d, 3, 'walk')),
      el('div', { class: 'pr-note', text: unowned.length ? 'Trying on: buy the new pieces to keep them.' : changed ? 'Looking sharp. Save to wear it.' : 'This is your president.' }));
    const buy = el('div', { class: 'pr-buy' });
    for (const k of unowned) {
      const price = ST.PRES.prices[k][d[k]];
      buy.appendChild(el('button', { class: 'btn small green', disabled: (me.res.money || 0) < price, title: (me.res.money || 0) < price ? `You have 🪙 ${fmtN(me.res.money || 0)}.` : '', text: `Buy ${P.NAMES[k][d[k]]} · 🪙 ${price}`, onclick: async () => {
        const r = await api('civ.presbuy', { item: k + ':' + d[k] });
        if (!r.ok) return;
        setMe(r.body.me); ding([784, 988, 1319]); toast(`🎩 ${P.NAMES[k][d[k]]} is yours!`);
        if (current === 'pres') drawPres();
      } }));
    }
    buy.appendChild(el('button', { class: 'btn small', disabled: !changed || unowned.length > 0, text: '💾 Save outfit', onclick: async () => {
      const r = await api('civ.pres', { set: d });
      if (!r.ok) return;
      setMe(r.body.me); presDraft = presClean(me.pres); ding([660, 880]); toast('🎩 Outfit saved.');
      if (current === 'pres') drawPres();
    } }));
    if (changed) buy.appendChild(el('button', { class: 'btn small silver', text: '↩ Undo changes', onclick: () => { presDraft = presClean(me.pres); drawPres(); } }));
    side.appendChild(buy);
    // right: part pickers
    const tabs = el('div', { class: 'tabs' });
    for (const [k, label] of PRES_TABS) tabs.appendChild(el('button', { class: 'tab' + (presTab === k ? ' on' : ''), text: label, onclick: () => { presTab = k; drawPres(); } }));
    const main = el('div', { class: 'pr-main' });
    const pick = (k, v) => { presDraft = { ...presDraft, [k]: v }; drawPres(); };
    const styles = (k, label) => {
      const opts = el('div', { class: 'pr-opts' });
      for (let v = 0; v < ST.PRES.parts[k]; v++) {
        const price = (ST.PRES.prices[k] || [])[v] || 0, have = presOwned(k, v);
        const b = el('button', { class: (v === d[k] ? 'on' : '') + (have ? '' : ' lock'), title: P.NAMES[k][v] + (have ? '' : ` · 🪙 ${price} (click to try it on)`), 'aria-label': `${label} ${P.NAMES[k][v]}`, onclick: () => pick(k, v) },
          el('img', { src: P.url({ ...d, [k]: v }, 2), alt: '' }), el('span', { class: 'tag', text: have ? P.NAMES[k][v] : `🪙 ${price}` }));
        opts.appendChild(b);
      }
      main.appendChild(el('div', { class: 'pr-row' }, el('span', { class: 'pr-lbl', text: label }), opts));
    };
    const swatches = (k, label, colours) => {
      const sw = el('div', { class: 'pr-sw' });
      colours.forEach((c, v) => sw.appendChild(el('button', { class: v === d[k] ? 'on' : '', style: { background: c }, title: c, 'aria-label': `${label} ${v + 1}`, onclick: () => pick(k, v) })));
      main.appendChild(el('div', { class: 'pr-row' }, el('span', { class: 'pr-lbl', text: label }), sw));
    };
    if (presTab === 'look') { swatches('skin', 'Skin', P.SKIN); styles('hair', 'Hair'); swatches('hairC', 'Hair colour', P.HAIRC); }
    if (presTab === 'outfit') { styles('suit', 'Outfit'); swatches('suitC', 'Outfit colour (also the cap)', P.SUITC); }
    if (presTab === 'hat') styles('hat', 'Hat');
    if (presTab === 'extras') styles('acc', 'Extra');
    main.appendChild(el('p', { style: { fontSize: '11px', margin: '4px 0 0', color: '#2a4a6a' }, text: 'Colours and hair are free. Fancy outfits, hats and extras cost 🪙 Money. Your president stands in your colony, and soon walks around friends’ worlds when you visit.' }));
    const body = el('div', { class: 'body' }, side, el('div', { style: { flex: '1', minWidth: '0' } }, tabs, main));
    const win = el('div', { class: 'win cv-hub cv-pres' }, el('div', { class: 'titlebar' }, el('span', { class: 'orb' }), el('span', { class: 'grow', text: 'Your President' }), el('span', { class: 'cv-bub', text: `🪙 ${fmtN(me.res.money || 0)} Money` })), body);
    root.insertBefore(win, root.querySelector('.gx-bar'));
    body.scrollTop = sy;
  }

  // ---------- galaxy: leaders + news ----------
  function hubGalaxy(body) {
    const tb = el('table', { class: 'cv-lead' }, el('tr', {}, ['#', 'Captain', '🏗️ Dev', '🪐', '🧪', '🏆', '🔭', '💖'].map(h => el('th', { text: h, title: { '🏗️ Dev': 'Development (all building levels)', '🪐': 'Colonies', '🧪': 'Research', '🏆': 'Trophies', '🔭': 'Planets discovered', '💖': 'Cheers received' }[h] || '' }))));
    hub.leaders.forEach((l, i) => tb.appendChild(el('tr', { class: l.name === S.me.name ? 'me' : '' }, [i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1, l.name, l.dev, l.colonies, l.tech, l.trophies, l.discoveries, l.cheers].map(v => el('td', { text: v })))));
    body.appendChild(el('div', { class: 'cv-sec' }, el('h4', { text: '🏆 Galaxy leaders' }), tb));
    const news = el('div', { class: 'cv-log' });
    if (!hub.news.length) news.appendChild(el('i', { text: 'Nothing has happened yet.' }));
    for (const n of hub.news) news.appendChild(el('div', {}, `${n.text} `, el('small', { text: new Date(n.ts).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) })));
    body.appendChild(el('div', { class: 'cv-sec' }, el('h4', { text: '📰 Galaxy news' }), news));
  }

  // =====================================================================
  // Tutorial (opened from the 📖 Tutorial button) and hover tips
  // =====================================================================
  const RES_TIP = {
    food: 'Feeds your colonists. Grown on farms, and spent on seeds, Colony Pods and trades.',
    energy: 'Made by Energy Generators. Most buildings, research and ships need some.',
    metal: 'Dug by mines. The main building material for buildings and ships.',
    minerals: 'Dug by mines. Used for buildings, upgrades and research.',
    crystal: 'A rare gem from crystal deposits (needs a level 2 mine). For fancy buildings and research.',
    titanium: 'Rare, tough metal (needs a level 2 mine). For bigger ships and later research.',
    quantum: 'Very rare. Found by exploring, deep mining, raids and events. For top research.',
    alientech: 'The rarest thing in the galaxy. Won from aliens, the mothership, and lucky explorers.',
    science: 'Made by Research Labs and Moonberries, and found by exploring. Spent on Research.',
    money: 'Colonists pay taxes and Trade Markets make more. Also from exploring, the daily crate, won raids and events. Spent on rushing construction, quick repairs and some late buildings. Not Bubbles: those stay for chat, your pet and cosmetics.',
  };
  const NAV_TIP = {
    galaxy: 'Your pet’s little galaxy from the chat app.', map: 'The shared Star Map: every player’s colonies, unexplored planets, flying ships and alien raids.',
    colony: 'Your colony: build, farm, mine and collect.', research: 'The technology tree: permanent upgrades for everything you do.',
    hangar: 'Build and manage your spaceships.', hub: 'Daily crate, goals, trading, the shop, events and the leaderboard.',
    logi: 'Total output of every colony per hour, what is stored, and what contracts send or bring in.',
    pres: 'Dress up your president: the little leader who stands in your colony. Fancy outfits cost Money.',
  };
  const FACT_TIP = {
    planet: 'How friendly the planet itself is. Lush and Ocean worlds start higher; Volcanic and Frozen ones start low.',
    housing: 'Habitat Domes give colonists room. A crowded colony is a grumpy colony.',
    food: 'Farming Stations and their upgrades. Well-fed colonists are happy colonists.',
    energy: 'Having more power than your buildings use. Build Energy Generators.',
    env: 'Gardens, parks, decorations and the Climate Stabilizer make the planet nicer.',
    tech: 'Research Labs and smart buildings make life easier.',
    infra: 'Storage, the Spaceport and other useful buildings.',
  };
  const STAT_TIP = { ATK: 'Attack: how hard it hits aliens.', DEF: 'Defense: adds health and helps in battles.', SPD: 'Speed: how fast it flies.', SHD: 'Shields: extra health and battle power.', CARGO: 'Cargo: how much it carries. Cargo Ships add storage where they’re docked.' };

  // ---------- hover tips ----------
  const tipsOn = () => { try { return localStorage.getItem('cvTips') !== 'off'; } catch { return true; } };
  let tipBox = null, tipFor = null, tipTimer = null;
  function showTip(t) {
    const text = t.dataset.tip;
    if (!text) return;
    if (!tipBox) { tipBox = el('div', { class: 'cv-tip' }); document.body.appendChild(tipBox); }
    tipBox.textContent = text;
    tipBox.style.display = 'block';
    const r = t.getBoundingClientRect(), b = tipBox.getBoundingClientRect();
    let x = r.left + r.width / 2 - b.width / 2, y = r.top - b.height - 8;
    if (y < 6) y = r.bottom + 8;
    x = Math.max(6, Math.min(innerWidth - b.width - 6, x));
    tipBox.style.left = x + 'px'; tipBox.style.top = y + 'px';
    tipFor = t;
  }
  function hideTip() { if (tipBox) tipBox.style.display = 'none'; tipFor = null; }
  function tipTarget(node) {
    const t = node && node.closest && node.closest('#galaxy.civ [title], #galaxy.civ [data-tip], .cv-tutmenu [data-tip]');
    if (!t) return null;
    if (t.hasAttribute('title')) { if (t.title) t.dataset.tip = t.title; t.removeAttribute('title'); } // our bubble instead of the plain browser one
    return t.dataset.tip ? t : null;
  }
  document.addEventListener('mouseover', e => {
    if (!tipsOn()) return;
    const t = tipTarget(e.target);
    if (!t) return hideTip();
    if (t !== tipFor) showTip(t);
  });
  document.addEventListener('scroll', hideTip, true);
  document.addEventListener('touchstart', e => {
    clearTimeout(tipTimer);
    if (!tipsOn()) return;
    const t = tipTarget(e.target);
    if (t) tipTimer = setTimeout(() => { showTip(t); tipTimer = setTimeout(hideTip, 2500); }, 450);
  }, { passive: true });
  document.addEventListener('touchmove', () => clearTimeout(tipTimer), { passive: true });

  // ---------- the guided tour ----------
  const vis = e => e && e.getClientRects().length > 0;
  const q = (sel, text) => [...document.querySelectorAll(sel)].find(e => vis(e) && (!text || e.textContent.includes(text))) || null;
  const secOf = (sel, text) => { const h = q(sel, text); return h ? h.closest('.cv-sec') || h.parentElement : null; };
  const navBtn = label => q('.cv-nav .btn', label);
  const sideTab = label => q('.cv-side .tabs .tab', label);
  const hubTabBtn = label => q('.cv-hub .tabs .tab', label);
  const inCiv = () => $('galaxy').classList.contains('civ');
  async function toColony(tab) {
    if (!me || !me.home) return;
    if (sideHidden) { setSideHidden(false); if (current === 'colony' && colony && colony.own && inCiv()) drawColony(); }
    if (current !== 'colony' || !colony || !colony.own || !inCiv()) { if (tab) colTab = tab; await openColony(); }
    else if (tab && colTab !== tab) { colTab = tab; drawColony(); }
  }
  async function toCiv() { if (!inCiv()) await (me && me.home ? openColony() : openFound()); }
  const CHAPTERS = [
    { id: 'basics', icon: '👋', name: 'Welcome aboard', desc: 'Land your colony and learn your way around.', steps: [
      { go: toCiv, t: 'Welcome, Captain! 👋', text: 'This tour shows you around Star Colonies. A glowing outline shows where to look or click. You can leave any time with ✕, and come back from the 📖 Tutorial button.' },
      { skip: () => !!me.home, go: () => current !== 'found' && openFound(), el: () => q('.cv-homes'), t: 'Pick a home world', text: 'Each world is good at different things. Lush grows lots of food, Ocean is calm and gentle, Crystal has gems, and Desert is full of metal. Click the one you like.' },
      { skip: () => !!me.home, el: () => q('.cv-launch input'), t: 'Name your planet', text: 'Give it a name. You can rename it later.' },
      { skip: () => !!me.home, el: () => q('.cv-launch .btn.green') || q('button', 'Launch'), t: 'Blast off! 🚀', text: 'Launch your colony ship to land.', wait: () => !!me.home },
      { go: () => toColony(), el: () => q('.cv-res'), t: 'Your resources', text: 'Everything you own is up here. Hover over one (or press and hold on a phone) to see what it’s for.' },
      { el: () => q('.cv-nav'), t: 'Getting around', text: 'These buttons go to your pet galaxy, the Star Map, your colony, Research, the Hangar and the Hub.' },
      { el: () => q('.cv-scene'), place: 'center', t: 'Your colony 🏡', text: 'Buildings sit on the ground and your colonists hop around. Everything keeps working while you’re away, even when the app is closed.' },
      { el: () => q('.cv-side .tabs'), t: 'Things to do', text: 'These tabs hold everything you can do here: Overview, Build, Farm, Mine and Log. The next chapters cover each one.' },
    ] },
    { id: 'build', icon: '🔨', name: 'Building', desc: 'Make your first building.', steps: [
      { go: () => toColony(), el: () => sideTab('Build'), t: 'Building', text: 'Click the Build tab.', wait: () => colTab === 'build' },
      { el: () => q('.cv-side .pane-title', 'Build something new'), t: 'New buildings', text: 'Each building costs resources and takes some time. Your builders work on one thing at a time. Grey ones unlock when your colony gets nicer.' },
      { el: () => [...document.querySelectorAll('.cv-side .cv-grid .item')].find(x => vis(x) && x.querySelector('button.green:not([disabled])')), t: 'Build something', text: 'Pick one and press Build. Not sure? Habitat Domes make room for more colonists, and Energy Generators power everything.', wait: () => colony && colony.buildings.some(b => b.done), none: 'You can’t afford anything right now. Collect resources on the Overview tab, then come back.' },
      { el: () => { const b = q('.cv-side .cv-row .cv-bar'); return b ? b.closest('.cv-row') : q('.cv-side .pane-title', 'Your buildings'); }, t: 'Under construction 🏗️', text: 'Building takes real time and keeps going while you’re gone. Later, press ⬆ on any building to upgrade it for bigger bonuses.' },
    ] },
    { id: 'farm', icon: '🌱', name: 'Farming', desc: 'Plant seeds and harvest crops.', steps: [
      { go: () => toColony(), el: () => sideTab('Farm'), t: 'Farming', text: 'Click the Farm tab.', wait: () => colTab === 'farm' },
      { el: () => q('.cv-side .pane-title', 'Seeds'), t: 'Seeds', text: 'Different crops grow different things: food, energy, even Science. Some like certain planets, and some unlock later.' },
      { el: () => q('.cv-side button', 'Plant all'), t: 'Plant!', text: 'Press "Plant all empty" to fill every free plot.', wait: () => colony && colony.plots.some(p => p.crop), none: 'No free plots right now. Every plot is already growing, or you need a Farming Station.' },
      { el: () => q('.cv-plot') || q('.cv-crops'), t: 'Growing…', text: 'Crops grow over time. When they’re ready, click them (or Harvest all) to collect. You’ll get a notification when they’re ready.' },
    ] },
    { id: 'collect', icon: '📦', name: 'Mining & collecting', desc: 'Collect what your colony makes.', steps: [
      { go: () => toColony(), el: () => sideTab('Overview'), t: 'Overview', text: 'Click the Overview tab.', wait: () => colTab === 'overview' },
      { el: () => secOf('.cv-side .cv-sec h4', 'Ready to collect'), t: 'Piling up', text: 'Mines, generators and labs fill these up over time, until storage is full. Hover a bar to see how much it holds.' },
      { el: () => q('.cv-side button', 'Collect everything'), t: 'Collect', text: 'Press Collect everything to add it all to your resources.', wait: 'click' },
      { el: () => sideTab('Mine'), t: 'Mines', text: 'On the Mine tab you choose what each mine digs. ★★★ deposits dig fastest, and rare ones need a higher-level mine.' },
    ] },
    { id: 'hab', icon: '💖', name: 'Survival', desc: 'Habitability, tiers and defense.', steps: [
      { go: () => toColony('overview'), el: () => q('.cv-hab'), t: 'Habitability', text: 'This shows how nice your colony is to live in. At Settled (40), Thriving (65) and Paradise (85) you get more building spots, more production, new buildings and new skies.' },
      { el: () => q('.cv-fac'), t: 'What makes it nicer', text: 'These add up to your habitability. Hover each one to see how to raise it.' },
      { el: () => secOf('.cv-side .cv-sec h4', 'Colonists'), t: 'Colonists & power', text: 'Buildings need workers and power. If you run short, everything slows down, so build domes and generators as you grow.' },
      { el: () => secOf('.cv-side .cv-sec h4', 'Defense'), t: 'Raiders ☠️', text: 'Growing colonies get raided. You get a warning first. If they break through they steal supplies, kill colonists and wreck buildings, and an undefended outpost can be wiped out. Your home colony always survives. Defense Turrets, shields and fighting ships keep you alive.' },
    ] },
    { id: 'research', icon: '🧪', name: 'Research', desc: 'Unlock upgrades on the tech tree.', steps: [
      { go: toCiv, el: () => navBtn('Research'), t: 'Research', text: 'Click Research.', wait: () => current === 'research' },
      { el: () => q('.cv-tree'), place: 'center', t: 'The tech tree', text: 'Six branches of upgrades that last forever. Green ones are done, glowing ones are ready, and 🔒 ones need earlier research first.' },
      { el: () => q('.cv-tech.avail') || q('.cv-tech.busy'), t: 'Take a look', text: 'Click a glowing one to see what it does.', wait: () => !!q('.cv-tcard') },
      { el: () => q('.cv-tcard'), t: 'Start researching', text: 'This shows the cost and how long it takes. Press Research if you can afford it. One research runs at a time, and Science comes from Research Labs, Moonberries and exploring.' },
    ] },
    { id: 'ships', icon: '🚀', name: 'Ships & exploring', desc: 'The Hangar and the Star Map.', steps: [
      { go: toCiv, el: () => navBtn('Hangar'), t: 'The Hangar', text: 'Click Hangar.', wait: () => current === 'hangar' },
      { el: () => q('.cv-hangar > .win:last-child'), t: 'Shipyard', text: 'Build ships here once your colony has a Spaceport. Explorers find new planets, Defenders fight aliens, and Colony Pods settle new worlds.' },
      { el: () => q('.cv-hangar > .win'), t: 'Your fleet', text: 'Each ship shows its health, stats and what it’s doing. You can upgrade, repair, repaint and rename ships here. Ships at zero health after a lost battle are destroyed, so repair them between fights.' },
      { el: () => navBtn('Star Map'), t: 'The Star Map', text: 'Now open the Star Map.', wait: () => current === 'map' },
      { el: () => [...document.querySelectorAll('.cv-pl')].find(x => vis(x) && /^Unexplored/.test(x.dataset.tip || x.title || '')), t: 'Unexplored planets ❓', text: 'Click a “?” planet, then send an Explorer to discover it. Everyone sees who found it first!' },
      { el: () => q('.cv-pl.mine'), t: 'Your colony on the map', text: 'When raiders are inbound, a planet glows red and friends can send ships to help. A Colony Pod lets you settle an explored, empty planet.' },
    ] },
    { id: 'hub', icon: '🌟', name: 'The Hub', desc: 'Daily crate, goals, trading, shop and events.', steps: [
      { go: toCiv, el: () => navBtn('Hub'), t: 'The Hub', text: 'Click Hub.', wait: () => current === 'hub' },
      { go: () => { if (hubTab !== 'today') { hubTab = 'today'; drawHub(); } }, el: () => q('.cv-crate'), t: 'Daily crate 📦', text: 'Open a free supply crate every day. Keep your streak going for bigger crates.' },
      { el: () => q('.cv-event') || secOf('.cv-hub .cv-sec h4', 'Galaxy events'), t: 'Galaxy events 🌟', text: 'Every few hours something happens. Some events give everyone a bonus, and some ask the whole galaxy to team up.' },
      { el: () => secOf('.cv-hub .cv-sec h4', 'Captain'), t: 'Captain’s Guide 🧭', text: 'Goals to try next. Finish one and claim its reward here.' },
      { el: () => hubTabBtn('Trade'), t: 'Trading', text: 'Click Trade.', wait: () => current === 'hub' && hubTab === 'trade' },
      { el: () => q('.cv-hub .cv-sec'), t: 'Swap with friends 🤝', text: 'Offer resources to everyone or one friend, or send a gift. What you offer is held safely until someone accepts.' },
      { el: () => hubTabBtn('Shop'), t: 'The shop', text: 'Click Shop.', wait: () => current === 'hub' && hubTab === 'shop' },
      { el: () => q('.cv-hub .cv-grid'), t: 'Looking good 🛍️', text: 'Spend Bubbles on skies, ship paints, hats and flags. They’re just for looks, so they never make anyone stronger.' },
      { el: () => hubTabBtn('Galaxy'), t: 'The galaxy', text: 'Click Galaxy.', wait: () => current === 'hub' && hubTab === 'galaxy' },
      { el: () => q('.cv-lead'), t: 'Leaders & news 🏆', text: 'See how everyone’s colonies are doing and catch up on galaxy news. That’s the whole tour. Have fun, Captain!' },
    ] },
  ];
  // true when the element is cut off by the screen edges or by a scrolling panel it sits in
  function hiddenFromView(e) {
    const r = e.getBoundingClientRect();
    if (r.top < 90 || r.bottom > innerHeight - 140) return true;
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (/(auto|scroll)/.test(cs.overflowY) && p.scrollHeight > p.clientHeight) {
        const pr = p.getBoundingClientRect();
        if (r.top < pr.top - 2 || r.bottom > pr.bottom + 2) return true;
      }
    }
    return false;
  }
  const tut = { ch: null, i: 0, timer: null, hi: null, box: null, onClick: null, stepEl: null, adv: false };
  function stopTutorial() {
    clearInterval(tut.timer);
    if (tut.onClick) document.removeEventListener('click', tut.onClick, true);
    tut.hi && tut.hi.remove(); tut.box && tut.box.remove();
    Object.assign(tut, { ch: null, timer: null, hi: null, box: null, onClick: null });
  }
  function startTutorial(id) {
    stopTutorial();
    closeTutMenu();
    tut.ch = CHAPTERS.find(c => c.id === id);
    tut.i = 0;
    tut.hi = el('div', { class: 'cv-tut-hi' });
    tut.box = el('div', { class: 'cv-tut' });
    document.body.append(tut.hi, tut.box);
    tut.onClick = e => {
      const s = tut.ch && tut.ch.steps[tut.i];
      if (s && s.wait === 'click' && tut.stepEl && tut.stepEl.contains(e.target)) advance(400);
    };
    document.addEventListener('click', tut.onClick, true);
    tut.timer = setInterval(tick, 250);
    runStep();
  }
  function advance(delay = 0) {
    if (tut.adv) return;
    tut.adv = true;
    setTimeout(() => { tut.adv = false; tut.i++; runStep(); }, delay);
  }
  async function runStep() {
    if (!tut.ch) return;
    const s = tut.ch.steps[tut.i];
    if (!s) return finishChapter();
    if (s.skip && s.skip()) { tut.i++; return runStep(); }
    tut.box.classList.add('busy');
    try { if (s.go) await s.go(); } catch { /* keep going */ }
    if (!tut.ch) return;
    tut.box.classList.remove('busy');
    tut.scrolled = false;
    drawBubble(s);
    tick();
  }
  function drawBubble(s) {
    const n = tut.ch.steps.length, act = s.wait && s.wait !== 'next';
    tut.box.innerHTML = '';
    tut.box.append(
      el('div', { class: 'hd' }, el('span', { class: 'ch', text: `${tut.ch.icon} ${tut.ch.name} · ${tut.i + 1}/${n}` }), el('button', { class: 'x', title: 'Leave the tutorial', text: '✕', onclick: stopTutorial })),
      el('b', { class: 't', text: s.t || '' }),
      el('p', { class: 'tx', text: s.text }),
      el('p', { class: 'miss', text: s.none || 'That isn’t on screen right now. Press Next to keep going.' }),
      el('div', { class: 'ft' },
        el('div', { class: 'dots' }, tut.ch.steps.map((_, k) => el('i', { class: k < tut.i ? 'done' : k === tut.i ? 'on' : '' }))),
        tut.i > 0 ? el('button', { class: 'btn tiny silver', text: '◀', title: 'Back', onclick: () => { do { tut.i--; } while (tut.i > 0 && tut.ch.steps[tut.i].skip && tut.ch.steps[tut.i].skip()); runStep(); } }) : null,
        el('button', { class: 'btn tiny ' + (act ? 'silver' : 'green') + ' next', text: act ? 'Skip step ▶' : tut.i === n - 1 ? 'Finish ✓' : 'Next ▶', onclick: () => advance() })),
      ...(act ? [el('div', { class: 'hint', text: '👆 Do it on the highlighted spot' })] : []));
  }
  function tick() {
    if (!tut.ch || tut.box.classList.contains('busy')) return;
    if (!inCiv()) return stopTutorial(); // they went back to chat
    const s = tut.ch.steps[tut.i];
    if (!s) return;
    const target = s.el ? s.el() : null;
    tut.stepEl = target;
    tut.box.classList.toggle('missing', !!s.el && !target);
    if (typeof s.wait === 'function' && s.wait()) return advance(350);
    if (target && !tut.scrolled) { tut.scrolled = true; try { if (hiddenFromView(target)) { const rr = target.getBoundingClientRect(); target.scrollIntoView({ block: rr.height > innerHeight * .5 ? 'start' : 'center', inline: 'nearest' }); } } catch {} }
    const b = tut.box.getBoundingClientRect(), pad = 6, M = 10;
    if (!target) {
      tut.hi.style.display = s.el ? 'none' : 'block';
      if (!s.el) Object.assign(tut.hi.style, { left: '50%', top: '50%', width: '0px', height: '0px' });
      tut.box.style.left = Math.max(M, innerWidth / 2 - b.width / 2) + 'px';
      tut.box.style.top = Math.max(M, innerHeight / 2 - b.height / 2) + 'px';
      tut.box.dataset.arrow = '';
      return;
    }
    const r = target.getBoundingClientRect();
    const box = { l: Math.max(2, r.left - pad), t: Math.max(2, r.top - pad), r: Math.min(innerWidth - 2, r.right + pad), b: Math.min(innerHeight - 2, r.bottom + pad) };
    Object.assign(tut.hi.style, { display: 'block', left: box.l + 'px', top: box.t + 'px', width: box.r - box.l + 'px', height: box.b - box.t + 'px' });
    let x, y, arrow;
    const big = (box.b - box.t) > innerHeight * .55 || s.place === 'center';
    if (big) { x = (box.l + box.r) / 2 - b.width / 2; y = Math.min(innerHeight - b.height - M, Math.max(M, (box.t + box.b) / 2 - b.height / 2)); arrow = ''; }
    else if (box.b + M + b.height < innerHeight) { x = (box.l + box.r) / 2 - b.width / 2; y = box.b + M; arrow = 'up'; }
    else if (box.t - M - b.height > 0) { x = (box.l + box.r) / 2 - b.width / 2; y = box.t - M - b.height; arrow = 'down'; }
    else if (box.l - M - b.width > 0) { x = box.l - M - b.width; y = (box.t + box.b) / 2 - b.height / 2; arrow = 'right'; }
    else { x = box.r + M; y = (box.t + box.b) / 2 - b.height / 2; arrow = 'left'; }
    x = Math.max(M, Math.min(innerWidth - b.width - M, x)); y = Math.max(M, Math.min(innerHeight - b.height - M, y));
    tut.box.style.left = x + 'px'; tut.box.style.top = y + 'px';
    tut.box.dataset.arrow = arrow;
    tut.box.style.setProperty('--ax', Math.max(14, Math.min(b.width - 14, (box.l + box.r) / 2 - x)) + 'px');
    tut.box.style.setProperty('--ay', Math.max(14, Math.min(b.height - 14, (box.t + box.b) / 2 - y)) + 'px');
  }
  async function finishChapter() {
    const ch = tut.ch, idx = CHAPTERS.indexOf(ch), nextCh = CHAPTERS[idx + 1];
    clearInterval(tut.timer); tut.timer = null;
    tut.hi.style.display = 'none';
    const r = await api('civ.tutorial', { chapter: ch.id }, { quiet: true });
    if (r.ok) setMe(r.body.me);
    const got = r.ok && r.body.got;
    ding([523, 659, 784, 1047]);
    tut.box.innerHTML = '';
    tut.box.dataset.arrow = '';
    tut.box.classList.remove('missing');
    tut.box.append(el('div', { class: 'hd' }, el('span', { class: 'ch', text: `${ch.icon} ${ch.name}` }), el('button', { class: 'x', text: '✕', onclick: stopTutorial })),
      el('b', { class: 't', text: 'Chapter complete! 🎉' }),
      el('p', { class: 'tx', text: got ? `Thanks for following along. Here’s a little something: ${amtList(got)}` : 'Nice refresher!' }),
      el('div', { class: 'ft' }, el('span', { class: 'grow' }),
        el('button', { class: 'btn tiny silver', text: 'All chapters', onclick: () => { stopTutorial(); openTutMenu(); } }),
        nextCh ? el('button', { class: 'btn tiny green', text: `Next: ${nextCh.icon} ${nextCh.name} ▶`, onclick: () => startTutorial(nextCh.id) }) : el('button', { class: 'btn tiny green', text: 'Done ✓', onclick: stopTutorial })));
    const b = tut.box.getBoundingClientRect();
    tut.box.style.left = innerWidth / 2 - b.width / 2 + 'px'; tut.box.style.top = innerHeight / 2 - b.height / 2 + 'px';
  }
  // ---------- chapter menu ----------
  function closeTutMenu() { const m = document.querySelector('.cv-tutmenu'); if (m) m.remove(); }
  async function openTutMenu() {
    closeTutMenu();
    if (!(await ensure())) return;
    const done = me.tut || [];
    const list = el('div', { class: 'body' });
    list.appendChild(el('p', { style: { fontSize: '12px', margin: '0 0 8px' }, text: 'Pick a chapter. Each one is a short tour with tips that point at the real buttons. You get a small reward the first time you finish each one.' }));
    for (const c of CHAPTERS) {
      const locked = c.id !== 'basics' && !me.home;
      list.appendChild(el('div', { class: 'cv-row' + (done.includes(c.id) ? ' dim' : '') },
        el('div', { class: 'ic', text: done.includes(c.id) ? '✅' : c.icon }),
        el('div', { class: 'grow' }, el('b', { text: c.name }), el('div', { style: { color: '#3d6584' }, text: c.desc + (ST.TUTORIAL && ST.TUTORIAL[c.id] && !done.includes(c.id) ? `  ·  🎁 ${amtList(ST.TUTORIAL[c.id])}` : '') })),
        el('div', { class: 'acts' }, el('button', { class: 'btn tiny ' + (done.includes(c.id) || locked ? 'silver' : 'green'), disabled: locked, title: locked ? 'Land your colony first (chapter 1)' : '', text: locked ? '🔒' : done.includes(c.id) ? '↺ Replay' : '▶ Start', onclick: () => startTutorial(c.id) }))));
    }
    const tipsBox = el('input', { type: 'checkbox', checked: tipsOn(), onchange: e => { try { localStorage.setItem('cvTips', e.target.checked ? 'on' : 'off'); } catch {} if (!e.target.checked) hideTip(); } });
    list.appendChild(el('label', { class: 'row', style: { fontSize: '12px', marginTop: '8px', gap: '6px' }, 'data-tip': 'Little explanations when you hover over (or press and hold) things in Star Colonies.' }, tipsBox, '💬 Show hover tips'));
    const win = el('div', { class: 'win cv-tutmenu' }, el('div', { class: 'titlebar' }, el('span', { class: 'orb' }), el('span', { class: 'grow', text: `📖 Tutorial · ${done.filter(x => CHAPTERS.some(c => c.id === x)).length} / ${CHAPTERS.length} done` }), el('button', { class: 'xbtn', text: '✕', onclick: closeTutMenu })), list);
    document.body.appendChild(win);
  }

  // ---------- live events from the server ----------
  function desktop(text) { if (window.aero) window.aero.notify('alert', '🚀 Star Colonies', text); }
  function onEvent(dt) {
    if (dt.kind === 'log') {
      if (me) me.log = [dt.entry, ...(me.log || [])].slice(0, 40);
      toast(`${dt.entry.icon} ${dt.entry.text}`, { ms: dt.entry.alert ? 9000 : 5000, err: dt.entry.alert && /heading for|got into|got past/.test(dt.entry.text) });
      ding(dt.entry.alert ? [440, 660, 440, 660] : [523, 659, 784]);
      desktop(`${dt.entry.icon} ${dt.entry.text}`);
    } else if (dt.kind === 'crops') {
      toast(`🌾 ${dt.ready} crop${dt.ready === 1 ? ' is' : 's are'} ready to harvest on ${dt.name}!`, { ms: 5000 });
      ding([880, 1175]);
      desktop(`🌾 ${dt.ready} crop${dt.ready === 1 ? ' is' : 's are'} ready to harvest on ${dt.name}!`);
    }
    if (dt.kind === 'event' && dt.event) {
      toast(`${dt.event.icon} Galaxy event: ${dt.event.name}! Open the 🌟 Hub.`, { ms: 8000 });
      ding([523, 659, 784, 1047]);
      desktop(`${dt.event.icon} Galaxy event: ${dt.event.name}! ${dt.event.desc}`);
      if (me) me.event = dt.event;
    } else if (dt.kind === 'event' && me) me.event = null;
    if (['event', 'eventprogress', 'trades'].includes(dt.kind) && current === 'hub' && $('galaxy').classList.contains('civ')) {
      clearTimeout(onEvent.h);
      onEvent.h = setTimeout(() => openHub(), 500);
    }
    if (['player', 'battle', 'invasion'].includes(dt.kind) && $('galaxy').classList.contains('civ')) {
      clearTimeout(onEvent.t);
      onEvent.t = setTimeout(() => { if (current === 'research') openResearch(); else if (current === 'hangar') openHangar(); else if (current === 'hub') openHub(); else if (current === 'map') openMap(mapSel); else if (current === 'colony' && colony) openColony(colony.planet.id); }, 400);
    }
    if (dt.kind === 'walkers' && guestFeed) guestFeed(dt.planet, dt.list || [], dt.ownerHere);
    if (dt.kind === 'pact' && pactFeed) pactFeed(dt);
    const viewing = current === 'colony' && colony && colony.own && $('galaxy').classList.contains('civ');
    if (viewing && (dt.kind === 'colony' || dt.kind === 'crops') && dt.planet === colony.planet.id) openColony(colony.planet.id);
  }

  return { openMap, openColony, openResearch, openHangar, openHub, openTutorial: openTutMenu, onEvent, reset: () => { stopTutorial(); closeTutMenu(); me = null; colony = null; mapCam = null; current = null; } };
};
