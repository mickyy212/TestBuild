// civ-ui.js: the screens for "Star Colonies" (star map, home-world picker, colony).
// The page only draws and asks; every rule and number lives on the server (civ.js).
window.AeroCiv = function (A) {
  'use strict';
  const { $, el, sv, toast, S, tone, petSVG, closeGalaxy } = A;
  // rk: the newest battle report this page has, so the server doesn't send them all again (repKey in civ.js)
  const api = (type, data = {}, opt) => { const r = me && me.reports; return A.api(type, r && r.length ? { ...data, rk: `${r[0].id}:${r[0].ts}:${r.length}` } : data, opt); };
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
  const ding = f => { if (!muted() && !document.hidden) tone(f, { gap: .06, dur: .18, vol: .07 }); }; // no game sounds while the window is minimized or hidden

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
  .cv-chip.full { background: #fff3d6; border-color: #ffc861; color: #7a4b00; }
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
  .cv-bld .nm { font-size: 10px; font-weight: 700; color: #fff; text-shadow: 0 0 2px rgba(6,50,20,.95), 0 0 2px rgba(6,50,20,.95), 0 1px 2px rgba(0,0,0,.8); margin-top: 2px; white-space: nowrap; }
  .cv-bld.building .bub { animation: cvBob 1s ease-in-out infinite; }
  @keyframes cvBob { 50% { transform: translateY(-3px); } }
  @keyframes cvBobTech { 50% { translate: 0 -3px; } } /* not transform: that one centres the card */
  .cv-colonist { position: absolute; width: 22px; height: 22px; animation: cvHop ease-in-out infinite; pointer-events: none; }
  @keyframes cvHop { 0%,100% { transform: translate(0,0); } 25% { transform: translate(8px,-6px); } 50% { transform: translate(16px,0); } 75% { transform: translate(8px,-4px) scaleX(-1); } }
  .cv-crops { position: absolute; display: flex; gap: 3px; transform: translateX(-50%); pointer-events: none; }
  .cv-crops span { display: inline-block; transform-origin: bottom center; filter: drop-shadow(0 2px 2px rgba(0,0,0,.3)); }
  .cv-pet { position: absolute; transform: translate(-50%, -100%); pointer-events: none; z-index: 2; }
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
  .cv-holders { margin: 6px 0 2px; padding: 6px 8px; border: 2px solid #1b2033; background: #f4f7ff; box-shadow: 2px 2px 0 #1b2033; font-size: 12px; }
  .cv-holders table { width: 100%; border-collapse: collapse; margin-top: 4px; }
  .cv-holders th, .cv-holders td { text-align: left; padding: 2px 6px 2px 0; }
  .cv-holders th { font-weight: 600; border-bottom: 1px solid #1b2033; }
  .cv-holders tr.tot td { border-top: 1px solid #1b2033; font-weight: 600; }
  .cv-needs { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
  .cv-wants { display: flex; align-items: center; gap: 6px; border: 1px solid rgba(255,255,255,.9); background: rgba(255,255,255,.82); color: #1d4f74; border-radius: 999px; padding: 3px 10px 3px 6px; font: 12px/1.3 inherit; cursor: pointer; box-shadow: 0 2px 6px rgba(0,40,90,.2); text-align: left; }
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
  .cv-g2 p { margin: 0 0 10px; } .cv-g2 ul { margin: 4px 0 10px; padding-left: 20px; } .cv-g2back { margin: 4px 0 12px; padding: 8px 10px; background: #eaffdf; border: 2px solid #3c8f10; color: #10304f; } .cv-g2back small { display: block; margin-top: 4px; }
  #galaxy.civ .gx-bar:has(.cv-g2btn) .title { display: none; } .cv-g2go { background: #c0392b; color: #fff; }
  .cv-tutmenu .body { overflow-y: auto; padding: 10px 12px; background: rgba(255,255,255,.95); min-height: 0; }
  .cv-tutbtn { background: linear-gradient(#fff6c8, #ffd34d) !important; color: #6b4a00 !important; }
  /* phase 5-6 */
  .cv-scene.candy { background: linear-gradient(#ff9ed2 0%, #ffc4e6 40%, #a8e4ff 80%); }
  .cv-scene.dawn { background: linear-gradient(#2a2158 0%, #7a3a78 35%, #e8684a 65%, #ffc46a 88%); }
  .cv-look { position: absolute; z-index: 1; pointer-events: none; transform: translate(-50%, -100%); } .cv-look img { display: block; width: 80px; image-rendering: pixelated; filter: drop-shadow(0 3px 2px rgba(0,30,60,.35)); }
  .cv-scene.forge { background: linear-gradient(#3a1430 0%, #b23c3c 40%, #e8703a 65%, #ffe08a 90%); }
  .cv-scene.starfall { background: linear-gradient(#0a0520 0%, #3a1f7a 45%, #6a3cbf 70%, #f0dcff 95%); }
  .cv-scene.ion { background: linear-gradient(#0b1030 0%, #1d2a66 40%, #4b3fa8 70%, #7fd0ff 92%); }
  .cv-scene.sakura { background: linear-gradient(#ffd1e3 0%, #fff0f5 50%, #d6f0ff 85%); }
  .cv-scene.museum { background: linear-gradient(#0b1238 0%, #3a2f80 40%, #d88a6a 75%, #ffd08a 100%); }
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
  .cv-walk-say { position: absolute; left: 50%; top: calc(100% + 4px); transform: translateX(-50%) scale(.6); opacity: 0; pointer-events: none; z-index: 8; transition: .2s; background: #fff; border: 2px solid #1b2033; padding: 3px 7px; font: 700 11px sans-serif; color: #1b2033; white-space: nowrap; box-shadow: 2px 2px 0 rgba(0,0,0,.25); }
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
  /* stage 34: visitors on a colony: tourists, and the CEO of a player's business (twice a colonist's size, with an offer to click) */
  .cv-visit { position: absolute; transform: translate(-50%, -100%); z-index: 3; pointer-events: none; filter: drop-shadow(0 3px 2px rgba(0,30,60,.35)); }
  .cv-visit .who { position: absolute; left: 50%; top: -14px; transform: translateX(-50%); font: 700 9px sans-serif; color: #fff; text-shadow: 0 1px 2px #000; white-space: nowrap; }
  .cv-visit .grp { display: flex; gap: 1px; line-height: 0; }
  .cv-ceo-walk { pointer-events: auto; cursor: pointer; z-index: 5; }
  .cv-ceo-walk .who { top: -16px; font-size: 10px; color: #ffe27a; }
  .cv-ceo-walk .who.offer { animation: cvCeoPing 1.4s ease-in-out infinite; }
  .cv-ceo-walk svg { display: block; image-rendering: pixelated; }
  .cv-ceo-walk.moving svg { animation: cvCeoBob .45s steps(2) infinite; }
  .cv-ceo-walk:hover svg { filter: drop-shadow(0 0 4px #ffd84a); }
  @keyframes cvCeoBob { 50% { transform: translateY(-2px); } }
  @keyframes cvCeoPing { 50% { color: #fff; } }
  .cv-ceo-pop { width: min(340px, calc(100vw - 24px)); padding: 12px 14px; border-radius: 14px; background: linear-gradient(#fffaf0, #f3ecff); border: 2px solid #5b3aa0; font-size: 12px; color: #1d1436; box-shadow: 0 10px 30px rgba(0,0,0,.35); }
  .cv-ceo-pop h3 { margin: 0 0 6px; font-size: 15px; display: flex; align-items: center; gap: 8px; }
  .cv-ceo-pop p { margin: 4px 0; line-height: 1.4; }
  .cv-ceo-pop .row { display: flex; gap: 6px; justify-content: flex-end; margin-top: 10px; }
  .cv-ceo .cv-ceoform { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; margin: 2px 0 6px; }
  .cv-ceo .cv-ceoform select, .cv-ceo .cv-ceoform input { font-size: 11px; max-width: 150px; }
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
  .cv-colonist.cv-kid > span > svg { zoom: 1; } .cv-colonist.cv-kid .hat { top: -5px; } /* stage 27: kids have their own sprite */
  .cv-folk a { color: var(--aqua-deep); text-decoration: none; } .cv-folk a:hover { text-decoration: underline; } .cv-folk a.kid { font-weight: 700; }
  .cv-citizen { width: min(420px, calc(100vw - 20px)); } .cv-citizen .face { width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center; flex: none; background: radial-gradient(circle at 35% 25%, #fff 0 12%, #e6f6ff 40%, #bfe6ff); border: 2px solid #fff; box-shadow: 0 2px 8px rgba(0,40,90,.25); } .cv-citizen .face > * { zoom: 2; }
  .cv-stages { display: flex; gap: 4px; margin: 6px 0 10px; } .cv-stages > div { flex: 1; text-align: center; font-size: 11px; font-weight: 700; padding: 4px 2px; border-radius: 9px; background: rgba(255,255,255,.85); border: 1px solid rgba(160,200,230,.7); color: var(--ink-soft); } .cv-stages > div.on { background: #eaffdf; border-color: #61c235; color: #23630f; } .cv-stages span { display: block; font-size: 18px; }
  .cv-cheer { display: flex; gap: 8px; align-items: center; padding: 8px 10px; border-radius: 12px; background: linear-gradient(#fff0f7, #ffe0ef); border: 1px solid #ffb3d4; margin-bottom: 10px; font-size: 12px; }
  .cv-cheer .grow { flex: 1; } .cv-cheered { font-size: 12px; margin: 4px 0; padding: 4px 8px; border-radius: 8px; background: #ffe0ef; color: #8a1f55; font-weight: 700; }
  .cv-cheerbadge { display: table; margin-top: 4px; padding: 2px 9px; border-radius: 999px; background: #ffe0ef; color: #8a1f55; font-size: 12px; font-weight: 700; text-shadow: none; }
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
  .cv-tech.busy { background: linear-gradient(#fff6c8, #ffd34d); color: #6b4a00; animation: cvBobTech 1.2s ease-in-out infinite; }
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
  /* ---- ultralight update: clipping fixes ---- */
  #galaxy.civ .gx-bar { z-index: 7; }
  #galaxy.civ .cv-res { z-index: 4; }
  .cv-bld .bub { zoom: var(--z, 1); }
  html.px .ph-moon.pxmoon::before, html.px .ph-moon.pxmoon::after { display: none; }
  html.px .ph-moon.pxmoon img { border: 0; background: none; outline: 0; }
  .cv-bld .nm { max-width: 92px; overflow: hidden; text-overflow: ellipsis; }
  html.px .cv-bld .bub.pxb .lv { right: 8%; top: auto; bottom: 2px; border-radius: 0; border: 2px solid #1b2033; line-height: 13px; height: 17px; }
  .cv-scene .ph-alert.top { width: max-content; left: calc(var(--open, 100%) / 2); max-width: calc(var(--open, 100vw) - 24px); box-sizing: border-box; }
  .cv-scene .ph-alert.top > span:not(.ufo-mini) { min-width: 0; }
  .cv-scene .cv-pbar { width: max-content; left: calc(var(--open, 100%) / 2); max-width: calc(var(--open, 100vw) - 24px); box-sizing: border-box; flex-wrap: wrap; justify-content: center; }
  .cv-scene .title { max-width: calc(var(--open, 100vw) - 32px); }
  .cv-scene.hasbar .title { bottom: 64px; }
  body:has(#galaxy.civ .cv-side) #toasts { right: var(--toast-r, 18px); bottom: 64px; } /* beside the colony panel, not over its buttons */
  html.px .ph-bcard .ic { display: grid; place-items: center; position: static; margin: 0; width: 44px; height: 44px; flex: none; border: 0; border-radius: 0; background: none; box-shadow: none; }
  html.px .cv-row.ph-bcard { flex-direction: row; flex-wrap: wrap; align-items: flex-start; padding: 8px; gap: 6px 8px; }
  html.px .ph-bcard .grow { flex: 1; padding: 0; min-height: 44px; }
  html.px .ph-bcard .acts { flex: 1 1 100%; padding: 0; gap: 5px; }
  html.px .cv-hangar > .win > .titlebar, html.px .cv-rpanel > .titlebar, html.px .cv-hub > .titlebar { padding: 5px 10px; color: #fff; }
  /* ---- ultralight update: new controls ---- */
  .cv-preps { display: grid; gap: 5px; margin-top: 7px; }
  .cv-prep { display: block; text-align: left; width: 100%; padding: 5px 8px; border: 1px solid #8fc1e3; border-radius: 6px; background: linear-gradient(#fff, #f3faff 55%, #e2f2fd); box-shadow: inset 0 0 0 1px rgba(255,255,255,.9), 0 1px 2px rgba(20,80,130,.18); color: #10304f; font: 12px/1.35 inherit; font-family: inherit; cursor: pointer; }
  .cv-prep:hover { background: linear-gradient(#fffdf2, #fff1b8); border-color: #e3b23c; }
  .cv-prep b { display: block; }
  .cv-prep small { color: #8a1d0c; }
  .cv-prep.chosen { background: linear-gradient(#f6fff0, #dcf8cb); border-color: #5cae2f; cursor: default; }
  .cv-hint { font-size: 12px; margin: 4px 0; padding: 3px 7px; background: rgba(255,255,255,.75); border-left: 3px solid #ffb03a; }
  .cv-odds { font-size: 12px; margin: 4px 0; } .cv-odds b { font-size: 14px; } .cv-odds.good b { color: #2f7d14; } .cv-odds.mid b { color: #8a5a00; } .cv-odds.bad b { color: #b3301a; }
  .cv-prep i { font-style: normal; font-weight: 700; color: #1f5f9e; } .cv-prep:disabled { opacity: .6; cursor: default; background: #fff; }
  .cv-nest { border: 2px solid #ff9f80; background: linear-gradient(#fff8f4, #ffe9df); }
  .cv-ark { padding: 10px; border-radius: 14px; border: 2px solid #7a3cff; background: linear-gradient(#f4efff, #e2d6ff); }
  .cv-ark .h { display: flex; gap: 10px; align-items: center; } .cv-ark .h .grow { flex: 1; } .cv-ark .big { font-size: 36px; } .cv-ark h4 { margin: 0; color: #4b2f9e; font-size: 15px; }
  .cv-signal { margin-top: 6px; padding: 6px 8px; border-radius: 8px; background: #1b1440; color: #d8ccff; font-size: 12px; }
  .cv-monument { border: 2px solid #d8b23c; background: linear-gradient(#fffbea, #fff1c2); }
  .cv-exch { border: 2px solid #1f5f9e; background: linear-gradient(#f0f6ff, #dde9fb); } .cv-war { border: 2px solid #b3301a; background: linear-gradient(#fff4f0, #ffe0d6); }
  .cv-tick { display: grid; grid-template-columns: 2.2fr 1.4fr; gap: 2px 8px; align-items: center; padding: 5px 0; border-bottom: 1px solid rgba(0,0,0,.08); font-size: 12px; }
  .cv-tick.broke { opacity: .75; } .cv-tick .tk { font: 700 11px monospace; margin: 0 4px; padding: 0 4px; background: #1b2033; color: #fff; } .cv-tick .px b { font-size: 14px; }
  .cv-tick .up { color: #2f7d14; } .cv-tick .down { color: #b3301a; } .cv-spark { width: 70px; height: 20px; vertical-align: middle; margin-left: 4px; }
  .cv-tick .act { display: flex; gap: 4px; align-items: center; } .cv-qty { width: 56px; } .cv-tag { font-size: 10px; font-weight: 700; margin-left: 4px; padding: 0 5px; background: #fff6cf; border: 1px solid #d8b23c; }
  .cv-players { border: 3px solid #d9a11e; background: linear-gradient(#fffbe8, #ffeeb8); padding: 8px 10px; margin: 0 0 12px; box-shadow: 0 0 0 2px #fff6cf, 0 3px 12px rgba(190,130,0,.35); } .cv-players > h4 { margin: 0 0 2px; color: #7a4b00 !important; }
  .cv-players .cv-tick { background: #fff; border: 1px solid #e3bf5e; border-left: 5px solid #d9a11e; padding: 7px 8px; margin-top: 6px; } .cv-players .cv-tick.mine { border-left-color: #2f7d14; background: #f6fff0; }
  .cv-owner { display: inline-block; font-size: 11px; font-weight: 700; margin-left: 4px; padding: 0 6px; background: #d9a11e; color: #2b1a00; } .cv-tick.mine .cv-owner { background: #2f7d14; color: #fff; } .cv-upthere { padding: 6px 0; color: #7a4b00; font-size: 12px; }
  .cv-tag.booming { background: #eaffdf; border-color: #3c8f10; } .cv-tag.slow { background: #ffe9df; border-color: #ff9f80; }
  .cv-city { border: 2px solid #1b2033; background: #fff; margin: 6px 0; } .cv-city > .hd { display: flex; align-items: center; gap: 8px; padding: 6px 8px; cursor: pointer; font-size: 12px; flex-wrap: wrap; }
  .cv-city > .hd .gr { flex: 1; min-width: 150px; } .cv-city > .hd b { font-size: 14px; } .cv-city .in { padding: 0 8px 8px; } .cv-city .up { color: #2f7d14; font-weight: 700; } .cv-city .down { color: #b3301a; font-weight: 700; }
  .cv-city svg.big { display: block; width: 100%; height: 96px; background: #f4f8ff; border: 1px solid #cfdcf0; margin-bottom: 4px; } .cv-city svg.big text { font: 700 9px monospace; fill: #51657a; }
  .cv-tag.rally { background: #eaffdf; border-color: #3c8f10; } .cv-tag.panic { background: #ffe0d6; border-color: #b3301a; } .cv-tag.cooling, .cv-tag.steady { background: #eef3fa; border-color: #9db4cc; }
  .cv-tick.live { grid-template-columns: 1.8fr 1.5fr; } .cv-tick.live .own, .cv-tick.live .act { grid-column: 1 / -1; } .cv-tick.live .act { flex-wrap: wrap; } .cv-life { font-size: 13px; font-weight: 700; margin: 4px 0; }
  .cv-rum, .cv-news { font-size: 12px; margin: 3px 0; } .cv-news.bad { color: #b3301a; } .cv-news.good { color: #2f7d14; } .cv-news.war { color: #7a3cff; }
  .cv-paper { margin-top: 6px; padding: 6px 8px; background: #fffbea; border: 1px solid #d8b23c; font-size: 12px; } .cv-paper .lead { font-weight: 700; margin: 3px 0; }
  .cv-rallyshade { position: fixed; inset: 0; background: rgba(10,14,30,.55); z-index: 9000; display: flex; align-items: center; justify-content: center; }
  .cv-rally { width: 340px; padding: 10px; background: #f0f6ff; border: 2px solid #1f5f9e; font-size: 12px; } .rg-lanes { position: relative; height: 220px; background: #1b2033; overflow: hidden; border-bottom: 4px solid #ffb03a; }
  .rg-note { position: absolute; width: 15%; text-align: center; font-size: 24px; color: #fff; transform: translateY(-50%); } .rg-pads { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; margin: 6px 0; }
  .rg-pad { font-size: 22px; padding: 4px; } .rg-score { font-weight: 700; margin-bottom: 4px; }
  .cv-market { border: 2px solid #3c8f10; background: linear-gradient(#f4fff0, #e2f7d8); }
  .cv-mkt > div { display: grid; grid-template-columns: 1.1fr 1.3fr 1.1fr; gap: 6px; align-items: center; padding: 3px 0; border-bottom: 1px solid rgba(0,0,0,.08); font-size: 12px; }
  .cv-sellbox { display: grid; gap: 3px; min-width: 0; } .cv-sellbox .r { display: flex; gap: 3px; } .cv-selln, .cv-buyn { flex: 1; min-width: 0; width: 60px; font: inherit; padding: 2px 4px; border: 2px solid #1b2033; box-sizing: border-box; }
  .cv-mkt > div.h { font-weight: 700; } .cv-mkt small { color: #5c7086; }
  .cv-pl .cv-arkmark { font-size: 20px; }
  /* month 1: ranks, weekly goals, standing orders, the away report */
  .cv-rank { cursor: help; } .cv-ranks { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-bottom: 8px; }
  .cv-ranks > div { text-align: center; padding: 6px 4px; border-radius: 6px; border: 1px solid #a9c3d8; background: #eef3f8; color: #5c7086; font-size: 11px; }
  .cv-ranks > div > b { display: block; font-size: 13px; } .cv-ranks > div > span { display: block; font-size: 24px; }
  .cv-ranks > div.got { border-color: #3c8f10; background: #eaffdf; color: #10304f; } .cv-ranks > div.next { border-color: #e3b23c; background: #fff6cf; color: #10304f; }
  .cv-month .cv-bar { margin: 4px 0 2px; } .cv-lvl { font-size: 10px; font-weight: 700; padding: 0 6px; margin-left: 6px; color: #fff; background: #3c8f10; } .cv-lvl.hard { background: #1f5f9e; } .cv-lvl.heroic { background: #b3301a; }
  .cv-elite .cv-row.on { outline: 2px solid #1f5f9e; } .cv-elite select { max-width: 100%; } .cv-eplan { margin-top: 8px; border-top: 1px solid #8fc1e3; padding-top: 8px; font-size: 12px; }
  .cv-eplan h5 { margin: 8px 0 4px; font-size: 12px; } .cv-eplan .cv-pick { margin-top: 2px; max-height: 190px; overflow-y: auto; } .cv-eplan .cv-prep { margin-top: 4px; } .cv-eplan .cv-prep i.bad { color: #b3301a; } .cv-eplan .cv-prep i.good { color: #2f7d14; }
  .cv-orders { margin-top: 8px; } .cv-orders .cv-prep { margin-top: 4px; } .cv-orders table { width: 100%; border-collapse: collapse; font-size: 12px; margin: 6px 0; }
  .cv-orders th, .cv-orders td { text-align: center; padding: 2px 3px; border-bottom: 1px solid rgba(0,60,120,.15); } .cv-orders th:first-child, .cv-orders td:first-child { text-align: left; }
  .cv-orders td svg, .cv-orders td img { vertical-align: middle; margin-right: 4px; } .cv-orders td.best { font-weight: 700; color: #2f7d14; } .cv-orders .on { background: #eaffdf; }
  .cv-why { color: #3d6584; } .cv-reason { font-weight: 700; color: #8a3b12; margin: 2px 0; } .cv-scout { border: 1px solid #8fc1e3; border-radius: 6px; padding: 4px 6px; margin: 6px 0; background: #eef3f8; box-shadow: 0 1px 2px rgba(20,80,130,.18); } .cv-scout.easy { background: #e6f6dc; } .cv-scout.tough { background: #fbe3dc; } .cv-chart td { vertical-align: top; } .cv-chart .cv-hint { font-size: 11px; } .cv-tough { display: inline-block; font-size: 11px; font-weight: 700; padding: 0 6px; margin-left: 6px; color: #fff; background: #b3301a; }
  .cv-away { width: min(540px, calc(100vw - 20px)); } .cv-away .foot { padding: 8px 12px; text-align: right; background: rgba(255,255,255,.95); }
  .cv-sig { position: absolute; transform: translate(-50%, -50%); width: 34px; height: 34px; z-index: 2; cursor: pointer; display: grid; place-items: center; font-size: 19px; background: #eaf7ff; border: 2px solid #19a7e0; }
  .cv-sig::after { content: ''; position: absolute; inset: -7px; border: 2px solid #9fe3ff; opacity: .7; animation: cvSig 2.4s infinite steps(6); pointer-events: none; }
  @keyframes cvSig { from { transform: scale(.75); opacity: .8; } to { transform: scale(1.35); opacity: 0; } }
  .cv-sig .st { position: absolute; top: 100%; left: 50%; transform: translateX(-50%); margin-top: 2px; font-size: 10px; line-height: 1; color: #ffe27a; white-space: nowrap; text-shadow: 0 1px 2px #000; }
  .ph-side .cv-card.sig { max-height: 78%; } .ph-side .cv-card.sig ~ .ph-scard:not(.grow) { display: none; } .cv-opt.mini { padding: 4px 7px; margin-bottom: 3px; } .cv-sig.been { opacity: .6; filter: grayscale(.8); } .cv-sig.been::after { display: none; } .cv-sig.mine { border-color: #ffe27a; } .cv-sig.sel { box-shadow: 0 0 0 3px #fff; }
  @media (prefers-reduced-motion: reduce) { .cv-sig::after { animation: none; transform: none; } }
  .cv-exp { border: 2px solid #8f9bf0; background: linear-gradient(#f6f7ff, #e6eaff); }
  .cv-opt { display: block; width: 100%; text-align: left; font: inherit; font-size: 12px; margin: 0 0 5px; padding: 6px 8px; background: #fff; border: 2px solid #8e9fb5; color: #10304f; }
  button.cv-opt { cursor: pointer; } button.cv-opt:hover { border-color: #19a7e0; background: #f0faff; } button.cv-opt:disabled { opacity: .6; cursor: default; }
  .cv-opt .top { display: flex; gap: 6px; align-items: baseline; } .cv-opt .top b { flex: 1; font-size: 13px; } .cv-opt .pc { font-weight: 700; white-space: nowrap; }
  .cv-opt .pc.good { color: #2f7d14; } .cv-opt .pc.mid { color: #8a5a00; } .cv-opt .pc.bad { color: #b3301a; } .cv-opt small { display: block; color: #3d6584; font-size: 11.5px; }
  .cv-supply { border: 2px solid #e0a53a; background: linear-gradient(#fffdf4, #fff1cf); }
  .cv-order { margin-top: 8px; padding: 8px 10px; background: #fff; border: 2px solid #d9b36a; } .cv-order .q { font-size: 12px; margin: 2px 0 6px; } .cv-order .ft { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; font-size: 12px; margin-top: 6px; }
  .cv-wants { display: flex; gap: 6px; flex-wrap: wrap; } .cv-wants .n { display: flex; gap: 6px; align-items: center; padding: 3px 7px; font-size: 12px; background: #f4f8fc; border: 2px solid #8e9fb5; } .cv-wants .n.ok { background: #eaffdf; border-color: #3c8f10; }
  .cv-msets { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 10px; } .cv-mset { padding: 8px 10px; background: #f7f3ea; border: 2px solid #8a7a5a; } .cv-mset.done { background: linear-gradient(#fffbe8, #ffe9a8); border-color: #c8901c; }
  .cv-mset h4 { margin: 0; } .cv-mset .pk { font-size: 12px; margin: 2px 0 6px; color: #5a4a2a; } .cv-mset.done .pk { color: #2f7d14; font-weight: 700; }
  .cv-find { display: flex; gap: 8px; align-items: center; padding: 4px 0; font-size: 12px; border-top: 1px solid #d8ccb4; } .cv-find .ic { flex: 0 0 30px; height: 30px; display: grid; place-items: center; font-size: 19px; background: #fff; border: 2px solid #8a7a5a; } .cv-find.no { color: #6b6250; } .cv-find.no .ic { background: #e2dac8; } .cv-find small { display: block; color: #5a4a2a; }
  .cv-recap h4 { margin: 10px 0 3px; font-size: 13px; color: #0b5c94; } .cv-recap h4:first-child { margin-top: 0; } .cv-recap .ln { font-size: 13px; line-height: 1.5; } .cv-recap .ft { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 12px; }
  .cv-alertok { font-size: 12px; font-weight: 700; color: #2f7d14; }
  .cv-plot.wilted { filter: saturate(.45); }
  .cv-tech.shut { background: repeating-linear-gradient(45deg, #e6ebf0 0 7px, #d3dbe4 7px 14px); color: #7d8fa3; opacity: .8; }
  .cv-or { position: absolute; transform: translate(-50%, -50%); font: 700 10px/16px sans-serif; padding: 0 6px; background: #fff; border: 1px solid #8e9fb5; color: #3d6584; }
  .cv-proj { border: 2px solid #7fc4ea; background: linear-gradient(#f2fbff, #dff3ff); }
  .cv-paths { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible; }
  .cv-paths path { fill: none; stroke-linejoin: round; }
  .cv-paths .edge { stroke: rgba(90,66,36,.28); stroke-width: 11; } .cv-paths .way { stroke: #ecd9ae; stroke-opacity: .85; stroke-width: 7; }
  html.px .cv-paths path { shape-rendering: crispEdges; stroke-linejoin: miter; stroke-linecap: square; } html.px .cv-paths .edge { stroke: #7a5a34; stroke-opacity: .55; stroke-width: 12; } html.px .cv-paths .way { stroke: #e6cf9c; stroke-opacity: 1; stroke-width: 8; } html:not(.px) .cv-paths { display: none; } /* the classic ground is a photo */
  .cv-colonist[data-doing] { z-index: 1; transition: opacity .3s; } .cv-colonist.still { animation-play-state: paused; } .cv-colonist.inside { opacity: 0; pointer-events: none; }
  .cv-daylight { position: absolute; inset: 0; pointer-events: none; z-index: 1; }
  .cv-colonist.named { pointer-events: auto; cursor: help; }
  .cv-colonist.wk { animation: none; } .cv-colonist.wk > img, .cv-colonist.wk > svg { transition: transform .15s; } .cv-colonist.wk .ft { transition: transform .08s; }
  @media (max-width: 1060px) { #galaxy.civ .gx-bar .title { display: none; } }
  @media (max-width: 1140px) { #galaxy.civ .gx-bar .title { font-size: 15px !important; } .cv-nav { flex-wrap: wrap; justify-content: center; gap: 0; } #galaxy.civ .gx-bar { gap: 2px; padding-left: 8px; padding-right: 8px; } #galaxy.civ .gx-bar .btn { padding-left: 5px; padding-right: 5px; } }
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
  const buildCost = (cost, L) => { // stage 20: upper levels take Money too (the same rule as buildCost in civ.js)
    const c = scaleCost(cost, L), U = ST.CFG.upMoney; if (U && L >= U.buildFrom) c.money = (c.money || 0) + Math.round(U.build * Math.max(c.metal || 0, c.food || 0, c.minerals || 0));
    const Q = ST.CFG.upRare; if (Q && L >= Q.from) { const top = Math.max(c.metal || 0, c.food || 0, c.minerals || 0); c.crystal = (c.crystal || 0) + Math.round(Q.crystal * top); if (L >= ST.CFG.maxLevel) c.quantum = (c.quantum || 0) + Math.max(1, Math.round(Q.quantum * top)); } // stage 24
    return c;
  };
  const cutCost = (cost, off) => (off ? Object.fromEntries(Object.entries(cost).map(([k, v]) => [k, Math.max(1, Math.round(v * (1 - off)))])) : cost); // what a business perk takes off (like scaleAmt in civ.js)
  const perkOff = k => (me && me.off && me.off[k]) || 0;
  const labOf = id => (String(id).startsWith('deep:') ? ST.DEEP[id.slice(5)] : ST.TECH[id]);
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
  function setMe(m) { if (m) me = m.reports || !me ? m : { ...m, reports: me.reports }; }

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
  // the classic look puts the planet in its own box beside the panel; the pixel look runs the planet under the panel
  const boxed = () => framed() && $('galaxy').classList.contains('ph');
  // pixel stage 3: pixel sprites from tools/pixel-civ.js when the pixel look is on (html.px)
  const PX = () => document.documentElement.classList.contains('px');
  const pxImg = (name, w, h, cls = '') => el('img', { class: 'px-spr ' + cls, src: '/art/' + name + '.png', alt: '', draggable: 'false', style: { width: w + 'px', height: (h || w) + 'px' } });
  // a smooth line as pixel steps of g screen pixels (the colony road, the research lines)
  const stepLine = (d, g = 4) => {
    const p = sv('path', { d }), n = p.getTotalLength(); let x, y, out = '';
    for (let s = 0; s <= n; s += g / 2) {
      const q = p.getPointAtLength(s), a = Math.round(q.x / g) * g, b = Math.round(q.y / g) * g;
      out += out ? (a !== x ? `H${a}` : '') + (b !== y ? `V${b}` : '') : `M${a} ${b}`; x = a; y = b;
    }
    return out || d;
  };
  const PX_PLANETS = ['lush', 'ocean', 'crystal', 'desert', 'frozen', 'volcanic', 'mystery'];
  function planetArt(p, size = 40, { face = true } = {}) {
    if (PX()) {
      const d = el('div', { class: 'cvp pxp' + (p.explored === false ? ' unknown' : ''), style: { width: size + 'px', height: size + 'px', filter: p.hue && p.explored !== false ? `hue-rotate(${p.hue}deg)` : '' } });
      d.appendChild(pxImg('px-pl-' + (p.explored === false ? 'unknown' : PX_PLANETS.includes(p.type) ? p.type : 'ocean'), size));
      if (p.explored === false) { d.appendChild(el('div', { class: 'q', style: { fontSize: size * .45 + 'px' }, text: '?' })); return d; }
      if (p.ring) d.append(...AeroPixel.ring(size));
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
    sv('ellipse', { class: 'ft l', cx: 5.6, cy: 15, rx: 1.9, ry: 1, fill: `hsl(${hue} 60% 42%)` }), sv('ellipse', { class: 'ft r', cx: 10.4, cy: 15, rx: 1.9, ry: 1, fill: `hsl(${hue} 60% 42%)` }),
    sv('ellipse', { cx: 8, cy: 10, rx: 6, ry: 5.5, fill: `hsl(${hue} 80% 65%)`, stroke: '#fff', 'stroke-width': .8 }),
    sv('circle', { cx: 6, cy: 9.5, r: 1, fill: '#10304f' }), sv('circle', { cx: 10, cy: 9.5, r: 1, fill: '#10304f' }),
    sv('path', { d: 'M6.5 12 Q8 13 9.5 12', stroke: '#10304f', 'stroke-width': .7, fill: 'none' }),
    sv('line', { x1: 8, y1: 4.5, x2: 8, y2: 2, stroke: '#fff', 'stroke-width': .8 }), sv('circle', { cx: 8, cy: 1.8, r: 1, fill: '#ffe066' }));

  // citizen lives (stage 27): kids are short, with a bobble antenna and a star on the chest; babies float in a little bubble pod
  const folkSprite = (suit, age) => PX() ? (age < 4 ? pxImg('px-baby-' + suit, 21, 21, 'cv-baby') : age < 12 ? pxImg('px-kid-' + suit, 16.5, 21, 'cv-cn') : pxImg('px-cn-' + suit, 18, 24, 'cv-cn'))
    : el('span', { style: { zoom: age < 12 ? .7 : 1, display: 'inline-block' } }, colonistSVG(suit * 60 + 10));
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
    root.appendChild(el('div', { class: 'gx-bar' }, el('span', { class: 'title', text: title }), nav(kind), me && me.admin ? el('button', { class: 'btn small cv-g2btn', title: 'Admin only: reset Star Colonies for everyone (Galaxy 2.0).', onclick: openGalaxy2 }, '🌌', el('span', { class: 'lbl', text: ' Galaxy 2.0' })) : null, el('button', { class: 'btn small cv-tutbtn', title: 'A guided tour of Star Colonies, with tips that point at the real buttons.', onclick: () => openTutMenu() }, '📖', el('span', { class: 'lbl', text: ' Tutorial' })), el('button', { class: 'btn small silver cv-back', title: 'Back to Chat', onclick: () => { current = null; closeGalaxy(); } }, '✕', el('span', { class: 'lbl', text: ' Back to Chat' }))));
    setTimeout(showAway);
    return root;
  }
  // raids you missed, told once. It waits while the tutorial (or another window) is open, and comes back if you leave without reading it.
  let awayRead = 0;
  function showAway() {
    const a = me && me.away;
    if (!a || a.to <= awayRead || tut.ch || !inCiv() || document.querySelector('.cv-tutmenu')) return;
    const list = (me.reports || []).filter(x => a.ids.includes(x.id)), won = list.filter(x => x.won).length, n = list.length;
    const done = async () => { awayRead = a.to; closeTutMenu(); const r = await api('civ.awayseen', {}, { quiet: true }); if (r.ok) setMe(r.body.me); };
    if (!n) return done();
    const sum = key => { const o = {}; for (const x of list) for (const [k, v] of Object.entries(x[key] || {})) o[k] = (o[k] || 0) + v; return amtList(o); };
    const got = sum('loot'), lost = sum('lost'), killed = list.reduce((t, x) => t + (x.killed || 0), 0);
    hideTip(); // the help bubble of the button you just clicked would lie on top
    document.body.appendChild(el('div', { class: 'win cv-tutmenu cv-away' }, el('div', { class: 'titlebar' }, el('span', { class: 'orb' }), el('span', { class: 'grow', text: `🌙 While you were away · ${fmtDur(a.to - a.from)}` }), el('button', { class: 'xbtn', text: '✕', onclick: done })),
      el('div', { class: 'body' },
        el('p', { style: { margin: '0 0 8px', fontSize: '13px' } }, el('b', { text: `${n} raid${n === 1 ? '' : 's'}: ${won} held, ${n - won} lost.` }), got ? ` You won ${got}.` : '', lost ? ` They took ${lost}.` : '', killed ? ` ${killed} colonist${killed === 1 ? '' : 's'} died${list.some(x => x.lostFolk) ? ': ' + list.flatMap(x => x.lostFolk || []).map(x => x.name).join(', ') + '. The kids are all safe' : ''}.` : ''),
        list.map(reportCard)),
      el('div', { class: 'foot' }, el('button', { class: 'btn small green', text: 'Got it', onclick: done }))));
  }
  // each player's own color on the star map: the same for everyone who looks, picked from their name
  const ownerColor = k => { let h = 0; for (const c of String(k).toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0; return `hsl(${h % 360}, 75%, 32%)`; };
  const rankTag = id => { const k = (ST.RANKS || []).find(x => x.id === id); return k ? el('span', { class: 'cv-rank', title: `Rank: ${k.name}`, text: ` ${k.icon}` }) : null; };
  // Galaxy 2.0: the admin's button (only the admin gets me.admin, and the server checks again). It says what goes, and asks twice.
  function openGalaxy2() {
    closeTutMenu();
    const li = t => el('li', { text: t }), seed = me.seed;
    const go = el('button', { class: 'btn cv-g2go', text: '🌌 Yes, reset it for everyone', onclick: async e => {
      e.target.disabled = true;
      const r = await api('civ.galaxy2', { confirm: 'RESET', seed }); if (!r.ok) { e.target.disabled = false; return; }
      setMe(r.body.me); closeTutMenu(); ding([523, 659, 784, 1047]);
      openFound();
    } });
    go.style.display = 'none';
    const win = el('div', { class: 'win cv-tutmenu cv-g2' }, el('div', { class: 'titlebar' }, el('span', { class: 'orb' }), el('span', { class: 'grow', text: '🌌 Start Galaxy 2.0' }), el('button', { class: 'xbtn', text: '✕', onclick: closeTutMenu })),
      el('div', { class: 'body' },
        el('p', { text: 'This resets Star Colonies for every player, at once. It can’t be undone from here.' }),
        el('b', { text: 'Gone for everyone' }),
        el('ul', {}, li('Colonies, buildings, research, resources, ships and farm upgrades.'), li('The map, contracts, projects, quests, trophies, looks, ranks and goals.'), li('Bubbles: every account goes back to what a new player starts with.')),
        el('b', { text: 'Kept' }),
        el('ul', {}, li('AeroChat itself: accounts, friends, messages and rooms. Pets and things bought in the shop.')),
        el('div', { class: 'cv-g2back' }, el('b', { text: 'Nothing is refunded.' }), el('small', { text: 'The old world and the accounts are backed up on the server first. If either backup fails, nothing happens.' })),
        el('button', { class: 'btn cv-g2ask', text: 'Reset Star Colonies…', onclick: e => { e.target.style.display = 'none'; go.style.display = ''; } }), go));
    document.body.appendChild(win);
  }
  // On a phone the game is its menus: Home (the check-in), Hub, Build, Farm, Mining, Research, Logistics, Hangar, Defense and the Star Map. The colony view needs a wide screen.
  const MINI = () => document.documentElement.classList.contains('phone');
  let phoneView = 'defense'; // phones: what the colony screen shows: 'view', 'defense', 'build', 'farm' or 'mine'
  function nav(active) {
    if (MINI() && active === 'colony') active = colony && !colony.own ? 'view' : phoneView === 'defense' ? 'colony' : phoneView;
    const b = (k, label, fn) => { const i = label.indexOf(' '); return el('button', { class: 'btn small galaxy' + (k === active ? ' on' : ''), title: `${label.slice(i + 1)}: ${NAV_TIP[k] || ''}`, onclick: fn }, label.slice(0, i), el('span', { class: 'lbl', text: ' ' + label.slice(i + 1) })); };
    const bar = MINI() ? el('span', { class: 'cv-nav' },
      b('home', '🏠 Home', () => { stopLive(); current = null; closeGalaxy(); A.openCheckin(); }), b('hub', '🌟 Hub', () => openHub()), b('view', '🏡 Colony', () => openColony(null, 'view')), b('build', '🔨 Build', () => openColony(null, 'build')), b('farm', '🌱 Farm', () => openColony(null, 'farm')), b('mine', '⛏️ Mining', () => openColony(null, 'mine')), b('research', '🧪 Research', () => openResearch()), b('logi', '📦 Logistics', () => openLogistics()), b('hangar', '🛸 Hangar', () => openHangar()), b('colony', '🛡️ Defense', () => openColony(null, 'defense')), b('map', '🗺 Star Map', () => openMap()))
      : el('span', { class: 'cv-nav' },
      ...(S.galaxyOff ? [] : [b('galaxy', '🪐 My Galaxy', () => { stopLive(); current = null; A.showGalaxy(S.me.name, S.me.eco.galaxy); })]), // hidden while My Galaxy is shelved
      b('map', '🗺 Star Map', () => openMap()),
      b('colony', '🏡 Colony', () => openColony()),
      b('research', '🧪 Research', () => openResearch()),
      b('hangar', '🛸 Hangar', () => openHangar()),
      b('logi', '📦 Logistics', () => openLogistics()),
      b('hub', '🌟 Hub', () => openHub()),
      b('pres', '🎩 President', () => openPres()));
    // a little siren when one of your colonies is under threat. It sat behind the return and never ran before stage 11
    if (lit(11)) setTimeout(() => {
      if (!me) return;
      openRecap();
      me.invasions = me.invasions || [];
      const mineUnder = me.invasions.some(i => i.ownerKey === (S.me && S.me.name.toLowerCase()));
      const any = me.invasions.length;
      document.querySelectorAll('.cv-nav .btn').forEach(x => {
        if (mineUnder && x.textContent.includes(MINI() ? 'Defense' : 'Colony')) x.appendChild(el('span', { class: 'badge', text: '🚨' }));
        if (any && x.textContent.includes('Star Map')) x.appendChild(el('span', { class: 'badge', text: '👾' }));
        if (x.textContent.includes('Hub') && (me.dailyReady || me.questsReady || me.seasonReady || me.event || (me.exps || []).some(e => e.mine && e.here))) { // ChrisChat stage 36: say what the badge means
          const why = [(me.exps || []).some(e => e.mine && e.here) && 'an expedition is back', me.event && `${me.event.name || 'a galaxy event'} is on`, me.dailyReady && 'your daily crate is ready', me.questsReady && 'a goal is ready to collect', me.seasonReady > 0 && 'a Month reward is ready'].filter(Boolean);
          const tip = 'Waiting in the Hub: ' + why.join(', ') + '.';
          x.title = tip; x.appendChild(el('span', { class: 'badge', title: tip, text: (me.exps || []).some(e => e.mine && e.here) ? '🛰️' : me.event ? me.event.icon : '🎁' }));
        }
      });
    });
    return bar;
  }
  const barWatch = new ResizeObserver(() => fitUnderBar());
  const foodFull = () => me.foodCap != null && (me.res.food || 0) >= me.foodCap - .5; // harvests add no more food
  // after a harvest: what did not fit, so a full store is never a surprise
  const sayFull = r => { if (r.foodLost) toast(`🥕 Your food store is full, so ${fmtN(r.foodLost)} Food didn’t fit. Build or upgrade Resource Storage to make room.`, { ms: 6000 }); };
  function resBar(root) {
    const bar = el('div', { class: 'cv-res' });
    for (const k of Object.keys(ST.RES)) {
      const v = me.res[k] || 0;
      if (ST.RES[k].rare && v <= 0) continue;
      const full = k === 'food' && foodFull();
      bar.appendChild(el('span', { class: 'cv-chip' + (v ? '' : ' dim') + (full ? ' full' : ''), title: `${ST.RES[k].icon} ${ST.RES[k].name}: ${RES_TIP[k] || ''}`, text: `${ST.RES[k].icon} ${fmtN(v)}${full ? ' · full' : ''}` }));
    }
    root.appendChild(bar);
    requestAnimationFrame(fitUnderBar);
    barWatch.disconnect(); barWatch.observe(bar); // and again whenever it changes size: the skins restyle the chips later, which can add a row
  }
  // The top of every screen is a stack: nav bar, resource bar, (raid pill), then panels. Any of them can wrap to more rows in a
  // narrow window, so each one is placed under the real bottom edge of the one above instead of at a fixed height.
  const UNDER_BAR = '.cv-side, .cv-reopen, .cv-hub, .cv-rpanel, .cv-hangar, .cv-card, .ph-side, .cv-found, .cv-scene .ph-alert.top, .cv-tv';
  function fitUnderBar() {
    const G = $('galaxy'); if (!G || !G.classList.contains('civ')) return;
    const nav = G.querySelector('.gx-bar'), bar = G.querySelector('.cv-res'), sd = G.querySelector('.cv-side');
    if (sd) document.documentElement.style.setProperty('--toast-r', (innerWidth > 860 ? innerWidth - sd.getBoundingClientRect().left + 12 : 18) + 'px');
    const pushBelow = (e, y) => {
      if (getComputedStyle(e).position !== 'absolute') return;
      e.style.top = ''; const r = e.getBoundingClientRect();
      if (r.width && r.top < y) e.style.top = (parseFloat(getComputedStyle(e).top) || 0) + y - r.top + 'px';
    };
    let y = nav ? nav.getBoundingClientRect().bottom + 6 : 0;
    if (bar) { pushBelow(bar, y); y = bar.getBoundingClientRect().bottom + 6; }
    G.querySelectorAll(UNDER_BAR).forEach(e => pushBelow(e, y));
    const pill = G.querySelector('.cv-scene .ph-alert.top'), tv = G.querySelector('.cv-tv'); // both start at the top left: the TV goes under the pill when they'd touch
    if (pill && tv) { const a = pill.getBoundingClientRect(), b = tv.getBoundingClientRect(); if (b.right > a.left - 6 && b.top < a.bottom) pushBelow(tv, a.bottom + 8); }
  }
  const underBar = () => { const b = document.querySelector('#galaxy.civ .cv-res') || document.querySelector('#galaxy.civ .gx-bar'); return b ? b.getBoundingClientRect().bottom : 0; };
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
    setMe(r.body.me);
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
    nameIn.focus(); requestAnimationFrame(fitUnderBar);
  }

  // ---------- star map ----------
  async function openMap(focusId) {
    if (!(await ensure())) return;
    const r = await api('civ.map');
    if (!r.ok) return;
    setMe(r.body.me);
    const { systems, planets } = r.body;
    const mini = MINI(), hadCam = !!mapCam, again = current === 'map', root = frame('map', '🗺 Star Map'); // again: a live redraw, which leaves the map where it is
    if (!mini) resBar(root); // phones: the room goes to the map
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
      const n = el('div', { class: 'cv-pl' + (p.mine ? ' mine' : '') + (p.invasion ? ' invaded' : '') + (!p.explored && p.type ? ' detected' : ''), style: { left: p.x + 'px', top: p.y + 'px' }, title: p.explored ? (p.owner ? `${p.name} · ${p.mine ? 'yours' : p.owner + '’s colony'}` : p.name) : p.type ? `Unexplored ${ST.PTYPES[p.type].name} planet` : 'Unexplored planet' },
        planetArt(!p.explored && p.type ? { ...p, explored: true } : p, Math.round(32 * p.size), { face: p.explored }),
        p.invasion ? el('div', { class: 'alien' }, alienSVG(p.invasion.faction, 26)) : me.nest && me.nest.planet === p.id ? el('div', { class: 'alien nest', style: me.nest.dead ? { filter: 'grayscale(1)', opacity: .7 } : {} }, alienSVG(me.nest.faction, 26))
          : me.ark && !me.ark.dead && me.ark.planet === p.id ? el('div', { class: 'alien cv-arkmark', title: 'The Hive Ark' }, '⚔️') : me.monument && me.monument.planet === p.id ? el('div', { class: 'alien cv-arkmark', title: `Monument, tier ${me.monument.tier}` }, '🏛️') : null,
        p.owner ? el('span', { class: 'tag', style: { color: ownerColor(p.ownerKey || p.owner) }, text: (p.flag && ST.COSMETICS['flag:' + p.flag] ? ST.COSMETICS['flag:' + p.flag].icon + ' ' : '') + (p.mine ? `🏡 ${p.name}` : p.name) + (p.cheered > now() ? ' 💖' : '') }, rankTag(p.rank)) : null);
      if (!mini) n.onpointerdown = e => e.stopPropagation(); // phones: a drag or pinch may start on it, and tap() below finds it
      n.onclick = e => { e.stopPropagation(); select(p); };
      nodes.set(p.id, n);
      world.appendChild(n);
    }
    const sigs = lit(9) ? [...(me.signals || [])] : [];
    for (const x of lit(9) ? me.exps || [] : []) if (!sigs.some(g => g.id === x.sig)) sigs.push({ id: x.sig, kind: x.kind, lvl: x.lvl, x: x.x, y: x.y, been: true, join: [], ships: [] }); // it faded, but my ships are still there
    for (const g of sigs) {
      const G = ST.SIGNALS[g.kind], n = el('div', { class: 'cv-sig' + (myExp(g) ? ' mine' : g.been ? ' been' : ''), style: { left: g.x + 'px', top: g.y + 'px' }, title: `${G.name} ${stars(g.lvl)}: a signal from deep space. Click to plan a trip.` }, el('span', { text: G.icon }), el('span', { class: 'st', text: stars(g.lvl) }));
      if (!mini) n.onpointerdown = e => e.stopPropagation(); // phones: a drag or pinch may start on it, and tap() below finds it
      n.onclick = e => { e.stopPropagation(); selectSignal(g); };
      nodes.set(g.id, n); world.appendChild(n);
    }
    function selectSignal(g) {
      mapSel = g.id; card.classList.toggle('sig', !g.been); nodes.forEach((n, id) => n.classList.toggle('sel', id === g.id));
      card.style.display = ''; card.innerHTML = '';
      card.append(el('div', { class: 'titlebar' }, el('span', { class: 'orb' }), el('span', { class: 'grow', text: `${ST.SIGNALS[g.kind].name} ${stars(g.lvl)}` }), el('button', { class: 'xbtn', text: '✕', onclick: () => { card.classList.remove('sig'); card.style.display = 'none'; mapSel = null; nodes.forEach(n => n.classList.remove('sel')); } })), el('div', { class: 'body' }, signalPlan(g)));
    }
    function select(p) {
      mapSel = p.id; card.classList.remove('sig');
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
        if (p.cheered > now()) body.appendChild(el('div', { class: 'cv-cheered', text: `💖 Cheered: it makes ${Math.round(100 * ST.CHEER.plus)}% more for another ${fmtDur(p.cheered - now())}.` }));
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
      const head = { explore: '🔭 Send an explorer', colonize: `🏳️ Settle here (${me.colonies.length}/${me.maxColonies} colonies)`, defend: '🛡️ Send ships to help defend', station: '⚓ Station a ship here', guard: p.owner ? `🛡️ Park fighting ships here to guard ${p.owner}` : '🛡️ Move fighting ships here', tour: `🛳️ Send tourists (up to ${ST.CFG.tour.seats}) · ${ST.S24 && ST.S24.tourHours ? `a full Liner earns up to ${ST.S24.tourHours} h of the host colony’s Money` : `fares 🪙 ${ST.CFG.tour.farePer} each`}` }[kind];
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
        const d = distP(mapPlanets.get(s.at), p);
        const eta = missionMs(s, d, kind);
        const late = inv && now() + eta > inv.hitAt;
        const far = kind === 'explore' && !(me.mods || {}).deepSpace && d > ST.CFG.exploreRange;
        const cb = el('input', { type: kind === 'defend' ? 'checkbox' : 'radio', name: 'pick', value: s.id, disabled: late || far });
        if (!late && !far && !picks.some(x => !x.disabled && x.checked)) cb.checked = true;
        picks.push(cb);
        box.appendChild(el('label', { style: late || far ? { opacity: .55 } : {} }, cb, shipSVG(s.cls, s.paint, 30), `${s.name} · ${fmtDur(eta)}${late ? ' (too slow!)' : far ? ' (too far)' : ''}`));
      }
      const label = { explore: '🔭 Explore!', colonize: '🏳️ Send Colony Pod', defend: '🛡️ Send help', station: '⚓ Move here', guard: '🛡️ Fly here', tour: '🛳️ Bon voyage!' }[kind];
      if (ST.CFG.pace && (kind === 'explore' || kind === 'colonize')) box.appendChild(el('div', { class: 'cv-pace', style: { fontSize: '12px', color: '#3d6584' }, text: kind === 'explore' ? `${(me.fares || {}).explore ? 'The ship surveys the planet first, and far ones take longer.' : 'Your first planet is quick. Later ones take hours, and far ones longest.'} You can explore ${ST.CFG.pace.max} at once.` : me.colonies.length < 2 ? 'Your first landing is quick. Later ones take hours.' : 'The pod builds a landing site first. Each new colony takes longer, and you can settle one at a time.' }));
      const fare = (me.fares || {})[kind];
      if (fare !== undefined) box.appendChild(el('div', { class: 'cv-fare', style: { fontSize: '12px', margin: '3px 0' }, text: fare ? `Costs 🪙 ${fmtN(fare)}${canPay({ money: fare }) ? '' : `: you have ${fmtN(Math.floor(me.res.money || 0))}`}. ${kind === 'explore' ? 'Each trip costs a little more than the last.' : 'Each new colony costs more. You get it back if the pod can’t land.'}` : 'Your first trip is free.' }));
      box.appendChild(el('button', { class: 'btn small green', disabled: !!fare && !canPay({ money: fare }), text: label, onclick: () => {
        const chosen = picks.filter(x => x.checked && !x.disabled).map(x => x.value);
        if (!chosen.length) return toast('Pick a ship first.');
        if (kind === 'defend') shipAct('defend', { invasion: inv.id, ships: chosen });
        else shipAct('send', { ship: chosen[0], mission: kind === 'guard' ? 'station' : kind, planet: p.id });
      } }));
      return box;
    }
    const fit = () => {
      const VW = view.clientWidth || innerWidth, VH = view.clientHeight || innerHeight, T0 = framed() || mini ? 10 : 90;
      const k = Math.min(VW / (bx1 - bx0), (VH - T0) / (by1 - by0));
      return { k, x: (VW - (bx1 - bx0) * k) / 2 - bx0 * k, y: T0 + (VH - T0 - (by1 - by0) * k) / 2 - by0 * k };
    };
    let cam = mapCam || fit();
    const apply = () => { world.style.transform = `translate(${cam.x}px, ${cam.y}px) scale(${cam.k})`; mapCam = cam; };
    const zoomAt = (f, cx, cy) => { const k = Math.max(.25, Math.min(3, cam.k * f)); cam = { k, x: cx - (cx - cam.x) * (k / cam.k), y: cy - (cy - cam.y) * (k / cam.k) }; apply(); };
    view.addEventListener('wheel', e => { e.preventDefault(); const vr = view.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - vr.left, e.clientY - vr.top); }, { passive: false });
    // phones: a tap picks the nearest planet or signal within a finger's width, so small ones can be hit; then the map moves it clear of the card
    const spots = new Map([...planets.map(p => [p.id, { q: p, pick: () => select(p) }]), ...sigs.map(g => [g.id, { q: g, pick: () => selectSignal(g) }])]);
    const center = q => { cam = { ...cam, x: view.clientWidth / 2 - q.x * cam.k, y: view.clientHeight / 2 - q.y * cam.k }; apply(); };
    const reveal = id => {
      const o = spots.get(id); if (!mini || !o || card.style.display === 'none') return;
      const vr = view.getBoundingClientRect(), W = view.clientWidth, H = Math.max(80, card.getBoundingClientRect().top - vr.top), x = cam.x + o.q.x * cam.k, y = cam.y + o.q.y * cam.k;
      const nx = Math.max(40, Math.min(W - 40, x)), ny = y < 40 || y > H - 40 ? H / 2 : y;
      if (nx !== x || ny !== y) { cam = { ...cam, x: cam.x + nx - x, y: cam.y + ny - y }; apply(); }
    };
    const tap = e => {
      const vr = view.getBoundingClientRect(); let best = null, far = 30;
      for (const o of spots.values()) { const d = Math.hypot(cam.x + o.q.x * cam.k - (e.clientX - vr.left), cam.y + o.q.y * cam.k - (e.clientY - vr.top)); if (d < far) { far = d; best = o; } }
      if (best) { best.pick(); reveal(best.q.id); }
    };
    const ptrs = new Map();
    let pinch = null, from = null; // from: where a possible tap started
    view.onpointerdown = e => {
      from = mini && !ptrs.size ? { x: e.clientX, y: e.clientY } : null;
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      view.setPointerCapture(e.pointerId); view.classList.add('drag');
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
    };
    view.onpointermove = e => {
      const p = ptrs.get(e.pointerId); if (!p) return;
      if (from) { if (Math.hypot(e.clientX - from.x, e.clientY - from.y) < 9) return; from = null; } // a finger is never quite still
      if (ptrs.size === 2 && pinch) {
        ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        const vr = view.getBoundingClientRect(); zoomAt(d / pinch, (a.x + b.x) / 2 - vr.left, (a.y + b.y) / 2 - vr.top); pinch = d; return;
      }
      cam = { ...cam, x: cam.x + e.clientX - p.x, y: cam.y + e.clientY - p.y };
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); apply();
    };
    view.onpointerup = view.onpointercancel = e => { if (from && e.type === 'pointerup') tap(e); from = null; ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (!ptrs.size) view.classList.remove('drag'); };
    apply();
    root.appendChild(el('div', { class: 'cv-zoom' },
      el('button', { class: 'btn small silver', text: '＋', onclick: () => zoomAt(1.25, view.clientWidth / 2, view.clientHeight / 2) }),
      el('button', { class: 'btn small silver', text: '－', onclick: () => zoomAt(.8, view.clientWidth / 2, view.clientHeight / 2) }),
      el('button', { class: 'btn small silver', text: '⌂ Fit', onclick: () => { cam = fit(); apply(); } }),
      me.home ? el('button', { class: 'btn small green', text: '🏡 My colony', onclick: () => (mini ? center(spots.get(me.home).q) : openColony(me.home)) }) : el('button', { class: 'btn small green', text: '🚀 Found a colony', onclick: openFound })));
    root.appendChild(el('div', { class: 'cv-legend' },
      el('span', {}, el('span', { class: 'lg lg-mine', text: '🟢 Your colonies' }), ' · ', el('span', { class: 'lg lg-friend', text: '🏷 Friends’ colonies' }), ' · ', el('span', { class: 'lg lg-unk', text: '❔ Unexplored' }), lit(9) ? [' · ', el('span', { class: 'lg', text: '🛰️ Signals' })] : null),
      el('span', { text: (n => `${n} ${n === 1 ? 'colony' : 'colonies'}, ${planets.filter(p => p.explored).length} of ${planets.length} planets explored. ${mini ? 'Drag to move, pinch to zoom, tap a planet' : 'Drag to move, scroll to zoom'}.`)(planets.filter(p => p.owner).length) })));
    mapPlanets = new Map(planets.map(p => [p.id, p]));
    for (const tr of r.body.traffic || []) {
      const node = el('div', { class: 'cv-traffic' }, shipSVG(tr.cls, tr.paint, 30), el('span', { class: 'who', text: tr.mine ? tr.name : tr.owner }));
      const at = () => {
        const t = now(), lerp = (a, b, f) => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
        let q, flip = false;
        if (t < (tr.there || tr.arrive)) q = lerp(tr.from, tr.to, Math.max(0, (t - tr.depart) / ((tr.there || tr.arrive) - tr.depart)));
        else if (tr.back && t >= tr.leave && t < tr.back) { q = lerp(tr.to, tr.from, (t - tr.leave) / (tr.back - tr.leave)); flip = true; }
        else q = tr.to;
        const goingLeft = flip ? tr.from.x < tr.to.x : tr.to.x < tr.from.x;
        node.style.left = q.x + 'px'; node.style.top = q.y - 18 + 'px';
        node.firstChild.style.transform = goingLeft ? 'scaleX(-1)' : '';
      };
      at(); live.push(at);
      world.appendChild(node);
    }
    if (window.AeroScene) mapFx(root, world, systems, planets, r.body.traffic || [], p => { select(p); reveal(p.id); });
    const want = focusId || mapSel || (framed() && me.home), sig = sigs.find(g => g.id === want);
    const sel = planets.find(p => p.id === want) || (framed() && !sig ? planets.find(p => p.id === me.home) : null); // the signal we looked at may be gone
    if (sig) selectSignal(sig); else if (sel) select(sel);
    if (mini && !(again && hadCam)) { // the whole galaxy is too small to read on a phone: start at your own colony, or at the place you came to see
      const go = focusId || (hadCam ? null : (sel || sig || {}).id || me.home);
      if (!hadCam) cam = go ? { ...cam, k: 1 } : fit();
      apply(); if (spots.has(go)) center(spots.get(go).q);
      reveal(mapSel);
    }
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
    const ST_NAME = { explore: 'Exploring', colonize: 'Settling', station: 'Moving', defend: 'Defending', event: 'Striking', tour: 'Touring', nest: 'Striking', ark: 'Striking', salvage: 'Salvaging', elite: 'Elite raid', exp: 'Expedition' };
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
  async function openColony(id, view) {
    if (view) phoneView = view; // phones only
    if (!(await ensure())) return;
    id = id || me.home;
    if (!id) return openFound();
    const r = await api('civ.colony', { planet: id });
    if (!r.ok) return;
    setMe(r.body.me);
    if (!colony || colony.planet.id !== id) colTab = 'overview';
    colony = r.body.colony; if (current !== 'colony') roleOpen = null; // its numbers are old by now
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

  // Phones: getting ready for raids, as one page. Same cards and rules as the colony panel.
  function drawDefense() {
    const c = colony, keep = document.querySelector('.cv-mini .body'), sy = keep && keep.dataset.planet === c.planet.id ? keep.scrollTop : 0;
    const root = frame('colony', '🛡️ Defense'), body = el('div', { class: 'body', 'data-planet': c.planet.id });
    resBar(root);
    const box = el('div', { class: 'win cv-mini' });
    if (c.own && me.colonies.length > 1 && !mapPlanets.size) loadPlanets().then(() => { if (current === 'colony' && MINI() && mapPlanets.size) drawDefense(); }); // their names
    if (c.own && me.colonies.length > 1) box.appendChild(el('div', { class: 'tabs' }, me.colonies.map(id => el('button', { class: 'tab' + (id === c.planet.id ? ' on' : ''), text: (me.invasions || []).some(i => i.planet === id) ? `🚨 ${planetName(id)}` : planetName(id), onclick: () => openColony(id) }))));
    if (c.invasion) body.appendChild(invasionBanner(c.invasion, c.own));
    else if (c.own) body.appendChild(el('div', { class: 'cv-sec' }, el('b', { text: `No raid is heading for ${c.planet.name}.` }), el('div', { class: 'cv-why', style: { fontSize: '13px' }, text: 'Get ready below: your role and standing order also work while you’re away.' })));
    if (c.fix) body.appendChild(fixBox(c));
    body.appendChild(defenseSec(c));
    if (c.own) {
      const hurt = me.ships.filter(s => s.at === c.planet.id && !s.mission && ST.SHIPS[s.cls].combat);
      if (hurt.length) body.appendChild(el('div', { class: 'cv-sec' }, el('h4', { text: '🛸 Fighting ships here' }), hurt.map(s => {
        const miss = Math.ceil(s.stats.maxHp - s.hp), metal = { metal: miss * ST.CFG.repairCostPerHp }, money = { money: Math.max(1, Math.ceil(miss * (ST.CFG.repairMoneyPerHp || .5))) };
        const fix = (cost, pay) => el('button', { class: 'btn small', disabled: !canPay(cost), text: `🔧 Repair · ${amtList(cost)}`, onclick: async () => { if (await shipAct('shiprepair', { ship: s.id, ...pay })) openColony(c.planet.id); } });
        return el('div', { class: 'cv-row' }, el('div', { class: 'ic' }, shipSVG(s.cls, s.paint, 34)), el('div', { class: 'grow' }, el('b', { text: s.name }), el('div', { text: `Health ${Math.round(s.hp)} / ${Math.round(s.stats.maxHp)}` })), miss > 0 ? el('div', { class: 'acts' }, fix(metal, {}), fix(money, { pay: 'money' })) : null);
      })));
      const old = (me.reports || []).filter(x => !x.elite).slice(0, 3);
      if (old.length) body.appendChild(el('div', { class: 'cv-sec' }, el('h4', { text: '📜 Last raids' }), old.map(reportCard)));
    }
    box.appendChild(body);
    root.insertBefore(box, root.querySelector('.gx-bar'));
    body.scrollTop = sy;
  }
  // Phones: Build, Farm and Mining as their own screens. The same cards and rules as the colony panel's tabs.
  function drawWork() {
    const c = colony, keep = document.querySelector('.cv-mini .body'), sy = keep && keep.dataset.work === phoneView + c.planet.id ? keep.scrollTop : 0;
    if (!c.own) return drawView(); // someone else's colony: nothing to build or farm there
    const [title, fill] = { farm: ['🌱 Farm', farm], mine: ['⛏️ Mining', mine] }[phoneView] || ['🔨 Build', build], root = frame('colony', title), body = el('div', { class: 'body', 'data-work': phoneView + c.planet.id });
    resBar(root);
    const box = el('div', { class: `win cv-mini cv-work cv-${phoneView}` });
    if (me.colonies.length > 1 && !mapPlanets.size) loadPlanets().then(() => { if (current === 'colony' && MINI() && phoneView !== 'defense' && mapPlanets.size) drawWork(); }); // their names
    if (me.colonies.length > 1) box.appendChild(el('div', { class: 'tabs' }, me.colonies.map(id => el('button', { class: 'tab' + (id === c.planet.id ? ' on' : ''), text: planetName(id), onclick: () => openColony(id) }))));
    fill(body, c);
    box.appendChild(body);
    root.insertBefore(box, root.querySelector('.gx-bar'));
    body.scrollTop = sy;
  }
  // ---------- cheers ----------
  const cheeredNow = c => !!(c.cheerUp && c.cheerUp.until > now()), cheerPc = u => Math.round(100 * u.plus);
  const cheerBadge = c => (cheeredNow(c) ? el('span', { class: 'cv-cheerbadge', title: `Cheered by ${c.cheerUp.by.join(', ')}`, text: `💖 Cheered · +${cheerPc(c.cheerUp)}%` }) : null); // on the picture of the colony, for everybody
  function cheerLine(c) { // who cheered, what it does and for how long
    if (!cheeredNow(c)) return [];
    const u = c.cheerUp, left = el('span'), upd = () => { left.textContent = u.until > now() ? fmtDur(u.until - now()) : 'a moment'; }; upd(); live.push(upd);
    return [el('div', { class: 'cv-cheered' }, `💖 Cheered by ${u.by.join(', ') || 'a friend'}: +${cheerPc(u)}% production for another `, left, '.')];
  }
  function cheerBox(c) { // a friend's colony
    const u = c.cheerUp;
    return el('div', { class: 'cv-cheer' }, el('span', { style: { fontSize: '26px' }, text: '💖' }), el('div', { class: 'grow' }, el('b', { text: `${c.cheers} cheer${c.cheers === 1 ? '' : 's'}` }),
      el('div', { text: c.cheered ? `You cheered for ${c.owner}’s colonists today. Come back tomorrow!` : u ? `Cheer and this colony makes ${cheerPc(u)}% more for ${u.hours} hours. ${cheeredNow(c) ? 'Your cheer starts the time again.' : 'You can cheer once a day.'}` : `Cheer for ${c.owner}’s colonists! You both get a little something, once a day.` }), ...cheerLine(c)),
      el('button', { class: 'btn small green', disabled: c.cheered, text: c.cheered ? '💖 Cheered' : '📣 Cheer', onclick: async () => { const r = await act('cheer'); if (r) toast(u ? `💖 ${c.owner}’s colony makes ${cheerPc(u)}% more for ${u.hours} hours!` : `💖 You got ${amtList(r.got)}.`); } }));
  }
  // Phones: the colony as one calm picture. One tile per kind of building, nothing moves; a tap opens the page for it.
  function drawView() {
    const c = colony, d = c.derived, P = c.planet, tier = ST.CFG.tiers[d.tier], keep = document.querySelector('.cv-view .body'), sy = keep && keep.dataset.view === P.id ? keep.scrollTop : 0;
    const root = frame('colony', c.own ? `🏡 ${P.name}` : `👋 ${c.owner}’s colony`), body = el('div', { class: 'body', 'data-view': P.id }), box = el('div', { class: 'win cv-mini cv-view' });
    if (c.own) resBar(root);
    const go = view => { phoneView = view; drawColony(); };
    if (c.own && me.colonies.length > 1 && !mapPlanets.size) loadPlanets().then(() => { if (current === 'colony' && MINI() && phoneView === 'view' && mapPlanets.size) drawColony(); }); // their names
    if (c.own && me.colonies.length > 1) box.appendChild(el('div', { class: 'tabs' }, me.colonies.map(id => el('button', { class: 'tab' + (id === P.id ? ' on' : ''), text: planetName(id), onclick: () => openColony(id) }))));
    if (c.invasion && c.own) body.appendChild(el('button', { class: 'btn red cv-toraid', text: `🚨 ${c.invasion.name} ${c.invasion.hitAt > now() ? `arrive in ${fmtDur(c.invasion.hitAt - now())}` : 'are here'}. Get ready`, onclick: () => go('defense') }));
    else if (c.invasion) body.appendChild(invasionBanner(c.invasion, false));
    // the picture
    const pic = el('div', { class: 'cv-pic' }, el('div', { class: 'sky', style: { backgroundImage: `url(/art/px-sky-${c.theme || 'day'}.png)` } }, el('div', { class: 'nm' }, el('b', { text: P.name }), el('small', { text: `${tier.emoji} ${tier.name} · ${Math.floor(c.pop)} colonists` }), cheerBadge(c))));
    const land = el('div', { class: 'land', 'data-type': P.type }), tiles = el('div', { class: 'tiles' }), extras = el('div', { class: 'extras' }), kinds = new Map();
    for (const b of c.buildings) kinds.set(b.kind, [...(kinds.get(b.kind) || []), b]);
    const ripe = c.plots.filter(p => p.crop && p.ready <= now()).length;
    for (const [k, L] of kinds) {
      const def = ST.BUILD[k], top = Math.max(...L.map(b => b.level)), busy = L.filter(b => b.done && b.done > now()).sort((a, b) => a.done - b.done)[0];
      if (def.decor) { if (extras.childNodes.length < 8 && top) extras.appendChild(pxImg('px-b-' + k, 28)); continue; }
      const to = { farm: 'farm', mine: 'mine', turret: 'defense', shield: 'defense' }[k] || 'build', note = el('small');
      if (busy) { const upd = () => { note.textContent = busy.done > now() ? `🏗️ ${fmtDur(busy.done - now())}` : 'Done!'; }; upd(); live.push(upd); } else if (k === 'farm' && ripe && c.own) { note.textContent = `${ripe} ripe`; note.className = 'hot'; } else note.textContent = `Level ${top}`;
      tiles.appendChild(el(c.own ? 'button' : 'div', { class: 'tile', 'data-kind': k, title: `${def.name}${L.length > 1 ? ` ×${L.length}` : ''}`, ...(c.own ? { type: 'button', onclick: () => go(to) } : {}) },
        pxImg('px-b-' + (top ? k : 'build'), 46), el('span', { text: `${BLD_SHORT[k] || def.name}${L.length > 1 ? ` ×${L.length}` : ''}` }), note));
    }
    const folk = el('div', { class: 'folk' }, (c.people || []).slice(0, 5).map((who, k) => (c.suits && who in c.suits ? folkSprite(c.suits[who], (c.kidNames || []).includes(who) ? 8 : 30) : colonistSVG(k * 67 % 360))));
    if (c.own && c.pet !== false && S.me.eco) folk.appendChild(petSVG(S.me.eco.pet, 34));
    if (!kinds.size) tiles.appendChild(el('p', { text: c.own ? 'Nothing built yet.' : 'Nothing built here yet.' }));
    land.append(tiles); if (extras.childNodes.length) land.append(extras); if (folk.childNodes.length) land.append(folk);
    pic.appendChild(land); body.appendChild(pic);
    if (!c.own) body.appendChild(cheerBox(c));
    // how it is doing, in a few lines
    const sec = el('div', { class: 'cv-sec' }, el('div', { class: 'kv' }, el('b', { text: 'Habitability' }), el('span', { text: `${d.habTotal} of 100` }), el('b', { text: 'Colonists' }), el('span', { text: `${Math.floor(c.pop)} of ${d.housing}` }), el('b', { text: 'Building spots' }), el('span', { text: `${d.slotsUsed} of ${d.slots}` })));
    if (c.own) {
      const waiting = Object.fromEntries(Object.keys(d.rates).map(k => [k, Math.floor(bufNow(k))]).filter(([, v]) => v > 0));
      if (Object.keys(waiting).length) sec.append(el('div', { class: 'cv-waiting', text: `📦 Waiting: ${amtList(waiting)}` }), el('button', { class: 'btn green cv-getall', text: '✨ Collect everything', onclick: async () => { const r = await act('collect', {}, { sound: false }); if (!r) return; const txt = amtList(r.got); if (txt) ding([784, 988, 1319]); toast(txt ? `📦 Collected ${txt}.` : 'Nothing to collect yet.'); } }));
      if (d.powerEff < 1) sec.appendChild(el('div', { class: 'cv-warn', text: '⚡ Not enough power! Build or upgrade an Energy Generator.' }));
      if (d.crewEff < 1) sec.appendChild(el('div', { class: 'cv-warn', text: '👾 Not enough colonists for every job.' }));
      if (c.hunger) sec.appendChild(mealLine(c, d));
      if (c.feast) sec.appendChild(feastBox(c));
      sec.append(...cheerLine(c));
    }
    body.appendChild(sec);
    for (const v of c.visitors || []) if (v.kind === 'ceo' && v.pitch) body.appendChild(el('div', { class: 'cv-sec' }, el('div', { text: `💼 CEO ${v.name} of ${v.biz} is here with an offer. ` }), el('button', { class: 'btn small green', text: 'See the offer', onclick: () => ceoPop(v) })));
    if (!c.own) body.appendChild(defenseSec(c));
    box.appendChild(body);
    root.insertBefore(box, root.querySelector('.gx-bar'));
    body.scrollTop = sy;
  }
  function drawColony() {
    if (MINI()) return !colony.own || phoneView === 'view' ? drawView() : phoneView === 'defense' ? drawDefense() : drawWork();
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

  // a soft tint over the Sunny Day sky: dawn, clear noon, dusk, night. Strongest at the horizon when the sun is low; the ground only
  // gets a little of it, and buildings and people none, so nothing gets harder to read.
  function daylight(h = new Date().getHours() + new Date().getMinutes() / 60) {
    // hour, colour high up, its strength, colour at the horizon, its strength
    const stops = [[0, '10,18,70', .6, '40,60,150', .4], [5, '22,30,96', .52, '90,80,170', .4], [6.5, '110,120,210', .3, '255,176,130', .62], [8.5, '255,235,190', .06, '255,232,180', .25], [10, '255,255,255', 0, '255,255,255', 0],
      [16, '255,255,255', 0, '255,240,200', 0], [18, '96,70,170', .4, '255,146,84', .68], [19.5, '58,40,130', .52, '226,96,140', .55], [21, '18,26,90', .58, '60,60,160', .45], [24, '10,18,70', .6, '40,60,150', .4]];
    let i = 0; while (i < stops.length - 2 && h >= stops[i + 1][0]) i++;
    const A0 = stops[i], B0 = stops[i + 1], f = (h - A0[0]) / (B0[0] - A0[0]);
    const mix = (n, m = 1) => { const a = A0[n].split(',').map(Number), b = B0[n].split(',').map(Number); return `rgba(${a.map((v, k) => Math.round(v + (b[k] - v) * f)).join(',')},${((A0[n + 1] + (B0[n + 1] - A0[n + 1]) * f) * m).toFixed(2)})`; };
    return `linear-gradient(${mix(1)}, ${mix(3)} 56%, ${mix(1, .55)} 80%)`;
  }
  const BLD_SHORT = { dome: 'Dome', farm: 'Farm', mine: 'Mine', solar: 'Generator', storage: 'Storage', market: 'Market', spaceport: 'Spaceport', oxygen: 'Garden', water: 'Purifier', lab: 'Lab', turret: 'Turret', park: 'Park', climate: 'Climate', shield: 'Shield', flowers: 'Flowers', fountain: 'Fountain', statue: 'Statue', lanterns: 'Lanterns' };
  const GROUND = {
    lush: 'radial-gradient(circle at 50% 2%, #b5f08f, #61c235 8%, #3e9f2a 20%, #2f7d14 40%)',
    crystal: 'radial-gradient(circle at 50% 2%, #f4e6ff, #c39bff 8%, #9b6bff 22%, #6d48d6 40%)',
    ocean: 'radial-gradient(circle at 50% 2%, #fff1c4, #f5d78e 6%, #5fd0ff 7.5%, #1f8fe0 20%, #0b4f9e 40%)',
    desert: 'radial-gradient(circle at 50% 2%, #fff1c4, #f5c76e 8%, #e39a2d 22%, #b86a15 40%)',
    frozen: 'radial-gradient(circle at 50% 2%, #ffffff, #e6f7ff 10%, #a8dcf5 24%, #6db8e6 40%)',
    volcanic: 'radial-gradient(circle at 50% 2%, #ffc2a8, #e2583c 8%, #a8341f 22%, #6b1d12 40%)',
    mystery: 'radial-gradient(circle at 50% 2%, #d8fff0, #7ef0c8 8%, #9b6bff 24%, #4f2fa0 40%)',
  };
  // ---------- footpaths and the people on them ----------
  // One footpath winds from door to door. The people you see are a sample of the colony: as many work as
  // the colony really needs, at the buildings that need them. Builders go where something is being built, a ripe crop calls an extra
  // farmer, at night most stay in, and while a raid is on its way everybody but the gunners goes home. Drawing only: no rules, nothing saved.
  let folkAt = null; // { planet, at: [{ f, d }] } so a redraw keeps people where they were
  function townsfolk(sc, c, spots) {
    const list = c.buildings, n = Math.min(14, Math.floor(c.pop)), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const find = fn => list.map((b, i) => (fn(b) ? i : -1)).filter(i => i >= 0);
    const homes = find(b => b.kind === 'dome' && b.level), fun = find(b => b.level && (ST.BUILD[b.kind].decor || b.kind === 'park' || b.kind === 'market'));
    const raid = c.invasion && c.invasion.hitAt > now(), hour = new Date().getHours(), night = hour >= 22 || hour < 6;
    const name = i => (BLD_SHORT[list[i].kind] || ST.BUILD[list[i].kind].name).toLowerCase();
    // who works where
    const crewOf = b => (!b.level || (b.kind === 'mine' && c.own && me.tech.includes('automine')) ? 0 : (ST.BUILD[b.kind].crew || 0) * b.level);
    const need = list.reduce((a, b) => a + crewOf(b), 0), jobs = [];
    find(b => b.done).slice(0, 3).forEach(i => jobs.push({ i, why: 'building the ' + name(i) }));
    if (c.plots.some(p => p.crop && p.ready <= now())) find(b => b.kind === 'farm' && b.level).slice(0, 1).forEach(i => jobs.push({ i, why: 'bringing in the harvest' }));
    const workers = Math.round(n * Math.min(1, need / Math.max(1, c.pop)));
    for (let k = 0; k < workers; k++) { let at = (k + .5) / workers * need; const i = list.findIndex(b => (at -= crewOf(b)) < 0); if (i >= 0) jobs.push({ i, why: 'works at the ' + name(i) }); }
    const was = folkAt && folkAt.planet === c.planet.id ? folkAt.at : [];
    folkAt = { planet: c.planet.id, at: [] };
    const kidAt = k => (c.kidNames || []).includes((c.people || [])[k] || ''); let ji = 0; // kids don't work: the jobs go to the grown-ups
    const all = Array.from({ length: n }, (_, k) => {
      const who = (c.people || [])[k] || '', job = kidAt(k) ? null : jobs[ji++] || null, gunner = job && list[job.i].kind === 'turret';
      const mode = raid && !gunner ? 'shelter' : night && k % 3 && !(job && list[job.i].done) ? 'asleep' : job ? 'work' : 'stroll';
      const doing = { shelter: 'taking shelter', asleep: 'off to bed', work: job && job.why, stroll: kidAt(k) ? 'playing' : 'day off' }[mode];
      const node = el('div', { class: 'cv-colonist wk' + (who ? ' named' : '') + ((c.kidNames || []).includes(who) ? ' cv-kid' : ''), 'data-doing': mode, title: who ? `${who} · ${doing}` : '' }, (c.suits && who in c.suits ? folkSprite(c.suits[who], (c.kidNames || []).includes(who) ? 8 : 30) : colonistSVG(k * 67 % 360)), c.hat && ST.COSMETICS['hat:' + c.hat] ? (PX() ? pxImg('px-hat-' + c.hat, 18, 11, 'hat pxhat') : el('span', { class: 'hat', text: ST.COSMETICS['hat:' + c.hat].icon })) : null);
      const spot = { f: .5, n: node, busy: mode === 'shelter' }; spots.cols.push(spot); sc.appendChild(node);
      const at = was[k] || { f: null, d: 0 }; folkAt.at.push(at);
      const img = node.querySelector('img.cv-cn'), svg = node.querySelector('svg');
      const frames = img ? [img.src, img.src.replace(/\.png$/, '-a.png'), img.src, img.src.replace(/\.png$/, '-b.png')] : null;
      if (frames) for (const u of frames) new Image().src = u; // step frames ready before the first step
      // sp: own walking pace (px/s), v: pace right now (they speed up and slow down), lane: which side of the path they keep to,
      // ph: distance walked (sets the step), face: 1 right / -1 left
      return { node, spot, at, job, mode, out: Math.random() < .5, route: [], until: 0, sp: 24 + Math.random() * 12, v: 0, lane: (Math.random() - .5) * 8, ph: Math.random() * 20, face: Math.random() < .5 ? 1 : -1, img, svg, frames, fr: 0, wait: 0, chat: 0 };
    });
    const pick = a => a[Math.floor(Math.random() * a.length)];
    let feet = [], trail = [], door = []; // trail: points along the whole path; door[i] = where building i sits on it
    const layout = (f, svg) => {
      const g = sc.geo; feet = f; trail = []; door = [];
      // with three rows the path runs along each row in turn (an S), instead of climbing up and down to every door
      const order = f.map((_, i) => i).sort((a, b) => f[a].row - f[b].row || (f[a].row % 2 ? b - a : a - b));
      const P = order.map(i => ({ x: f[i].f * g.area, y: f[i].d })), cr = (a, b, c, e, u) => .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - e) * u * u + (3 * b - a - 3 * c + e) * u * u * u);
      order.forEach((i, n) => { // a smooth curve that passes every door
        if (n) {
          const a = P[Math.max(0, n - 2)], b = P[n - 1], c = P[n], e = P[Math.min(P.length - 1, n + 1)], steps = Math.max(6, Math.ceil(Math.hypot(c.x - b.x, c.y - b.y) / 9));
          for (let k = 1; k < steps; k++) { const u = k / steps; trail.push({ f: cr(a.x, b.x, c.x, e.x, u) / g.area, d: cr(a.y, b.y, c.y, e.y, u) }); }
        }
        door[i] = trail.length; trail.push(f[i]);
      });
      for (const p of all) { if (p.at.f === null && f.length) { const s = f[p.job && p.mode === 'work' ? p.job.i : homes.length ? pick(homes) : 0]; p.at.f = s.f; p.at.d = s.d; } p.route = []; p.until = 0; }
      const d = trail.map((q, i) => { const x = q.f * g.area; return `${i ? 'L' : 'M'}${Math.round(x)} ${Math.round(g.lineAt(x) + q.d)}`; }).join('');
      const rd = f.length > 1 && PX() ? stepLine(d) : d;
      svg.replaceChildren(...(f.length < 2 ? [] : [sv('path', { d: rd, class: 'edge' }), sv('path', { d: rd, class: 'way' })]));
      draw(performance.now());
    };
    const go = p => { // the next errand: out to the job (or somewhere nice), then home again
      p.out = !p.out;
      if (!feet.length) return;
      const home = homes.length ? homes[all.indexOf(p) % homes.length] : 0, stay = p.mode === 'shelter' || p.mode === 'asleep';
      const to = stay || !p.out ? home : p.mode === 'work' ? p.job.i : fun.length ? pick(fun) : Math.floor(Math.random() * feet.length);
      let from = 0; trail.forEach((q, i) => { const off = z => Math.hypot((z.f - p.at.f) * sc.geo.area, z.d - p.at.d); if (off(q) < off(trail[from])) from = i; });
      const end = door[to], way = from <= end ? trail.slice(from, end + 1) : trail.slice(end, from + 1).reverse();
      p.in = to === home && homes.length > 0; p.stay = stay; p.stops = stay ? new Set() : new Set(door.filter((_, i) => i !== to && Math.random() < .08)); // now and then they stop at a door on the way and look around
      p.route = [...way, p.in ? trail[end] : { f: Math.max(.02, Math.min(.98, trail[end].f + (Math.random() - .5) * 44 / sc.geo.area)), d: trail[end].d + 8 }]; // at work they stand by the door, clear of the name
    };
    let last = performance.now();
    const draw = t => {
      const g = sc.geo, dt = Math.max(0, Math.min(.1, (t - last) / 1000)); last = t;
      if (!g) return;
      // two people meeting on the path stop for a quick chat (not in a raid)
      for (const p of all) if (p.route.length > 1 && t > p.wait && t > p.chat && p.mode !== 'shelter') for (const q of all) {
        if (q === p || q.route.length < 2 || t < q.wait || t < q.chat || q.mode === 'shelter' || Math.random() > .3) continue;
        const dx = (q.at.f - p.at.f) * g.area; if (Math.abs(dx) > 16 || Math.abs(q.at.d - p.at.d) > 10 || Math.sign(q.route[0].f - q.at.f) === Math.sign(p.route[0].f - p.at.f)) continue;
        const ms = 1500 + Math.random() * 2000; p.wait = q.wait = t + ms; p.chat = q.chat = t + ms + 20000; p.face = Math.sign(dx) || 1; q.face = -p.face; break;
      }
      for (const p of all) {
        const to = p.route[0], at = p.at, waiting = t < p.wait;
        let moved = 0;
        if (to && !still && !waiting) {
          const dx = (to.f - at.f) * g.area, dy = to.d - at.d, len = Math.hypot(dx, dy), last = p.route.length === 1;
          const want = p.sp * (p.mode === 'shelter' ? 2.4 : 1) * (last ? Math.min(1, .35 + len / 18) : 1); // ease in from a stop, slow down on arrival
          p.v += (want - p.v) * Math.min(1, dt * 3.5); const s = Math.max(4 * dt, p.v * dt);
          if (Math.abs(dx) > .4) p.face = dx > 0 ? 1 : -1;
          if (len <= s) {
            moved = len; at.f = to.f; at.d = to.d; p.route.shift();
            if (!p.route.length) { p.v = 0; p.until = t + (p.stay ? 1e9 : p.in ? 3000 + Math.random() * 5000 : 8000 + Math.random() * 12000); }
            else if (p.stops && p.stops.has(trail.indexOf(to))) { p.stops.delete(trail.indexOf(to)); p.wait = t + 900 + Math.random() * 1600; p.v = 0; setTimeout(() => { p.face = -p.face; }, 500); }
          } else { moved = s; at.f += dx / len * s / g.area; at.d += dy / len * s; }
        } else if (!to && t > p.until && !still) go(p);
        if (waiting) p.v = 0;
        const x = at.f * g.area, moving = moved > 0;
        p.spot.f = at.f;
        p.node.style.left = x - 9 + 'px'; p.node.style.top = g.lineAt(x) + at.d + p.lane - 22 + 'px';
        // the step: one frame every ~5 px walked: stand, left foot, stand, right foot
        p.ph += moved; const fr = moving ? Math.floor(p.ph / 5) % 4 : 0;
        if (fr !== p.fr) {
          p.fr = fr;
          if (p.frames) p.img.src = p.frames[fr];
          else if (p.svg) { p.svg.querySelector('.ft.l').style.transform = fr === 1 ? 'translateY(-1.4px)' : ''; p.svg.querySelector('.ft.r').style.transform = fr === 3 ? 'translateY(-1.4px)' : ''; }
        }
        const body = p.img || p.svg; if (body) body.style.transform = `scaleX(${p.face})` + (!p.frames && fr % 2 ? ' translateY(-1px)' : '');
        p.node.classList.toggle('still', !moving); p.node.classList.toggle('inside', !p.route.length && !!p.in && t < p.until);
      }
    };
    const loop = t => { if (!sc.isConnected) return; if (t - last > 30) draw(t); requestAnimationFrame(loop); }; // about 30 steps a second: smooth enough to see the feet
    if (!still && n) requestAnimationFrame(loop);
    return { layout };
  }
  function scene(c) {
    const d = c.derived, P = c.planet;
    const sc = el('div', { class: 'cv-scene ' + (c.theme || 'day') });
    if (PX()) sc.classList.add('pxsc');
    else if (c.theme === 'starry' || c.theme === 'aurora') for (let i = 0; i < 40; i++) sc.appendChild(el('div', { class: 'gstar', style: { left: Math.random() * 100 + '%', top: Math.random() * 50 + '%', width: '2px', height: '2px', animationDuration: 2 + Math.random() * 3 + 's' } }));
    else [[10, 14, 160], [60, 8, 220], [35, 24, 120]].forEach(([x, y, w], i) => sc.appendChild(el('div', { class: 'cloud2', style: { top: y + '%', width: w + 'px', height: w / 3.5 + 'px', animationDuration: 70 + i * 25 + 's', animationDelay: -(x * 1.2) + 's' } })));
    const ground = el('div', { class: 'cv-ground', style: { background: GROUND[P.type] || GROUND.lush, filter: P.hue ? `hue-rotate(${P.hue}deg)` : '' } });
    const fx = window.AeroScene ? colonyFx(sc, ground, c) : null;
    if ((c.theme || 'day') === 'day') sc.appendChild(el('div', { class: 'cv-daylight', style: { background: daylight(lit(20) && ST.EXCH ? ((now() - ST.EXCH.mk.start) / (ST.EXCH.mk.hours * 3600000) % 1) * 24 : undefined) } })); // the free sky follows your clock, from stage 20 the galaxy's shorter day
    const paths = sv('svg', { class: 'cv-paths' });
    sc.append(ground, paths);
    const placed = []; // [node, f (0-1 across), drop (px below the ground line)]
    const spots = { blds: [], cols: [] }; // for a visiting president: what's where
    const list = c.buildings, n = list.length;
    list.forEach((b, i) => {
      const def = ST.BUILD[b.kind];
      const f = n === 1 ? .5 : .07 + .86 * (i / (n - 1)), row = i % 2; // relayout() spreads them over 2 or 3 rows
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
        bub, el('span', { class: 'nm', text: BLD_SHORT[b.kind] || def.name }));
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
    const folk = townsfolk(sc, c, spots);
    if (c.own && c.pet !== false && S.me.eco) { const pet = el('div', { class: 'cv-pet' }, petSVG(S.me.eco.pet, 54)); sc.appendChild(pet); placed.push([pet, .5, 135]); }
    if (c.ownerPres && window.AeroPres && !c.own) { // your own president walks (visitLayer); a friend's stands here unless they're out walking
      const pr = el('div', { class: 'cv-pres-in', title: c.own ? 'Your president. Click to change the outfit.' : `President ${c.owner}` }, el('span', { class: 'who', text: c.own ? '🎩 You' : '🎩 ' + c.owner }), AeroPres.node(c.ownerPres, 2, 'wave'));
      if (c.own) pr.onclick = () => openPres();
      sc.appendChild(pr); placed.push([pr, .42, 128]); spots.pres = { f: .42, n: pr };
    }
    for (const g of c.tourists || []) for (let i = 0; i < Math.min(g.n, 6); i++) { const n = el('div', { class: 'cv-colonist cv-tourist', title: `Tourist from ${g.owner}’s colony`, style: { animationDuration: 2 + Math.random() * 2 + 's', animationDelay: -Math.random() * 3 + 's' } }, colonistSVG(Math.floor(Math.random() * 360)), el('span', { class: 'cam', text: '📸' }), i ? null : el('span', { class: 'who', text: `🧳 ${g.owner}’s tourists` })); sc.appendChild(n); const cf = .12 + Math.random() * .5; placed.push([n, cf, 75 + Math.random() * 50]); spots.cols.push({ f: cf, n }); }
    if (c.flag && ST.COSMETICS['flag:' + c.flag]) { const fl = el('div', { class: 'cv-flag' }, el('div', { class: 'pole' }), (PX() ? el('div', { class: 'cloth pxcloth' }, pxImg('px-fl-' + c.flag, 32)) : el('div', { class: 'cloth', text: ST.COSMETICS['flag:' + c.flag].icon }))); sc.appendChild(fl); placed.push([fl, .36, 118]); }
    if (c.look) for (const [f, drop] of [[.19, 128]]) { const n = el('div', { class: 'cv-look', 'data-look': c.look }, el('img', { src: `/art/px-look-${c.look}.png`, alt: '' })); sc.appendChild(n); placed.push([n, f, drop]); } // stage 13
    const tier = ST.CFG.tiers[d.tier];
    // the ground is a huge circle centred under the open part of the screen (left of the panel)
    sc.relayout = () => {
      const W = sc.clientWidth, Hs = sc.clientHeight;
      if (!W) return;
      const sideW = document.querySelector('.cv-colony .cv-side')?.offsetWidth || 0; // the panel covers this much of the planet
      const area = innerWidth > 860 && !boxed() && !sideHidden ? Math.max(320, W - (sideW || 430) - 24) : W, cx = area / 2, R = area * .95, top = Hs * (innerWidth > 860 ? .56 : .66);
      Object.assign(ground.style, { left: cx - R + 'px', top: top + 'px', width: R * 2 + 'px', height: R * 2 + 'px' });
      const lineAt = x => top + R - Math.sqrt(Math.max(0, R * R - (x - cx) ** 2));
      const k = Math.min(1, Hs / 700);
      const nB = list.length, rows = nB * 84 > area * 1.5 ? 3 : 2; let zoom = Math.max(.6, Math.min(.88, area * .9 * rows / (nB * (rows === 3 ? 124 : 100))));
      let push = 0, feet = [];
      const place = () => {
      const half = Math.min(.12, 46 * zoom / area + .01); // keeps the first and last building fully on screen
      const row1 = []; push = 0; // in a narrow window neighbours share columns: a lower building moves down until it clears the ones above
      placed.forEach(([node, f0, drop0], i) => {
        const bld = i < nB, f = bld && nB > 1 ? half + (1 - 2 * half) * (i / (nB - 1)) : f0, row = i % rows;
        const x = f * area, drop = bld ? 10 + row * 72 * Math.max(.75, zoom) : drop0 + (rows === 3 ? 70 : 30);
        if (bld) { node.style.setProperty('--z', zoom.toFixed(3)); node.style.zIndex = 2 + row; spots.blds[i].f = f; }
        node.style.left = x + 'px'; node.style.top = lineAt(x) + drop * k + 'px';
        if (bld) row1.push({ i, node, x, y: lineAt(x) + drop * k, row, w: node.querySelector('.bub').getBoundingClientRect().width, h: node.offsetHeight });
      });
      for (const b of row1.sort((a, b) => a.row - b.row)) {
        const y0 = b.y;
        for (const a of row1) if (a.row < b.row && Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 1) b.y = Math.max(b.y, a.y + b.h - 2);
        if (b.y > y0) { push = Math.max(push, b.y - y0); b.node.style.top = b.y + 'px'; }
      }
      feet = row1.sort((a, b) => a.i - b.i).map(b => ({ f: b.x / area, d: b.y - lineAt(b.x) + 13, row: rows === 3 ? b.row : 0 }));
      return Math.max(0, ...row1.map(b => b.y));
      };
      while (place() > Hs - 112 && zoom > .6) zoom *= .92; // the lowest row stays above the colony's name and the action bar
      sc.style.setProperty('--open', area + 'px'); // the raid pill and the action bar centre on the open part
      if (fx) fx(area, top, lineAt);
      sc.geo = { area, top, lineAt, k, low: (rows === 3 ? 50 : 20) + push / k };
      folk.layout(feet, paths); // low: how much further down the open grass starts
      if (sc.onGeo) sc.onGeo();
    };
    requestAnimationFrame(sc.relayout); requestAnimationFrame(fitUnderBar);
    sc.appendChild(el('div', { class: 'title' }, el('div', { class: 'nm', text: P.name }), el('div', {}, typeBadge(P.type), ` ${tier.emoji} ${tier.name} colony · ${Math.floor(c.pop)} colonists`), cheerBadge(c)));
    if (me && me.pres && window.AeroPres) visitLayer(sc, c, spots); // you walk on your own colonies and on friends'
    if (window.AeroPres) guestLayer(sc, c, spots);
    if (c.visitors && c.visitors.length) visitorLayer(sc, c); // stage 34: tourists and CEOs on this colony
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
    if (!walkAt || walkAt.planet !== P.id) walkAt = c.own ? { planet: P.id, f: .42, d: 165, start: true } : { planet: P.id, f: .12, d: 165, start: true };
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
    sc.greet = greet;
    // tell the server we're here (tips the owner once a day); cached per colony per day so redraws don't ask again
    if (!c.own && !(visitData && visitData.planet === P.id && visitData.day === dayNow()))
      api('civ.visit', { planet: P.id }).then(r => { if (!r.ok) return; setMe(r.body.me); visitData = { planet: P.id, day: dayNow(), v: r.body.visit }; });
    async function greet(near) { // the Handshake button (guestLayer): only next to the owner's president
      if (c.own || greeting || !visitData || visitData.v.shakeAt > now()) return;
      if (!near) return toast(`Walk up to President ${c.owner} first.`, { ms: 2500 });
      greeting = true;
      const r = await api('civ.greet', { planet: P.id }, { quiet: true });
      greeting = false;
      if (!r.ok) return;
      setMe(r.body.me); visitData.v = r.body.visit; if (sc.showShake) sc.showShake();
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
      td = Math.max(20, Math.min(230, (y - g.lineAt(x)) / g.k + 44));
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
    // the sign under the walker must not cover the colony's name in the corner: stay above it there, easing off to the right of it
    const aboveTitle = x => { const n = sc.querySelector('.title'); return n ? n.offsetTop - 30 + Math.max(0, x - n.offsetLeft - n.offsetWidth - 60) : 1e6; };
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
        const fm = fMax(); tf = Math.max(.03, Math.min(fm, tf)); td = Math.max(20, Math.min(230, td));
        if (W.start) { W.start = false; td = W.d = 165 + g.low; } // begin on the open grass, below the buildings and their names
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
            if (atPres) { say(`👋 Hello, President ${c.owner}!`); waveUntil = t + 1800; }
            else say(bldSign(b));
          } else if (!stop) lastStop = null;
          const close = spots.cols.filter(s => Math.abs(s.f - W.f) * g.area < 60 && !s.waved && !s.busy);
          if (close.length) {
            waveUntil = t + 1400;
            for (const s of close) { s.waved = true; const hi = el('span', { class: 'cv-hi', text: '👋' }); s.n.appendChild(hi); setTimeout(() => { hi.remove(); s.waved = false; }, 4000); }
          }
        }
        const x = W.f * g.area;
        walker.style.left = x + 'px'; walker.style.top = Math.min(g.lineAt(x) + W.d * g.k, aboveTitle(x)) + 'px'; walker.style.zIndex = 2 + Math.round(W.d / 30);
        body.style.transform = dir < 0 ? 'scaleX(-1)' : '';
        label.style.marginLeft = Math.max(0, label.offsetWidth / 2 + 4 - x) + 'px'; // the sign stays in the window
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
  // stage 34: the CEO of a player's business, in a look of their own: silver hair, sunglasses, a purple suit with a gold tie, and a briefcase
  const CEO_PX = ['......hhh......', '.....hhhhh.....', '....hhhhhhh....', '....hsssssh....', '....kkkkkkk....', '....sssssss....', '.....sssss.....', '......sss......',
    '...jjjwwwjjj...', '..jjjjwgwjjjj..', '..jjjjwgwjjjj..', '..jjjjjgjjjjj..', '..sjjjjgjjjjs..', '...jjjjjjjjj.c.', '...jjjjjjjjjbbb', '....ppp.ppp.bob', '....ppp.ppp.bbb', '....ppp.ppp....', '....ppp.ppp....', '...zzzz.zzzz...'];
  const CEO_COL = { h: '#dfe4ec', s: '#f1c59b', k: '#14161f', j: '#4a2585', w: '#ffffff', g: '#f5c542', p: '#2b1652', b: '#7a4520', c: '#3a2210', o: '#f5c542', z: '#101010' };
  function ceoSVG(w = 36) { // 15 x 20 pixels; a colonist is 18 x 24, so 36 x 48 is twice their size
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 15 20'); svg.setAttribute('width', w); svg.setAttribute('height', Math.round(w * 4 / 3)); svg.setAttribute('shape-rendering', 'crispEdges');
    CEO_PX.forEach((row, y) => [...row].forEach((ch, x) => { if (!CEO_COL[ch]) return; const r = document.createElementNS(ns, 'rect'); r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', 1.02); r.setAttribute('height', 1.02); r.setAttribute('fill', CEO_COL[ch]); svg.appendChild(r); }));
    return svg;
  }
  function offerParts(v, send, back, close) { // what a CEO offers you, with Decline and Accept
    const q = v.pitch;
    return [
      ...(q.swap ? [el('p', { class: 'cv-swap', text: `${v.from} offers you ${fmtN(q.swap.n)} ${q.swap.fresh ? 'unsold shares' : 'of their own shares'} for ${amtList({ [q.swap.res]: q.swap.amt })}. At today’s price of ${fmtN(v.price)} those shares are worth 🪙 ${fmtN(Math.round(q.swap.n * v.price))}.` }), el('p', { text: 'You can sell them at any time.' })] : [
      el('p', { text: `${v.from} asks you to invest 🪙 ${fmtN(q.money)}. That buys about ${fmtN(q.n)} shares at today’s price of ${v.price}.` }),
      el('p', { text: `If you accept, these shares pay you ${q.x} times the usual cut and daily pay for ${q.boostDays} days. They also lift ${v.from}’s takings ${q.ownerX} times as much as other shares do. Selling them ends the bonus.` }),
      el('p', { style: { fontWeight: 700 }, text: q.lockH ? `You must hold these shares for ${q.lockH} hours before you can sell them.` : 'There is no lock: you can sell these shares at any time.' })]),
      el('p', { text: `The offer is open for ${fmtDur(q.ends - now())} more.` }),
      el('div', { class: 'row' },
        el('button', { class: 'btn tiny no', text: '✕ Decline', onclick: async () => { close(); const r = await send('bizpitch', { pitch: q.id, yes: false }, { sound: false }); if (r) { toast(`💼 You turned down ${v.name}’s offer.`); back(); } } }),
        el('button', { class: 'btn tiny green yes', text: q.swap ? `✓ Take it · ${amtList({ [q.swap.res]: q.swap.amt })}` : `✓ Invest 🪙 ${fmtN(q.money)}`, disabled: q.swap ? !canPay({ [q.swap.res]: q.swap.amt }) : (me.res.money || 0) < q.money, onclick: async () => { close(); const r = await send('bizpitch', { pitch: q.id, yes: true }); if (r) { ding([523, 659, 784]); toast(q.swap ? `💼 You got ${fmtN(q.swap.n)} shares of ${v.biz}.` : `💼 You backed ${v.biz}. Its shares pay you ${q.x} times as much for ${q.boostDays} days.`, { ms: 5000 }); back(); } } })),
    ].filter(Boolean);
  }
  function ceoPop(v, send = act, back = () => openColony(colony.planet.id)) { // the CEO's offer, or who they are when the offer isn't for you
    const q = v.pitch, close = () => shade.remove();
    const box = el('div', { class: 'cv-ceo-pop', role: 'dialog', 'aria-label': `An offer from CEO ${v.name}` },
      el('h3', {}, ceoSVG(27), el('span', { text: `💼 CEO ${v.name}` })),
      el('p', { text: `${v.name} runs ${v.biz} (${v.tick}), a level ${v.lvl} business that belongs to ${v.from}.` }),
      ...(q ? offerParts(v, send, back, close) : [
        el('p', { text: `${v.name} is here on business, with an offer for the owner of this colony.` }),
        el('div', { class: 'row' }, el('button', { class: 'btn tiny', text: 'Close', onclick: () => close() }))
      ]));
    const shade = el('div', { class: 'cv-rallyshade', onclick: e => { if (e.target === shade) close(); } }, box);
    document.body.appendChild(shade);
  }
  function visitorLayer(sc, c) { // tourists and CEOs wander the colony; click a CEO for the offer
    const list = [];
    for (const v of c.visitors || []) {
      let n, body;
      if (v.kind === 'ceo') {
        body = el('div', {}, ceoSVG(36));
        n = el('div', { class: 'cv-visit cv-ceo-walk', title: `CEO ${v.name} of ${v.biz}${v.pitch ? '. Click to see the offer.' : ''}`, onclick: e => { e.stopPropagation(); ceoPop(v); } },
          el('span', { class: 'who' + (v.pitch ? ' offer' : ''), text: `💼 CEO ${v.name}${v.pitch ? ' · offer!' : ''}` }), body);
      } else {
        body = el('div', { class: 'grp' }, ...Array.from({ length: Math.min(3, v.n) }, (_, i) => folkSprite((i + v.from.length) % 6, 30)));
        n = el('div', { class: 'cv-visit', title: `${v.n} tourists from ${v.from}’s colony` }, el('span', { class: 'who', text: `🧳 ${v.from}’s tourists` }), body);
      }
      sc.appendChild(n);
      list.push({ v, n, body, f: Math.random() * .8 + .1, d: 20 + Math.random() * 80, tf: null, td: 0, wait: 0, dir: 1 });
    }
    let last = performance.now();
    const step = t => {
      if (!sc.isConnected) return;
      const dt = Math.min(.05, (t - last) / 1000); last = t;
      const g0 = sc.geo;
      if (g0) for (const w of list) {
        if (w.tf == null || (Math.abs(w.tf - w.f) < .002 && t > w.wait)) { w.tf = Math.random() * .84 + .08; w.td = 15 + Math.random() * 90; w.wait = t + 1500 + Math.random() * 3000; }
        const sp = (w.v.kind === 'ceo' ? 70 : 55) / g0.area, df = w.tf - w.f, moving = Math.abs(df) > .002 && t > w.wait - 1500;
        if (moving) { w.f += Math.sign(df) * Math.min(Math.abs(df), sp * dt); w.d += Math.sign(w.td - w.d) * Math.min(Math.abs(w.td - w.d), 30 * dt); w.dir = df > 0 ? 1 : -1; }
        w.n.classList.toggle('moving', moving);
        const x = w.f * g0.area;
        w.n.style.left = x + 'px'; w.n.style.top = g0.lineAt(x) + w.d * g0.k + 'px'; w.n.style.zIndex = (w.v.kind === 'ceo' ? 5 : 3) + Math.round(w.d / 30);
        w.body.style.transform = w.dir < 0 ? 'scaleX(-1)' : '';
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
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
    // shake hands with the owner's president: Money once every 24 hours. The button is gone until then (press Enter to say something)
    const shakeBtn = el('button', { class: 'btn tiny green cv-shake', title: `Shake hands with President ${c.owner}: Money for you, once every 24 hours`, text: '🤝 Handshake', onclick: () => sc.greet && sc.greet(target() === c.ownerKey) });
    const showShake = () => { shakeBtn.style.display = !c.own && visitData && visitData.planet === P.id && !(visitData.v.shakeAt > now()) ? '' : 'none'; };
    sc.showShake = showShake; showShake();
    const bar = el('div', { class: 'cv-pbar' }, aim, sayIn,
      shakeBtn,
      el('button', { class: 'btn tiny', title: 'Flirt with the president next to you', text: '😘 Flirt', onclick: () => emote('flirt') }),
      el('button', { class: 'btn tiny', title: 'Slap the president next to you (just for fun, nobody gets hurt)', text: '🖐 Slap', onclick: () => emote('slap') }));
    sc.appendChild(bar);
    let tvWas = null;
    sc.addEventListener('click', e => { const g = e.target.closest('.cv-guest'); if (g) picked = g.dataset.id || null; });
    let last = performance.now();
    const step = t => {
      if (!sc.isConnected) return;
      showShake();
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
        sc.classList.toggle('hasbar', show); // the planet name moves up out of the bar's way
        if (tv !== tvWas) { tvWas = tv; if (tv) fitUnderBar(); }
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
  const THEME_PHOTO = { day: ['a61', 'saturate(1.15)', '50% 0%'], sunset: ['a5', 'sepia(.45) hue-rotate(-40deg) saturate(1.9)', '50% 20%'], aurora: ['a28', 'hue-rotate(-50deg) saturate(1.4) brightness(.85)', '40% 30%'], starry: ['a28', 'brightness(.55) saturate(1.2)', '60% 20%'], dawn: ['a5', 'sepia(.6) hue-rotate(-50deg) saturate(2.2) brightness(.9)', '50% 20%'], ion: ['a28', 'hue-rotate(20deg) saturate(1.6) brightness(.7)', '40% 30%'], forge: ['a5', 'sepia(.7) hue-rotate(-30deg) saturate(2.4)', '50% 20%'], starfall: ['a28', 'hue-rotate(40deg) saturate(1.5) brightness(.6)', '50% 20%'] };
  // surface strips for the ground (bottom of the photo: grass, water, sand)
  const GROUND_PHOTO = { lush: ['a61', 'saturate(1.25)'], ocean: ['a58', 'saturate(1.2)'], desert: ['a61', 'sepia(.8) saturate(1.8) hue-rotate(-14deg)'] };
  function colonyFx(sc, ground, c) {
    const P = c.planet, th = THEME_PHOTO[c.theme || 'day'] || THEME_PHOTO.day, gp = GROUND_PHOTO[P.type] || PLANET_PHOTO[P.type] || PLANET_PHOTO.lush;
    const IMG = AeroScene.IMG, px = PX();
    if (px) {
      sc.insertBefore(el('img', { class: 'ph-sky px-sky', src: '/art/px-sky-' + (['day', 'sunset', 'aurora', 'starry', 'candy', 'sakura', 'galaxy', 'dawn', 'ion', 'forge', 'starfall', 'museum'].includes(c.theme) ? c.theme : 'day') + '.png', alt: '' }), sc.firstChild);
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
      Object.assign(moon.style, { left: area * .84 + 'px', top: Math.max(top * .32, Math.min(top * .62, underBar() + 120)) + 'px' }); // clear of the resource bar and the raid pill
      for (const [k, v] of Object.entries({ '--sx': area * .08, '--sy': top * .12, '--ex': cx + 70, '--ey': lineAt(cx + 70) - 14 })) shuttle.style.setProperty(k, v + 'px');
      shuttle.classList.add('go'); // flies only once it knows where to
      if (ufo) Object.assign(ufo.style, { left: area * .64 + 'px', top: top * .66 + 'px' });
    };
  }

  function side(c) {
    const box = el('div', { class: 'win cv-side' });
    const tabs = el('div', { class: 'tabs' });
    const T = c.own ? [['overview', '🏡 Overview'], ...(c.folk ? [['people', '👪 People']] : []), ['build', '🔨 Build'], ['farm', '🌱 Farm'], ['mine', '⛏️ Mine'], ['log', '📜 Log']] : [['overview', '🏡 Overview']];
    if (!T.some(([k]) => k === colTab)) colTab = 'overview';
    for (const [k, label] of T) tabs.appendChild(el('button', { class: 'tab' + (k === colTab ? ' on' : ''), text: label, onclick: () => { colTab = k; drawColony(); document.querySelector('.cv-side .body').scrollTop = 0; } }));
    tabs.appendChild(el('button', { class: 'tab cv-hidebtn', title: 'Hide this panel and see your whole colony. A bell shows up when something needs you.', text: '⟩ Hide', onclick: () => { setSideHidden(true); drawColony(); } }));
    const body = el('div', { class: 'body' });
    ({ overview, people, build, farm, mine, log })[colTab](body, c);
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
    if (c.fix) out.push({ k: 'fix', icon: '🔧', text: 'Damaged: repairs needed', tab: 'overview', hot: true, red: true });
    if (busy < (d.builders ?? 1)) out.push({ k: 'idle', icon: '🔨', text: 'Builders are free', tab: 'build' });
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

  const FACT = [['housing', '🏠', 'Housing'], ['food', '🌱', 'Food'], ['energy', '⚡', 'Energy'], ['env', '🌿', 'Environment'], ['tech', '🧪', 'Technology'], ['infra', '🏗️', 'Infrastructure'], ['pet', '🐾', 'Your pet'], ['industry', '⛏️', 'Industry']];
  function fixBox(c) { // stage 24: after a lost raid. Wait, or pay for the repairs
    const left = el('b'), upd = () => { left.textContent = c.fix.until > now() ? fmtDur(c.fix.until - now()) : 'a moment'; }; upd(); live.push(upd);
    return el('div', { class: 'cv-sec cv-fix', style: { background: '#fff0ec', border: '2px solid #d0523a', padding: '8px' } }, el('h4', { text: '🔧 Damaged after a raid' }),
      el('div', { style: { fontSize: '12px' } }, `Everything runs at ${Math.round(ST.S24.fixSlow * 100)}% and nothing new can be built. Repaired by itself in `, left, '.'),
      el('div', { style: { margin: '6px 0' } }, costEl(c.fix.cost)),
      el('button', { class: 'btn small green', disabled: !canPay(c.fix.cost), text: '🔧 Repair it now', onclick: () => act('repair') }));
  }
  const FACT_CAP = { housing: 20, food: 20, energy: 10, env: 32, tech: 12, infra: 20, pet: 5, industry: 20 };
  function overview(body, c) {
    const d = c.derived, tiers = ST.CFG.tiers, tier = tiers[d.tier], next = tiers[d.tier + 1];
    if (c.invasion) body.appendChild(invasionBanner(c.invasion, c.own));
    if (c.fix) body.appendChild(fixBox(c));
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
      const v = d.hab[k]; if (v == null || (!v && (k === 'pet' || k === 'industry'))) continue;
      fac.append(el('span', { text: ic }), el('span', { text: label, title: FACT_TIP[k] }), el('div', { class: 'cv-bar' + (v < 0 ? ' neg' : '') }, el('i', { style: { width: Math.min(100, Math.abs(v) / FACT_CAP[k] * 100) + '%' } })), el('span', { text: (v >= 0 ? '+' : '') + v }));
    }
    sec.appendChild(fac);
    if (d.comfort != null && d.tier === tiers.length - 1) { const K = ST.S24, next = (d.spots + 1) * K.comfortPer; sec.appendChild(el('p', { class: 'cv-comfort', style: { fontSize: '12px', margin: '6px 0 0' }, text: `🌷 Comfort ${d.comfort}: ${d.spots} extra building spot${d.spots === 1 ? '' : 's'}${d.spots < K.comfortMax ? `, the next one at ${next}` : ' (the most there is)'}. It comes from air, water, climate, parks and decorations beyond what a Paradise needs.` })); }
    body.appendChild(sec);

    const pp = el('div', { class: 'cv-sec' }, el('h4', { text: '👾 Colonists & ⚡ Power' }));
    pp.append(el('div', { class: 'kv' },
      el('b', { text: 'Colonists' }), el('span', { text: `${Math.floor(c.pop)} / ${d.housing}${c.own ? ' (they move in over time; domes make room)' : ''}` }),
      el('b', { text: 'Jobs' }), el('span', { text: `${d.crew} needed · buildings at ${Math.round(d.crewEff * 100)}%` }),
      el('b', { text: 'Power' }), el('span', { text: `${d.supply} made / ${d.demand} used${d.powerEff < 1 ? ` · buildings at ${Math.round(d.powerEff * 100)}%` : ''}` }),
      el('b', { text: 'Spots' }), el('span', { text: `${d.slotsUsed} / ${d.slots} buildings` })));
    if (c.own && c.hunger) pp.appendChild(mealLine(c, d));
      else if (c.own && d.eats != null) pp.appendChild(el('div', { class: 'cv-meals', style: { fontSize: '12px', margin: '4px 0' }, text: d.fed ? `🍲 Well fed: +${Math.round(LT().mealBonus * 100)}% production, and colonists move in ${Math.round(LT().mealGrowth * 100)}% faster. They eat ${d.eats} Food an hour${d.tier ? ` (more than in a ${ST.CFG.tiers[0].name} colony: ${ST.CFG.tiers[d.tier].name} colonists like to dine well)` : ''}.` : `🍲 No meals right now. With more than ${LT().mealReserve} Food in your stockpile they eat ${d.eats} an hour and make ${Math.round(LT().mealBonus * 100)}% more. Nobody starves without it.` }));
    if (c.own && c.feast) pp.appendChild(feastBox(c));
    if (c.own) pp.append(...cheerLine(c));
    if (c.own && d.powerEff < 1) pp.appendChild(el('div', { class: 'cv-warn', text: '⚡ Not enough power! Build or upgrade an Energy Generator.' }));
    if (c.own && d.crewEff < 1) pp.appendChild(el('div', { class: 'cv-warn', text: '👾 Not enough colonists for every job. More move in over time, faster when habitability is high.' }));
    body.appendChild(pp);

    body.appendChild(defenseSec(c));
    if (!c.own) {
      body.appendChild(cheerBox(c));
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
    if (keys.some(k => bufNow(k) >= d.caps[k] - .5)) prod.appendChild(el('div', { class: 'cv-warn', text: !lit(4) ? '📦 Storage is full, so some production is going to waste. Collect, or build Resource Storage.' : `📦 Storage is full. ${Math.round((LT().overflowKeep || 0) * 100)}% of the extra still reaches your stockpile (not rares), for ${LT().offlineHours} hours after you were last here. Collect, or build Resource Storage.` }));
    prod.appendChild(el('button', { class: 'btn green', text: '✨ Collect everything', onclick: async e => {
      const x = e.clientX, y = e.clientY;
      const r = await act('collect', {}, { sound: false });
      if (!r) return;
      const txt = amtList(r.got);
      if (txt) { floatText('+' + txt, x - 60, y - 20); ding([784, 988, 1319]); } else toast('Nothing to collect yet.');
      if (r.find) toast(`🔮 A curious find: ${r.find}!`, { ms: 5000 });
    } }));
    if (lit(12)) prod.appendChild(el('button', { class: 'btn cv-gather', style: { margin: '4px 0 0 6px' }, title: 'Harvests ripe crops and collects in all your colonies, the same as doing it one by one', text: '🧺 Harvest and collect everywhere', onclick: async e => {
      const x = e.clientX, y = e.clientY, r = await act('gather', {}, { sound: false });
      if (!r) return;
      const txt = amtList(r.got);
      if (!txt) return toast('Nothing to harvest or collect yet.');
      floatText('+' + txt, x - 60, y - 20); ding([784, 988, 1319]); sayFull(r);
      toast(`🧺 ${r.spots} ${r.spots === 1 ? 'colony' : 'colonies'}${r.harvested ? `, ${r.harvested} plot${r.harvested === 1 ? '' : 's'} harvested` : ''}${r.replanted ? `, ${r.replanted} replanted` : ''}.`);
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
    if (lit(6) && me.colonies.length > 1) cust.appendChild(el('div', { style: { fontSize: '12px', marginBottom: '8px' } }, c.pet ? '🐾 Your pet lives here.' : el('button', { class: 'btn tiny', text: '🐾 Move your pet here', title: 'Your pet raises habitability and crops where it lives', onclick: () => act('petpost') })));
    const cosRow = el('div', { class: 'row', style: { marginTop: '8px', gap: '10px', flexWrap: 'wrap' } }, pickCos('flag', '🚩 Flag', c.flag), pickCos('hat', '🎩 Hats', c.hat),
      el('button', { class: 'btn tiny galaxy', text: '🛍️ More in the shop', onclick: () => openHub('shop') }));
    cust.append(th, cosRow, el('div', { style: { marginTop: '8px' } }, el('button', { class: 'btn tiny silver', text: '✎ Rename planet', onclick: async () => {
      const name = await A.ask({ title: 'Rename planet', label: 'New name for your planet', value: c.planet.name, ok: 'Rename' });
      if (name) act('rename', { name });
    } })));
    body.appendChild(cust);
  }

  function effectText(kind, L, P, d) {
    const b = ST.BUILD[kind], T = ST.PTYPES[P.type], parts = [];
    if (b.housing) parts.push(`🏠 room for ${b.housing * L}`);
    if (b.plots) parts.push(`🌱 ${b.plots * L} plots`);
    if (b.supply) parts.push(`⚡ ${Math.round(6 * L * T.energy)} power, ${Math.round(10 * L * T.energy)} Energy/h`);
    if (b.science) parts.push(`🧪 ${Math.round(b.science * L * T.science)} Science/h`);
    if (kind === 'storage') parts.push(`📦 +${300 * L} storage`);
    if (kind === 'mine') parts.push('⛏️ digs a deposit');
    const ind = ST.CFG.industryHab && !me.tech.includes('cleanmine') ? (ST.CFG.industryHab[kind] || 0) * L : 0; // mines and the Spaceport cost habitability too (stage 5)
    // ChrisChat stage 36: a habitability kind at its cap (Infrastructure 20, Technology 12...) gains nothing more, but industry still counts
    const gains = Object.entries(b.hab || {}).map(([k, v]) => [k, v * L * (T.doubleHab === kind ? 2 : 1)]), full = d && d.hab ? gains.filter(([k]) => d.hab[k] >= FACT_CAP[k]).map(([k]) => k) : [];
    const hab = gains.reduce((a, [k, v]) => a + (full.includes(k) ? 0 : v), 0) - ind;
    if (hab || ind || full.length) parts.push(`💖 ${hab >= 0 ? '+' : ''}${hab} habitability${ind ? ' after industry' : ''}${full.length ? ` (${full.map(k => (FACT.find(f => f[0] === k) || [, , k])[2]).join(' and ')} is full, so it adds nothing more)` : ''}`);
    if (b.power) parts.push(`uses ${b.power * L} power`);
    const jobs = kind === 'mine' && me.tech.includes('automine') ? 0 : (b.crew || 0) * L; // Automated Mining: mines need no colonists
    if (jobs) parts.push(`${jobs} jobs`);
    return parts.join(' · ');
  }
  function build(body, c) {
    const d = c.derived, P = c.planet, busy = c.buildings.filter(b => b.done).length >= d.builders;
    body.appendChild(el('p', { style: { fontSize: '12px', color: '#3d6584', marginTop: 0 }, text: `${d.slotsUsed} of ${d.slots} building spots used. Raise habitability for more spots. Your builders work on ${d.builders > 1 ? `${d.builders} things` : 'one thing'} at a time.` }));
    if (c.fix) body.appendChild(fixBox(c));
    if (ST.LATE && c.own) body.appendChild(lateBox(c, d, P));
    if (c.land) body.appendChild(el('div', { class: 'cv-row cv-land' }, el('div', { class: 'ic', text: '🪐' }), el('div', { class: 'grow' }, el('b', { text: 'Buy land' }), el('div', { text: `One more building spot here, for good. Bought so far: ${c.land.n} of ${c.land.max}.` })),
      el('div', { class: 'acts' }, c.land.cost ? [el('button', { class: 'btn tiny green', disabled: !canPay(c.land.cost), text: '🪐 Buy', onclick: () => act('land') }), costEl(c.land.cost)] : el('span', { style: { fontSize: '11px', fontWeight: 700 }, text: 'All bought ✨' }))));
    if (c.autoBuild !== undefined) { const box = el('input', { type: 'checkbox', checked: c.autoBuild, onchange: () => act('autobuild', { on: box.checked }) }); body.appendChild(el('label', { class: 'cv-auto', style: { fontSize: '12px', display: 'block', margin: '0 0 6px' } }, box, ' Orbital Assembly: crews go on with the next level by themselves.')); }
    for (const b of c.buildings.filter(x => x.done)) {
      const def = ST.BUILD[b.kind], bar = el('i'), left = el('span');
      const rushCost = () => Math.max(ST.CFG.rushMin || 5, Math.ceil(Math.max(0, b.done - now()) / 60000 * ST.CFG.speed * (ST.CFG.rushPerMin || 2)));
      const rush = el('button', { class: 'btn tiny green', title: 'Pay Money to finish it right now', onclick: () => act('rush', { building: b.id }) });
      const sci = ST.CFG.rushSci ? el('button', { class: 'btn tiny green', title: 'Pay Science to finish it right now', onclick: () => act('rush', { building: b.id, with: 'science' }) }) : null; // stage 34
      const upd = () => {
        const rc = rushCost(), can = canPay({ money: rc });
        if (rush._rc !== rc) { rush._rc = rc; rush.textContent = `⏩ Finish now · 🪙 ${rc}`; } // only touch the DOM when the cost changes
        if (rush.disabled === can) rush.disabled = !can;
        if (sci) { const sc = rc * ST.CFG.rushSci, ok2 = canPay({ science: sc }); if (sci._rc !== sc) { sci._rc = sc; sci.textContent = `⏩ 🔬 ${fmtN(sc)}`; } if (sci.disabled === ok2) sci.disabled = !ok2; }
        const p = Math.min(1, (now() - b.started) / (b.done - b.started)); bar.style.width = p * 100 + '%';
        left.textContent = b.done > now() ? fmtDur(b.done - now()) + ' left' : 'finishing…';
        if (b.done <= now() - 3000 && !upd.asked) { upd.asked = true; openColony(c.planet.id); } // the server finishes it on read
      };
      body.appendChild(el('div', { class: 'cv-row hl', 'data-b': b.id }, el('div', { class: 'ic', text: '🏗️' }),
        el('div', { class: 'grow' }, el('b', { text: b.level ? `${def.name} → level ${b.level + 1}` : `Building ${def.name}` }), el('div', { class: 'cv-bar', style: { margin: '4px 0' } }, bar), left),
        el('div', { class: 'acts' }, rush, sci, el('button', { class: 'btn tiny red', text: 'Cancel', title: 'Stop and get everything back', onclick: () => act('cancel', { building: b.id }) }))));
      upd(); live.push(upd);
    }
    body.appendChild(el('div', { class: 'pane-title', style: { padding: '6px 0 4px' }, text: 'Your buildings' }));
    const yours = el('div', { class: window.AeroScene ? 'ph-bgrid' : '' });
    body.appendChild(yours);
    for (const b of c.buildings.filter(x => !x.done)) {
      const def = ST.BUILD[b.kind];
      const acts = el('div', { class: 'acts' });
      if (!def.decor && (b.level < ST.CFG.maxLevel || b.up)) {
        const cost = b.up || buildCost(def.cost, b.level + 1);
        acts.append(el('button', { class: 'btn tiny green', disabled: busy || !canPay(cost), text: `⬆ Level ${b.level + 1} · ${fmtDur(b.againMs || b.upMs || buildMs(b.kind, b.level + 1))}`, title: b.againMs ? 'Raiders knocked this down. You built it before, so it goes back up quickly.' : '', onclick: () => act('upgrade', { building: b.id }) }), costEl(cost));
      } else if (!def.decor) acts.append(el('span', { style: { fontSize: '11px', color: '#2f7d14', fontWeight: 700 }, text: 'Max level ✨' }));
      acts.append(el('button', { class: 'btn tiny silver', text: 'Remove', title: `Get back ${Math.round(ST.CFG.demolishRefund * 100)}% of what it cost`, onclick: async () => {
        const yes = await A.ask({ title: 'Remove building', label: `Remove your ${def.name}? You get back ${Math.round(ST.CFG.demolishRefund * 100)}% of what it cost. Type YES to confirm.`, ok: 'Remove' });
        if (yes && /^yes$/i.test(yes.trim())) act('demolish', { building: b.id });
      } }));
      yours.appendChild(el('div', { class: 'cv-row' + (window.AeroScene ? ' ph-bcard' : ''), 'data-b': b.id }, window.AeroScene && !PX() ? el('img', { class: 'ph-bimg', src: AeroScene.IMG(BLD_PHOTO[b.kind] || 'a43'), alt: '' }) : null, PX() ? el('div', { class: 'ic' }, pxImg('px-b-' + b.kind, 40)) : el('div', { class: 'ic', text: def.icon }),
        el('div', { class: 'grow' }, el('b', { text: def.name + (def.decor ? '' : ` · Lv ${b.level}`) }), el('div', { text: effectText(b.kind, b.level, P, d) }), b.lapse ? el('div', { class: 'cv-lapse', text: `Upkeep not paid: it works at level ${ST.LATE.from} until a day it is paid.` }) : null), acts));
    }
    body.appendChild(el('div', { class: 'pane-title', style: { padding: '10px 0 4px' }, text: 'Build something new' }));
    const grid = el('div', { class: 'cv-grid' });
    for (const [k, def] of Object.entries(ST.BUILD)) {
      const tierLock = (def.tier || 0) > d.tier, have = def.decor && c.buildings.some(b => b.kind === k);
      let why = '';
      if (def.trophy && !(me.trophies || {})[def.trophy]) why = `🏆 Beat the ${ST.FACTIONS[def.trophy].name}`;
      else if (tierLock) why = `🔒 ${ST.CFG.tiers[def.tier].name} colony`;
      else if (have) why = 'Built ✓';
      else if (d.slotsUsed >= d.slots && !(lit(24) && def.decor)) why = 'No spots left';
      else if (busy) why = c.fix ? 'Repairs first' : 'Builders busy';
      grid.appendChild(el('div', { class: 'item' + (tierLock || (def.trophy && !(me.trophies || {})[def.trophy]) ? ' locked' : ''), title: def.desc },
        PX() ? el('div', { class: 'prev' }, pxImg('px-b-' + k, 56)) : el('div', { class: 'prev', text: def.icon }), el('div', { class: 'nm', text: def.name }),
        el('div', { class: 'ds', text: def.desc }), costEl(def.cost),
        why ? el('div', { class: 'ds', style: { fontWeight: 700, minHeight: 0 }, text: why })
          : el('button', { class: 'btn tiny green', disabled: !canPay(def.cost), text: `Build · ${fmtDur(buildMs(k, 1))}`, onclick: () => act('build', { kind: k }) })));
    }
    body.appendChild(grid);
  }

  function farm(body, c) {
    const d = c.derived, gotText = (r, x, y) => { const g = Object.fromEntries(Object.entries(r.got).filter(([, v]) => v > 0)); if (Object.keys(g).length) floatText('+' + amtList(g), x, y); };
    if (!c.plots.length) {
      body.append(el('p', { text: 'You need a Farming Station to grow crops.' }), el('button', { class: 'btn small green', text: '🔨 Go to Build', onclick: () => { colTab = phoneView = 'build'; drawColony(); } }));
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
        if (r) { gotText(r, x - 40, y - 20); ding([784, 988, 1175, 1568]); sayFull(r); if (r.replanted) toast(`🔁 Replanted ${r.replanted} plot${r.replanted === 1 ? '' : 's'}.`); }
      } }),
      el('button', { class: 'btn small', disabled: !empty, text: `🌱 Plant all empty (${empty})`, onclick: () => act('plant', { plot: 'all', crop: chosen }) }), seedSel));
    if (c.farmUp.includes('replant')) body.appendChild(el('label', { class: 'cv-row cv-reseed' }, el('div', { class: 'ic', text: '🔁' }), el('div', { class: 'grow' }, el('b', { text: 'Auto-Replanter plants' }), el('div', { text: 'Starts with each plot’s next harvest. If the seeds cost more than you have, the same crop is planted again.' })),
      el('select', { 'aria-label': 'What the Auto-Replanter plants', onchange: async e => { const k = e.target.value; if (await act('reseed', { crop: k })) toast(k ? `🔁 The Auto-Replanter now plants ${ST.CROPS[k].name}.` : '🔁 The Auto-Replanter plants the same crop again.'); } },
        el('option', { value: '', selected: !c.reseed, text: 'Same crop again' }), seeds.map(([k, cr]) => el('option', { value: k, selected: k === c.reseed, text: `${cr.icon} ${cr.name}` })))));
    if (me.foodCap != null) body.appendChild(el('div', { class: foodFull() ? 'cv-warn cv-foodcap' : 'cv-foodcap', style: foodFull() ? {} : { fontSize: '12px', margin: '4px 0 6px' }, text: foodFull()
      ? `🥕 Your food store is full (${fmtN(me.res.food)} of ${fmtN(me.foodCap)}). Harvests still bring everything else, but no more Food. Spend some, or build Resource Storage: +${fmtN(LT().foodCapPerStorage)} room per level.`
      : `🥕 Food store: ${fmtN(me.res.food)} of ${fmtN(me.foodCap)}. Harvests fill it up to there. Each Resource Storage level adds room for ${fmtN(LT().foodCapPerStorage)}.` }));
    const plots = el('div', { class: 'cv-plots' });
    c.plots.forEach((p, i) => {
      if (!p.crop) {
        plots.appendChild(el('div', { class: 'cv-plot empty', title: 'Plant the chosen seed here', onclick: () => act('plant', { plot: i, crop: chosen }) }, el('div', { class: 'crop', style: { opacity: .5 }, text: '🕳️' }), el('b', { text: 'Empty' }), el('span', { text: MINI() ? 'Tap to plant' : 'Click to plant' })));
        return;
      }
      const cr = ST.CROPS[p.crop], bar = el('i'), left = el('span'), icon = el('div', { class: 'crop', text: cr.icon });
      const tile = el('div', { class: 'cv-plot' }, icon, el('b', { text: cr.name }), el('div', { class: 'cv-bar' }, bar), left);
      const upd = () => {
        const g = Math.min(1, (now() - p.planted) / (p.ready - p.planted));
        bar.style.width = g * 100 + '%'; icon.style.transform = `scale(${.4 + .6 * g})`;
        const isReady = p.ready <= now();
        tile.classList.toggle('ready', isReady);
        const wilted = isReady && p.wilt && now() > p.wilt;
        tile.classList.toggle('wilted', !!wilted); if (wilted) tile.classList.remove('ready');
        left.textContent = wilted ? `Wilted · ${Math.round(LT().wiltYield * 100)}% left` : !isReady ? fmtDur(p.ready - now()) : p.wilt ? `✨ ${fmtDur(p.wilt - now()).replace(/ \d+s$/, '')} fresh` : '✨ Ready!';
        if (lit(4)) tile.title = isReady ? (wilted ? 'Still worth harvesting, but at its best it gives twice as much.' : 'Ripe and at its best.') : '';
      };
      tile.onclick = async e => {
        if (p.ready > now()) return toast(`${cr.name} needs ${fmtDur(p.ready - now())} more.`);
        const x = e.clientX, y = e.clientY;
        const r = await act('harvest', { plot: i }, { sound: false });
        if (r) { gotText(r, x - 30, y - 20); ding([784, 1175]); sayFull(r); }
      };
      upd(); live.push(upd);
      plots.appendChild(tile);
    });
    body.appendChild(plots);
    body.appendChild(el('div', { class: 'pane-title', style: { padding: '6px 0 4px' }, text: 'Seeds' }));
    for (const [k, cr] of Object.entries(ST.CROPS)) {
      if (cr.old) continue; // stage 10: no longer sold
      const y = c.yields[k];
      body.appendChild(el('div', { class: 'cv-row', style: y.locked ? { opacity: .6 } : {} }, el('div', { class: 'ic', text: cr.icon }),
        el('div', { class: 'grow' }, el('b', { text: cr.name }), cr.likes.includes(c.planet.type) ? el('span', { style: { color: '#2f7d14', fontWeight: 700 }, text: ' · loves this planet!' }) : null,
          cr.job ? el('div', { style: { color: '#8a5a00', fontWeight: 700 }, text: cr.job }) : null,
          el('div', { text: `⏱ ${fmtDur(y.ms)} · gives ${amtList(y.yield)}${cr.window ? ` · fresh for ${cr.window}h` : ''}` }),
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
    if (!mines.length) body.append(el('p', { text: 'No Mining Facility yet.' }), el('button', { class: 'btn small green', text: '🔨 Go to Build', onclick: () => { colTab = phoneView = 'build'; drawColony(); } }));
    const busy = c.buildings.filter(b => b.done).length >= d.builders;
    for (const b of mines) {
      const sel = el('select', { disabled: !b.level, onchange: e => act('mine', { building: b.id, deposit: Number(e.target.value) }) },
        P.deposits.map((dep, i) => el('option', { value: i, selected: b.dep === i, disabled: b.level < mineReq(dep.res), text: `${R(dep.res).icon} ${R(dep.res).name}${b.level < mineReq(dep.res) ? ` (needs Lv ${mineReq(dep.res)})` : ''}` })));
      const dep = b.dep != null ? P.deposits[b.dep] : null;
      const acts = el('div', { class: 'acts' });
      if (b.done) acts.appendChild(el('span', { style: { fontSize: '11px' }, text: '🏗️ building…' }));
      else if (b.level < ST.CFG.maxLevel || b.up) { const cost = b.up || buildCost(ST.BUILD.mine.cost, b.level + 1); acts.append(el('button', { class: 'btn tiny green', disabled: busy || !canPay(cost), text: `⬆ Level ${b.level + 1}`, onclick: () => act('upgrade', { building: b.id }) }), costEl(cost)); }
      const rate = dep && b.level ? Math.round(ST.MINE[dep.res].rate * dep.rich * b.level * (ST.PTYPES[P.type].mine[dep.res] || 1) * d.powerEff * d.crewEff * (1 + ST.CFG.tiers[d.tier].bonus)) : 0;
      body.appendChild(el('div', { class: 'cv-row', 'data-b': b.id }, el('div', { class: 'ic', text: '⛏️' }),
        el('div', { class: 'grow' }, el('b', { text: `Mining Facility · Lv ${b.level}` }), el('div', { style: { margin: '3px 0' } }, 'Digging: ', sel),
          dep && b.level ? el('div', { style: { color: '#3d6584' }, text: `Making about ${rate} ${R(dep.res).name}/h` }) : null),
        acts));
    }
    body.appendChild(el('p', { style: { fontSize: '12px', color: '#3d6584' }, text: `Mines keep digging while you’re away, until storage is full. ${MINI() ? 'Collect from Home' : 'Collect on the Overview tab'}. Several mines on one deposit add up.` }));
  }


  // ---------- citizen lives (stage 27) ----------
  const ago = ms => fmtDur(Math.max(60000, ms));
  function people(body, c) {
    const F = c.folk, d = c.derived;
    if (!F) return;
    const top = el('div', { class: 'cv-sec' }, el('h4', { text: '👪 People' }));
    top.appendChild(el('div', { class: 'kv' },
      el('b', { text: 'Colonists' }), el('span', { text: `${Math.floor(c.pop)} / ${d.housing}` }),
      el('b', { text: 'Grown-ups' }), el('span', { text: `${F.adults} · ${d.crew} jobs, buildings at ${Math.round(d.crewEff * 100)}%` }),
      el('b', { text: 'Kids' }), el('span', { text: `${F.kids.length} · safe in raids, start work at ${F.workAge}` })));
    body.appendChild(top);
    if (c.move) body.appendChild(moveBox(c));
    const hs = el('div', { class: 'cv-sec cv-folk' }, el('h4', { text: '🏠 Homes' }), el('p', { style: { fontSize: '12px', margin: '0 0 6px', color: '#3d6584' }, text: `Each dome level is a home for up to ${F.cap} people. Kids are in bold. Click someone to meet them.` }));
    for (const h of F.homes) {
      const names = el('div', {});
      h.members.forEach((m, i) => { if (i) names.append(', '); names.append(el('a', { href: '#', class: m.kid ? 'kid' : '', text: m.name.split(' ')[0] + (m.kid ? ' ' + m.age : ''), onclick: e => { e.preventDefault(); openCitizen(m, c); } })); });
      if (!h.members.length) names.append(el('i', { text: 'Empty: a kid who grows up can move in here.' }));
      hs.appendChild(el('div', { class: 'cv-row' }, el('div', { class: 'ic', text: h.icon }), el('div', { class: 'grow' }, el('b', { text: h.name }), ` · ${h.label}`, names), el('div', { class: 'acts' }, el('b', { text: h.members.length >= F.cap ? 'Full' : `${h.members.length} / ${F.cap}` }))));
    }
    body.appendChild(hs);
    const bs = el('div', { class: 'cv-sec' }, el('h4', { text: '🍼 Births' }));
    bs.appendChild(F.full ? el('div', { class: 'cv-warn', text: `🏠 Every home is full, so no babies are coming. Each Habitat Dome level is a home for ${F.cap} more.` })
      : el('p', { style: { fontSize: '12px', margin: '0 0 6px', color: '#3d6584' }, text: `Every new colonist is born, to a family with room at home. Next baby in about ${ago(F.nextBirth * 60000)}.` }));
    if (F.births.length) bs.appendChild(el('div', { class: 'cv-log' }, F.births.map(b => el('div', {}, `🍼 ${b.name}, born to ${(b.parents || []).join(' and ') || 'the colony'}. `, el('small', { text: ago(now() - b.born) + ' ago' })))));
    body.appendChild(bs);
    if (F.kids.length) {
      const g = el('div', { class: 'cv-sec' }, el('h4', { text: '🎂 Growing up' }), el('p', { style: { fontSize: '12px', margin: '0 0 6px', color: '#3d6584' }, text: `1 colony year is 1 hour. Kids start work at ${F.workAge}, so a baby born today works tomorrow.` }));
      for (const k of F.kids) g.appendChild(el('div', { class: 'cv-row', style: { cursor: 'pointer' }, onclick: () => openCitizen(k, c) }, el('div', { class: 'ic' }, folkSprite(k.suit, k.age)), el('div', { class: 'grow' }, el('b', { text: `${k.name}, ${k.age}` }), ` · starts work in ${ago(k.inWork * 60000)}`, el('div', { class: 'cv-bar blue', style: { marginTop: '3px' } }, el('i', { style: { width: Math.min(100, k.age / F.workAge * 100) + '%' } })))));
      body.appendChild(g);
    }
    if (F.lost.length) body.appendChild(el('div', { class: 'cv-sec' }, el('h4', { text: '🕯️ Remembered' }), el('div', { class: 'cv-log' }, F.lost.slice(0, 5).map(x => el('div', {}, `${x.name}, ${x.trait}. ${x.cause === 'hunger' ? 'Lost to hunger' : 'Lost to the ' + x.faction}. `, el('small', { text: new Date(x.ts).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) }))))));
  }
  // ---------- moving to another colony (stage 28) ----------
  let moveSel = { from: null, to: '', who: '' }; // kept while the screen redraws
  function moveBox(c) {
    const M = c.move, F = c.folk, sec = el('div', { class: 'cv-sec cv-move' }, el('h4', { text: '🚚 Move to another colony' }));
    const price = (adults, kids) => { const k = adults + kids * M.kidShare; return { money: Math.round(M.each * k), food: Math.round(M.food * k) }; };
    sec.appendChild(el('p', { style: { fontSize: '12px', margin: '0 0 6px', color: '#3d6584' }, text: `A shuttle takes a family, kids and all, or up to ${M.seats} grown-ups. Each grown-up costs ${amtList(price(1, 0))}, kids half. Grown-ups start work as soon as they land. ${c.planet.name} keeps at least ${M.keep} colonists.` }));
    for (const tr of M.trips) sec.appendChild(el('div', { class: 'cv-warn', style: { background: '#e9f7ff', borderColor: '#9fd6f2', color: '#10304f' }, text: `🚚 ${tr.names.length <= 3 ? tr.names.map(x => x.split(' ')[0]).join(', ') : tr.n + ' people'} ${tr.out ? 'flying to ' + tr.to : 'coming from ' + tr.from} · lands in ${fmtDur(tr.arrive - now())}` }));
    if (!M.dests.length) { sec.appendChild(el('i', { style: { fontSize: '12px' }, text: 'Found another colony first, then you can move people there.' })); return sec; }
    if (moveSel.from !== c.planet.id) moveSel = { from: c.planet.id, to: '', who: '' };
    const dest = M.dests.find(d => d.id === moveSel.to) || M.dests.find(d => d.room > 0) || M.dests[0]; moveSel.to = dest.id;
    const fams = F.homes.map((h, i) => ({ i, h, kids: h.members.filter(m => m.kid).length, adults: h.members.filter(m => !m.kid).length })).filter(x => x.h.members.length);
    const opts = [...fams.map(x => [`home:${x.i}`, `${x.h.name} (${x.h.label}): ${x.adults} grown-up${x.adults === 1 ? '' : 's'}${x.kids ? `, ${x.kids} kid${x.kids === 1 ? '' : 's'}` : ''}`, x.adults, x.kids]),
      ...Array.from({ length: Math.min(M.seats, F.adults) }, (_, k) => [`n:${k + 1}`, `${k + 1} grown-up${k ? 's' : ''}, no kids`, k + 1, 0])];
    const pick = opts.find(o => o[0] === moveSel.who) || opts[0]; moveSel.who = pick[0];
    const n = pick[2] + pick[3], cost = price(pick[2], pick[3]);
    const why = M.raid ? 'Raiders are on their way here.' : dest.raid ? `Raiders are on their way to ${dest.name}.` : M.busy >= M.atOnce ? `${M.atOnce} shuttles are flying already. Wait until one lands.` : dest.room < n ? (dest.room ? `${dest.name} has room for ${dest.room} more.` : `${dest.name} has no room. Build Habitat Dome levels there first.`) : Math.floor(c.pop) - n < M.keep ? `${c.planet.name} has to keep ${M.keep} colonists.` : '';
    sec.appendChild(el('div', { class: 'row', style: { fontSize: '12px', display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' } },
      'To ', el('select', { class: 'cv-move-to', onchange: e => { moveSel.to = e.target.value; drawColony(); } }, M.dests.map(d => el('option', { value: d.id, selected: d.id === dest.id, text: `${d.name} (room for ${d.room}, ${fmtDur(d.ms)})` }))),
      'Who ', el('select', { class: 'cv-move-who', onchange: e => { moveSel.who = e.target.value; drawColony(); } }, opts.map(o => el('option', { value: o[0], selected: o[0] === pick[0], text: o[1] })))));
    sec.appendChild(el('div', { class: 'row', style: { fontSize: '12px', marginTop: '4px' } },
      el('button', { class: 'btn tiny green cv-move-go', disabled: !!why || !canPay(cost), text: `🚚 Send the shuttle · ${fmtDur(dest.ms)}`, onclick: () => act('move', { to: dest.id, ...(pick[0].startsWith('home:') ? { home: Number(pick[0].slice(5)) } : { n: Number(pick[0].slice(2)) }) }).then(r => { if (r) { moveSel.who = ''; toast(`🚚 ${r.moved === 1 ? 'They are' : r.moved + ' people are'} on the way to ${dest.name}. They land in ${fmtDur(r.eta)}.`); } }) }),
      ' ', costEl(cost), why ? el('div', { style: { color: '#7a4b00', marginTop: '3px' }, text: why }) : null));
    return sec;
  }
  function openCitizen(m, c) {
    document.querySelectorAll('.cv-citizen').forEach(x => x.remove());
    const F = c.folk, h = F.homes[m.home] || { name: '?', label: '' }, fam = h.members.filter(x => x.id !== m.id);
    const st = m.age < 4 ? 0 : m.age < F.workAge ? 1 : 2;
    const close = () => w.remove();
    const w = el('div', { class: 'win cv-tutmenu cv-citizen' }, el('div', { class: 'titlebar' }, el('span', { class: 'orb' }), el('span', { class: 'grow', text: `👾 ${m.name}` }), el('button', { class: 'xbtn', text: '✕', onclick: close })),
      el('div', { class: 'body' },
        el('div', { style: { display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '6px' } }, el('div', { class: 'face' }, folkSprite(m.suit, m.age)),
          el('div', {}, el('div', { style: { fontSize: '18px', fontWeight: '700' }, text: m.name }), el('div', { style: { fontSize: '12px' }, text: `${m.tn} · ${m.td}` }),
            el('span', { class: 'cv-badge', style: { background: m.kid ? '#19a7e0' : '#45a81c' }, text: m.age < 4 ? `Baby · ${m.age}` : m.kid ? `Kid · ${m.age}` : m.grown ? `New worker · ${m.age}` : `Grown-up · ${m.age}` }))),
        el('div', { class: 'cv-stages' }, [['👶', 'Baby'], ['🧒', 'Kid'], ['🧑‍🔧', 'Grown-up']].map(([i, t], k) => el('div', { class: k === st ? 'on' : '' }, el('span', { text: i }), t))),
        el('div', { class: 'kv' },
          el('b', { text: 'Home' }), el('span', { text: `${h.name}, ${h.label}` }),
          ...(m.parents ? [el('b', { text: 'Parents' }), el('span', { text: m.parents.join(' and ') })] : []),
          el('b', { text: 'Family' }), el('span', { text: fam.length ? fam.map(x => x.name.split(' ')[0] + (x.kid ? ` (${x.age})` : '')).join(', ') : 'Lives alone' }),
          el('b', { text: 'Job' }), el('span', { text: m.kid ? `None yet: starts work in ${ago(m.inWork * 60000)}` : m.job ? m.job : 'Free: helps where needed' }),
          el('b', { text: 'Here for' }), el('span', { text: m.moved ? `Moved here from ${m.from || 'another colony'} ${ago(now() - m.moved)} ago` : m.born ? `Born here ${ago(now() - m.born)} ago` : `${m.here} days, one of the first settlers` }),
          el('b', { text: 'Raids' }), el('span', { text: m.kid ? 'Always safe: kids hide in the domes' : `Lived through ${(me.reports || []).filter(r => r.planetId === c.planet.id).length}` })),
        el('div', { class: 'cv-warn', style: { background: '#e9f7ff', borderColor: '#9fd6f2', color: '#10304f' }, text: m.age < 4 ? '🍼 Right now: napping at home in a bubble pod.' : m.kid ? `🧒 Right now: playing near the ${h.label.startsWith('Dome') ? 'dome' : 'pod'}.` : m.job ? `🔧 Right now: working at the ${m.job}.` : '🌿 Right now: a day off.' })));
    document.body.appendChild(w);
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
  let mapSys = [], mapPlanets = new Map(); // id -> planet view, from the last map load
  const planetName = id => (colony && colony.planet.id === id ? colony.planet.name : (mapPlanets.get(id) || {}).name) || 'an unknown planet';
  async function loadPlanets() { const r = await api('civ.map', {}, { quiet: true }); if (r.ok) { mapPlanets = new Map(r.body.planets.map(p => [p.id, p])); mapSys = r.body.systems || []; setMe(r.body.me); return r.body; } return null; }
  const travelMs = (d, spd) => Math.round((ST.CFG.travelBaseMin + d / (Math.max(1, spd) * ST.CFG.travelUnit)) * 60000 / ST.CFG.speed);
  // how long a trip takes, like travelMs, surveyMs and settleMs in civ.js
  const missionMs = (s, d, kind) => {
    const ex = 1 + ((me.mods || {}).exploreSpeed || 0), pace = ST.CFG.pace, H = 60000 / ST.CFG.speed;
    return travelMs(d, s.stats.spd * (kind === 'explore' ? ex : 1)) + (!pace ? 0 : kind === 'explore' ? Math.round((!(me.fares || {}).explore ? 0 : pace.base + Math.max(0, d - pace.from) * pace.per) / ex * H) : kind === 'colonize' ? Math.round(pace.settle[Math.min(pace.settle.length - 1, me.colonies.length)] * 60 * H) : 0);
  };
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
    if (cls === 'burner') parts.push(sv('path', { d: 'M34 9 H50 M34 31 H50', stroke: '#ff8a2a', 'stroke-width': 3 }));
    if (cls === 'lancer') parts.push(sv('path', { d: 'M44 20 H59', stroke: '#a8ecff', 'stroke-width': 3 }));
    if (cls === 'tender') parts.push(sv('ellipse', { cx: 31, cy: 20, rx: 27, ry: 16, fill: 'none', stroke: '#85dc4f', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }), sv('path', { d: 'M22 16 V24 M18 20 H26', stroke: '#fff', 'stroke-width': 2 }));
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
    if (m.type === 'ark') return `⚔️ Striking the Hive Ark · home in ${fmtDur(Math.max(0, m.back - t))}`;
    if ((m.type === 'nest' || m.type === 'salvage') && t < m.arrive) return `${m.type === 'nest' ? '💥 Flying to the raider nest' : '📦 Flying to the wreck'} · arrives in ${fmtDur(m.arrive - t)}`;
    if (m.type === 'exp') {
      const x = (me.exps || []).find(y => y.id === m.exp);
      if (x && t < m.arrive) return `🛰️ Flying to the ${ST.SIGNALS[x.kind].name} · arrives in ${fmtDur(m.arrive - t)}`;
      if (x) return `🛰️ At the ${ST.SIGNALS[x.kind].name} · waiting for ${x.mine ? 'your choice' : x.lead}`;
    }
    if (m.there && t >= m.there && t < m.arrive) return `${m.type === 'explore' ? '🔭 Surveying' : '🏗️ Building a landing site on'} ${planetName(m.to)} · done in ${fmtDur(m.arrive - t)}`;
    if (t < m.arrive) return `🚀 ${verb} ${planetName(m.to)} · arrives in ${fmtDur(m.arrive - t)}`;
    if (m.type === 'tour' && t < m.leave) return `📸 ${m.tourists} tourists on holiday at ${planetName(m.to)} · home in ${fmtDur(m.back - t)}`;
    if (m.type === 'elite') return `💥 Elite raid at ${planetName(m.to)} · battle in ${fmtDur(Math.max(0, m.leave - t))}`;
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
  // Phones: research as a list instead of the wide tree. Ready ones first; same costs and rules.
  function phoneResearch(root, head) {
    const keep = document.querySelector('.cv-mini .body'), sy = keep && keep.dataset.research ? keep.scrollTop : 0;
    const body = el('div', { class: 'body', 'data-research': '1' }, el('div', { class: 'cv-sec cv-rhead' }, head));
    const all = Object.entries(ST.TECH), shut = t => (t.excludes || []).some(x => me.tech.includes(x) || (me.research && me.research.id === x));
    const open = all.filter(([id, t]) => !me.tech.includes(id) && !shut(t) && !(me.research && me.research.id === id));
    const row = ([id, t]) => {
      const cost = cutCost(ST.TIER_COST[t.t].cost, perkOff('lab')), ms = ST.TIER_COST[t.t].mins * 60000 / ST.CFG.speed / (1 + (me.labHaste || 0));
      const missing = t.req.filter(x => !me.tech.includes(x)), pair = (t.excludes || [])[0];
      return el('div', { class: 'cv-row', 'data-tech': id }, el('div', { class: 'ic', text: t.icon }),
        el('div', { class: 'grow' }, el('b', { text: t.name }), el('div', { text: t.desc }),
          missing.length ? el('div', { text: `Needs: ${missing.map(x => ST.TECH[x].name).join(', ')}` }) : null,
          pair ? el('div', { class: 'cv-hint', text: `One or the other: researching this closes ${ST.TECH[pair].name} for good.` }) : null),
        el('div', { class: 'acts' }, costEl(cost), el('button', { class: 'btn small green', disabled: !!missing.length || !!me.research || !canPay(cost), text: me.research ? 'Scientists busy' : missing.length ? '🔒 Locked' : `🔬 Research · ${fmtDur(ms)}`, onclick: async () => { const x = await api('civ.research', { tech: id }); if (x.ok) { setMe(x.body.me); ding([660, 880, 1100]); drawResearch(); } } })));
    };
    const sec = (title, list) => list.length ? el('div', { class: 'cv-sec' }, el('h4', { text: title }), list.map(row)) : null;
    const ready = open.filter(([, t]) => t.req.every(x => me.tech.includes(x))), later = open.filter(o => !ready.includes(o)), done = all.filter(([id]) => me.tech.includes(id));
    body.append(...[sec('🔬 Ready to research', ready), sec('🔒 Later', later),
      done.length ? el('div', { class: 'cv-sec' }, el('h4', { text: `✅ Researched · ${done.length}` }), el('div', { text: done.map(([, t]) => t.name).join(', ') })) : null,
      ST.ALIEN ? alienBox() : null, ST.DEEP ? deepBox() : null].filter(Boolean));
    root.insertBefore(el('div', { class: 'win cv-mini cv-research' }, body), root.querySelector('.gx-bar'));
    body.scrollTop = sy;
  }
  function drawResearch() {
    const keep = document.querySelector('.cv-tscroll'), sx = keep ? keep.scrollLeft : 0, sy = keep ? keep.scrollTop : 0;
    const root = frame('research', '🧪 Research');
    resBar(root);
    const wrap = el('div', { class: 'win cv-rpanel' });
    const head = el('div', { class: 'cv-rhead' });
    if (me.research) {
      const t = labOf(me.research.id), bar = el('i'), left = el('span');
      head.append(el('span', { class: 'ic', text: t.icon }), el('div', { class: 'grow' }, el('b', { text: `Researching ${t.name}` }), el('div', { class: 'cv-bar', style: { margin: '3px 0' } }, bar), left),
        el('button', { class: 'btn tiny red', text: 'Cancel', title: 'Stop and get everything back', onclick: async () => { const x = await api('civ.cancelresearch'); if (x.ok) { setMe(x.body.me); drawResearch(); } } }));
      const upd = () => { const p = Math.min(1, (now() - me.research.started) / (me.research.done - me.research.started)); bar.style.width = p * 100 + '%'; left.textContent = me.research.done > now() ? fmtDur(me.research.done - now()) + ' left' : 'finishing…'; if (me.research.done <= now() - 3000 && !upd.asked) { upd.asked = true; openResearch(); } };
      upd(); live.push(upd);
    } else head.append(el('span', { class: 'ic', text: '🧑‍🔬' }), el('div', { class: 'grow', text: `Pick something to research. Science comes from Research Labs, Moonberries and exploring. You have 🧪 ${fmtN(me.res.science)}.` }));
    if (MINI()) return phoneResearch(root, [...head.childNodes]);
    const COLW = 150, ROWH = 104, TOP = 46;
    const branches = Object.keys(ST.BRANCHES);
    const W = branches.length * COLW, Ht = TOP + (lit(5) ? 6 : 5) * ROWH;
    const tree = el('div', { class: 'cv-tree', style: { width: W + 'px', height: Ht + 'px' } });
    const pos = id => { const t = ST.TECH[id]; return { x: branches.indexOf(t.b) * COLW + COLW / 2, y: TOP + (t.alt ? 5 : t.t - 1) * ROWH + 40 }; };
    const lines = sv('svg', { class: 'cv-lines', width: W, height: Ht });
    for (const [id, t] of Object.entries(ST.TECH)) for (const req of t.alt ? [] : t.req) { // a pair shares its first half's lines
      const a = pos(req), b = pos(id), same = ST.TECH[req].b === t.b, done = me.tech.includes(req);
      const curve = `M${a.x} ${a.y + 32} C${a.x} ${b.y - 4}, ${b.x} ${a.y + 36}, ${b.x} ${b.y - 32}`;
      lines.appendChild(sv('path', { d: same ? `M${a.x} ${a.y + 32} L${b.x} ${b.y - 32}` : PX() ? stepLine(curve, 3) : curve, stroke: done ? '#61c235' : 'rgba(61,101,132,.45)', 'stroke-width': same ? 3 : 2, 'stroke-dasharray': same ? '' : '5 4', fill: 'none' }));
    }
    tree.appendChild(lines);
    branches.forEach((b, i) => tree.appendChild(el('div', { class: 'cv-bhead', style: { left: i * COLW + 'px', width: COLW + 'px' }, text: `${ST.BRANCHES[b].icon} ${ST.BRANCHES[b].name}` })));
    for (const [id, t] of Object.entries(ST.TECH)) {
      const done = me.tech.includes(id), busy = me.research && me.research.id === id, avail = !done && t.req.every(x => me.tech.includes(x));
      const p = pos(id), shut = !done && (t.excludes || []).some(x => me.tech.includes(x) || (me.research && me.research.id === x));
      if (t.alt) tree.appendChild(el('span', { class: 'cv-or', style: { left: p.x + 'px', top: p.y - ROWH / 2 + 'px' }, text: 'or' }));
      const node = el('div', { class: `cv-tech ${done ? 'done' : busy ? 'busy' : shut ? 'shut' : avail ? 'avail' : 'locked'}${techSel === id ? ' sel' : ''}`, style: { left: p.x + 'px', top: p.y + 'px' }, title: t.desc, onclick: () => { techSel = id; drawResearch(); } },
        el('div', { class: 'ti', text: done ? '✅' : (avail || busy) && !shut ? t.icon : '🔒' }), el('div', { class: 'tn', text: t.name }));
      tree.appendChild(node);
    }
    const scroller = el('div', { class: 'body cv-tscroll' }, tree, ST.ALIEN ? alienBox() : null, ST.DEEP ? deepBox() : null);
    wrap.append(el('div', { class: 'titlebar' }, el('span', { class: 'orb' }), el('span', { class: 'grow', text: `Technology Tree · ${me.tech.length} / ${Object.values(ST.TECH).filter(t => !t.alt).length} researched` })), head, scroller);
    root.appendChild(wrap);
    scroller.scrollLeft = sx; scroller.scrollTop = sy;
    if (techSel) {
      const t = ST.TECH[techSel], id = techSel, done = me.tech.includes(id), cost = cutCost(ST.TIER_COST[t.t].cost, perkOff('lab')), mins = ST.TIER_COST[t.t].mins;
      const missing = t.req.filter(x => !me.tech.includes(x)), pair = (t.excludes || [])[0], pairBusy = pair && me.research && me.research.id === pair, shut = !done && pair && (pairBusy || me.tech.includes(pair));
      root.appendChild(el('div', { class: 'win cv-card cv-tcard' },
        el('div', { class: 'titlebar' }, el('span', { class: 'orb' }), el('span', { class: 'grow', text: t.name }), el('button', { class: 'xbtn', text: '✕', onclick: () => { techSel = null; drawResearch(); } })),
        el('div', { class: 'body' },
          el('div', { style: { fontSize: '40px', textAlign: 'center' }, text: t.icon }),
          el('div', { style: { textAlign: 'center', marginBottom: '8px' } }, el('span', { class: 'cv-badge', style: { background: '#7a5cf0' }, text: `${ST.BRANCHES[t.b].icon} ${ST.BRANCHES[t.b].name} · tier ${t.t}` })),
          el('p', { style: { fontSize: '13px', margin: '0 0 8px' }, text: t.desc }),
          t.req.length ? el('div', { style: { fontSize: '12px', marginBottom: '6px' } }, 'Needs: ', t.req.flatMap((x, i) => [i ? ', ' : '', el('b', { style: { color: me.tech.includes(x) ? '#2f7d14' : '#b3301a' }, text: (me.tech.includes(x) ? '✓ ' : '') + ST.TECH[x].name })])) : null,
          pair && !done ? el('div', { class: 'cv-hint', text: pairBusy ? `Closed: your scientists are working on ${ST.TECH[pair].name}.` : shut ? `Closed: you chose ${ST.TECH[pair].name}.` : `One or the other: researching this closes ${ST.TECH[pair].name} for good.` }) : null,
          done ? el('div', { style: { color: '#2f7d14', fontWeight: 700 }, text: '✅ Researched' }) : shut ? null : [
            el('div', { style: { fontSize: '12px', marginBottom: '8px' } }, 'Costs ', costEl(cost), ` · takes ${fmtDur(mins * 60000 / ST.CFG.speed / (1 + (me.labHaste || 0)))}${me.labFast ? `. Your Research Labs make it ${Math.round(me.labFast * 100)}% faster` : ''}`),
            el('button', { class: 'btn small green', disabled: !!missing.length || !!me.research || !canPay(cost), text: me.research ? 'Scientists busy' : missing.length ? '🔒 Locked' : '🔬 Research', onclick: async () => { const x = await api('civ.research', { tech: id }); if (x.ok) { setMe(x.body.me); ding([660, 880, 1100]); drawResearch(); } } })])));
    }
  }

  // stage 24: endless research, one line per branch. Each opens with the last research of its branch
  function alienBox() { // stage 24: permanent upgrades for Alien Tech, not all of them
    const A = ST.ALIEN, X = me.alien, full = X.all >= A.all;
    const box = el('div', { class: 'cv-alien', style: { padding: '8px 10px' } }, el('h4', { style: { margin: '0 0 4px' }, text: `👾 Alien upgrades · ${X.all} of ${A.all}` }),
      el('p', { style: { fontSize: '12px', margin: '0 0 6px' }, text: `For good, and they can’t be changed. Only ${A.all} levels in all: put them in one line or mix them. Each one makes the next cost more. Alien Tech can’t be bought: win it from aliens, mine it on mysterious planets, or find it exploring.` }));
    for (const [k, D] of Object.entries(A.lines)) {
      const n = X.have[k] || 0, top = n >= A.max;
      box.appendChild(el('div', { class: 'cv-row', 'data-alien': k }, el('div', { class: 'ic', text: D.icon }), el('div', { class: 'grow' }, el('b', { text: `${D.kind}: ${D.name} · level ${n} of ${A.max}` }), el('div', { text: D.desc })),
        el('div', { class: 'acts' }, top || full ? el('span', { style: { fontSize: '11px', fontWeight: 700 }, text: top ? 'Top level' : 'All in use' }) : [el('button', { class: 'btn tiny green', disabled: !canPay(X.cost), text: `Level ${n + 1}`, onclick: async () => { const x = await api('civ.alien', { line: k }); if (x.ok) { setMe(x.body.me); ding([440, 660, 990]); drawResearch(); } } }), costEl(X.cost)])));
    }
    return box;
  }
  function deepBox() {
    const box = el('div', { class: 'cv-deep', style: { padding: '8px 10px' } }, el('h4', { style: { margin: '0 0 4px' }, text: '🔬 Deep research' }),
      el('p', { style: { fontSize: '12px', margin: '0 0 6px' }, text: 'Endless levels, one at a time. Every level makes the next one cost more, in its own line most of all. Pick what fits your plan.' }));
    for (const [k, D] of Object.entries(ST.DEEP)) {
      const N = me.deepNext[k], n = me.deep[k] || 0;
      box.appendChild(el('div', { class: 'cv-row', 'data-deep': k }, el('div', { class: 'ic', text: D.icon }), el('div', { class: 'grow' }, el('b', { text: `${D.name} · level ${n}` }), el('div', { text: `${D.desc}${n ? ` Now ${Math.round(n * D.step * 100)}%${D.step2 ? ` and ${Math.round(n * D.step2 * 100)}%` : ''}.` : ''}` })),
        el('div', { class: 'acts' }, N.lock ? el('span', { style: { fontSize: '11px', fontWeight: 700 }, text: `🔒 ${N.lock}` }) : [el('button', { class: 'btn tiny green', disabled: !!me.research || !canPay(N.cost), text: me.research ? 'Scientists busy' : `Level ${n + 1} · ${fmtDur(N.ms)}`, onclick: async () => { const x = await api('civ.research', { tech: 'deep:' + k }); if (x.ok) { setMe(x.body.me); ding([660, 880, 1100]); drawResearch(); } } }), costEl(N.cost)])));
    }
    return box;
  }

  // ---------- hangar ----------
  async function openHangar() {
    if (!(await ensure())) return;
    if (!me.home) return openFound();
    await loadPlanets();
    drawHangar();
  }
  let yardAt = null, hangTab = 'ships';
  const sendTo = {}; // ship id -> the place picked in its list, so a redraw keeps it
  // Stage 43: on a phone a list of places does the star map's job. Same trips, times and prices as on the map.
  function sendBox(s) {
    const c = ST.SHIPS[s.cls], from = mapPlanets.get(s.at), deep = (me.mods || {}).deepSpace, opts = new Map(), NEAR = 12;
    const near = [...mapPlanets.values()].filter(p => p.id !== s.at).map(p => ({ p, d: distP(from, p) })).sort((a, b) => a.d - b.d);
    const going = (p, type) => me.ships.some(x => x.mission && x.mission.type === type && x.mission.to === p.id);
    const inv = p => (me.invasions || []).find(i => i.planet === p.id);
    const kindOf = p => (ST.PTYPES[p.type] || {}).name, sys = p => (mapSys[p.sys] || {}).name || 'deep space';
    const sel = el('select', { 'aria-label': `Send ${s.name} to` }, el('option', { value: '', text: 'Send to…' })), info = el('div', { class: 'cv-sendinfo' });
    const group = (label, kind, list, name) => { if (!list.length) return; sel.appendChild(el('optgroup', { label }, list.map(({ p, d }) => { const v = `${kind}:${p.id}`, ms = missionMs(s, d, kind); opts.set(v, { p, kind, ms, name: name(p) }); return el('option', { value: v, text: `${name(p)} · ${fmtDur(ms)}` }); }))); };
    if (c.combat) group('Help against a raid', 'defend', near.filter(({ p, d }) => inv(p) && now() + missionMs(s, d, 'defend') < inv(p).hitAt), p => p.mine ? p.name : `${p.name} (${p.owner})`);
    group('My colonies', 'station', near.filter(({ p }) => p.mine), p => p.name);
    if (c.tour) group('Take tourists to', 'tour', near.filter(({ p }) => p.owner && !p.mine), p => `${p.name} (${p.owner})`);
    if (c.explore) group('Explore', 'explore', near.filter(({ p, d }) => !p.explored && !p.owner && !going(p, 'explore') && (deep || d <= ST.CFG.exploreRange)).slice(0, NEAR), p => `Unknown${p.type ? ` ${kindOf(p)}` : ''} planet near ${sys(p)}`);
    if (c.colonize && me.colonies.length < me.maxColonies) group('Settle', 'colonize', near.filter(({ p }) => p.explored && !p.owner).slice(0, NEAR), p => `${p.name} (${kindOf(p)})`);
    if (c.combat) { group('Guard a friend’s colony', 'station', near.filter(({ p }) => p.owner && !p.mine), p => `${p.name} (${p.owner})`); group('Other worlds', 'station', near.filter(({ p }) => p.explored && !p.owner).slice(0, NEAR), p => p.name); }
    if (!opts.size) return el('small', { text: c.colonize && me.colonies.length >= me.maxColonies ? `You can run ${me.maxColonies} colonies for now, so there is nowhere to settle.` : c.colonize ? 'Nowhere to settle yet: explore a planet first.' : 'Nowhere to fly right now.' });
    const show = () => {
      const o = opts.get(sel.value); info.replaceChildren(); if (!o) return;
      const fare = (me.fares || {})[o.kind], T = ST.PTYPES[o.p.type];
      const what = { explore: 'It surveys the planet, then comes home.', colonize: `Starts a new colony. ${T ? T.bonus : ''}`, tour: 'The tourists have a holiday there, then come home.', defend: 'It fights in the raid, then comes home.', station: 'It stays there until you move it.' }[o.kind];
      info.append(el('div', { text: `${o.name}: ${fmtDur(o.ms)}${fare ? ` · costs 🪙 ${fmtN(fare)}` : ''}. ${what}` }),
        el('button', { class: 'btn green cv-sendgo', disabled: !!fare && !canPay({ money: fare }), text: { explore: '🔭 Explore', colonize: '🏳️ Settle here', tour: '🛳️ Bon voyage!', defend: '🛡️ Send help', station: '🚀 Send' }[o.kind], onclick: async e => { e.target.disabled = true; if (await (o.kind === 'defend' ? shipAct('defend', { invasion: inv(o.p).id, ships: [s.id] }) : shipAct('send', { ship: s.id, mission: o.kind, planet: o.p.id }))) delete sendTo[s.id]; else e.target.disabled = false; } }));
    };
    sel.onchange = () => { sendTo[s.id] = sel.value; show(); };
    if (opts.has(sendTo[s.id])) { sel.value = sendTo[s.id]; show(); }
    return el('div', { class: 'cv-sendbox' }, sel, info);
  }
  function drawHangar() {
    const keep = document.querySelector('.cv-hangar .body, .cv-hangar-mini .body'), sy = keep ? keep.scrollTop : 0, keepTab = keep && keep.dataset.tab;
    const root = frame('hangar', '🛸 Hangar');
    resBar(root);
    const grid = el('div', { class: 'cv-hangar' });
    const fleet = el('div', { class: 'body' });
    if (!me.ships.length) fleet.appendChild(el('p', { style: { fontSize: '13px' }, text: MINI() ? 'No ships yet! Your colony needs a Spaceport (Build at the top). Then make your first ship in the shipyard tab here.' : 'No ships yet! Build a Spaceport in your colony, then build an Explorer to discover new planets, or a Defender to guard against aliens.' }));
    const myCols = me.colonies.map(id => mapPlanets.get(id)).filter(Boolean);
    for (const s of me.ships) {
      const c = ST.SHIPS[s.cls], st = s.stats, status = el('div', { class: 'sst' });
      const upd = () => { status.textContent = shipStatus(s); }; upd(); live.push(upd);
      const acts = el('div', { class: 'cv-sacts' });
      if (!s.mission) {
        if (s.lvl < (s.top || ST.CFG.maxLevel)) { let cost = Object.fromEntries(Object.entries(c.cost).map(([k, v]) => [k, Math.max(1, Math.round(v * .6 * ST.CFG.shipUpgradeGrowth ** (s.lvl - 1)))])), U = ST.CFG.upMoney; if (U && s.lvl >= U.shipFrom) cost.money = (cost.money || 0) + Math.round(U.ship * (cost.metal || 0)); cost = s.up || cutCost(cost, perkOff('ship')); acts.append(el('button', { class: 'btn tiny green', disabled: !canPay(cost), text: `⬆ Level ${s.lvl + 1}`, onclick: () => shipAct('shipupgrade', { ship: s.id }) }), costEl(cost)); }
        const miss = Math.ceil(st.maxHp - s.hp);
        if (miss > 0) acts.append(el('button', { class: 'btn tiny', disabled: !canPay({ metal: miss * ST.CFG.repairCostPerHp }), text: `🔧 Repair now · 🔩 ${miss * ST.CFG.repairCostPerHp}`, onclick: () => shipAct('shiprepair', { ship: s.id }) }));
        if (miss > 0) { const mc = Math.max(1, Math.ceil(miss * (ST.CFG.repairMoneyPerHp || 0.5))); acts.append(el('button', { class: 'btn tiny', disabled: !canPay({ money: mc }), title: 'Pay with Money instead of Metal', text: `🔧 Repair · 🪙 ${mc}`, onclick: () => shipAct('shiprepair', { ship: s.id, pay: 'money' }) })); }
        if (lit(6) && miss > 0) { const bc = Math.max(1, Math.ceil(miss * LT().repairBubblesPerHp)); acts.append(el('button', { class: 'btn tiny', disabled: bubbles() < bc, title: 'Pay with Bubbles instead', text: `🔧 Repair · 🫧 ${bc}`, onclick: async () => setBubbles(await shipAct('shiprepair', { ship: s.id, pay: 'bubbles' })) })); }
        const others = MINI() ? [] : myCols.filter(p => p.id !== s.at);
        if (MINI()) { if (s.hp > 0) acts.prepend(sendBox(s)); }
        else {
        if (others.length && s.hp > 0) acts.append(el('select', { onchange: e => { if (e.target.value) shipAct('send', { ship: s.id, mission: 'station', planet: e.target.value }); } }, el('option', { value: '', text: '⚓ Station at…' }), others.map(p => el('option', { value: p.id, text: `${p.name} (${fmtDur(travelMs(distP(mapPlanets.get(s.at), p), st.spd))})` }))));
        if (c.combat && s.hp > 0) acts.append(el('button', { class: 'btn tiny galaxy', text: '🛡️ Fly to any world', onclick: () => { toast('Click any discovered world on the Star Map, then 🛡️ Fly here.'); openMap(); } }));
        if (c.tour && s.hp > 0) acts.append(el('button', { class: 'btn tiny galaxy', text: '🛳️ Pick a friend’s colony', onclick: () => { toast('Click a friend’s colony on the Star Map.'); openMap(); } }));
        if ((c.explore || c.colonize) && s.hp > 0) acts.append(el('button', { class: 'btn tiny galaxy', text: c.colonize ? '🏳️ Pick a planet' : '🔭 Pick a planet', onclick: () => { toast(c.colonize ? 'Click an explored, empty planet on the Star Map.' : 'Click a “?” planet on the Star Map.'); openMap(); } }));
        }
      }
      const sw = el('div', { class: 'cv-paints' }, Object.entries(ST.PAINTS).filter(([k]) => !ST.COSMETICS['paint:' + k] || owned('paint:' + k)).map(([k, v]) => el('span', { class: 'cv-dot' + (s.paint === k ? ' on' : ''), title: k, style: { background: k === 'rainbow' ? 'linear-gradient(90deg,#ff6b6b,#ffd34d,#5fe0a8,#4fc3f7,#b39bff)' : k === 'galaxy' ? 'linear-gradient(#ff9ed2,#6a4cff,#1d0f5a)' : v }, onclick: () => { if (s.paint !== k) shipAct('shippaint', { ship: s.id, paint: k }, false); } })));
      fleet.appendChild(el('div', { class: 'cv-shipcard' + (s.hp <= 0 ? ' broken' : '') },
        el('div', { class: 'art' }, shipSVG(s.cls, s.paint, 84), sw),
        el('div', { class: 'grow' },
          el('div', {}, el('b', { text: s.name }), ` · ${c.name} · Lv ${s.lvl} `, el('button', { class: 'linkish', text: '✎', title: 'Rename', onclick: async () => { const n = await A.ask({ title: 'Rename ship', label: 'New name', value: s.name, ok: 'Rename' }); if (n) shipAct('shiprename', { ship: s.id, name: n }, false); } })),
          status,
          el('div', { class: 'cv-hp' }, el('span', { text: `❤ ${s.hp}/${st.maxHp}` }), el('div', { class: 'cv-bar' + (s.hp < st.maxHp / 3 ? ' neg' : '') }, el('i', { style: { width: Math.max(0, s.hp / st.maxHp * 100) + '%' } }))),
          statBars(st), acts),
        !s.mission ? el('button', { class: 'btn tiny silver', title: 'Scrap (get 25% back)', text: 'Scrap', style: { alignSelf: 'flex-start' }, onclick: async () => { const y = await A.ask({ title: 'Scrap ship', label: `Scrap ${s.name}? You get back 25% of what it cost. Type YES to confirm.`, ok: 'Scrap' }); if (y && /^yes$/i.test(y.trim())) shipAct('shipscrap', { ship: s.id }); } }) : null));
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
        el('div', { class: 'grow' }, el('b', { text: c.name }), el('div', { text: c.role }), el('div', { style: { color: '#3d6584' }, text: `ATK ${c.atk} · DEF ${c.def} · SPD ${c.spd} · SHD ${c.shd}${c.cargo ? ' · CARGO ' + c.cargo : ''} · ⏱ ${fmtDur(c.mins * 60000 / ST.CFG.speed)}` }), costEl(cutCost(c.cost, perkOff('ship')))),
        el('div', { class: 'acts' }, lock ? el('span', { style: { fontSize: '11px', fontWeight: 700, maxWidth: '90px', textAlign: 'right' }, text: lock }) : el('button', { class: 'btn tiny green', disabled: !canPay(cutCost(c.cost, perkOff('ship'))), text: '🔨 Build', onclick: () => shipAct('shipbuild', { cls: k, planet: yardAt }) }))));
    }
    if (MINI()) {
      const tab = (k, text) => el('button', { class: 'tab' + (hangTab === k ? ' on' : ''), text, onclick: () => { hangTab = k; drawHangar(); } }), pane = hangTab === 'build' ? yard : fleet;
      pane.dataset.tab = hangTab;
      root.insertBefore(el('div', { class: 'win cv-mini cv-hangar-mini' }, el('div', { class: 'tabs' }, tab('ships', `🚀 My ships ${me.ships.length}/${me.fleetCap}`), tab('build', me.yard ? '🔨 Build (busy)' : '🔨 Build')), pane), root.querySelector('.gx-bar'));
      if (keepTab === hangTab) pane.scrollTop = sy;
      return;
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
    const winning = inv.odds ? inv.odds.win >= 50 : inv.defense.total >= inv.strength;
    return el('div', { class: 'cv-inv' },
      el('div', { class: 'art' }, alienSVG(inv.faction, 64)),
      el('div', { class: 'grow' },
        el('div', { class: 'h' }, `🚨 ${f.name} inbound! `, el('span', { text: 'Contact in ' }), cd),
        el('div', { style: { fontSize: '12px', margin: '2px 0 4px' }, text: f.desc }),
        el('div', { class: 'cv-vs' }, el('span', { text: `👾 ${inv.strength}` }), el('div', { class: 'cv-bar ' + (winning ? '' : 'neg') }, el('i', { style: { width: Math.min(100, inv.defense.total / Math.max(1, inv.strength) * 50) + '%' } })), el('span', { text: `🛡️ ${inv.defense.total}` })),
        el('div', { style: { fontSize: '11px', color: '#3d6584' }, text: `${winning ? 'You have the edge, but battles carry risk. Damaged ships can still be lost if the line breaks.' : (own ? 'They outgun you. If they break through they take supplies, kill colonists and wreck buildings' + (inv.wipeRisk ? ', and an undefended outpost can be wiped out' : '') + '. Build turrets, station fighting ships here, or call for help.' : 'This colony is outgunned. Send ships to hold the line.')}${inv.helpers.length ? ' Helping: ' + inv.helpers.join(', ') + '.' : ''}` }),
        inv.odds ? oddsLine(inv) : null,
        inv.ease && inv.ease !== 1 ? el('div', { class: 'cv-why cv-ease', style: { fontSize: '12px' }, text: `${easeText(inv.ease)} (${inv.ease < 1 ? '−' : '+'}${Math.round(Math.abs(inv.ease - 1) * 100)}% strength).` }) : null,
        inv.role && ST.ROLES ? el('div', { class: 'cv-why cv-rolewhy', style: { fontSize: '12px' }, text: `${roleName(inv.role)}: ${inv.foe ? `these aliens hit it ${pct1(ST.ROLE.foe)} harder (counted above).` : 'these aliens are no special danger to it.'}${inv.drawn ? ` Your fortress drew them away from ${inv.drawn}.` : ''}` }) : null,
        f.counterHint ? el('div', { class: 'cv-hint', text: f.counterHint }) : null,
        inv.alert ? el('div', { class: 'cv-alertok', text: `✓ Garrison Alert: +${Math.round(LT().alert * 100)}% colony defense because you’re here` }) : null,
        inv.plan && !onMap ? riskLine(inv) : null,
        lit(2) && own && !onMap ? prepBox(inv) : null,
        onMap || MINI() ? null : own ? el('button', { class: 'btn tiny galaxy', style: { marginTop: '4px' }, text: '🛸 Go to Hangar', onclick: openHangar })
          : el('button', { class: 'btn tiny green', style: { marginTop: '4px' }, text: '🛡️ Send help', onclick: () => openMap(inv.planet) })));
  }
  const LT = () => (ST && ST.CFG && ST.CFG.light) || {};
  const lit = stage => (LT().stage || 0) >= stage && !(LT().off || []).includes(stage); // is this stage of the ultralight update live? (CFG.lightStage in civ.js)
  const easeText = e => e < 1 ? 'The aliens go easy on small colonies' : 'They send more against a big empire';
  const setBubbles = b => { if (b && typeof b.bubbles === 'number' && S.me.eco) S.me.eco.points = b.bubbles; };
  // ---------- war economy (stage 8) ----------
  const toHold = win => el('i', { text: `→ ${win}% to hold ` });
  function oddsLine(inv) {
    const o = inv.odds;
    return el('div', { class: 'cv-odds ' + (o.win >= 70 ? 'good' : o.win >= 35 ? 'mid' : 'bad') }, 'Chance to hold: ', el('b', { text: `${o.win}%` }),
      inv.waves > 1 ? ` (${inv.waves === 2 ? 'both' : `all ${inv.waves}`} waves)` + (o.part ? `. Another ${o.part}% to stop only ${inv.waves === 2 ? 'one' : 'some'} of them, which halves the losses.` : '.') : '');
  }
  function riskLine(inv) { // the most that losing this raid can cost right now
    const k = inv.plan.risk, parts = [Object.keys(k.take).length ? amtList(k.take) : '', k.pop ? `${k.pop} grown-up${k.pop === 1 ? '' : 's'} (kids are always safe)` : '', k.levels ? `${k.levels} building level${k.levels === 1 ? '' : 's'}` : ''].filter(Boolean);
    return el('div', { class: 'cv-risk', style: { fontSize: '12px', margin: '4px 0' }, text: `If they break through, you lose at most: ${parts.join(', ') || 'very little'}.${inv.plan.ships ? ' Ships here can be destroyed.' : ''}${k.fix ? ` The colony is then damaged for up to ${k.fix.hours} hours: half production and no building, or repairs for ${amtList(k.fix.cost)}.` : ''}${k.wipe ? (lit(24) ? ' ☠️ This raid is strong enough to destroy the whole colony.' : ' ☠️ With no ships here, the whole colony can fall.') : ''}` });
  }
  function supplyBox(box, inv) { // paid boosts, each once per raid
    for (const [k, u] of Object.entries(ST.SUPPLIES || {})) {
      const x = inv.plan.sup[k], none = k === 'plating' && !inv.plan.ships;
      if (x.has) box.appendChild(el('div', { class: 'cv-prep chosen sup' }, el('b', { text: `${u.icon} ${u.name}` }), u.desc));
      else box.appendChild(el('button', { class: 'cv-prep sup', disabled: none || !canPay(x.cost), title: none ? 'No fighting ships here' : 'Once per raid', onclick: () => act('supply', { supply: k }) }, el('b', { text: `${u.icon} ${u.name} · ${amtList(x.cost)}` }), u.desc + ' ', none ? el('small', { text: 'No fighting ships here.' }) : toHold(x.win)));
    }
    const g = ST.GUARDS, x = inv.plan.guards; // stage 19: guards paid in Money
    if (g && x) box.appendChild(x.has ? el('div', { class: 'cv-prep chosen sup cv-guards' }, el('b', { text: `${g.icon} ${g.name}` }), `+${Math.round(g.bonus * 100)}% colony defense for this raid.`)
      : el('button', { class: 'cv-prep sup cv-guards', disabled: !canPay(x.cost), title: 'Once per raid', onclick: () => act('supply', { supply: 'guards' }) }, el('b', { text: `${g.icon} ${g.name} · ${amtList(x.cost)}` }), `+${Math.round(g.bonus * 100)}% colony defense for this raid, paid in Money. `, toHold(x.win)));
  }
  function packBox(box, inv) { // stage 13: Rations and Spare Parts, one of each per raid
    for (const [k, u] of Object.entries(ST.PACKS)) {
      const x = inv.plan.packs[k], none = k === 'rations' && !inv.plan.ships;
      if (x.has) box.appendChild(el('div', { class: 'cv-prep chosen pack' }, el('b', { text: `${u.icon} ${u.name}` }), u.desc));
      else if (x.n) box.appendChild(el('button', { class: 'cv-prep pack', disabled: none, title: 'Once per raid', onclick: () => act('pack', { pack: k }) }, el('b', { text: `${u.icon} ${u.name} · you have ${x.n}` }), u.desc + ' ', none ? el('small', { text: 'No fighting ships here.' }) : toHold(x.win)));
    }
  }
  function nestCard() { // a raid gave away their nest: strike it together, then salvage the wreck
    const n = me.nest; if (!n) return null;
    const left = el('b'), upd = () => { left.textContent = n.end > now() ? fmtDur(n.end - now()) : 'any second now'; }; upd(); live.push(upd);
    const card = el('div', { class: 'cv-sec cv-event cv-nest' },
      el('div', { class: 'h' }, alienSVG(n.faction, 44), el('div', { class: 'grow' }, el('h4', { text: n.dead ? `Wreck of the ${n.name} nest` : `${n.name} nest found!` }), el('div', { style: { fontSize: '12px' } }, `At ${n.where}. ${n.dead ? 'Drifts apart in ' : 'They move on in '}`, left))));
    if (n.dead) card.appendChild(el('p', { style: { fontSize: '12px', margin: '4px 0' }, text: `Left to salvage: ${amtList(Object.fromEntries(Object.entries(n.wreck).filter(([, v]) => v > 0))) || 'nothing'}. First come, first served.` }));
    else card.append(
      el('p', { style: { fontSize: '12px', margin: '4px 0' }, text: `Destroy it together and share the loot by damage done. Everyone who helped gets Bubbles and a few hours of peace. The fewer players around, the weaker the nest. Ships really fly there, so they can’t guard your colony meanwhile, and they come home damaged.${n.best.length ? ` ${n.best.map(k => ST.SHIPS[k].name + 's').join(' and ')} hit hardest.` : ''}` }),
      el('div', { class: 'cv-vs' }, el('span', { text: '💥' }), el('div', { class: 'cv-bar big' }, el('i', { style: { width: Math.min(100, n.dmg / n.hp * 100) + '%' } })), el('span', { text: `${fmtN(n.dmg)} / ${fmtN(n.hp)}` })),
      el('div', { style: { fontSize: '11px', color: '#3d6584', margin: '2px 0 6px' }, text: `${n.helpers} helper${n.helpers === 1 ? '' : 's'} so far · your damage: ${fmtN(n.mine)}` }));
    if (n.dead && !Object.values(n.wreck).some(v => v > 0)) return card;
    const box = el('div', { class: 'cv-pick' }), picks = [];
    for (const x of n.ships) {
      const s = me.ships.find(y => y.id === x.id), late = now() + x.eta > n.end; if (!s) continue;
      const cb = el('input', { type: 'checkbox', value: s.id, disabled: late }); picks.push(cb);
      box.appendChild(el('label', { style: late ? { opacity: .55 } : {} }, cb, shipSVG(s.cls, s.paint, 30), `${s.name} · ${fmtDur(x.eta)} away · ${n.dead ? `carries ${x.cargo}` : `hits for about ${x.hit}`}${late ? ' (too slow!)' : ''}`));
    }
    const away = me.ships.filter(s => s.mission && s.mission.nest === n.id && now() < s.mission.arrive).length;
    if (away) box.appendChild(el('span', { style: { fontSize: '12px' }, text: `🚀 ${away} of your ships ${away === 1 ? 'is' : 'are'} on the way.` }));
    if (!picks.length) box.appendChild(el('span', { style: { fontSize: '12px', color: '#3d6584' }, text: n.dead ? 'No Cargo Ship or Star Cruiser free to salvage it.' : 'No fighting ship free (Defender, Interceptor or Star Cruiser). Build one in the 🛸 Hangar!' }));
    else box.appendChild(el('button', { class: 'btn small green', text: n.dead ? '📦 Salvage the wreck' : '💥 Strike the nest', onclick: () => {
      const ships = picks.filter(c => c.checked && !c.disabled).map(c => c.value);
      if (!ships.length) return toast('Pick a ship first.');
      hubAct('nestsend', { ships }, b => { ding([880, 660, 990]); toast(`🚀 On the way! Arrives in ${fmtDur(b.eta)}.`); });
    } }));
    card.appendChild(box);
    return card;
  }
  // ---------- the Hive Ark and the monument (stage 14) ----------
  const shipsOf = ks => ks.map(k => ST.SHIPS[k].name + 's').join(' and ');
  function arkCard() { // one boss for the whole galaxy: 3 shields, one a day. Strikes, supplies and repairs all count
    const a = me.ark, K = ST.ARK; if (!a || !K) return null;
    const card = el('div', { class: 'cv-sec cv-ark' });
    if (a.dead) {
      const left = el('b'), upd = () => { left.textContent = a.next > now() ? fmtDur(a.next - now()) : 'any moment now'; }; upd(); live.push(upd);
      card.append(el('div', { class: 'h' }, el('div', { class: 'big', text: '💥' }), el('div', { class: 'grow' }, el('h4', { text: 'The Hive Ark is down!' }), el('div', { style: { fontSize: '12px' } }, `It fell at ${a.where}. The next Ark comes in `, left, '.'))),
        el('p', { style: { fontSize: '12px', margin: '4px 0' }, text: `${a.helpers} player${a.helpers === 1 ? '' : 's'} helped. Your part: ${fmtN(a.mine)} points.` }));
      if (me.signal) card.appendChild(el('div', { class: 'cv-signal', text: '📡 Something in the wreck is still sending: a signal from past the edge of the galaxy. Nobody knows what it means yet.' }));
      return card;
    }
    const F = ST.FACTIONS[a.faction] || {};
    card.append(el('div', { class: 'h' }, a.faction ? alienSVG(a.faction, 44) : el('div', { class: 'big', text: '⚔️' }),
      el('div', { class: 'grow' }, el('h4', { text: `⚔️ The Hive Ark · shield ${a.shield} of ${a.shields}` }), el('div', { style: { fontSize: '12px' }, text: `At ${a.where}. ${a.up ? 'The next shield is going up.' : `This shield is led by the ${a.name || F.name}.`}` }))));
    card.appendChild(el('p', { style: { fontSize: '12px', margin: '4px 0' }, text: `The whole galaxy hits the same shield, one shield a day. Its health follows the fighting ships of everyone who played in the last ${K.activeDays} days, so it is about as hard alone as with ten players. Fighting, supplies and repairs all count.` }));
    if (a.up) {
      const left = el('b'), upd = () => { left.textContent = a.up > now() ? fmtDur(a.up - now()) : 'any moment now'; }; upd(); live.push(upd);
      card.appendChild(el('p', { style: { fontSize: '12px' } }, `Shield ${a.shield} is down! Shield ${a.shield + 1} goes up in `, left, '. Rest your ships until then.'));
      return card;
    }
    card.append(el('div', { class: 'cv-vs' }, el('span', { text: '🛡️' }), el('div', { class: 'cv-bar big' }, el('i', { style: { width: Math.min(100, a.dmg / a.hp * 100) + '%' } })), el('span', { text: `${fmtN(a.dmg)} / ${fmtN(a.hp)}` })),
      el('div', { style: { fontSize: '11px', color: '#3d6584', margin: '2px 0 6px' }, text: `${a.players} active player${a.players === 1 ? '' : 's'} · ${a.helpers} helping · your points: ${fmtN(a.mine)}` }));
    // strikes
    const box = el('div', { class: 'cv-pick cv-arkstrike' });
    box.appendChild(el('div', { style: { fontSize: '12px' }, text: `💥 Strike: fighting ships hit the Ark and are home in ${K.awayMin} minutes, ${Math.round(K.hurt[0] * 100)}% to ${Math.round((K.hurt[0] + K.hurt[1]) * 100)}% damaged. Each ship can strike once every ${K.strikeHours} hours. ${a.best.length ? `${shipsOf(a.best)} hit this shield ×${K.counter}.` : ''}` }));
    const pick = el('div');
    box.appendChild(pick);
    if (!a.ready) pick.appendChild(el('span', { style: { fontSize: '12px', color: '#3d6584' }, text: me.ships.some(s => ST.SHIPS[s.cls].combat) ? 'No fighting ship is ready to strike right now.' : 'No fighting ship yet. Build one in the 🛸 Hangar!' }));
    else pick.appendChild(el('button', { class: 'btn small green', text: `🎯 Pick ships (${a.ready} ready)`, onclick: async () => {
      const r = await api('civ.arklook', {}); if (!r.ok) return;
      pick.textContent = '';
      const picks = [];
      for (const x of r.body.ships) {
        const s = me.ships.find(y => y.id === x.id), wait = x.busy || x.ready > now() + 5000; if (!s) continue; // 5 s slack: the page clock runs a bit behind the server
        const cb = el('input', { type: 'checkbox', value: s.id, disabled: wait, checked: !wait }); picks.push(cb);
        pick.appendChild(el('label', { style: wait ? { opacity: .55 } : {} }, cb, shipSVG(s.cls, s.paint, 30), `${s.name} · ${x.busy ? 'busy' : x.ready > now() + 5000 ? `ready in ${fmtDur(x.ready - now())}` : `hits for about ${fmtN(x.hit)}`}${x.counter ? ' ×' + K.counter : ''}`));
      }
      pick.appendChild(el('button', { class: 'btn small green', text: '💥 Strike the Ark', onclick: () => {
        const ships = picks.filter(c => c.checked && !c.disabled).map(c => c.value);
        if (!ships.length) return toast('Pick a ship first.');
        hubAct('arkstrike', { ships }, b => { ding([880, 660, 990]); toast(`💥 ${fmtN(b.dealt)} points${b.counter ? ' (the right ships!)' : ''}. Home in ${K.awayMin} minutes.`); });
      } }));
    } }));
    card.appendChild(box);
    // supplies and repairs
    const sup = el('div', { class: 'cv-preps cv-arksup' });
    const row = (kind, letter, icon, label, res, effect) => {
      const n = a.packs[kind] || 0, used = a.sent[letter] || 0, full = used >= K.packMax, P = ST.PACKS[kind];
      sup.appendChild(el('div', { class: 'cv-prep' + (full ? ' chosen' : '') }, el('b', { text: `${icon} ${label} · ${used} / ${K.packMax} for this shield` }),
        `Worth ${fmtN(a.pack)} points (${K.packShips} of your average fighting ships), and ${effect} `,
        full ? null : el('span', {}, el('button', { class: 'btn tiny', disabled: !n, text: `Send ${P.icon} ${P.name} (you have ${n})`, onclick: () => hubAct('arksend', { kind }, () => toast(`${P.icon} Sent: ${fmtN(a.pack)} points.`)) }), ' ',
          el('button', { class: 'btn tiny', disabled: !canPay(res), text: `Pay ${amtList(res)}`, onclick: () => hubAct('arksend', { kind, pay: 'res' }, () => toast(`${icon} Sent: ${fmtN(a.pack)} points.`)) }))));
    };
    row('rations', 'u', '🥫', 'Supplies', { food: K.food }, `your next strike hits +${Math.round(K.packPower * 100)}%.`);
    row('parts', 'r', '🔧', 'Repairs', { metal: K.metal }, 'the ships of your next strike come home unhurt.');
    card.appendChild(sup);
    if (a.fed || a.fix) card.appendChild(el('div', { style: { fontSize: '12px' }, text: `Waiting for your next strike: ${[a.fed ? `${a.fed} suppl${a.fed === 1 ? 'y' : 'ies'}` : '', a.fix ? `${a.fix} repair${a.fix === 1 ? '' : 's'}` : ''].filter(Boolean).join(' and ')}.` }));
    const auto = el('input', { type: 'checkbox', checked: a.auto, onchange: () => hubAct('arkauto', { on: auto.checked }) });
    card.appendChild(el('label', { class: 'cv-arkauto', style: { fontSize: '12px', display: 'block', margin: '4px 0' } }, auto, ` Send spare Rations and Spare Parts by themselves (keeps ${K.keep} of each for raids).`));
    card.appendChild(el('div', { style: { fontSize: '11px', color: '#3d6584' }, text: `When the last shield falls, everyone who helped gets 🫧 ${K.bubbles[0]} to ${K.bubbles[1]} Bubbles by their share and the Ark Buster Flag. A share of at least ${Math.round(K.heroShare * 100)}% of a fair split counts toward the Hero rank. The next Ark comes ${K.nextDays} days later.` }));
    return card;
  }
  function monumentCard() { // where the first Ark fell: gifts of metal and money make it grow. It gives looks and names, no power
    const M = me.monument, K = ST.ARK; if (!M || !K) return null;
    const card = el('div', { class: 'cv-sec cv-monument' }, el('h4', { text: `🏛️ The monument at ${M.where} · tier ${M.tier}` }),
      el('div', { class: 'cv-vs' }, el('span', { text: '🏛️' }), el('div', { class: 'cv-bar big' }, el('i', { style: { width: Math.min(100, M.pts / M.goal * 100) + '%' } })), el('span', { text: `${fmtN(M.pts)} / ${fmtN(M.goal)} to tier ${M.tier + 1}` })),
      el('p', { style: { fontSize: '12px', margin: '4px 0' }, text: `A gift is ${amtList(M.chunk)}. It only makes the monument grow and puts your name on it: no power, no resources back. Give ${fmtN(M.statue)} in all for the Monument Flag. You gave ${fmtN(M.mine)}.` }));
    if (M.heroes.length) card.appendChild(el('div', { class: 'cv-heroes', style: { fontSize: '12px' }, text: `👑 Heroes: ${M.heroes.join(', ')}` }));
    if (M.top.length) card.appendChild(el('div', { style: { fontSize: '12px' }, text: `Top givers: ${M.top.map(x => `${x.name} ${fmtN(x.pts)}`).join(' · ')}` }));
    card.appendChild(el('button', { class: 'btn small', disabled: !canPay(M.chunk), text: `🏛️ Give ${amtList(M.chunk)}`, onclick: () => hubAct('monument', {}, () => { ding([523, 784]); toast('🏛️ Thank you! Your name is on the monument.'); }) }));
    return card;
  }
  function prepBox(inv) { // one choice per raid, with its price spelled out
    const box = el('div', { class: 'cv-preps' });
    if (inv.prep) { const p = ST.PREPS[inv.prep]; box.appendChild(el('div', { class: 'cv-prep chosen' }, el('b', { text: `${p.icon} ${p.name}` }), p.desc)); }
    else if (inv.order) { const o = ST.ORDERS[inv.order]; box.appendChild(el('div', { class: 'cv-prep chosen cv-running' }, el('b', { text: `📋 Standing order running: ${o.icon} ${o.name}` }), `${o.desc} `, el('small', { text: 'You can replace it: a choice below takes its place.' }))); }
    if (!inv.prep) for (const [k, p] of Object.entries(ST.PREPS)) box.appendChild(el('button', { class: 'cv-prep', title: 'One choice per raid', onclick: () => act('prep', { prep: k }) }, el('b', { text: `${p.icon} ${p.name}` }), p.desc + ' ', inv.plan ? toHold(inv.plan.preps[k]) : null, el('small', { text: p.cost })));
    if (inv.plan) supplyBox(box, inv);
    if (inv.plan && inv.plan.packs) packBox(box, inv);
    if (colony && colony.shieldReady) box.appendChild(el('button', { class: 'btn tiny', disabled: bubbles() < LT().shieldBubbles, title: 'Cancels this raid. Once per colony per day.', text: `🫧 Emergency Shield · ${LT().shieldBubbles} Bubbles`, onclick: async () => {
      const y = await A.ask({ title: 'Emergency Shield', label: `Spend ${LT().shieldBubbles} Bubbles to turn this raid away? Type YES to confirm.`, ok: 'Raise the shield' });
      if (y && /^yes$/i.test(y.trim())) { const b = await act('bubbleshield'); setBubbles(b); }
    } }));
    return box;
  }
  function defenseSec(c) {
    const d = c.derived;
    const sec = el('div', { class: 'cv-sec' }, el('h4', { text: '🛡️ Defense' }));
    sec.append(el('div', { class: 'kv' },
      el('b', { text: 'Colony' }), el('span', { text: !lit(3) ? `${d.defense} (turrets, shields and colonists)` : d.def ? [['base', d.def.core], ['turrets', d.def.turret], ['shields', d.def.shield], ['research', d.def.tech]].filter(([, v]) => v >= 1).map(([k, v]) => `${Math.round(v)} ${k}`).join(' + ') + ` = ${d.defense}` : String(d.defense) }),
      el('b', { text: 'Ships here' }), el('span', {}, c.docked.length ? c.docked.map(s => el('span', { title: s.name, style: { marginRight: '4px' } }, shipSVG(s.cls, s.paint, 30))) : 'none')));
    if (c.own && !c.invasion && d.defense < 30 && c.buildings.reduce((a, b) => a + b.level, 0) >= 6) sec.appendChild(el('div', { class: 'cv-warn', text: lit(24) ? '☠️ Raiders hit growing colonies. A lost raid costs supplies, colonists and building levels, and stops all building until the repairs are done. A strong raid that overruns you destroys the colony. Build Defense Turrets and station warships.' : '☠️ Raiders hit growing colonies. Lost raids cost supplies, colonists and buildings, and an undefended outpost can be wiped out. Build Defense Turrets and station a Defender.' }));
    if (c.own && c.calmTo > now()) sec.appendChild(el('div', { class: 'cv-warn cv-calm', style: { background: '#e6f6ff' }, text: `⏱️ Time to recover after a heavy loss: no raids here for ${fmtDur(c.calmTo - now())}.` }));
    if (c.own && me.protectedUntil > now()) sec.appendChild(el('div', { class: 'cv-warn', style: { background: '#e6f6ff' }, text: `🛡️ New-arrival protection: no raids for ${fmtDur(me.protectedUntil - now())}. Use it to build defenses.` }));
    if (c.own && c.role) sec.appendChild(roleBox(c));
    if (c.own && c.orders) sec.appendChild(ordersBox(c));
    const tr = Object.entries(c.trophies || {}).filter(([, n]) => n > 0);
    if (tr.length) sec.appendChild(el('div', { style: { fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' } }, '🏆 Trophies: ', tr.map(([f, n]) => el('span', { title: `${ST.FACTIONS[f].name} ×${n}` }, alienSVG(f, 24), n > 1 ? `×${n}` : ''))));
    return sec;
  }
  // What this colony does when raiders come and you are not there (stage 11)
  // ---------- colony roles (stage 13): what it is now, and on request what every role would give, cost and change ----------
  const roleName = id => id ? `${ST.ROLES[id].icon} ${ST.ROLES[id].name}` : '🏳️ All-round', foes = id => ST.ROLES[id].foes.map(f => ST.FACTIONS[f].name).join(' and ');
  let roleOpen = null; // the colony whose choices are open: { planet, look }
  function roleBox(c) {
    const R = c.role, K = ST.ROLE, id = R.id, P = id && ST.ROLES[id], box = el('div', { class: 'cv-orders cv-role' }, el('b', { text: `Colony role: ${R.open ? roleName(id) : '🔒 locked'}` }));
    if (!R.open) { box.appendChild(el('div', { class: 'cv-prep', style: { cursor: 'default', background: '#eef3f8' } }, el('b', { text: '🔒 Opens in week 3' }), 'Make a colony a farm, a factory or a fortress: better at one job, but some aliens hit it harder. ', el('button', { class: 'btn tiny', style: { marginTop: '4px' }, text: '🎖️ See the Month tab', onclick: () => openHub('month') }))); return box; }
    const small = t => el('div', { class: 'cv-why', style: { fontSize: '12px' }, text: t });
    if (!id) box.appendChild(small('Good at everything, weak against nobody. A role makes it better at one job and worse at others.'));
    else if (!R.on) { const left = el('b'), upd = () => { left.textContent = R.from > now() ? fmtDur(R.from - now()) : 'a moment'; }; upd(); live.push(upd); box.appendChild(el('div', { class: 'cv-why', style: { fontSize: '12px' } }, 'All-round until the change is done: ', left)); }
    else box.append(small(`✅ ${P.gives}`), small(`➖ ${P.costs}`), small(`⚠️ ${foes(id)} hit ${pct1(K.foe)} harder here.`));
    if (P && P.pack) { const k = ST.PACKS[P.pack]; box.appendChild(small(`${k.icon} ${k.name}: ${R.packs[P.pack]} of ${K.packMax}. ${R.packs[P.pack] >= K.packMax ? 'The store is full.' : `One every ${K.packHours} hours for ${amtList(k.cost)}, while you have at least ${amtList(Object.fromEntries(Object.entries(k.cost).map(([r, n]) => [r, n * K.packKeep])))}.`}`)); }
    const open = roleOpen && roleOpen.planet === c.planet.id, list = el('div', { class: 'cv-rolelist' });
    box.appendChild(el('button', { class: 'btn small' + (open ? ' silver' : ''), text: open ? 'Close' : id ? '🏳️ Change the role' : '🏳️ Choose a role', onclick: async () => {
      if (open) { roleOpen = null; drawColony(); return; }
      const r = await api('civ.rolelook', { planet: c.planet.id }); if (!r.ok) return toast((r.body && r.body.error) || 'That didn’t work. Try again.');
      roleOpen = { planet: c.planet.id, look: r.body.look }; drawColony();
    } }));
    if (open) { roleCards(list, c, roleOpen.look); box.appendChild(list); }
    if (R.looks) box.appendChild(el('label', { class: 'cv-why', style: { display: 'block', fontSize: '12px', marginTop: '4px' } }, '🌟 Look: ', el('select', { class: 'cv-looksel', onchange: e => act('look', { look: e.target.value }) }, el('option', { value: '', text: 'That of its own role', selected: !R.look }), Object.entries(ST.ROLES).map(([k, x]) => el('option', { value: k, text: x.name, selected: R.look === k })))));
    return box;
  }
  const pct1 = x => `${Math.round(x * 100)}%`;
  function roleCards(box, c, L) {
    const R = c.role, ids = ['none', ...Object.keys(ST.ROLES)], nowId = R.id || 'none', wait = R.next.at > now(), cost = R.next.cost, free = !Object.keys(cost).length;
    box.append(...[el('table', {}, el('tr', {}, el('th', { text: 'Likely raiders' }), ids.map(k => el('th', { class: k === nowId ? 'on' : '', title: k === 'none' ? 'All-round' : ST.ROLES[k].name, text: k === 'none' ? '🏳️' : ST.ROLES[k].icon }))),
      L.raiders.map(x => el('tr', {}, el('td', {}, alienSVG(x.faction, 20), `${ST.FACTIONS[x.faction].name} · ${x.share}%`), ids.map(k => el('td', { class: (k === nowId ? 'on' : '') + (k !== 'none' && ST.ROLES[k].foes.includes(x.faction) ? ' weak' : ''), style: k !== 'none' && ST.ROLES[k].foes.includes(x.faction) ? { color: '#b3261e', fontWeight: 700 } : {}, text: x.win[k] + '%' }))))),
      el('div', { class: 'cv-why', style: { fontSize: '11px' }, text: `Your chance to hold an average raid while you’re away${L.order === 'none' ? ' with no fighting order' : `, with the standing order ${ST.ORDERS[L.order].name}`}. Red: aliens that hit this role harder. Packs come on top.` }),
      el('div', { class: 'cv-why', style: { fontSize: '11px' }, text: free ? 'The first role of a colony is free and starts at once.' : `A change costs ${amtList(cost)} and takes ${ST.ROLE.settle} hours, and the colony is all-round until then. Going back to all-round is free.` }),
      free ? el('div', { class: 'cv-why', style: { fontSize: '11px' }, text: `After that you can change it every ${R.looks ? ST.ROLE.commander : ST.ROLE.hours} hours. A later change costs metal and minerals.` }) : null,
      wait ? el('div', { class: 'cv-warn', text: `The next role can be chosen in ${fmtDur(R.next.at - now())}.` }) : null,
      c.invasion ? el('div', { class: 'cv-warn', text: 'Raiders are on their way: no changes until the raid is over.' }) : null].filter(Boolean));
    for (const k of ids) {
      const x = ST.ROLES[k], on = k === nowId, p = x && x.pack && ST.PACKS[x.pack];
      box.appendChild(el('button', { class: 'cv-prep' + (on ? ' chosen' : ''), 'data-role': k, disabled: !on && (!!c.invasion || (k !== 'none' && (wait || !canPay(cost)))), onclick: async () => { if (on) return; roleOpen = null; const b = await act('role', { role: k === 'none' ? '' : k }); if (b) ding([523, 660, 784]); } },
        el('b', { text: `${on ? '✓ ' : ''}${roleName(k === 'none' ? null : k)} · about ${L.avg[k]}% to hold` }),
        x ? `${x.gives} ` : 'Nothing added, nothing taken. ', x ? el('small', { text: `${x.costs} ${foes(k)} hit ${pct1(ST.ROLE.foe)} harder here.` }) : null, p ? el('small', { text: `${p.icon} ${p.name}: ${p.desc} For any of your colonies. Your standing order uses one when you’re away and the chance is below ${ST.ROLE.below}%.` }) : null));
    }
    box.appendChild(el('div', { class: 'cv-why', style: { fontSize: '11px' }, text: 'Roles and packs don’t count in elite raids.' }));
  }
  function ordersBox(c) {
    const V = c.orders, box = el('div', { class: 'cv-orders' }, el('b', { text: '📋 Standing order' }));
    if (!V.open) {
      box.appendChild(el('div', { class: 'cv-prep', style: { cursor: 'default', background: '#eef3f8' } }, el('b', { text: '🔒 Comes with the rank of Rookie' }),
        'A plan your colony follows when raiders come and you’re away. To unlock it, win one raid you prepared for: during a warning, choose a preparation, buy supplies or send ships. ',
        el('button', { class: 'btn tiny', style: { marginTop: '4px' }, text: '🎖️ See the Month tab', onclick: () => openHub('month') })));
      return box;
    }
    const fights = Object.keys(V.raiders[0].win), pct = x => `${Math.round(x * 100)}%`;
    if (V.chart) { // stage 18: which order is for which aliens, and the odds only under the order you have now
      const k = fights[0], avg = Math.round(V.raiders.reduce((a, x) => a + x.share * x.win[k], 0) / Math.max(1, V.raiders.reduce((a, x) => a + x.share, 0)));
      const forOf = f => Object.values(ST.ORDERS).filter(o => o.as === 'divert' && o.vs.includes(f)).map(o => `${o.icon} ${o.name}`).join(' or ');
      box.append(el('div', { class: 'cv-why', style: { fontSize: '12px' }, text: 'It starts by itself with every raid warning. When you’re there you can still choose something else.' }),
        el('table', { class: 'cv-chart' }, el('tr', {}, el('th', { text: 'Likely raiders' }), el('th', { text: 'What they do' }), el('th', { text: 'The order for them' }), el('th', { title: 'Your chance to hold an average raid of theirs while you’re away, with the order you have now', text: 'Now' })),
          V.raiders.map(x => el('tr', {}, el('td', {}, alienSVG(x.faction, 20), `${ST.FACTIONS[x.faction].name} · ${x.share}%`), el('td', { class: 'cv-hint', text: ST.FACTIONS[x.faction].counterHint || '' }), el('td', { text: forOf(x.faction) || '-' }), el('td', { text: `${x.win[k]}%` })))),
        el('div', { class: 'cv-why cv-ordnow', style: { fontSize: '11px' }, text: `With ${V.now && ST.ORDERS[V.now] ? `${ST.ORDERS[V.now].icon} ${ST.ORDERS[V.now].name}` : 'no order'} you have about ${avg}% to hold an average raid while you’re away. An order counts +${pct(LT().order)} against the aliens it is made for${LT().orderOther ? `, +${pct(LT().orderOther)} against others` : ' and nothing against the others'}.` }));
    } else box.append(el('div', { class: 'cv-why', style: { fontSize: '12px' }, text: 'It starts by itself with every raid warning. When you’re there you can still choose something else.' }),
      el('table', {}, el('tr', {}, el('th', { text: 'Likely raiders' }), fights.map(k => el('th', { class: (V.now || 'none') === k ? 'on' : '', title: k === 'none' ? 'No order' : ST.ORDERS[k].name, text: k === 'none' ? 'No order' : ST.ORDERS[k].icon }))),
        V.raiders.map(x => { const top = Math.max(...Object.values(x.win)); return el('tr', {}, el('td', {}, alienSVG(x.faction, 20), `${ST.FACTIONS[x.faction].name} · ${x.share}%`), fights.map(k => el('td', { class: ((V.now || 'none') === k ? 'on ' : '') + (x.win[k] === top && top > x.win.none ? 'best' : ''), text: `${x.win[k]}%` }))); })),
      el('div', { class: 'cv-why', style: { fontSize: '11px' }, text: 'Left: how likely each kind is to come here. Right: your chance to hold an average raid of theirs while you’re away, with each order.' }));
    for (const [k, o] of Object.entries(ST.ORDERS)) {
      const on = V.now === k, avg = V.raiders[0].win[k] == null ? null : Math.round(V.raiders.reduce((a, x) => a + x.share * x.win[k], 0) / V.raiders.reduce((a, x) => a + x.share, 0));
      box.appendChild(el('button', { class: 'cv-prep' + (on ? ' chosen' : ''), title: on ? 'This is the order now' : 'Make this the standing order', onclick: () => { roleOpen = null; if (!on) act('order', { order: k }); } },
        el('b', { text: `${on ? '✓ ' : ''}${o.icon} ${o.name}${avg == null ? '' : ` · about ${avg}% to hold`}` }),
        `${o.desc} ${o.vs.length ? `+${pct(LT().order)} defense against ${o.vs.map(f => ST.FACTIONS[f].name).join(' and ')}, ${LT().orderOther ? `+${pct(LT().orderOther)} against others` : 'nothing against others'}. ` : ''}`, el('small', { text: ST.PREPS[o.as].cost })));
    }
    if (V.now) box.appendChild(el('button', { class: 'btn tiny silver', style: { marginTop: '4px' }, text: 'No standing order', onclick: () => act('order', { order: '' }) }));
    const g = ST.GUARDS; // stage 19: Hired guards while you're away, optional
    if (g) box.appendChild(el('button', { class: 'cv-prep cv-guardauto' + (c.guards ? ' chosen' : ''), title: c.guards ? 'Click to stop it' : 'Click to turn it on', onclick: () => act('guards', { on: !c.guards }) },
      el('b', { text: `${c.guards ? '✓ ' : ''}${g.icon} ${g.name} while you’re away: ${c.guards ? 'on' : 'off'}` }),
      `+${Math.round(g.bonus * 100)}% colony defense for a raid you’re not there for, at about ${g.money} Money per point of raid strength. Only when your chance to hold is under ${g.below}%, at most ${g.perDay} times a day.`));
    if (c.invasion) box.appendChild(el('div', { class: 'cv-why', style: { fontSize: '11px' }, text: 'A change counts from the next raid. For the one on its way, use the raid card.' }));
    return box;
  }
  function raidWhy(rp) { // the odds, then and at the end, and what would have helped
    if (rp.open == null || rp.helped) return null;
    const O = ST.ORDERS || {}, k = rp.could || {}, out = [], better = v => v >= rp.chance + 5;
    if (!rp.won) {
      if (better(k.orderWin) && (!k.order || k.order !== rp.order)) out.push(k.order ? `the standing order ${O[k.order].icon} ${O[k.order].name} (${k.orderWin}%)` : `a fitting standing order, which comes with the rank of Rookie (${k.orderWin}%)`);
      if (better(k.thereWin)) out.push(`being there with Divert power and Turret ammo (${k.thereWin}%)`);
    }
    return el('div', { class: 'cv-why cv-chance' },
      el('div', { text: `Chance to hold: ${rp.open}% at the alarm, ${rp.chance}% when they came.${rp.order && O[rp.order] ? ` Standing order: ${O[rp.order].icon} ${O[rp.order].name}.` : ''}${rp.ease ? ` ${easeText(rp.ease)}.` : ''}${rp.role && ST.ROLES ? ` Colony role: ${roleName(rp.role)}${rp.foe ? `, and these aliens hit it ${pct1(ST.ROLE.foe)} harder` : ''}.` : ''}${(rp.packs || []).length && ST.PACKS ? ` Used: ${rp.packs.map(k => ST.PACKS[k].name).join(' and ')}.` : ''}${rp.drawn ? ` Your fortress drew them away from ${rp.drawn}.` : ''}` }),
      rp.won ? null : el('div', { class: 'cv-could' }, el('b', { text: 'What would have helped: ' }), (out.join(', or ') || (rp.chance >= 50 ? 'not much. The odds were on your side, this was bad luck' : 'more turrets, shields or ships')) + '.'));
  }
  // an elite raid: what the twist did, which plan you had, and what the other plans would have given
  function eliteCard(rp) {
    const f = ST.FACTIONS[rp.faction], T = (ST.TWISTS || {})[rp.twist] || {}, P = ST.ELITE_PLANS || {}, top = Object.keys(rp.plans).sort((a, b) => rp.plans[b] - rp.plans[a])[0], hurt = rp.ships.reduce((a, s) => a + s.dmg, 0);
    const why = rp.plans[top] >= rp.chance + 5 ? `${P[top].icon} ${P[top].name} would have made it ${rp.plans[top]}%.` : rp.chance >= 60 ? 'The odds were on your side. This was bad luck.' : 'No other plan was better with this setup. Other ships, another colony or more supplies would have helped.';
    return el('div', { class: 'cv-rep ' + (rp.won ? 'won' : 'lost') },
      el('div', { class: 'art' }, alienSVG(rp.faction, 40)),
      el('div', { class: 'grow' },
        el('b', { text: rp.won ? `💥 Elite raid won at ${rp.planet}` : `💥 Elite raid lost at ${rp.planet}` }), rp.level === 2 ? el('span', { class: 'cv-tough', text: 'Level II' }) : null,
        rp.reason ? el('div', { class: 'cv-reason', text: `👉 Main reason: ${rp.reason.text}` }) : null,
        el('div', {}, `${f.name} with a twist: `, el('b', { text: `${T.icon} ${T.name}. ` }), T.desc),
        el('div', { text: rp.twist === 'fronts' ? `Strength ${rp.strength}, half on each side. Colony ${rp.base}, ships ${rp.shipPower}. You held ${rp.held} of 2 sides.` : `Strength ${rp.strength}, rolled ${rp.alienRoll}. Colony ${rp.base} + ships ${rp.shipPower}, rolled ${rp.defRoll}.${rp.waves > 1 ? ` You held ${rp.held} of ${rp.waves} waves.` : ''}` }),
        el('div', { class: 'cv-why cv-chance' }, `Your plan: ${P[rp.plan].icon} ${P[rp.plan].name}, ${rp.chance}% to hold.${rp.won || rp.reason ? '' : ` ${why}`}${rp.rating ? ` The scout said: ${rp.rating}. Every plan: ${Object.entries(rp.plans).map(([k, v]) => `${P[k].icon} ${P[k].name} ${v}%`).join(', ')}.` : ''}`),
        rp.won ? el('div', { style: { color: '#2f7d14' }, text: `Rewards: ${amtList(rp.loot || {})}  🫧 ${rp.bubbles || 0}` }) : el('div', { style: { color: '#3d6584' }, text: `Nothing was stolen, nobody died and no building was hit.${rp.delay ? ` Your next chance came ${rp.delay} hours later.` : ''}` }),
        rp.ships.length ? el('div', { text: hurt ? `Ships: ${rp.ships.map(s => `${s.name} −${s.dmg}❤`).join(', ')}` : 'Your ships came home without a scratch.' }) : null,
        el('small', { text: new Date(rp.ts).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) })));
  }
  function reportCard(rp) {
    if (rp.elite) return eliteCard(rp);
    const f = ST.FACTIONS[rp.faction];
    return el('div', { class: 'cv-rep ' + (rp.won ? 'won' : 'lost') },
      el('div', { class: 'art' }, alienSVG(rp.faction, 40)),
      el('div', { class: 'grow' },
        el('b', { text: `${rp.won ? '🛡️ Held' : rp.wiped ? '☠️ Colony lost' : rp.partial ? `🛡️ Held ${rp.held} of ${rp.waves} waves` : '💥 Raided'} at ${rp.planet}${rp.helped ? ` (helping ${rp.owner})` : ''}` }), rp.tough ? el('span', { class: 'cv-tough', title: 'You won a raid that looked lost', text: '🔥 Tough win' }) : null,
        rp.reason && !rp.helped ? el('div', { class: 'cv-reason', text: `👉 Main reason: ${rp.reason.text}` }) : null,
        el('div', { text: `${f.name}: strength ${rp.strength}, rolled ${rp.alienRoll}. Defense ${rp.base} + ships ${rp.shipPower}, rolled ${rp.defRoll}.` }),
        rp.alert || rp.prep || (rp.sup || []).length ? el('div', { text: [rp.alert ? 'Garrison Alert' : '', rp.prep && ST.PREPS[rp.prep] ? ST.PREPS[rp.prep].name : '', ...(rp.sup || []).map(k => (k === 'guards' ? ST.GUARDS || {} : (ST.SUPPLIES || {})[k] || {}).name)].filter(Boolean).join(' · ') }) : null,
        rp.guardsAuto ? el('div', { class: 'cv-gauto', text: `⚔️ Hired guards came by your standing purchase for 🪙 ${fmtN(rp.guardsAuto)}.` }) : null,
        raidWhy(rp),
        rp.ships.length ? el('div', { text: 'Ships: ' + rp.ships.map(s => `${s.name} (${s.owner}) ${s.destroyed ? '💀 destroyed' : `−${s.dmg}❤`}`).join(', ') }) : el('div', { text: 'No ships defended.' }),
        rp.helpers.length ? el('div', { text: '🤝 Helpers: ' + rp.helpers.join(', ') }) : null,
        rp.won ? el('div', { style: { color: '#2f7d14' }, text: `Rewards: ${amtList(rp.loot || {})}  🫧 ${rp.bubbles || 0}${rp.trophy ? '  🏆 trophy!' : ''}` })
          : el('div', { style: { color: '#b3301a' } }, rp.wiped ? el('div', { text: `The colony was overrun. ${rp.killed || 0} colonists lost. Settle it again with a Colony Pod.` }) : null,
            el('div', { text: rp.lost && Object.keys(rp.lost).length ? `Taken: ${amtList(rp.lost)}` : 'Nothing was taken.' }),
            rp.killed && !rp.wiped ? el('div', {}, el('div', { text: `Colonists killed: ${rp.killed}` }), ...(rp.lostFolk || []).map(x => el('div', { text: `🕯️ ${x.name}, ${x.trait}.${x.kids.length ? ` Leaves ${x.kids.join(' and ')}.` : ''}` }))) : null,
            rp.kidsSafe && !rp.wiped ? el('div', { style: { color: '#2f7d14' }, text: `🧒 All ${rp.kidsSafe} kid${rp.kidsSafe === 1 ? '' : 's'} hid in the domes and are safe.` }) : null,
            ...(rp.kidsMoved || []).map(x => el('div', { style: { color: '#3d6584' }, text: `🏠 ${x}.` })),
            rp.damaged && rp.damaged.length ? el('div', { text: 'Wrecked: ' + rp.damaged.map(d => `${d.icon} ${d.name} → ${d.level ? 'L' + d.level : 'destroyed'}`).join(', ') }) : null,
            rp.shipsLost && rp.shipsLost.length ? el('div', { text: 'Ships lost: ' + rp.shipsLost.map(x => `${x.name} (${x.owner})`).join(', ') }) : null,
            rp.partial ? el('div', { style: { color: '#3d6584' }, text: lit(24) ? 'You held part of the attack, so losses were halved and no ship was destroyed.' : 'You held part of the attack, so losses were halved, no building was hit and no ship was destroyed.' }) : null,
            rp.mercy ? el('div', { style: { color: '#3d6584' }, text: lit(24) ? 'You were away for a day or more, so losses were halved and the colony could not be destroyed.' : lit(2) ? 'You were away, so losses were halved and no buildings were hit.' : 'You were away, so the damage was limited.' }) : null,
            rp.fix ? el('div', { text: `Damaged for ${rp.fix.hours} hours: half production and no building. Repairs at once cost ${amtList(rp.fix.cost)}.` }) : null,
            rp.calm ? el('div', { class: 'cv-calmrep', style: { color: '#3d6584' }, text: `⏱️ ${rp.planet} gets ${rp.calm} hours to recover: no new raid there until then.` }) : null,
            rp.hint ? el('div', { style: { color: '#3d6584' }, text: 'Next time: ' + rp.hint }) : null),
        el('small', { text: new Date(rp.ts).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) })));
  }

  // =====================================================================
  // Phase 5-6: the Hub (daily crate, galaxy event, goals, trading, shop, leaders, news)
  // =====================================================================
  let hub = null, hubTab = 'today';
  const bubbles = () => (S.me && S.me.eco ? S.me.eco.points : 0);
  const COS = () => ST.COSMETICS;
  const owned = id => (me.cosmetics || []).includes(id);
  // ---------- expeditions (stage 9) ----------
  const stars = n => '★'.repeat(n);
  const myExp = g => (me.exps || []).find(x => x.sig === g.id);
  const pcOf = n => el('span', { class: 'pc ' + (n >= 70 ? 'good' : n >= 40 ? 'mid' : 'bad'), text: n + '%' });
  const whenBad = o => (!o.skill ? 'Always works.' : ST.SKILLS[o.skill].bad === 'lost' ? `If it goes wrong: your ships get lost and come home ${ST.EXP.lostMin} minutes later.` : 'If it goes wrong: your ships come home damaged.');
  // one choice: what it leans on, the chance, the reward, and what can go wrong. A button when it can be chosen now
  function optionBox(x, o, { chance, loot, have, need, onclick, mini }) {
    const K = ST.SKILLS[o.skill];
    if (mini) return el('div', { class: 'cv-opt mini', 'data-opt': o.id, title: `${o.desc} ${K ? `${K.name}: ${K.tip} ` : ''}${whenBad(o)}` }, // while planning: two lines, so the chances stay in view
      el('div', { class: 'top' }, el('b', { text: o.name }), chance == null ? null : pcOf(chance)),
      el('small', { text: `${K ? `${K.icon} ${have == null ? '' : fmtN(have) + ' of '}${fmtN(need)} · ` : ''}${amtList(loot)}${o.skill ? `  🫧 ${ST.EXP.bubbles * x.lvl}` : ''}` }));
    return el(onclick ? 'button' : 'div', { class: 'cv-opt', 'data-opt': o.id, ...(onclick ? { onclick } : {}) },
      el('div', { class: 'top' }, el('b', { text: o.name }), chance == null ? null : pcOf(chance)),
      el('small', { text: o.desc }),
      K ? el('small', { text: `${K.icon} ${K.name}${have == null ? '' : `: you have ${fmtN(have)}, ${fmtN(need)} gives ${Math.round(ST.EXP.even * 100)}%`}` }) : null,
      el('small', {}, el('b', { text: `${amtList(loot)}${o.skill ? `  🫧 ${ST.EXP.bubbles * x.lvl}` : ''}` })), el('small', { text: whenBad(o) }));
  }
  async function expAct(type, data, after) {
    const r = await api('civ.' + type, data);
    if (!r.ok) return null;
    setMe(r.body.me); if (after) after(r.body);
    if (current === 'map') openMap(mapSel); else if (current === 'hub') openHub();
    return r.body;
  }
  // my expedition: on its way, or waiting for the lead to choose
  function expBox(x) {
    const box = el('div', { class: 'cv-expbox' }), G = ST.SIGNALS[x.kind], need = o => ST.SKILLS[o.skill].need[x.lvl - 1], friends = x.crew.filter(c => c.name !== S.me.name);
    const clock = (to, f, gone) => { const e = el('span'), upd = () => { e.textContent = to > now() ? f(fmtDur(to - now())) : gone; }; upd(); live.push(upd); return e; };
    box.appendChild(el('p', { style: { fontSize: '12px', margin: '0 0 6px' }, text: G.desc }));
    for (const c of friends) box.appendChild(el('div', { style: { fontSize: '12px' } }, '🤝 ', clock(c.arrive, d => `${c.name} arrives in ${d} with ${c.ships.length} ship${c.ships.length === 1 ? '' : 's'}.`, `${c.name} is there with ${c.ships.length} ship${c.ships.length === 1 ? '' : 's'}.`)));
    if (!x.here) { box.appendChild(el('div', { style: { fontSize: '12px', fontWeight: 700 } }, '🚀 ', clock(x.arrive, d => `${x.mine ? 'Your ships arrive' : 'The expedition arrives'} in ${d}. Then ${x.mine ? 'you choose' : x.lead + ' chooses'} what to do.`, 'Arriving now…'))); }
    else if (x.mine) {
      box.append(el('b', { style: { fontSize: '13px', display: 'block', margin: '6px 0 4px' }, text: 'Your ships are there. What now?' }));
      const coming = friends.some(c => c.arrive > now());
      for (const o of G.options) { const v = x.options.find(q => q.id === o.id); box.appendChild(optionBox(x, o, { chance: v.chance, loot: v.loot, have: o.skill ? x.have[o.skill] : null, need: o.skill ? need(o) : null, onclick: e => {
        const all = [...box.querySelectorAll('button.cv-opt')]; all.forEach(b => { b.disabled = true; }); e.stopPropagation();
        expAct('expchoose', { exp: x.id, choice: o.id }, b => showTrip(b.result)).then(r => { if (!r) all.forEach(b => { b.disabled = false; }); });
      } })); }
      box.appendChild(el('div', { style: { fontSize: '11.5px', color: '#3d6584' } }, coming ? 'Friends on their way only count once they arrive, but they get their share either way. ' : '', clock(x.until, d => `No hurry: after ${d}, your ships play it safe by themselves.`, 'Your ships are about to play it safe.')));
    } else box.appendChild(el('div', { style: { fontSize: '12px' }, text: `${x.lead} leads this one and chooses what to do. You get a full share.` }));
    if (!x.mine) box.appendChild(el('button', { class: 'btn tiny silver', style: { marginTop: '6px' }, text: '↩️ Call my ships home', onclick: () => expAct('expleave', { exp: x.id }, () => toast('↩️ Your ships are flying home.')) }));
    return box;
  }
  function showTrip(r) { // how it went, right after choosing
    closeTutMenu(); ding(r.won ? [523, 659, 784, 1047] : [440, 392, 330]);
    const G = ST.SIGNALS[r.kind];
    document.body.appendChild(el('div', { class: 'win cv-tutmenu cv-trip', role: 'dialog' }, el('div', { class: 'titlebar' }, el('span', { class: 'orb' }), el('span', { class: 'grow', text: `${G.name} ${stars(r.lvl)}` }), el('button', { class: 'xbtn', text: '✕', onclick: closeTutMenu })),
      el('div', { class: 'body' }, el('b', { style: { fontSize: '15px' }, text: r.safe ? '🏠 Safe and sound' : r.won ? '🎉 It worked!' : '😬 That went wrong' }),
        el('p', { style: { margin: '4px 0 8px' }, text: tripText(r) }),
        el('div', { class: 'cv-g2back', style: r.won ? {} : { background: '#fff8ea', borderColor: '#d09a2c' } }, el('b', { text: 'You bring home' }), el('div', { text: `${amtList(r.got)}${r.bub ? `  🫧 ${r.bub}` : ''}${r.rare ? '  ✨ A rare find!' : ''}` })),
        r.find ? el('div', { class: 'cv-g2back cv-foundit', style: { background: '#fff6d8', borderColor: '#c8901c' }, text: findLine(r.find) }) : null,
        el('button', { class: 'btn green', text: 'Nice!', onclick: closeTutMenu }))));
  }
  const findLine = f => (!f ? '' : f.full ? `🏛️ The museum already has this whole set, so you got 🫧 ${ST.FINDS.bubbles} extra.` : `🏛️ For the museum: ${f.icon} ${f.name} (${f.set})`);
  const tripText = r => (r.safe ? (r.auto ? 'Nobody chose in time, so your ships played it safe.' : 'You played it safe.') : r.won ? `“${r.choice}” worked.` : `“${r.choice}” went wrong. ${r.lost ? `Your ships got lost and come home ${ST.EXP.lostMin} minutes later.` : r.hurt.length ? `Damaged: ${r.hurt.join(', ')}.` : ''}`) + (r.crew.length ? ` You went with ${r.crew.join(' and ')}.` : '');
  // the Star Map card of a signal: what you could do there, and who goes
  function signalPlan(g) {
    const mine = myExp(g); if (mine) return expBox(mine);
    const G = ST.SIGNALS[g.kind], box = el('div', { class: 'cv-sigplan' });
    const left = el('span'), upd = () => { left.textContent = g.end > now() ? `Fades in ${fmtDur(g.end - now())}.` : 'Fading away…'; }; upd(); live.push(upd);
    box.appendChild(el('p', { style: { fontSize: '12px', margin: '0 0 6px' } }, G.desc + ' ', left));
    if (g.been) { box.appendChild(el('b', { style: { fontSize: '12px' }, text: '✅ You’ve been here. New signals turn up every day.' })); return box; }
    if (!me.home) { box.appendChild(el('span', { style: { fontSize: '12px' }, text: 'Found your colony first.' })); return box; }
    if (lit(10)) { const M = ST.SETS[g.kind], n = me.museum[g.kind], all = M.finds.length; box.appendChild(el('div', { class: 'cv-sigfind', style: { fontSize: '12px', margin: '0 0 6px' }, text: `🏛️ ${M.name}: ${n} of ${all} in the museum. ${n < all ? `A risky choice that works brings home a new find ${ST.FINDS.chance[g.lvl - 1] >= 1 ? 'every time' : `${Math.round(ST.FINDS.chance[g.lvl - 1] * 100)}% of the time`}.` : `The set is complete, so finds pay 🫧 ${ST.FINDS.bubbles} instead.`}` })); }
    let join = null; const opts = el('div'), picks = [], btn = el('button', { class: 'btn small green' });
    const draw = () => { // the chances for the ships that are ticked, before anybody flies
      const on = g.ships.filter(s => picks.some(c => c.checked && c.value === s.id)), sum = k => on.reduce((a, s) => a + s[k], 0) + (join ? join.have[k] : 0);
      opts.innerHTML = '';
      for (const o of G.options) {
        const need = o.skill && ST.SKILLS[o.skill].need[g.lvl - 1], bonus = join ? join.bonus : g.bonus;
        const pc = !o.skill ? 100 : Math.round(Math.max(ST.EXP.min, Math.min(ST.EXP.max, ST.EXP.even * sum(o.skill) / need + bonus)) * 100);
        opts.appendChild(optionBox(g, o, { chance: on.length ? pc : null, loot: g.loot[o.id], have: on.length && o.skill ? sum(o.skill) : null, need, mini: true }));
      }
      picks.forEach(c => { c.disabled = !c.checked && on.length >= ST.EXP.ships; });
      const bad = [...new Set(G.options.filter(o => o.skill).map(o => ST.SKILLS[o.skill].bad))];
      opts.appendChild(el('div', { style: { fontSize: '11.5px', color: '#3d6584', margin: '2px 0 6px' }, text: `If a risky choice goes wrong, ships come home ${bad.map(b => (b === 'lost' ? `${ST.EXP.lostMin} minutes late` : 'damaged')).join(' or ')}.` }));
      const eta = on.length ? Math.max(...on.map(s => s.eta)) : 0;
      btn.textContent = `${join ? `🤝 Join ${join.lead}` : '🛰️ Start the expedition'}${eta ? ` · ${fmtDur(eta)}` : ''}`;
    };
    if (g.join.length) {
      const row = el('div', { class: 'cv-pick', style: { margin: '0 0 8px' } });
      [null, ...g.join].forEach(x => row.appendChild(el('label', {}, el('input', { type: 'radio', name: 'cvjoin', checked: !x, onchange: () => { join = x; draw(); } }), x ? `🤝 Join ${x.lead}: ${x.here ? 'already there' : `arrives in ${fmtDur(x.arrive - now())}`}. ${x.lead} chooses, and you get a full share.` : 'Go on my own')));
      box.appendChild(row);
    }
    box.append(el('b', { style: { fontSize: '12px', display: 'block', marginBottom: '4px' }, text: 'What you could do there (you choose when you arrive)' }), opts);
    const pick = el('div', { class: 'cv-pick' }, el('b', { style: { fontSize: '12px' }, text: `Who goes? Up to ${ST.EXP.ships} ships`, title: Object.values(ST.SKILLS).map(k => `${k.icon} ${k.name}: ${k.tip}`).join(' ') }));
    if (!g.ships.length) pick.appendChild(el('span', { style: { fontSize: '12px', color: '#3d6584' }, text: 'No ship free. Build one in the 🛸 Hangar (your colony needs a Spaceport). Colony Pods and Tourist Liners can’t go.' }));
    for (const s of g.ships) {
      const x = me.ships.find(y => y.id === s.id); if (!x) continue;
      const cb = el('input', { type: 'checkbox', value: s.id, onchange: draw }); picks.push(cb);
      pick.appendChild(el('label', {}, cb, shipSVG(x.cls, x.paint, 30), el('span', {}, `${x.name} · ${fmtDur(s.eta)}`, el('br'), el('small', { text: `💥 ${fmtN(s.fight)}  📦 ${fmtN(s.haul)}  🔭 ${fmtN(s.scout)}` }))));
    }
    if (g.ships.length) {
      btn.onclick = () => {
        const ships = picks.filter(c => c.checked).map(c => c.value); if (!ships.length) return toast('Pick a ship first.');
        btn.disabled = true;
        expAct('expsend', { signal: g.id, ships, ...(join ? { join: join.id } : {}) }, b => { ding([660, 880, 1100]); toast(`🛰️ On the way! Arrives in ${fmtDur(b.eta)}.`); }).then(r => { if (!r) btn.disabled = false; });
      };
      pick.append(btn, el('span', { style: { fontSize: '11.5px', color: '#3d6584' }, text: 'Ships on an expedition can’t guard your colony. They are never destroyed out there.' }));
    }
    draw(); box.appendChild(pick);
    return box;
  }
  function expCard() { // Hub, Today: my expeditions, and the signals of today
    if (!lit(9)) return null;
    const card = el('div', { class: 'cv-sec cv-event cv-exp' }, el('div', { class: 'h' }, el('span', { class: 'big', text: '🛰️' }), el('div', { class: 'grow' }, el('h4', { text: 'Deep-space expeditions' }), el('div', { style: { fontSize: '12px' }, text: 'New signals turn up every day. Send ships, then choose what to do when they get there.' }))));
    for (const x of me.exps || []) card.append(el('h4', { style: { margin: '8px 0 2px' }, text: `${ST.SIGNALS[x.kind].icon} ${ST.SIGNALS[x.kind].name} ${stars(x.lvl)}` }), expBox(x));
    const open = (me.signals || []).filter(g => !myExp(g));
    for (const g of open) card.appendChild(el('div', { class: 'cv-row' + (g.been ? ' dim' : '') }, el('div', { class: 'ic', text: ST.SIGNALS[g.kind].icon }),
      el('div', { class: 'grow' }, el('b', { text: `${ST.SIGNALS[g.kind].name} ${stars(g.lvl)}` }), el('div', { style: { color: '#3d6584' }, text: g.been ? 'You’ve been here.' : g.join.length ? `${g.join.map(x => x.lead).join(' and ')} could use your help.` : `Useful: ${[...new Set(ST.SIGNALS[g.kind].options.filter(o => o.skill).map(o => ST.SKILLS[o.skill].name.toLowerCase()))].join(' or ')}. Fades in ${fmtDur(g.end - now())}.` })),
      el('div', { class: 'acts' }, g.been ? null : el('button', { class: 'btn tiny green', text: '🗺 Plan a trip', onclick: () => openMap(g.id) }))));
    if (!open.length && !(me.exps || []).length) card.appendChild(el('div', { style: { fontSize: '12px' }, text: 'It’s quiet out there. New signals turn up soon.' }));
    const last = (me.trips || [])[0];
    if (last) card.appendChild(el('div', { class: 'cv-lasttrip', style: { fontSize: '12px', marginTop: '6px' }, text: `Last trip: ${ST.SIGNALS[last.kind].name} ${stars(last.lvl)}. ${tripText(last)} ${amtList(last.got)}${last.bub ? `  🫧 ${last.bub}` : ''}${last.find ? ' ' + findLine(last.find) : ''}` }));
    return card;
  }
  // ---------- supply orders, museum, feasts (stage 10) ----------
  function mealLine(c, d) { // from stage 10 on they can starve
    const h = c.hunger, eat = `They eat ${d.eats} Food an hour.`, bad = !d.fed && h.hours > 0, dying = h.hours >= h.grace && c.pop > h.floor, hrs = `${h.grace} hour${h.grace === 1 ? '' : 's'}`;
    return el('div', { class: 'cv-meals' + (bad ? ' hungry' : ''), style: { fontSize: '12px', margin: '4px 0', ...(bad ? { color: '#b3301a', fontWeight: 700 } : {}) }, text: d.fed ? `🍲 Well fed: +${Math.round(LT().mealBonus * 100)}% production, and colonists move in ${Math.round(LT().mealGrowth * 100)}% faster. ${eat} If your Food runs out, they start to starve after ${hrs} without any.`
      : dying ? `💀 Starving! They have had no Food for over ${hrs}, so about ${Math.round(h.rate * 100)}% of the colonists here are lost every hour until they eat again. ${eat} Plant Space Carrots: the seeds are free.`
        : h.hours >= h.grace ? `🍽️ No Food for over ${hrs}. Nobody else will starve here: the last ${h.floor} colonists always hold on. ${eat}`
          : `🍽️ No Food! Colonists can go ${hrs} without it, and they start to starve in ${fmtDur((h.grace - h.hours) * 3600000 / ST.CFG.speed)}. ${eat}` });
  }
  function feastBox(c) {
    const f = c.feast, pc = Math.round(f.bonus * 100), box = el('div', { class: 'cv-feast', style: { fontSize: '12px', margin: '4px 0' } });
    if (f.until > now()) { const left = el('span'), upd = () => { left.textContent = f.until > now() ? fmtDur(f.until - now()) : 'a moment'; }; upd(); live.push(upd); box.append(`🎉 Feast! +${pc}% production for another `, left, '.'); return box; }
    box.append(el('button', { class: 'btn tiny green', disabled: !canPay(f.cost), text: `🎉 Throw a feast · ${amtList(f.cost)}`, onclick: () => act('feast').then(r => { if (r) toast(`🎉 Time for a feast! +${pc}% production for ${f.hours} hours.`); }) }), el('span', { text: ` +${pc}% production for ${f.hours} hours.` }));
    return box;
  }
  function orderBox(o) {
    const left = Object.fromEntries(Object.entries(o.need).map(([k, v]) => [k, v - (o.got[k] || 0)]).filter(([, v]) => v > 0)), have = k => Math.min(left[k], Math.floor(me.res[k] || 0)), some = Object.keys(left).some(k => have(k) > 0);
    const fill = give => hubAct('orderfill', { order: o.id, ...(give ? { give } : {}) }, b => { ding(b.done ? [523, 659, 784, 1047] : [660, 880]); toast(`${b.done ? `🧺 Order complete! ${b.who} says thank you.` : '🧺 Delivered!'} You got 🪙 ${fmtN(b.money)}${b.bubbles ? ` and 🫧 ${b.bubbles}` : ''}.`); });
    const t = el('span'), upd = () => { t.textContent = o.end > now() ? `${fmtDur(o.end - now())} left` : 'time’s up'; }; upd(); live.push(upd);
    return el('div', { class: 'cv-order', 'data-order': o.id }, el('b', { text: `${o.icon} ${o.who}, ${o.from}${o.owner ? ` (${o.owner})` : ''}` }), el('div', { class: 'q', text: o.text }),
      el('div', { class: 'cv-wants' }, Object.entries(o.need).map(([k, v]) => el('div', { class: 'n' + (left[k] ? '' : ' ok'), title: R(k).name }, el('span', { text: `${R(k).icon} ${fmtN(o.got[k] || 0)} / ${fmtN(v)}` }), left[k] ? (o.can ? el('button', { class: 'btn tiny silver', disabled: !have(k), text: have(k) ? `Give ${fmtN(have(k))}` : 'None', onclick: () => fill({ [k]: have(k) }) }) : null) : '✅'))),
      el('div', { class: 'ft' }, o.can ? el('button', { class: 'btn small green', disabled: !some, text: o.owner ? '🤝 Help out' : '🧺 Give what I have', onclick: () => fill() }) : el('span', { text: 'You’ve helped enough for today.' }), el('span', {}, el('b', { text: `Pays 🪙 ${fmtN(o.money)}` }), ' · ', t), o.helpers.length ? el('span', { text: `🤝 ${o.helpers.join(', ')} helped` }) : null));
  }
  function ordersCard() { // Hub, Today
    const Q = lit(10) && hub.orders; if (!Q) return null;
    const card = el('div', { class: 'cv-sec cv-supply' }, el('h4', { text: '🧺 Supply orders' }), el('div', { style: { fontSize: '12px' }, text: `Colonists ask for ${ST.ORDER.perDay} things a day. They pay for whatever you bring, Food pays best, and a full order gives 🫧 ${ST.ORDER.bubbles}. Friends can help: they get paid for their part, and you get a little thank-you.` }));
    for (const o of Q.mine) card.appendChild(orderBox(o));
    if (!Q.mine.length) card.appendChild(el('div', { style: { fontSize: '12px', marginTop: '6px' }, text: me.home ? '✅ All done! New orders come tomorrow.' : 'Found your colony first.' }));
    if (Q.friends.length) card.append(el('h4', { style: { margin: '12px 0 0' }, text: `🤝 Friends could use a hand · ${Q.helps} of ${ST.ORDER.helps} left today` }), ...Q.friends.map(orderBox));
    return card;
  }
  function dealsCard() { // Hub, Today: supply orders the other way round
    const L = hub.bargains || []; if (!L.length) return null;
    const card = el('div', { class: 'cv-sec cv-supply cv-bargains' }, el('h4', { text: '🏷️ Bargain buys' }), el('div', { style: { fontSize: '12px' }, text: 'Bundles for less than the Market asks. The bigger the bundle, the better the deal. Each one once a day, new ones tomorrow.' }));
    for (const d of L) card.appendChild(el('div', { class: 'cv-order cv-deal37' + (d.got ? ' got' : ''), 'data-deal': d.id }, el('b', { text: `${d.icon} ${d.name}` }), el('span', { class: 'cv-tag', style: { marginLeft: '6px' }, text: `${d.off}% off` }),
      el('div', { style: { margin: '4px 0' }, text: Object.entries(d.goods).map(([k, n]) => `${R(k).icon} ${fmtN(n)} ${R(k).name}`).join(' · ') }),
      el('div', { class: 'ft' }, el('button', { class: 'btn small green', disabled: d.got || !canPay({ money: d.cost }), text: d.got ? '✅ Bought' : `Buy · 🪙 ${fmtN(d.cost)}`, onclick: () => hubAct('dealbuy', { deal: d.id }, () => { ding([523, 659, 784]); toast(`🏷️ You got ${amtList(d.goods)}.`); }) }), el('span', { text: `The Market asks 🪙 ${fmtN(d.worth)}` }))));
    return card;
  }
  function hubMuseum(body) {
    const M = hub.museum, all = Object.values(ST.SETS).reduce((n, g) => n + g.finds.length, 0), n = Object.keys(M.finds).length, full = n >= all;
    body.appendChild(el('div', { class: 'cv-sec cv-museum' }, el('h4', { text: `🏛️ The Discovery Museum · ${n} of ${all}` }), el('div', { class: 'cv-bar big' }, el('i', { style: { width: n / all * 100 + '%' } })),
      el('div', { style: { fontSize: '12px', marginTop: '6px' }, text: full ? 'Complete! Everyone has the Museum Flag and the Museum Night sky. Use them from your colony’s Overview.' : 'The whole galaxy shares this museum. Finds come from expeditions: make a risky choice that works. A full set gives everyone a bonus for good, and all six unlock a flag and a sky for everyone.' })));
    const grid = el('div', { class: 'cv-msets' });
    for (const [k, g] of Object.entries(ST.SETS)) {
      const got = g.finds.filter(f => M.finds[f.id]).length, done = got === g.finds.length;
      grid.appendChild(el('div', { class: 'cv-mset' + (done ? ' done' : ''), 'data-set': k }, el('h4', { text: `${g.icon} ${g.name} · ${got} of ${g.finds.length}` }), el('div', { class: 'pk', text: `${done ? '✅ ' : 'Full set: '}${g.desc}` }),
        g.finds.map(f => { const x = M.finds[f.id]; return el('div', { class: 'cv-find' + (x ? '' : ' no') }, el('div', { class: 'ic', text: x ? f.icon : '❔' }), el('div', {}, el('b', { text: x ? f.name : 'Not found yet' }), el('small', { text: x ? `${f.desc} Found by ${x.by.join(', ')}.` : `Look for ${/^[AEIOU]/.test(ST.SIGNALS[k].name) ? 'an' : 'a'} ${ST.SIGNALS[k].name} ${ST.SIGNALS[k].icon}` }))); })));
    }
    body.appendChild(grid);
  }
  // ---------- welcome back (stage 9) ----------
  function openRecap() {
    const r = me && me.recap; if (!r || !lit(9) || tut.ch || document.querySelector('.cv-tutmenu')) return;
    const b = el('div', { class: 'body cv-recap' }), sec = (t, lines) => { lines = lines.filter(Boolean); if (lines.length) b.append(el('h4', { text: t }), ...lines.map(x => el('div', { class: 'ln', text: x }))); };
    const part = f => Object.fromEntries(Object.entries(r.change).filter(([, v]) => f(v)).map(([k, v]) => [k, Math.abs(v)])), up = amtList(part(v => v > 0)), down = amtList(part(v => v < 0));
    const bye = async to => { closeTutMenu(); me.recap = null; const q = await api('civ.recapok', {}, { quiet: true }); if (q.ok) setMe(q.body.me); if (to) to(); };
    sec('Your stockpile', [up && `▲ ${up}`, down && `▼ ${down}${r.raids.some(x => !x.won && !x.helped) ? '  (meals, trades and raids)' : '  (meals and trades)'}`]);
    if (r.starved) sec('Hunger', [`💀 ${r.starved} colonist${r.starved === 1 ? '' : 's'} starved while you were away, after more than ${LT().hungerGrace || 2} hours without Food. Space Carrot seeds are free.`]);
    sec('Raids', [...r.raids.map(x => `${x.won ? '🛡️' : '💥'} The ${x.name} ${x.won ? 'were beaten at' : 'broke through at'} ${x.planet}.`), r.coming && `🚨 Raiders are on their way to you right now!`]);
    sec('Finished', [...r.done.map(x => `${x.icon} ${x.text}`), ...r.trips.map(x => `${ST.SIGNALS[x.kind].icon} ${ST.SIGNALS[x.kind].name}: ${tripText(x)}`)]);
    sec('Ready for you', [Object.keys(r.wait).length && `📦 To collect: ${amtList(r.wait)}`, r.crops.ripe && `🌾 ${r.crops.ripe} ripe crop${r.crops.ripe === 1 ? '' : 's'}`, r.crops.wilted && `🥀 ${r.crops.wilted} wilted crop${r.crops.wilted === 1 ? '' : 's'}, still good for half`, r.choose && `🛰️ ${r.choose === 1 ? 'An expedition is' : r.choose + ' expeditions are'} waiting for your choice`, me.dailyReady && '🎁 Your daily supply crate']);
    if (!b.children.length) b.appendChild(el('div', { class: 'ln', text: 'All quiet. Your colony is just as you left it.' }));
    b.appendChild(el('div', { class: 'ft' }, r.coming ? el('button', { class: 'btn small green', text: '🛡️ Defend', onclick: () => bye(() => openColony((me.invasions.find(i => i.ownerKey === S.me.name.toLowerCase()) || {}).planet)) }) : null,
      el('button', { class: 'btn small ' + (r.coming ? 'silver' : 'green'), text: MINI() ? '🛡️ Defense' : '🏡 To my colony', onclick: () => bye(() => openColony()) }), el('button', { class: 'btn small silver', text: '🌟 To the Hub', onclick: () => bye(() => openHub('today')) })));
    document.body.appendChild(el('div', { class: 'win cv-tutmenu cv-back-card', role: 'dialog' }, el('div', { class: 'titlebar' }, el('span', { class: 'orb' }), el('span', { class: 'grow', text: `👋 Welcome back! You were away ${fmtDur(r.to - r.from)}` }), el('button', { class: 'xbtn', text: '✕', onclick: () => bye() })), b));
  }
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
    if ((hubTab === 'museum' && !lit(10)) || (hubTab === 'month' && !hub.season) || (hubTab === 'elite' && !me.elite) || (hubTab === 'market' && !(lit(16) && me.market)) || (hubTab === 'exchange' && !(lit(17) && hub.exchange))) hubTab = 'today';
    const T = [['today', '📦 Today'], ...(hub.season ? [['month', '🎖️ Month']] : []), ...(me.elite ? [['elite', `💥 Elite${me.elite.list.length ? ` (${me.elite.list.length})` : ''}`]] : []), ...(lit(16) && me.market ? [['market', '🪙 Market']] : []), ...(lit(17) && hub.exchange ? [['exchange', `🎩 Exchange${hub.exchange.war && !hub.exchange.war.side ? ' •' : ''}`]] : []), ['trade', '🤝 Trade'], ['shop', '🛍️ Shop'], ...(lit(10) ? [['museum', '🏛️ Museum']] : []), ['galaxy', '🏆 Galaxy']];
    for (const [k, label] of T) {
      const badge = k === 'today' && (me.dailyReady || me.questsReady) ? ' •' : k === 'month' && me.seasonReady > 0 ? ' •' : k === 'trade' && hub.trades.some(t => t.forMe) ? ' •' : '';
      const why = !badge ? '' : k === 'today' ? [me.dailyReady && 'your daily crate is ready', me.questsReady && 'a goal is ready to collect'].filter(Boolean).join(', ') : k === 'month' ? 'a Month reward is ready' : 'a trade offer is waiting for you'; // ChrisChat stage 36
      tabs.appendChild(el('button', { class: 'tab' + (hubTab === k ? ' on' : ''), text: label + badge, title: why ? `• means ${why}.` : undefined, onclick: () => { hubTab = k; drawHub(); } }));
    }
    const body = el('div', { class: 'body' });
    ({ today: hubToday, month: hubMonth, elite: hubElite, market: hubMarket, exchange: hubExchange, trade: hubTrade, shop: hubShop, museum: hubMuseum, galaxy: hubGalaxy })[hubTab](body);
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
    const first = firstCard(); if (first) body.appendChild(first);
    const crew = crewCard(); if (crew) body.appendChild(crew);
    const waiting = (me.exps || []).some(x => x.mine && x.here), trips = expCard(); if (trips && waiting) body.appendChild(trips); // a choice to make comes first
    const nest = nestCard(); if (nest) body.appendChild(nest);
    if (lit(14)) { const a = arkCard(); if (a) body.appendChild(a); const m = monumentCard(); if (m) body.appendChild(m); }
    body.appendChild(eventCard());
    const orders = ordersCard(); if (orders) body.appendChild(orders);
    const bargains = dealsCard(); if (bargains) body.appendChild(bargains);
    if (trips && !waiting) body.appendChild(trips);
    body.appendChild(projectCard());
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
  // ---------- stage 38: the first-day path and the crew goal ----------
  function firstCard() {
    const F = hub.first; if (!F) return null;
    const next = F.steps.find(s => !s.done), n = F.steps.filter(s => s.done).length;
    const card = el('div', { class: 'cv-sec cv-first' }, el('h4', { text: `🌱 Your first day · ${n} / ${F.steps.length}` }));
    for (const s of F.steps) card.appendChild(el('div', { class: 'cv-row' + (s.done ? ' dim' : s === next ? ' hl' : '') }, el('div', { class: 'ic', text: s.done ? '✅' : s.icon }), el('div', { class: 'grow' }, el('b', { text: s.name })),
      el('div', { class: 'acts' }, s === next && (s.go === 'map' || !MINI()) ? el('button', { class: 'btn tiny green cv-firstgo', text: 'Show me', onclick: () => (s.go === 'map' ? openMap() : startTutorial(s.go)) }) : null)));
    card.appendChild(F.ready ? el('button', { class: 'btn green cv-firstdone', text: `🎁 Collect 🫧 ${F.bubbles} and ${amtList(F.loot)}`, onclick: () => hubAct('first', {}, b => { ding([523, 659, 784, 1047]); toast(`🎁 Well done, Captain! ${amtList(b.got)}  🫧 ${b.bubbles}`, { ms: 5000 }); }) })
      : el('div', { class: 'cv-why', style: { fontSize: '12px' }, text: `Finish all five for 🫧 ${F.bubbles} and ${amtList(F.loot)}.` }));
    return card;
  }
  function crewCard() {
    const C = hub.crew; if (!C) return null;
    return el('div', { class: 'cv-sec cv-event cv-crew' },
      el('div', { class: 'h' }, el('span', { class: 'big', text: C.icon }), el('div', { class: 'grow' }, el('h4', { text: `Crew goal: ${C.name}` }), el('div', { style: { fontSize: '12px' }, text: C.done ? `Done! The next one starts in ${fmtDur(C.end - now())}.` : `${C.how} Everybody’s count together, ${fmtDur(C.end - now())} left.` }))),
      el('div', { class: 'cv-vs', style: { margin: '6px 0 2px' } }, el('div', { class: 'cv-bar big' }, el('i', { style: { width: Math.min(100, C.have / C.need * 100) + '%' } })), el('span', { text: `${C.have} / ${C.need} ${C.what}` })),
      el('div', { style: { fontSize: '11px', color: '#3d6584' }, text: `${C.by.length ? `Helping: ${C.by.join(', ')}. ` : 'Nobody yet: be the first. '}Everybody who helps gets 🫧 ${C.bubbles} and ${amtList(C.loot)}.` }));
  }
  // ---------- month: ranks and weekly goals (stage 11) ----------
  function hubMonth(body) {
    const M = hub.season, next = M.ranks.find(k => !k.got), cos = id => ST.COSMETICS[id];
    const day = t => new Date(t).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    const sec = el('div', { class: 'cv-sec cv-month' }, el('h4', { text: `🎖️ ${M.name}` }),
      el('div', { class: 'cv-ranks' }, M.ranks.map(k => el('div', { class: k.got ? 'got' : k === next && k.open ? 'next' : '' }, el('span', { text: k.got || k.open ? k.icon : '🔒' }), el('b', { text: k.name }), k.got ? `✓ ${day(k.got)}` : k === next && k.open ? 'Your next rank' : k.open ? 'Later' : `Week ${k.week}`))));
    if (next && next.open) sec.appendChild(el('div', { class: 'cv-row' }, el('div', { class: 'ic', text: next.icon }), el('div', { class: 'grow' }, el('b', { text: `How to become a ${next.name}` }), next.needs.map(n => el('div', { text: `${n.text}${n.need > 1 ? ` (${n.have} / ${n.need})` : ''}` })), el('div', { class: 'cv-why', text: `You get: ${[next.gives, next.item && cos(next.item) && `${cos(next.item).icon} ${cos(next.item).name}`].filter(Boolean).join(', ')}` }))));
    sec.appendChild(el('div', { class: 'cv-why', style: { fontSize: '12px' }, text: 'Ranks are yours forever. Goals stay open until you claim them, also in later weeks, so there is no rush.' }));
    body.appendChild(sec);
    for (const w of M.weeks) {
      const s = el('div', { class: 'cv-sec cv-month' }, el('h4', { text: `${w.open ? '📅' : '🔒'} Week ${w.n}: ${w.name}` }));
      if (!w.open) { s.appendChild(el('div', { class: 'cv-row dim' }, el('div', { class: 'grow', text: `${w.desc} ${w.soon ? 'Coming with the next update.' : `Opens ${day(w.opens)}.`}` }))); body.appendChild(s); continue; }
      if (w.patrol && w.goals.every(g => g.got)) { s.appendChild(el('div', { class: 'cv-row dim cv-patroldone' }, el('div', { class: 'ic', text: '✅' }), el('div', { class: 'grow', text: 'All three goals claimed.' }))); body.appendChild(s); continue; }
      s.appendChild(el('p', { style: { fontSize: '12px', margin: '0 0 6px' }, text: w.desc }));
      for (const g of w.goals) {
        const full = g.have >= g.need, it = g.item && cos(g.item);
        s.appendChild(el('div', { class: 'cv-row' + (g.got ? ' dim' : full ? ' hl' : '') }, el('div', { class: 'ic', text: g.got ? '✅' : g.icon }),
          el('div', { class: 'grow' }, el('b', { text: g.name }), el('span', { class: 'cv-lvl ' + g.level, text: g.level }), el('div', { text: g.text }),
            el('div', { class: 'cv-bar' }, el('i', { style: { width: g.have / g.need * 100 + '%' } })), el('div', { class: 'cv-why', text: `${g.have} / ${g.need} · Reward: 🫧 ${g.bubbles}${it ? ` and ${it.icon} ${it.name}` : ''}` })),
          el('div', { class: 'acts' }, g.got ? el('span', { style: { fontSize: '11px' }, text: 'Claimed' }) : el('button', { class: 'btn tiny green', disabled: !full, text: full ? '🎁 Claim' : 'Not yet', onclick: () => hubAct('goal', { goal: g.id }, b => { ding([660, 880, 1100]); toast(`🎁 🫧 ${b.bubbles} Bubbles${b.item && cos(b.item) ? ` and the ${cos(b.item).icon} ${cos(b.item).name}. Put it on in your colony’s Overview tab!` : ''}`, { ms: 6000 }); }) }))));
      }
      if (w.goals.some(g => g.level === 'heroic')) s.appendChild(el('div', { class: 'cv-hint', text: `🔥 A tough win: your chance to hold was ${M.toughOdds}% or lower when the alarm went, you did something about it, and you won. A standing order made for those aliens counts too. One a day. Yours so far: ${M.tough}.${lit(12) ? ' Elite raids don’t count as tough wins.' : ''}` }));
      body.appendChild(s);
    }
  }
  // ---------- elite raids (stage 12): pick a chance, put the defense together, see the real odds, then decide ----------
  let plot = null; // what is being put together: { offer, planet, ships: Set, sup: Set, level }
  function hubElite(body) {
    const V = me.elite, E = ST.ELITE, T = ST.TWISTS, hours = `${E.hours} hours`;
    const sec = el('div', { class: 'cv-sec cv-elite' }, el('h4', { text: '💥 Elite raids' }),
      el('p', { style: { fontSize: '12px', margin: '0 0 6px' }, text: E.scout ? `Hard raids that only come when you start them. Each has a twist, and a scout tells you how it looks: easy, even or tough. Which battle plan fits is up to you: the aliens and the twist are your clues, and the report after the fight shows what every plan would have given. A lost one costs you the chance, the supplies you paid for, at most ${Math.round(E.hurt * 100)}% health per ship, and your next chance comes ${E.loss} hours later. Nothing is stolen, nobody dies, and no ship or building is lost.`
        : `Hard raids that only come when you start them. Each has a twist, and you see your real chance before you say yes. A lost one costs you the chance, the supplies you paid for and at most ${Math.round(E.hurt * 100)}% health per ship. Nothing is stolen, nobody dies, and no ship or building is lost.` }));
    const next = el('div', { class: 'cv-why', style: { fontSize: '12px', margin: '0 0 6px' } }), upd = () => { next.textContent = V.next ? `You have ${V.list.length} of ${E.max} chances. The next one comes in ${V.next > now() ? fmtDur(V.next - now()) : 'a moment'}. They wait for you, so use them one by one or all in one evening.` : `Your ${E.max} chances are waiting. There is room for a new one when you use one (one every ${hours}).`; }; upd(); live.push(upd);
    sec.appendChild(next);
    if (V.run) {
      const r = V.run, f = ST.FACTIONS[r.faction], cd = el('b'), tick = () => { cd.textContent = r.hitAt > now() ? fmtDur(r.hitAt - now()) : 'any second now…'; if (r.hitAt <= now() - 1500 && !tick.asked && current === 'hub') { tick.asked = true; openHub(); } }; tick(); live.push(tick);
      sec.appendChild(el('div', { class: 'cv-inv cv-erun' }, el('div', { class: 'art' }, alienSVG(r.faction, 52)), el('div', { class: 'grow' }, el('div', { class: 'h' }, `${f.name}${r.level === 2 ? ', level II' : ''}: contact in `, cd),
        el('div', { style: { fontSize: '12px' }, text: `${T[r.twist].icon} ${T[r.twist].name} at ${planetName(r.planet)}. Plan: ${ST.ELITE_PLANS[r.plan].name}. ${r.ships} ship${r.ships === 1 ? '' : 's'}. ${r.win != null ? `${r.win}% to hold.` : `The scout said: ${r.rating || 'even'}.`}` }),
        el('div', { class: 'cv-why', style: { fontSize: '11px' }, text: 'It is all set. You can do something else, or even leave: the report will wait for you.' }))));
    } else if (V.raid) sec.appendChild(el('div', { class: 'cv-warn', text: '🚨 Normal raiders are on their way to you. Deal with them first, then you can start an elite raid.' }));
    if (plot && !V.list.some(o => o.id === plot.offer)) plot = null;
    for (const o of V.list) {
      const f = ST.FACTIONS[o.faction], open = plot && plot.offer === o.id;
      sec.appendChild(el('div', { class: 'cv-row' + (open ? ' on' : '') }, el('div', { class: 'ic' }, alienSVG(o.faction, 34)), el('div', { class: 'grow' }, el('b', { text: `${f.name} · ${T[o.twist].icon} ${T[o.twist].name}` }), el('div', { text: T[o.twist].desc }), f.counterHint ? el('div', { class: 'cv-why', text: f.counterHint }) : null),
        el('div', { class: 'acts' }, el('button', { class: 'btn tiny' + (open ? '' : ' green'), disabled: !!V.run || V.raid, text: open ? 'Close' : 'Plan it', onclick: async () => {
          if (open) { plot = null; return drawHub(); }
          if (!mapPlanets.size) await loadPlanets();
          plot = { offer: o.id, planet: me.home, level: 1, ships: new Set(eliteShips().slice(0, E.ships).map(s => s.id)), sup: new Set() }; drawHub();
        } }))));
      if (open && !V.run && !V.raid) { const box = el('div', { class: 'cv-eplan' }); sec.appendChild(box); plotBox(box); }
    }
    body.appendChild(sec);
    const old = (me.reports || []).filter(x => x.elite).slice(0, 3);
    if (old.length) body.appendChild(el('div', { class: 'cv-sec' }, el('h4', { text: '📜 Your last elite raids' }), old.map(reportCard)));
  }
  const eliteShips = () => me.ships.filter(s => ST.SHIPS[s.cls].combat && !s.mission && s.hp > 0 && me.colonies.includes(s.at));
  async function plotBox(box) { // asks the server for the odds after every change; only the newest answer counts
    const P = plot, E = ST.ELITE, ask = P.ask = {}, free = eliteShips(), ask4 = () => ({ offer: P.offer, planet: P.planet, level: P.level, ships: [...P.ships], sup: [...P.sup] });
    for (const id of P.ships) if (!free.some(s => s.id === id)) P.ships.delete(id);
    if (!P.ships.size) P.sup.delete('plating');
    const r = await api('civ.elitelook', ask4());
    if (plot !== P || P.ask !== ask || !box.isConnected) return;
    if (!r.ok) { box.replaceChildren(el('div', { class: 'cv-warn', text: 'That didn’t work. Close this and try again.' })); return; }
    const L = r.body.look, keep = box.querySelector('.cv-pick'), sy = keep ? keep.scrollTop : 0, again = f => () => { f(); plotBox(box); }, best = L.plans ? Math.max(...Object.values(L.plans).map(p => p.win)) : null;
    const O = me.elite.list.find(o => o.id === P.offer) || {}, SC = { easy: 'Looks easy', even: 'Looks even', tough: 'Looks tough' };
    const pick = el('div', { class: 'cv-pick' }, free.length ? [...free].sort((a, b) => (L.power[b.id] || 0) - (L.power[a.id] || 0)).map(s => el('label', {}, el('input', { type: 'checkbox', value: s.id, checked: P.ships.has(s.id), disabled: !P.ships.has(s.id) && P.ships.size >= E.ships, onchange: again(() => { if (P.ships.has(s.id)) P.ships.delete(s.id); else P.ships.add(s.id); }) }), shipSVG(s.cls, s.paint, 30), `${s.name} · fights at ${L.power[s.id] || 0} here · ❤ ${s.hp}/${s.stats.maxHp}`)) : el('span', { text: 'No fighting ship is free (Defender, Interceptor or Star Cruiser).' }));
    const cost = {}; for (const k of P.sup) for (const [x, n] of Object.entries(L.cost[k])) cost[x] = (cost[x] || 0) + n;
    box.replaceChildren(...[
      el('div', {}, 'Where: ', el('select', { onchange: e => { P.planet = e.target.value; plotBox(box); } }, me.colonies.map(id => el('option', { value: id, selected: id === P.planet, text: planetName(id) }))),
        me.elite.two ? el('span', {}, '  Level: ', el('select', { class: 'cv-elevel', onchange: e => { P.level = +e.target.value; plotBox(box); } }, [1, 2].map(n => el('option', { value: n, selected: n === P.level, text: n === 1 ? 'I' : `II (${Math.round((E.two - 1) * 100)}% stronger, double Bubbles)` })))) : null,
        el('div', { class: 'cv-why', text: `Their strength: ${L.strength}${L.waves > 1 ? ', in two fights you both have to win' : ''}. It follows your biggest colony, wherever you fight them.` })),
      el('h5', {}, `🚀 Ships (${P.ships.size} of ${E.ships} at most) `, free.length > 1 ? el('button', { class: 'btn tiny', text: `Strongest ${Math.min(free.length, E.ships)}`, onclick: again(() => { P.ships = new Set([...free].sort((a, b) => (L.power[b.id] || 0) - (L.power[a.id] || 0)).slice(0, E.ships).map(s => s.id)); }) }) : null), pick,
      el('h5', { text: '📦 Supplies' }),
      ...Object.entries(ST.SUPPLIES).map(([k, u]) => el('label', { style: { display: 'block' } }, el('input', { type: 'checkbox', class: 'cv-esup', value: k, checked: P.sup.has(k), disabled: k === 'plating' && !P.ships.size, onchange: again(() => { if (P.sup.has(k)) P.sup.delete(k); else P.sup.add(k); }) }), ` ${u.icon} ${u.name} · ${amtList(L.cost[k])}: ${u.desc}`)),
      L.rating ? el('div', { class: 'cv-scout ' + L.rating }, el('b', { text: `🔭 Scout report: ${SC[L.rating]}` }),
        el('div', { style: { fontSize: '12px' }, text: `${ST.FACTIONS[O.faction] ? `${ST.FACTIONS[O.faction].name}: ${ST.FACTIONS[O.faction].counterHint || ''} ` : ''}${ST.TWISTS[O.twist] ? `${ST.TWISTS[O.twist].icon} ${ST.TWISTS[O.twist].name}: ${ST.TWISTS[O.twist].desc}` : ''}` }),
        el('div', { class: 'cv-why', style: { fontSize: '11px' }, text: 'How it looks with the right plan, these ships, supplies and colony. Which plan is the right one, the scout doesn’t say.' })) : null,
      el('h5', { text: '📜 Battle plan: choose one to start' }),
      ...Object.entries(ST.ELITE_PLANS).map(([k, p]) => { const x = L.plans && L.plans[k]; return el('button', { class: 'cv-prep cv-ego', disabled: !canPay(cost), onclick: async () => {
        const go = await api('civ.elitestart', { ...ask4(), plan: k }); if (!go.ok) return openHub();
        plot = null; setMe(go.body.me); ding([440, 660, 880]); toast(`💥 They are coming! Contact in ${E.mins} minutes.`, { ms: 5000 }); drawHub();
      } }, x ? [el('b', {}, `${p.icon} ${p.name}  `, el('i', { class: x.win >= 70 ? 'good' : x.win < 35 ? 'bad' : '', text: `${x.win}% to hold` })), `${p.desc} Colony ${x.base}, ships ${x.ships}.`] : [el('b', { text: `${p.icon} ${p.name}` }), ` ${p.desc}`]); }),
      canPay(cost) ? (L.rating ? L.rating === 'tough' : best < 35) ? el('div', { class: 'cv-warn', text: `This looks ${L.rating ? 'tough' : 'lost'}. Try other ships, another colony or supplies, or keep this chance for later. It won’t go away.${L.rating && E.loss ? ` A lost one pushes your next chance back ${E.loss} hours.` : ''}` }) : null : el('div', { class: 'cv-warn', text: 'You can’t pay for these supplies.' })].filter(Boolean));
    const p2 = box.querySelector('.cv-pick'); if (p2) p2.scrollTop = sy;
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
  function projectCard() { // the galaxy builds one thing at a time, together
    const P = hub.project, j = P && P.now;
    if (!P) return el('span');
    const card = el('div', { class: 'cv-sec cv-event cv-proj' });
    if (!j) { card.append(el('h4', { text: '🪐 Galaxy projects: all finished!' })); }
    else card.append(
      el('div', { class: 'h' }, el('span', { class: 'big', text: j.icon }), el('div', { class: 'grow' }, el('h4', { text: j.name }), el('div', { style: { fontSize: '12px' }, text: `Galaxy project · stage ${j.stage} of ${j.stages}. When it’s done: ${j.desc}` }))),
      el('div', { class: 'cv-vs', style: { margin: '6px 0 2px' } }, el('span', { text: '🏗️' }), el('div', { class: 'cv-bar big' }, el('i', { style: { width: Math.min(100, j.given / j.goal * 100) + '%' } })), el('span', { text: `${fmtN(j.given)} / ${fmtN(j.goal)}` })),
      el('div', { style: { fontSize: '11px', color: '#3d6584', margin: '2px 0 6px' }, text: `${j.helpers} helper${j.helpers === 1 ? '' : 's'} this stage · your share: ${fmtN(j.mine)} · everyone who helps gets 🫧 15 per stage` }),
      P.leftToday == null ? '' : el('div', { class: P.leftToday >= 1 ? 'cv-daily' : 'cv-warn cv-daily', style: P.leftToday >= 1 ? { fontSize: '12px', margin: '0 0 6px' } : {}, text: P.leftToday >= 1
        ? `📅 You can give ${Math.floor(P.leftToday)} more points today (${LT().projectDayPoints} a day).`
        : `📅 You’ve given all ${LT().projectDayPoints} points for today. Thank you! Come back tomorrow for more.` }),
      P.leftToday != null && P.leftToday < 1 ? '' : driveForm({ label: '🏗️ Give to the project', act: 'pledge', bub: true, weight: LT().projectWeight, done: b => { setBubbles(b); ding([523, 784, 1047]);
        const gave = [amtList(b.gave || {}), b.gaveBubbles ? `🫧 ${b.gaveBubbles}` : ''].filter(Boolean).join(' ');
        toast(`🏗️ Thank you! +${fmtN(b.points)} points.` + (b.trimmed ? ` That’s all that fit in today’s limit, so only ${gave} was used. You kept the rest.` : ''), { ms: b.trimmed ? 7000 : undefined }); } }));
    if (P.done.length) card.append(el('div', { style: { fontSize: '12px' }, text: 'Finished: ' + P.done.map(x => `${x.icon} ${x.name}`).join(', ') }));
    return card;
  }
  function driveForm(o = null) {
    const keys = Object.keys(ST.EV_POINTS).filter(k => (me.res[k] || 0) >= 1);
    const inputs = {}, pts = k => ST.EV_POINTS[k] * ((o && o.weight && o.weight[k]) ?? 1); // food and energy count less in a project
    const box = el('div', { class: 'cv-give' });
    for (const k of keys) {
      const inp = el('input', { type: 'number', inputmode: 'numeric', min: 0, max: Math.floor(me.res[k]), placeholder: '0' });
      inputs[k] = inp;
      box.appendChild(el('label', { title: `${R(k).name}: ${pts(k)} point${pts(k) === 1 ? '' : 's'} each` }, `${R(k).icon} `, inp, el('small', { text: `×${pts(k)}` })));
    }
    const bubIn = o && o.bub && bubbles() > 0 ? el('input', { type: 'number', inputmode: 'numeric', min: 0, max: bubbles(), placeholder: '0' }) : null;
    if (bubIn) box.appendChild(el('label', { title: `Bubbles: ${LT().bubblePoints} points each` }, '🫧 ', bubIn, el('small', { text: `×${LT().bubblePoints}` })));
    return el('div', {}, box, el('button', { class: 'btn small green', text: o ? o.label : '🏮 Give to the Lantern', onclick: () => {
      const give = {};
      for (const [k, inp] of Object.entries(inputs)) { const v = Math.floor(Number(inp.value) || 0); if (v > 0) give[k] = v; }
      const bub = bubIn ? Math.floor(Number(bubIn.value) || 0) : 0;
      if (!Object.keys(give).length && !bub) return toast('Type how much you want to give.');
      if (o) return hubAct(o.act, { give, bubbles: bub }, o.done);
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
  // ---------- the Galaxy Market (stage 16): Money buys a lot of a resource at a time ----------
  const sellAmt = {}; // what is typed in the Market's sell boxes; it survives a redraw
  function sellBox(it) { // stage 25: any amount, at one set rate
    const have = Math.floor(me.res[it.res] || 0), most = Math.min(have, it.sellMax); if (sellAmt[it.res] === undefined) sellAmt[it.res] = String(it.amt);
    const inp = el('input', { type: 'number', inputmode: 'numeric', min: 1, step: 1, class: 'cv-selln', value: sellAmt[it.res], 'aria-label': `How much ${R(it.res).name} to sell` }), btn = el('button', { class: 'btn tiny sell' }), note = el('small', { class: 'cv-sellnote' });
    const num = () => (/^\d+$/.test(inp.value) ? Number(inp.value) : 0);
    const show = () => { const n = num(), pay = Math.floor(n * it.rate + 1e-6); btn.textContent = `Sell · ${amtList({ money: pay })}`; btn.disabled = !pay || n > most;
      note.textContent = !n ? 'Type an amount' : n > have ? `You have ${fmtN(have)}` : n > it.sellMax ? `Takes ${fmtN(it.sellMax)} now` : !pay ? 'Too little to pay for' : `Takes up to ${fmtN(it.sellMax)}`; };
    inp.addEventListener('input', () => { sellAmt[it.res] = inp.value; show(); }); inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && !btn.disabled) btn.click(); });
    btn.addEventListener('click', () => { const n = num(); hubAct('market', { res: it.res, sell: true, n }, b => { ding([520]); toast(`🪙 Sold ${amtList({ [it.res]: n })} for ${amtList({ money: b.money })}.`); }); });
    const max = el('button', { class: 'btn tiny cv-sellset', disabled: !most, text: 'Max', onclick: () => { inp.value = sellAmt[it.res] = String(most); show(); } });
    show(); return el('span', { class: 'cv-sellbox' }, el('span', { class: 'r' }, inp, max), btn, note);
  }
  const buyAmt = {}; // and in its buy boxes
  function buyBox(it, when) { // stage 29: buy any amount, at the lot's price split into pieces (rounded up)
    if (buyAmt[it.res] === undefined) buyAmt[it.res] = String(it.amt);
    const cost = n => Math.max(1, Math.ceil(n * it.buyRate - 1e-6)), money = Math.floor(me.res.money || 0);
    let most = Math.min(it.buyMax, Math.floor((money + 1e-6) / it.buyRate)); while (most > 0 && cost(most) > money) most--;
    const inp = el('input', { type: 'number', inputmode: 'numeric', min: 1, step: 1, class: 'cv-buyn', value: buyAmt[it.res], 'aria-label': `How much ${R(it.res).name} to buy` }), btn = el('button', { class: 'btn tiny buy' }), note = el('small', { class: 'cv-buynote' });
    const num = () => (/^\d+$/.test(inp.value) ? Number(inp.value) : 0);
    const show = () => { const n = num(), c = n ? cost(n) : 0; btn.textContent = `Buy · ${amtList({ money: c })}`; btn.disabled = !n || n > it.buyMax || c > money;
      note.textContent = !it.buyMax ? `None left · ${when(it.buyNext)}` : !n ? 'Type an amount' : n > it.buyMax ? `Sells ${fmtN(it.buyMax)} now` : c > money ? `You have ${amtList({ money })}` : `Sells up to ${fmtN(it.buyMax)}`; };
    inp.addEventListener('input', () => { buyAmt[it.res] = inp.value; show(); }); inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && !btn.disabled) btn.click(); });
    btn.addEventListener('click', () => { const n = num(); hubAct('market', { res: it.res, n }, b => { ding([660, 880]); toast(`🪙 Bought ${amtList({ [it.res]: n })} for ${amtList({ money: b.money })}.`); }); });
    const max = el('button', { class: 'btn tiny cv-buyset', disabled: !most, text: 'Max', title: 'As much as the Market sells you and you can pay for', onclick: () => { inp.value = buyAmt[it.res] = String(most); show(); } });
    show(); return el('span', { class: 'cv-sellbox cv-buybox' }, el('span', { class: 'r' }, inp, max), btn, note);
  }
  function hubMarket(body) {
    const M = me.market; if (!M) return;
    const sec = el('div', { class: 'cv-sec cv-market' }, el('h4', { text: '🪙 Galaxy Market' }),
      el('p', { style: { fontSize: '12px', margin: '2px 0 6px' }, text: `${lit(29) ? `Buy any amount with Money, or sell any amount at ${Math.round(M.sellShare * 100)}% of its price. Twice as much costs or pays twice as much, but a buy is rounded up to whole Money.` : lit(25) ? `Buy a lot with Money, or sell any amount at ${Math.round(M.sellShare * 100)}% of its price: twice as much pays twice as much.` : `Buy a lot with Money, or sell one back for ${Math.round(M.sellShare * 100)}% of its price.`} A few lots come in every day for each resource, and the ones you don't use pile up for ${M.days} days, so there's no need to come daily. ${lit(20) ? `Buying a lot lifts its price for everybody, selling one lowers it. Prices drift back about ${Math.round(ST.EXCH.mk.goodsHome * 100)}% a day and stay between ${Math.round((1 - ST.EXCH.mk.goods[0]) * 100)}% under and ${Math.round((ST.EXCH.mk.goods[1] - 1) * 100)}% over the usual.` : 'Prices never change.'} Bought Food may go over your food limit. ${['crystal', 'titanium'].filter(r => !M.items.some(i => i.res === r)).map(r => R(r).name).join(' and ') || 'Nothing'} can't be traded here, so raids stay as hard as they are.` }));
    const tb = el('div', { class: 'cv-mkt' });
    tb.appendChild(el('div', { class: 'h' }, el('span', { text: 'Lot' }), el('span', { text: 'Buy' }), el('span', { text: 'Sell' })));
    const when = t => t ? `next in ${fmtDur(t - now())}` : 'full';
    for (const it of M.items) {
      const lot = amtList({ [it.res]: it.amt });
      tb.appendChild(el('div', { class: 'cv-mrow', 'data-res': it.res },
        el('span', { class: 'lot', title: `${R(it.res).name}: ${fmtN(it.perDay)} lots a day` }, `${lot} ${R(it.res).name}`, it.usual ? el('small', { class: 'cv-goods', style: { color: it.price > it.usual ? '#b3301a' : it.price < it.usual ? '#2f7d14' : '#51657a' }, text: it.price === it.usual ? ' usual price' : ` ${pctTxt(100 * (it.price / it.usual - 1))}` }) : null),
        it.noBuy ? el('span', { class: 'nobuy', style: { fontSize: '12px', color: '#51657a' }, text: 'Can’t be bought' }) : it.buyRate ? buyBox(it, when) : el('span', {}, el('button', { class: 'btn tiny buy', disabled: !it.buyLeft || !canPay({ money: it.price }), text: `Buy · ${amtList({ money: it.price })}`,
          onclick: () => hubAct('market', { res: it.res }, () => { ding([660, 880]); toast(`🪙 Bought ${lot}.`); }) }),
          el('small', { text: ` ${it.buyLeft} left · ${when(it.buyNext)}` })),
        it.rate ? sellBox(it) : el('span', {}, el('button', { class: 'btn tiny sell', disabled: !it.sellLeft || !canPay({ [it.res]: it.amt }), text: `Sell · ${amtList({ money: it.sell })}`,
          onclick: () => hubAct('market', { res: it.res, sell: true }, () => { ding([520]); toast(`🪙 Sold ${lot} for ${amtList({ money: it.sell })}.`); }) }),
          el('small', { text: ` ${it.sellLeft} left` }))));
    }
    sec.appendChild(tb);
    if (ST.S24) { const [a, t] = ST.S24.forge; sec.appendChild(el('div', { class: 'cv-row cv-forge', style: { marginTop: '6px' } }, el('div', { class: 'ic', text: '👾' }), el('div', { class: 'grow' }, el('b', { text: 'Alien Forge' }), el('div', { text: `Melts Alien Tech into Titanium, which the Market doesn’t sell: ${amtList({ alientech: a })} gives ${amtList({ titanium: t })}.` })),
      el('div', { class: 'acts' }, el('button', { class: 'btn tiny', disabled: !canPay({ alientech: a }), text: '🔥 Melt', onclick: () => hubAct('forge', { n: 1 }, () => { ding([330, 660]); toast(`🔷 ${t} Titanium from the forge.`); }) })))); }
    body.appendChild(sec);
  }
  // ---------- the Galaxy Exchange (stage 17): businesses, tickers, shares, rumours, the paper, price wars ----------
  function spark(h, up) { // a small price line
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), lo = Math.min(...h), hi = Math.max(...h), w = 70, hh = 20;
    svg.setAttribute('viewBox', `0 0 ${w} ${hh}`); svg.setAttribute('class', 'cv-spark');
    const pts = h.map((v, i) => `${(i / Math.max(1, h.length - 1) * w).toFixed(1)},${(hh - 2 - (hi > lo ? (v - lo) / (hi - lo) : 0.5) * (hh - 4)).toFixed(1)}`).join(' ');
    const pl = document.createElementNS(ns, 'polyline'); pl.setAttribute('points', pts); pl.setAttribute('fill', 'none'); pl.setAttribute('stroke', up ? '#2f7d14' : '#b3301a'); pl.setAttribute('stroke-width', '2');
    svg.appendChild(pl); return svg;
  }
  const pctTxt = x => (x > 0 ? '+' : '') + x.toFixed(1) + '%';
  function hubExchange(body) {
    const X = hub.exchange, K = ST.EXCH; if (!X || !K) return;
    const stakeStep = pts => pts[1][1] / pts[1][0] * 1000; // stage 31: the part each 1,000 Money of shares gets, at the start
    const top = el('div', { class: 'cv-sec cv-exch' }, el('h4', { text: '🎩 Galaxy Exchange' }),
      el('p', { style: { fontSize: '12px', margin: '2px 0 6px' }, text: X.mk ? `A living market: ${X.mk.traders} traders with their own ideas buy and sell on every planet, and so do you. Every trade moves the price, yours too. A market day takes ${K.mk.hours} hours (next in ${fmtDur(X.mk.next - now())}). Buy one business or a whole planet, sell at ${Math.round(K.sell * 100)}% of the price. ${ST.CO ? 'Shares of trading-planet businesses' : 'Business shares'} pay ${K.dividend * 100}% of their worth every ${K.dividendDays} days. Prices can fall hard.` : `Every business gets its own ticker; a planet with 2 or more gets a planet ticker that follows them all. Prices move once a day (next in ${fmtDur(X.next - now())}). Buy shares with Money, sell them back at ${Math.round(K.sell * 100)}% (${Math.round(K.sellBoom * 100)}% in a Booming colony). Shares pay ${K.dividend * 100}% of their worth every ${K.dividendDays} days. Nothing here touches fleets or defenses.` }));
    if (X.mk) { const L = X.mk.life, pr = L.profit; top.appendChild(el('div', { class: 'cv-life', text: `Your shares: 🪙 ${fmtN(X.mk.worth)} · profit so far: ${pr < 0 ? '−' : '+'}🪙 ${fmtN(Math.abs(pr))}` })); if (L.put) top.appendChild(el('small', { text: `Put in 🪙 ${fmtN(L.put)} · sold for 🪙 ${fmtN(L.got)} · dividends and cuts 🪙 ${fmtN(L.pay)}` })); }
    body.appendChild(top);
    if (X.war) { // ---- the price war
      const w = X.war, box = el('div', { class: 'cv-sec cv-war' }, el('h4', { text: `⚔️ Price war: ${w.an} vs ${w.bn} · ${w.left} contest${w.left === 1 ? '' : 's'} left` }),
        el('p', { style: { fontSize: '12px', margin: '2px 0' }, text: `One contest a day. The winner's businesses go up ${Math.round(K.warWin * 100)}%, the loser's down ${Math.round(K.warLose * 100)}%. Nobody can sell shares in either colony until it ends. Backing a side adds a tenth of your shares there to its chest (${fmtN(K.warChest)} each, at most half more). Today ${w.an} has ${w.odds}% odds.${w.won.length ? ` So far: ${w.won.map(id => id === w.a ? w.an : w.bn).join(', ')}.` : ''}` }));
      const row = el('div', { class: 'row', style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } });
      for (const [id, n] of [[w.a, w.an], [w.b, w.bn]]) row.appendChild(el('button', { class: 'btn tiny' + (w.side === id ? ' on' : ''), disabled: w.side === id, text: `${w.side === id ? '✅ Backing' : 'Back'} ${n} (+${fmtN(w.mine[id])})`, onclick: () => hubAct('exside', { side: id }, () => toast(`⚔️ You back ${n}.`)) }));
      row.appendChild(el('button', { class: 'btn tiny', disabled: !w.side, text: 'Stay neutral', onclick: () => hubAct('exside', { side: '' }) }));
      if (w.side && !w.rallied) row.appendChild(el('button', { class: 'btn tiny cv-rallybtn', text: `🚀 Rally the crowd (up to +${Math.round(K.rally * 100)}%)`, onclick: () => rallyGame() }));
      if (w.side && w.rallied) row.appendChild(el('small', { text: ' You rallied the crowd today.' }));
      box.appendChild(row); body.appendChild(box);
    }
    // ---- tickers
    if (X.mk) liveBoard(body, X, K);
    const tb = el('div', { class: 'cv-sec cv-tickers' }, el('h4', { text: '🔭 Tickers' }));
    if (X.mk) tb.replaceChildren(); else if (!X.biz.length) tb.appendChild(el('p', { style: { fontSize: '12px' }, text: 'Nobody has opened a business yet. Be the first!' }));
    for (const b of X.mk ? [] : X.biz) {
      const kind = K.kinds[b.kind], q = el('input', { type: 'number', inputmode: 'numeric', min: '1', value: '10', class: 'cv-qty', 'aria-label': 'How many shares' });
      const tags = [b.mood === 'boom' ? '🚀 BOOM' : b.mood === 'bust' ? '🚨 PANIC' : '', b.broke ? '💥 BUST' : '', b.tier ? K.tierNames[b.tier] : '', b.mine ? 'yours' : ''].filter(Boolean);
      const r = el('div', { class: 'cv-tick' + (b.broke ? ' broke' : ''), 'data-biz': b.id },
        el('div', { class: 'nm' }, el('b', { text: `${kind.icon} ${b.name}` }), el('span', { class: 'tk', text: b.tick }), el('small', { text: ` ${kind.name} on ${b.where} · ${b.owner}` }), ...tags.map(t => el('span', { class: 'cv-tag', text: t }))),
        el('div', { class: 'px' }, el('b', { text: b.price.toFixed(1) }), el('span', { class: b.ch >= 0 ? 'up' : 'down', text: ` ${pctTxt(b.ch)}` }), el('small', { text: ` · 7d ${pctTxt(b.wk)}` }), spark(b.hist, b.wk >= 0)),
        el('div', { class: 'own' }, el('small', { text: `You hold ${fmtN(b.held)}${b.held ? ` (🪙 ${fmtN(b.held * b.price)})` : ''}${b.mine ? ` · pays you 🪙 ${fmtN(b.take)} a day` : ''}${b.lock ? ` · no selling until day ${b.lock}` : ''}` })));
      if (b.broke) r.appendChild(el('div', { class: 'act' }, b.broke.by ? el('small', { text: `${b.broke.by} sent help: it lands on day ${b.broke.lands}.` }) : el('button', { class: 'btn tiny', disabled: !canPay(K.rescue), text: `🚀 Rescue it · ${amtList(K.rescue)}`, title: `Help lands in ${K.rescueDays} days at ${K.rescuePrice}. Your dividends double for ${K.rescueBonus} days; you can't sell its shares for ${K.rescueLock} days. Nobody comes: it pulls through by itself on day ${b.broke.self} at ${K.selfPrice}.`, onclick: () => hubAct('exrescue', { biz: b.id }, () => { ding([523, 784]); toast(`🚀 Help is on the way to ${b.name}.`); }) })));
      else r.appendChild(el('div', { class: 'act' }, q,
        el('button', { class: 'btn tiny buy', text: 'Buy', onclick: () => hubAct('extrade', { biz: b.id, n: +q.value || 1 }, () => { ding([660, 880]); toast(`🎩 Bought ${+q.value || 1} ${b.tick}.`); }) }),
        el('button', { class: 'btn tiny sell', disabled: !b.held, text: 'Sell', onclick: () => hubAct('extrade', { biz: b.id, n: +q.value || 1, sell: true }, () => { ding([520]); toast(`🎩 Sold ${+q.value || 1} ${b.tick}.`); }) })));
      tb.appendChild(r);
    }
    for (const c of X.mk ? [] : X.cols.filter(c => c.tick)) {
      const q = el('input', { type: 'number', inputmode: 'numeric', min: '1', value: '10', class: 'cv-qty', 'aria-label': 'How many shares' });
      tb.appendChild(el('div', { class: 'cv-tick col', 'data-col': c.planet },
        el('div', { class: 'nm' }, el('b', { text: `🪐 ${c.name}` }), el('span', { class: 'tk', text: c.tick }), el('small', { text: ' planet ticker · no dividend' }), el('span', { class: 'cv-tag ' + c.status.toLowerCase(), text: c.status }), c.war ? el('span', { class: 'cv-tag', text: '⚔️ war' }) : null),
        el('div', { class: 'px' }, el('b', { text: c.index.toFixed(1) }), el('span', { class: c.ch >= 0 ? 'up' : 'down', text: ` ${pctTxt(c.ch)}` })),
        el('div', { class: 'own' }, el('small', { text: `You hold ${fmtN(c.held)} · all your shares here 🪙 ${fmtN(c.worth)} of ${fmtN(K.cap)}` })),
        el('div', { class: 'act' }, q, el('button', { class: 'btn tiny buy', text: 'Buy', onclick: () => hubAct('extrade', { col: c.planet, n: +q.value || 1 }) }),
          el('button', { class: 'btn tiny sell', disabled: !c.held, text: 'Sell', onclick: () => hubAct('extrade', { col: c.planet, n: +q.value || 1, sell: true }) }))));
    }
    if (!X.mk) body.appendChild(tb);
    if (K.perks) { // stage 24: which Money goes where, and the perks you have now
      const on = Object.entries(X.perks).filter(([, v]) => v > 0).map(([k, v]) => `${K.kinds[k].icon} ${Math.round(v * 100)}% ${K.perks[k].text}`);
      body.appendChild(el('div', { class: 'cv-sec cv-perks' }, el('h4', { text: '🪙 Where your Money works' }),
        el('p', { style: { fontSize: '12px', margin: '2px 0 4px' }, text: ST.CO ? coHelp(X, K) : K.stake ? `1. Your own businesses earn the most. 2. Shares in other players’ businesses come next. Every share earns a part: they pay you ${(K.yield * 100).toFixed(1)}% of their worth for every full day you hold them, plus a cut of the owner’s daily takings and a part of the business’s perk. Both grow with your stake: each 1,000 Money of shares gets ${(stakeStep(K.stake.cut) * 100).toFixed(1)}% of the takings, up to ${Math.round(K.stake.cut[K.stake.cut.length - 1][1] * 100)}% at ${fmtN(K.stake.cut[K.stake.cut.length - 1][0])}, and ${Math.round(stakeStep(K.stake.perk) * 100)}% of the perk, up to ${Math.round(K.stake.perk[K.stake.perk.length - 1][1] * 100)}%. Backer, Partner and Co-owner now only say how big a stake is. Your Money also lifts that player’s takings.${K.back ? ` Backing others pays off at home too: for each other player’s business you hold at least ${fmtN(K.back.from)} Money of shares in, your own businesses take in ${Math.round(K.back.step * 100)}% more, up to ${Math.round(K.back.max * 100)}%.${X.backN != null ? ` You back ${X.backN === 1 ? '1 business' : `${X.backN} businesses`} now, so ${X.boost ? `your businesses take in ${Math.round(X.boost * 100)}% more` : 'there is no bonus yet'}.` : ''}` : ''} 3. Trading planets are the safe, slow choice. You can hold only a little of your own businesses.` : `1. Your own businesses earn the most. 2. Shares in other players’ businesses come next: they pay you ${(K.yield * 100).toFixed(1)}% of their worth for every full day you hold them, and Partners and Co-owners get a cut and a part of the perk. Your Money also lifts that player’s takings. 3. Trading planets are the safe, slow choice. You can hold only a little of your own businesses.` }),
        ST.LATE ? el('p', { class: 'cv-mats', style: { fontSize: '12px', margin: '0 0 4px' }, text: `3. Every business also makes a material each day: Shipwrights make Alloy, Lab Supply businesses make Cores, Cantinas make Luxuries and Trading Posts make Contracts. The owner keeps all of it. Each shareholder gets a part on top, which grows with the stake, ${ST.CO ? 'on top of their Money' : 'and a quarter of their Money cut is paid in that material instead'}. Building levels above 5, Wonders and ship levels above 5 need a mix of materials, so back the kinds of business you don’t run.` }) : null,
        el('p', { style: { fontSize: '12px', margin: 0, fontWeight: 700 }, text: on.length ? `Your perks: ${on.join(' · ')}` : K.stake ? 'No perks yet: open a business, or buy shares in another player’s business.' : 'No perks yet: open a business, or become a Partner in one.' })));
    }
    // ---- start a business
    if (K.one && !X.room.length && X.mineN < K.max && (X.noRoom || []).length) body.appendChild(el('div', { class: 'cv-sec cv-bizstart' }, el('h4', { text: '🏗️ Start a business' }),
      el('p', { style: { fontSize: '12px', margin: '2px 0 4px' }, text: `You can run one business in each colony, and open it only in a ${K.one.tier} colony or better (habitability ${K.one.hab} or more). Right now none of your colonies has room:` }),
      ...X.noRoom.map(r => el('p', { class: 'cv-noroom', style: { fontSize: '12px', margin: '0 0 2px' }, text: `${r.name}: ${r.why}` }))));
    if (X.room.length && X.mineN < K.max) {
      const pick = el('select', { 'aria-label': 'Colony' }, X.room.map(r => el('option', { value: r.id, text: r.name }))), kind = el('select', { 'aria-label': 'Kind' }, Object.entries(K.kinds).map(([k, v]) => el('option', { value: k, text: `${v.icon} ${v.name}` })));
      const name = el('input', { type: 'text', maxlength: '24', placeholder: 'Its name', 'aria-label': 'Business name', class: 'cv-bizname' }), cost = X.startCost || K.cost, AI = X.ai || [];
      const tgt = AI.length ? el('select', { 'aria-label': 'Business to take over', class: 'cv-takeover' }, AI.map(a => el('option', { value: a.id, text: `🦈 ${a.name} (${a.tick}) on ${a.where} · ${a.price.toFixed(1)}` }))) : null;
      const info = el('p', { class: 'cv-kindinfo', style: { fontSize: '12px', margin: '6px 0 0' } }), tell = () => { // stage 24: what this kind is good for, here
        if (!K.perks) return; const k = kind.value, P = K.perks[k], site = (X.sites[pick.value] || {})[k] || 1;
        info.textContent = `${K.kinds[k].icon} ${K.kinds[k].name}: ${K.sites[k]} On this colony it would take in ${Math.round(site * 100)}%. Its perk: ${P.text.startsWith('Money') ? '+' : ''}${Math.round(P.step * 100)}% ${P.text} per level, for you. ${K.stake ? `Other players who hold its shares get a part of the perk that grows with their stake, up to ${Math.round(K.stake.perk[K.stake.perk.length - 1][1] * 100)}%.` : `Partners get ${Math.round(K.perkPart[2] * 100)}% of the perk and Co-owners ${Math.round(K.perkPart[3] * 100)}%.`} Levels 4 and 5 need other players’ Money in its shares.`; };
      pick.onchange = kind.onchange = tell; tell();
      const deal = AI.length ? `Hostile takeover: your new business takes over one of the ${AI.length} AI business${AI.length === 1 ? '' : 'es'} left. It closes, and everybody holding its shares is paid out. ` : X.full ? `Every AI business has been taken over, so a new one costs ${K.deals.foundX}×. Or buy a player's business: make an offer, or start a bidding war (open a planet card below). ` : '';
      body.appendChild(el('div', { class: 'cv-sec cv-bizstart' }, el('h4', { text: '🏗️ Start a business' }),
        deal ? el('p', { class: 'cv-dealnote', style: { fontSize: '12px', margin: '2px 0 4px' }, text: deal }) : null,
        el('p', { style: { fontSize: '12px', margin: '2px 0 6px' }, text: `Costs ${amtList(cost)}. ${ST.CO ? `It has ${ST.CO.shares} shares, which start at 🪙 ${fmtN(ST.CO.price)} each` : `It starts at ${K.start} a share`} and pays you 🪙 ${fmtN(K.take)} a day at that price (more when it's up, less when it's down, nothing while bust), also while you're away. ${K.one ? `One business of yours in each colony, opened only in a ${K.one.tier} colony or better, ${K.max} in all (you run ${X.mineN}). If the colony drops below ${K.one.tier} later, the business keeps running on ${Math.round(K.one.low * 100)}% of its takings.` : `Up to ${K.perColony} a colony, ${K.max} in all (you run ${X.mineN}).`} ${X.mk ? `Traders move in and set its price. Other players' shares in it add up to ${Math.round(K.mk.backMax * 100)}% to your takings, and Money takes it up to level ${K.mk.levels}.` : `Its price moves up to ${Math.round(K.move * 100)}% a day.`} A raid your colony wins adds ${K.raidWin * 100}%, one it loses takes ${K.raidLoss * 100}%. At ${K.broke} it goes bust.` }),
        el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' } }, pick, kind, name, tgt,
          el('button', { class: 'btn small', disabled: !canPay(cost), text: `${tgt ? 'Take over' : 'Open it'} · ${amtList(cost)}`, onclick: () => hubAct('bizstart', { planet: pick.value, kind: kind.value, name: name.value, ...(tgt ? { target: tgt.value } : {}) }, () => { ding([523, 659, 784]); toast(`🎩 ${name.value} is on the Exchange!`); }) })), K.perks ? info : null));
    }
    if (X.mk) dealsBox(body, X, K);
    if (X.ceo && K.ceo) ceoBox(body, X, K);
    // ---- the spaceport bar and the paper
    const tiers = K.savvyTiers, bar = el('div', { class: 'cv-sec cv-bar2' }, el('h4', { text: `🛰️ Spaceport bar · Savvy ${X.savvy}` }),
      el('p', { style: { fontSize: '12px', margin: '2px 0 6px' }, text: `${K.talks} rumours a day about ${X.mk ? 'news that is on its way: the more Savvy, the earlier you hear it' : `tomorrow's moves`}. At your Savvy about ${Math.round(X.truth * 100)}% of them are true. ${X.savvy < tiers[1] ? `At ${tiers[1]} you hear which business moves.` : X.savvy < tiers[3] ? `At ${tiers[3]} you hear how much.` : 'You hear which business and how much.'} Savvy grows by 1 each day you trade, and by ${K.round} with a round for the bar.` }),
      el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } },
        el('button', { class: 'btn tiny cv-talk', disabled: !X.talks, text: `🔮 Listen in (${X.talks} left)`, onclick: () => hubAct('extalk', {}, r => { if (r.rumour) toast(`${r.rumour.who}: “${r.rumour.text}”`); }) }),
        el('button', { class: 'btn tiny', disabled: X.round || !canPay({ money: K.roundCost }), text: X.round ? 'Round bought today' : `🥫 Buy a round · 🪙 ${fmtN(K.roundCost)}`, onclick: () => hubAct('exround', {}) }),
        el('button', { class: 'btn tiny cv-paperbtn', disabled: !X.paper && !canPay({ money: K.paper }), text: X.paper ? '📜 The Orbit Ledger (read)' : `📜 The Orbit Ledger · 🪙 ${fmtN(K.paper)}`, onclick: () => X.paper ? null : hubAct('expaper', {}) })));
    for (const r of X.rumours) bar.appendChild(el('div', { class: 'cv-rum', text: `${r.due === undefined ? '🔮' : r.right ? '✅' : '🚩'} ${r.who}: “${r.text}”` }));
    if (X.paper) {
      const P = X.paper;
      bar.appendChild(el('div', { class: 'cv-paper' }, el('b', { text: `📜 The Orbit Ledger, day ${P.day}` }), el('div', { class: 'lead', text: P.lead }),
        el('div', { text: `Up: ${P.up.map(m => `${m.tick} ${pctTxt(m.ch)}`).join(', ') || 'nothing'} · Down: ${P.down.map(m => `${m.tick} ${pctTxt(m.ch)}`).join(', ') || 'nothing'}` }), P.watch ? el('div', { text: `👀 ${P.watch}` }) : null));
    }
    body.appendChild(bar);
    // ---- news
    const feed = el('div', { class: 'cv-sec cv-feed' }, el('h4', { text: '📮 Exchange news' }));
    for (const f of X.feed) feed.appendChild(el('div', { class: 'cv-news ' + f.cls, text: `${f.at && X.mk ? (h => h < 1 ? 'Just now' : h < 48 ? `${h} h ago` : `${Math.floor(h / 24)} days ago`)(Math.floor((now() - f.at) / 3600000)) : `Day ${f.d}`}: ${f.text}` }));
    if (!X.feed.length) feed.appendChild(el('small', { text: 'Nothing yet.' }));
    if (!X.war && X.warNext) feed.appendChild(el('small', { text: `The next price war can start in ${fmtDur(X.warNext - now())}, between the two biggest planet tickers.` }));
    body.appendChild(feed);
  }
  function ceoAway(m) { // the CEO is out: where, with what, and calling them back
    const why = { yes: 'The offer was accepted.', no: 'The offer was turned down.', recalled: 'You called the offer back.', gone: 'The offer fell through.' }[m.away.done] || 'Nobody took the offer.';
    if (ST.CO && (m.away.done || m.away.ends <= now())) return el('div', { class: 'cv-deal out cv-homeward' }, el('span', { text: `💼 CEO ${m.ceo} of ${m.name} is flying home${m.away.back > now() ? ` and lands in ${fmtDur(m.away.back - now())}` : ' and is about to land'}. ${why} You can send another offer after that.` }));
    const n = el('div', { class: 'cv-deal out' }, el('span', { text: `💼 CEO ${m.ceo} of ${m.name} is ${m.away.opens > now() ? 'flying to' : 'visiting'} ${m.away.host}’s colony ${m.away.to} with ${m.away.swap ? `an offer: ${fmtN(m.away.swap.n)} shares for ${amtList({ [m.away.swap.res]: m.away.swap.amt })}` : `a pitch for 🪙 ${fmtN(m.away.money)}`}${m.away.lockH ? `, locked for ${m.away.lockH} hours` : ''}.${m.away.done === 'yes' ? ' It was accepted!' : m.away.done === 'no' ? ' It was turned down.' : m.away.done === 'recalled' ? ' You called it back.' : ''}` })), open = !m.away.done && m.away.ends > now();
    if (open && ST.CO) n.appendChild(el('button', { class: 'btn tiny recall', text: '↩ Recall the offer', title: 'Nobody can take it any more, and the CEO flies home', onclick: () => hubAct('bizrecall', { biz: m.biz }, () => toast(`💼 ${m.ceo} is flying home. The offer is off.`)) }));
    return n;
  }
  function ceoTurn(m, V, C) { // one of your businesses: the CEO's trip, or the form to send them
    if (m.away) return ceoAway(m);
    if (!V.liners.length || !V.to.length) return (el('div', { class: 'cv-deal' }, el('span', { text: `💼 CEO ${m.ceo} of ${m.name} is ready. ${!V.liners.length ? 'Build a Tourist Liner, or bring one home, to send the CEO out.' : 'No other player has a colony to visit yet.'}` })));
    const ship = el('select', { 'aria-label': 'Liner' }, V.liners.map(s => el('option', { value: s.id, text: `🛳️ ${s.name} (at ${s.at})` })));
    const to = el('select', { 'aria-label': 'Colony to visit' }, V.to.map(c => el('option', { value: c.id, text: `${c.name} (${c.owner})` })));
    const money = el('input', { type: 'number', inputmode: 'numeric', min: String(C.floor), max: String(m.max), step: '500', value: String(Math.min(m.max, Math.max(C.floor, Math.round(m.max / 2 / 500) * 500))), class: 'cv-qty', 'aria-label': 'Money to ask for' });
    const lock = el('select', { 'aria-label': 'Lock' }, [0, 12, 24, 48, 72].filter(h => h <= C.lockMaxH).map(h => el('option', { value: String(h), text: h ? `🔒 ${h} h lock` : 'No lock' })));
    const kind = ST.CO ? el('select', { class: 'cv-ceokind', 'aria-label': 'Kind of offer' }, el('option', { value: 'invest', text: 'Invest Money', disabled: !m.left }), el('option', { value: 'swap', text: m.have ? 'My own shares for…' : 'My own shares for… (you hold none)', disabled: !m.have }), el('option', { value: 'new', text: m.left ? 'Unsold shares for…' : 'Unsold shares for… (none left)', disabled: !m.left })) : null; // stage 37
    const shares = el('input', { type: 'number', inputmode: 'numeric', min: '1', max: String(m.have || 1), value: String(Math.min(5, m.have || m.left || 1)), class: 'cv-qty cv-swapn', 'aria-label': 'How many of your shares' });
    const res = el('select', { class: 'cv-swapres', 'aria-label': 'What you want for them' }, Object.keys(ST.RES).filter(k => !ST.RES[k].mat).map(k => el('option', { value: k, text: `${R(k).icon} ${R(k).name}` }))), amt = el('input', { type: 'number', inputmode: 'numeric', min: '1', value: '1000', class: 'cv-qty cv-swapamt', 'aria-label': 'How much of it' });
    const swapBox = el('span', { class: 'cv-swapform' }, shares, ' shares for ', amt, res), isSwap = () => !!kind && kind.value !== 'invest', pickKind = () => { shares.max = String((kind && kind.value === 'new' ? m.left : m.have) || 1); swapBox.style.display = isSwap() ? '' : 'none'; money.style.display = lock.style.display = isSwap() ? 'none' : ''; };
    if (kind) { kind.value = m.left ? 'invest' : 'swap'; kind.onchange = pickKind; } pickKind();
    return (el('div', { class: 'cv-deal', 'data-biz': m.biz }, el('div', { text: `💼 CEO ${m.ceo} of ${m.name} (${ST.CO ? `${m.left} shares left to sell, you hold ${m.have}` : `ask for up to 🪙 ${fmtN(m.max)}`})` }),
      el('div', { class: 'cv-ceoform' }, ship, to, kind, money, lock, swapBox,
        el('button', { class: 'btn tiny green', text: '💼 Send the CEO', onclick: () => hubAct('bizceo', { biz: m.biz, ship: ship.value, planet: to.value, ...(isSwap() ? { kind: kind.value, shares: +shares.value || 0, res: res.value, amt: +amt.value || 0 } : { money: +money.value || 0, lockH: +lock.value || 0 }) }, () => { ding([392, 523, 659]); toast(`💼 ${m.ceo} is on the way.`); }) }))));
  }
  function ceoBox(body, X, K) { // stage 34: send your business's CEO with a pitch; offers waiting for you; shares that pay double
    const V = X.ceo, C = K.ceo; if (!V.mine.length && !V.open.length && !V.held.length) return;
    const box = el('div', { class: 'cv-sec cv-ceo' }, el('h4', { text: '💼 CEOs and investment pitches' }),
      el('p', { style: { fontSize: '12px', margin: '2px 0 6px' }, text: `Each of your businesses has a CEO. Send the CEO on a Tourist Liner to another player’s colony with a pitch: ask for ${fmtN(C.floor)} Money up to ${Math.round(C.share * 100)}% of the business’s share value, and lock the Money in for up to ${C.lockMaxH} hours if you like. The offer stays open for ${C.stayH} hours. If the player accepts, their new shares pay them ${C.backerX} times as much, and lift your takings ${C.ownerX} times as much, for ${C.boostDays} days or until they sell.${ST.CO ? ' Or offer unsold shares, or some of your own, for any resource or Money: you name the price, and the payment goes to you.' : ''}` }));
    for (const m of V.mine) {
      box.appendChild(ceoTurn(m, V, C));
    }
    for (const q of V.open) box.appendChild(el('div', { class: 'cv-deal in' }, el('span', { text: `💼 CEO ${q.ceo} of ${q.name} is on your colony ${q.planet} with an investment offer. ` }),
      el('button', { class: 'btn tiny green', text: 'Go and see', onclick: () => (MINI() && q.v ? ceoPop(q.v, (t, d) => hubAct(t, d), () => {}) : openColony(q.planetId)) }))); // phones have no colony view
    for (const h of V.held) box.appendChild(el('div', { class: 'cv-deal' }, el('span', { text: `⭐ ${fmtN(h.n)} shares of ${h.name} pay you ${C.backerX} times as much for ${fmtDur(h.until - now())} more${h.lock ? `, and are locked for ${fmtDur(h.lock - now())}` : ''}.` })));
    body.appendChild(box);
  }
  function dealsBox(body, X, K) { // offers and bidding wars over players' businesses
    const I = X.offersIn || [], O = X.offersOut || [], B = X.bw || [], D = K.deals; if (!I.length && !O.length && !B.length && !X.full) return;
    const box = el('div', { class: 'cv-sec cv-deals' }, el('h4', { text: '💼 Business deals' }),
      el('p', { style: { fontSize: '12px', margin: '2px 0 6px' }, text: X.full ? `Buy a player's business: make an offer (any price; the Money is held until they answer, ${D.offerDays} days at most), or start a bidding war. A bidding war lasts ${D.bidHours} hours: the attacker wins with at least ${D.bidMul}× what the owner put in. The winner's Money goes into the business's shares; the loser gets ${Math.round(D.bidBack * 100)}% back. After a bidding war you wait ${D.bidCool} days to start another.${X.bwNext ? ` You can start one again in ${fmtDur(X.bwNext - now())}.` : ''}` : 'Offers and bidding wars open once every AI business has been taken over.' }));
    const money = (v, cls) => el('input', { type: 'number', inputmode: 'numeric', min: '1', step: '1000', value: String(v), class: 'cv-qty ' + cls, 'aria-label': 'Money' });
    for (const o of I) box.appendChild(el('div', { class: 'cv-deal in', 'data-offer': o.id }, el('span', { text: `💼 ${o.from} offers 🪙 ${fmtN(o.money)} for ${o.name} (runs out in ${fmtDur(o.ends - now())}) ` }),
      el('button', { class: 'btn tiny green yes', text: '✓ Accept', onclick: () => hubAct('bizanswer', { offer: o.id, yes: true }, () => { ding([523, 784]); toast(`💼 Sold ${o.name} to ${o.from}.`); }) }),
      el('button', { class: 'btn tiny no', text: '✕ Decline', onclick: () => hubAct('bizanswer', { offer: o.id, yes: false }) })));
    for (const o of O) box.appendChild(el('div', { class: 'cv-deal out', 'data-offer': o.id }, el('span', { text: `📨 Your offer: 🪙 ${fmtN(o.money)} to ${o.owner} for ${o.name} ` }),
      el('button', { class: 'btn tiny back', text: 'Take it back', onclick: () => hubAct('bizofferback', { offer: o.id }) })));
    for (const w of B) {
      const q = money(Math.max(1000, w.side === 'o' ? Math.ceil(w.a / D.bidMul) - w.o + 1 : D.bidMul * w.o - w.a), 'cv-bwadd'), lead = w.a >= D.bidMul * w.o;
      box.appendChild(el('div', { class: 'cv-deal war', 'data-bw': w.biz }, el('span', { text: `⚔️ ${w.by} vs ${w.owner} for ${w.name}: 🪙 ${fmtN(w.a)} vs 🪙 ${fmtN(w.o)} (${lead ? `${w.by} is winning` : `${w.owner} holds on`}) · ends in ${fmtDur(w.end - now())} ` }),
        ...(w.side ? [q, el('button', { class: 'btn tiny add', text: 'Put in more', onclick: () => hubAct('bizbid', { biz: w.biz, money: +q.value || 0 }, () => toast('⚔️ More Money is in.')) })] : [])));
    }
    body.appendChild(box);
  }
  function backBox(b, h) { // stage 37: the owner buys shares back from one player
    const q = el('input', { type: 'number', inputmode: 'numeric', min: '1', max: String(h.n), value: '1', class: 'cv-qty', 'aria-label': `How many shares to buy back from ${h.name}` }), btn = el('button', { class: 'btn tiny' });
    const n = () => Math.floor(+q.value || 0), show = () => { btn.textContent = `🪙 ${fmtN(n() * h.back)}`; btn.disabled = n() < 1 || n() > h.n || !canPay({ money: n() * h.back }); };
    q.addEventListener('input', show); btn.onclick = () => { const k = n(); hubAct('bizback', { biz: b.id, from: h.name, n: k }, () => { ding([523, 784]); toast(`🎩 You bought back ${k} ${b.tick} from ${h.name}.`); }); }; show();
    return el('span', { style: { display: 'inline-flex', gap: '4px', alignItems: 'center' } }, q, btn);
  }
  function holdersBox(b, K) { // stage 36: the owner sees who holds shares in their business
    if (!b.mine || !b.holders) return null;
    const box = el('div', { class: 'cv-holders' }, el('b', { text: '👥 Your shareholders' }));
    if (!b.holders.length) { box.appendChild(el('div', { text: 'Nobody holds shares in this business yet. When other players buy shares, you will see them here.' })); return box; }
    const tier = t => t ? K.tierNames[t] : `Under ${K.tierNames[1]}`, pct = x => `${Math.round(x * 1000) / 10}%`;
    const n = b.holders.reduce((a, h) => a + h.n, 0), w = b.holders.reduce((a, h) => a + h.worth, 0);
    box.appendChild(el('table', {},
      el('tr', {}, ...['Player', 'Shares', 'Worth today', 'Tier', 'Part of the perk', ...(b.co ? ['Buy back'] : [])].map(t => el('th', { text: t }))),
      ...b.holders.map(h => el('tr', { class: 'hold' }, el('td', { text: h.name }), el('td', { text: fmtN(h.n) }), el('td', { text: `🪙 ${fmtN(h.worth)}` }), el('td', { text: tier(h.tier) }), el('td', { text: pct(h.part) }), b.co ? el('td', { class: 'cv-bback' }, backBox(b, h)) : null)),
      el('tr', { class: 'tot' }, el('td', { text: `Total: ${b.holders.length === 1 ? '1 player' : `${b.holders.length} players`}` }), el('td', { text: fmtN(n) }), el('td', { text: `🪙 ${fmtN(w)}` }), el('td', {}), el('td', {}), b.co ? el('td', {}) : null)));
    if (b.co) box.appendChild(el('small', { text: `You can always buy shares back at ${ST.CO.back} times today’s price. The player gets the Money. ` }));
    box.appendChild(el('small', { text: `Worth is what those shares sell for at today's price of ${Math.round(b.price * 10) / 10}.` }));
    return box;
  }
  function dealRow(b, X, K) { // under a player's business when every AI business is gone: an offer, or a bidding war
    const min = (X.minBid || {})[b.id]; if (!X.full || !min || b.mine || !b.owner) return null;
    const busy = (X.bw || []).some(w => w.biz === b.id), off = el('input', { type: 'number', inputmode: 'numeric', min: '1', step: '1000', value: String(min), class: 'cv-qty cv-offer', 'aria-label': 'Offer' }), bid = el('input', { type: 'number', inputmode: 'numeric', min: String(min), step: '1000', value: String(min), class: 'cv-qty cv-bid', 'aria-label': 'Bidding war stake' });
    return el('div', { class: 'act deal' }, off, el('button', { class: 'btn tiny offer', text: '💼 Make an offer', onclick: () => hubAct('bizoffer', { biz: b.id, money: +off.value || 0 }, () => toast(`💼 Offer sent to ${b.owner}.`)) }),
      bid, el('button', { class: 'btn tiny bidwar', disabled: busy || !!X.bwNext, title: `At least 🪙 ${fmtN(min)} to start.`, text: busy ? '⚔️ Bidding war on' : '⚔️ Bidding war', onclick: () => hubAct('bizbid', { biz: b.id, money: +bid.value || 0 }, () => { ding([392, 523]); toast(`⚔️ Bidding war for ${b.name} started.`); }) }));
  }
  const coHelp = (X, K) => { const C = ST.CO, M = C.moves, d = n => `${n} day${n === 1 ? '' : 's'}`; // stage 37
    return `Every player’s business has ${C.shares} shares. Owning the business always pays you, also without shares. On top, every share pays its holder 🪙 ${fmtN(C.pool / C.shares)} a day at level 1, the owner too, once held a full day. Each level adds ${Math.round(C.lvl * 100)}% to that and lifts the share price ${Math.round(C.lvlWorth * 100)}%. When other players buy, the price rises slowly: up to ${M[0][0]} shares in a day over ${d(M[0][1])}, up to ${M[1][0]} over ${d(M[1][1])}, more over ${d(M[2][1])}. An owner’s own trades don’t move it. The owner can always buy shares back at ${C.back} times the price. Shares in other players’ businesses also give you part of their perk, up to ${Math.round(K.stake.perk[K.stake.perk.length - 1][1] * 100)}%, and lift the owner’s takings.${K.back ? ` For each other player’s business you hold at least ${fmtN(K.back.from)} Money of shares in, your own businesses take in ${Math.round(K.back.step * 100)}% more, up to ${Math.round(K.back.max * 100)}%.` : ''}`; };
  let ceoOpen = null; // the business whose “Send the CEO” form is open
  let exOpen = null; // the planet whose card is open ('-': none)
  function bigLine(h) { // a planet's last week, with its highest and lowest point
    const ns = 'http://www.w3.org/2000/svg', mk = (t, a, x) => { const n = document.createElementNS(ns, t); for (const k in a) n.setAttribute(k, a[k]); if (x) n.textContent = x; return n; };
    const lo = Math.min(...h), hi = Math.max(...h), W = 600, HH = 96, y = v => hi > lo ? 84 - (v - lo) / (hi - lo) * 70 : 48, svg = mk('svg', { viewBox: `0 0 ${W} ${HH}`, class: 'big', preserveAspectRatio: 'none' });
    svg.append(mk('line', { x1: 0, x2: W, y1: y(hi), y2: y(hi), stroke: '#d7e3ef' }), mk('line', { x1: 0, x2: W, y1: y(lo), y2: y(lo), stroke: '#d7e3ef' }),
      mk('polyline', { points: h.map((v, i) => `${(i / Math.max(1, h.length - 1) * (W - 4) + 2).toFixed(1)},${y(v).toFixed(1)}`).join(' '), fill: 'none', stroke: '#1f5f9e', 'stroke-width': 2.5, 'vector-effect': 'non-scaling-stroke' }));
    return svg;
  }
  // ---------- the living market (stage 20): one card per planet, its businesses inside ----------
  function liveBoard(body, X, K) {
    const M = X.mk, MOOD = { rally: '🚀 Rally', panic: '🚨 Panic', cooling: 'Cooling off', steady: 'Steady' }, WILD = ['calm', 'lively', 'wild'], kinds = { ...K.kinds, ...K.portKinds };
    const sec = el('div', { class: 'cv-sec cv-tickers' }, el('h4', { text: '🔭 Planets and tickers' })), step = Math.round(24 / K.mk.hours), chg = (h, n) => h.length > 1 ? 100 * (h[h.length - 1] / h[Math.max(0, h.length - 1 - n)] - 1) : 0, cls = v => v >= 0 ? 'up' : 'down';
    if (!exOpen || (exOpen !== '-' && !M.cities[exOpen])) exOpen = X.cols[0] && X.cols[0].planet;
    const trade = (what, sid, o) => { // buy and sell, for a business or a planet
      const q = el('input', { type: 'number', inputmode: 'numeric', min: '1', value: o.co ? '1' : '10', class: 'cv-qty', 'aria-label': 'How many shares' }), n = () => Math.max(1, Math.floor(+q.value || 1));
      const act = el('div', { class: 'act' }, q, el('button', { class: 'btn tiny buy', text: 'Buy', onclick: () => { const m0 = me.res.money, k = n(); hubAct('extrade', { ...what, n: k }, () => { ding([660, 880]); toast(`🎩 Bought ${k} ${o.tick} for 🪙 ${fmtN(Math.round(m0 - me.res.money))}.`); }); } }),
        el('button', { class: 'btn tiny buy buymax', text: 'Buy max', title: 'Buy as many as your Money and your cap allow', onclick: () => { const m0 = me.res.money; hubAct('extrade', { ...what, max: true }, () => { ding([660, 880]); toast(`🎩 Bought all the ${o.tick} you could for 🪙 ${fmtN(Math.round(m0 - me.res.money))}.`); }); } }));
      if (o.held) {
        act.append(el('button', { class: 'btn tiny sell', text: 'Sell', onclick: () => { const m0 = me.res.money, k = Math.min(n(), o.held); hubAct('extrade', { ...what, n: k, sell: true }, () => { ding([520]); toast(`🎩 Sold ${k} ${o.tick} for 🪙 ${fmtN(Math.round(me.res.money - m0))}.`); }); } }),
          el('button', { class: 'btn tiny sellall', text: 'Sell max', title: `Sell all ${fmtN(o.held)} (less any you promised to hold)`, onclick: () => { const m0 = me.res.money; hubAct('extrade', { ...what, max: true, sell: true }, () => { ding([520]); toast(`🎩 Sold your ${o.tick} for 🪙 ${fmtN(Math.round(me.res.money - m0))}.`); }); } }));
      }
      return act;
    };
    // stage 37: a player's business: how the 100 shares are spread, what they pay you, and where the price is going
    const coLine = (b, z, X) => { const v = b.co.move, S = ['Small', 'Medium', 'Big'];
      return [`${fmtN(b.co.left)} of ${ST.CO.shares} shares left`, `each pays 🪙 ${fmtN(b.co.day)} a day`, b.held ? `you hold ${fmtN(b.held)} (worth 🪙 ${fmtN(Math.round(b.held * b.price))}), which pay 🪙 ${fmtN(Math.round(b.held * b.co.day))} a day` : null,
        b.mine ? `owning it pays 🪙 ${fmtN(b.take)} a day${z.bonus ? ` (backers add ${z.bonus}%)` : ''}${X.boost ? ` (your Backer’s bonus adds ${Math.round(X.boost * 100)}%)` : ''}` : null, b.mine && b.held ? `🪙 ${fmtN(Math.round(b.take + b.held * b.co.day))} a day in all` : null,
        !b.mine && b.held && b.part ? `${Math.round(b.part * 100)}% of its perk${lateMat(b) ? ` and about ${R(lateMat(b)).icon} ${fmtN(Math.round(10 * lateMade(b) * ST.LATE.part * b.part) / 10)} ${R(lateMat(b)).name} a day` : ''}` : null,
        v && v.hours ? `${S[v.size]} ${v.pct < 0 ? 'selling' : 'buying'} by other players: price ${v.pct < 0 ? 'falls' : 'rises'} about ${Math.abs(v.pct)}% over ${v.hours < 48 ? `${v.hours} h` : `${Math.round(v.hours / 24)} days`}` : null, b.lock ? `no selling until day ${b.lock}` : null].filter(Boolean).join(' · '); };
    const bizRow = b => {
      const z = M.biz[b.id], kind = kinds[b.kind] || kinds.post, db = chg(z.h, step), wb = chg(z.h, 42), cheap = 100 * (b.price / z.usual - 1), tags = [b.broke ? '💥 BUST' : '', b.tier ? K.tierNames[b.tier] : '', z.lvl > 1 ? `level ${z.lvl}` : '', b.low ? `below ${K.one.tier}` : ''].filter(Boolean);
      const r = el('div', { class: 'cv-tick live' + (b.broke ? ' broke' : '') + (b.owner ? ' player' : '') + (b.mine ? ' mine' : ''), 'data-biz': b.id },
        el('div', { class: 'nm' }, el('b', { text: `${kind.icon} ${b.name}` }), el('span', { class: 'tk', text: b.tick }), el('small', { text: b.owner ? ` ${kind.name} on ${b.where}` : ` ${kind.name}` }), b.owner ? el('span', { class: 'cv-owner', text: b.mine ? '👑 Yours' : `⭐ ${b.owner}` }) : null, ...tags.map(t => el('span', { class: 'cv-tag', text: t }))),
        el('div', { class: 'px' }, el('b', { text: b.co ? `🪙 ${fmtN(Math.round(b.price))}` : b.price.toFixed(1) }), el('span', { class: cls(db), text: ` ${pctTxt(db)}` }), el('small', { text: ` · week ${pctTxt(wb)}` }), spark(z.h, wb >= 0)),
        el('div', { class: 'own' }, el('small', { text: b.co ? coLine(b, z, X) : `Usual price ${z.usual.toFixed(1)}${Math.abs(cheap) >= 5 ? ` (now ${Math.abs(cheap).toFixed(0)}% ${cheap < 0 ? 'under' : 'over'})` : ''}${b.held ? ` · you hold ${fmtN(b.held)} (🪙 ${fmtN(Math.round(b.held * b.price))})` : ''}${b.mine ? ` · pays you 🪙 ${fmtN(b.take)} a day${z.bonus ? ` (backers add ${z.bonus}%)` : ''}${X.boost ? ` (your Backer’s bonus adds ${Math.round(X.boost * 100)}%)` : ''}` : b.owner && b.cut ? ` · your cut 🪙 ${fmtN(Math.round(b.take * b.cut * (lateMat(b) ? 1 - ST.LATE.swap : 1)))} a day (${(Math.round(b.cut * 1000) / 10)}% of its takings${lateMat(b) ? `, a quarter of it paid in ${R(lateMat(b)).name}` : ''})${lateMat(b) ? `, about ${R(lateMat(b)).icon} ${fmtN(Math.round(10 * lateMade(b) * ST.LATE.part * b.part) / 10)} ${R(lateMat(b)).name} a day` : ''} and ${Math.round(b.part * 100)}% of its perk` : b.owner && !K.stake && b.tier >= 2 ? ` · your cut 🪙 ${fmtN(Math.round(b.take * K.mk.cut[b.tier]))} a day` : ''}${K.perks && b.owner && !b.mine && b.held ? ` · dividend 🪙 ${fmtN(Math.round(K.yield * b.held * b.price))} a day` : ''}${b.lock ? ` · no selling until day ${b.lock}` : ''}` })));
      if (b.broke) r.appendChild(el('div', { class: 'act' }, b.broke.by ? el('small', { text: `${b.broke.by} sent help: it lands on day ${b.broke.lands}.` }) : el('button', { class: 'btn tiny rescue', disabled: !canPay(K.rescue), text: `🚀 Rescue it · ${amtList(K.rescue)}`, title: `Help lands in ${K.rescueDays} days. Your dividends double for ${K.rescueBonus} days; you can't sell its shares for ${K.rescueLock} days.`, onclick: () => hubAct('exrescue', { biz: b.id }, () => toast(`🚀 Help is on its way to ${b.name}.`)) })));
      else {
        const a = trade({ biz: b.id }, b.id, { tick: b.tick, held: b.held, price: b.price, co: b.co });
        if (b.low && b.mine) a.appendChild(el('small', { class: 'cv-low', text: `${b.where} is below ${K.one.tier}, so ${b.name} takes in ${Math.round(K.one.low * 100)}% of its usual takings. It keeps running, and gets back to full when the colony is ${K.one.tier} again.` }));
        if (z.grow && z.need) a.appendChild(el('small', { class: 'cv-need', text: `Level ${z.lvl + 1} needs backers: ${amtList({ money: z.need })} more in shares held by other players.` }));
        else if (z.grow) a.appendChild(el('button', { class: 'btn tiny green grow', disabled: !canPay(z.grow), title: b.co ? `Adds ${Math.round(K.mk.growTake * 100)}% of its level 1 takings a day, 🪙 ${fmtN(b.co.next)} a day to every share, and ${Math.round(ST.CO.lvlWorth * 100)}% to the share price.` : `Adds ${Math.round(K.mk.growTake * 100)}% of its level 1 takings a day, and lets everybody hold more shares here.`, text: `⬆ Level ${z.lvl + 1} · ${amtList(z.grow)}`, onclick: () => hubAct('bizgrow', { biz: b.id }, () => { ding([523, 659, 784]); toast(`🎩 ${b.name} is now level ${z.lvl + 1}!`); }) }));
        r.appendChild(a);
        if (X.ceo && K.ceo) { // CEO offers belong to the business they are about
          for (const q of X.ceo.open) if (q.v && q.v.pitch && q.biz === b.id) r.appendChild(el('div', { class: 'cv-deal in cv-offer' }, el('b', { text: `💼 CEO ${q.ceo} has an offer for you` }), ...offerParts(q.v, (t, d) => hubAct(t, d), () => {}, () => {})));
          const m = b.mine && X.ceo.mine.find(x => x.biz === b.id);
          if (m && m.away) r.appendChild(ceoAway(m)); else if (m) r.appendChild(el('details', { class: 'cv-ceosend', open: ceoOpen === b.id, ontoggle: e => { if (e.target.isConnected) ceoOpen = e.target.open ? b.id : ceoOpen === b.id ? null : ceoOpen; } }, el('summary', { text: `💼 Send CEO ${m.ceo} with an offer` }), ceoTurn(m, X.ceo, K.ceo)));
        }
        const hb = holdersBox(b, K); if (hb) r.appendChild(hb);
        const dr = dealRow(b, X, K); if (dr) r.appendChild(dr);
      }
      return r;
    };
    // Stage 43: what players own comes first, with a gold frame: yours, then the others by price
    const own = X.biz.filter(b => b.owner && M.biz[b.id]).sort((p, q) => (q.mine ? 1 : 0) - (p.mine ? 1 : 0) || q.price - p.price);
    if (own.length) sec.prepend(el('div', { class: 'cv-players' }, el('h4', { text: `⭐ Player businesses (${own.length})` }), el('small', { text: 'Owned by people in this chat. Buying their shares helps them grow.' }), ...own.map(bizRow)));
    for (const c of X.cols) {
      const C = M.cities[c.planet]; if (!C) continue;
      const open = exOpen === c.planet, L = X.biz.filter(b => b.planet === c.planet), d = chg(C.hist, step), w = chg(C.hist, 42), last = C.hist[C.hist.length - 1];
      const card = el('div', { class: 'cv-city' + (open ? ' open' : ''), 'data-city': c.planet }, el('div', { class: 'hd', onclick: () => { exOpen = open ? '-' : c.planet; drawHub(); } }, planetArt({ type: C.type, id: c.planet }, 30),
        el('div', { class: 'gr' }, el('b', { text: c.name }), c.tick ? el('span', { class: 'cv-tag', text: c.tick }) : null, el('span', { class: 'cv-tag ' + C.mood, text: MOOD[C.mood] }), c.war ? el('span', { class: 'cv-tag', text: '⚔️ war' }) : null,
          el('div', {}, el('small', { text: `${C.port ? `Trading planet, ${WILD[C.wild]}` : `${c.owner || 'Nobody'}'s colony`} · ${L.length} business${L.length === 1 ? '' : 'es'}${c.worth ? ` · you hold 🪙 ${fmtN(c.worth)} of ${fmtN(C.cap)}` : ''}` }))),
        el('div', {}, el('b', { text: last.toFixed(1) }), el('span', { class: cls(d), text: ` ${pctTxt(d)}` }), el('small', { text: ` today · week ${pctTxt(w)}` })), el('small', { text: open ? '▾' : '▸' })));
      if (open) {
        const box = el('div', { class: 'in' }, ...(C.hist.length > 2 ? [bigLine(C.hist), el('small', { text: `The last week: lowest ${Math.min(...C.hist)}, highest ${Math.max(...C.hist)}.` })] : [el('small', { text: 'Its chart starts after a few market days.' })]));
        if (c.tick) box.appendChild(el('div', { class: 'cv-tick live col', 'data-col': c.planet }, el('div', { class: 'nm' }, el('b', { text: 'The whole planet' }), el('span', { class: 'tk', text: c.tick }), el('small', { text: ' a bit of every business · no dividend' })), el('div', { class: 'px' }, el('b', { text: last.toFixed(1) })),
          el('div', { class: 'own' }, el('small', { text: `You hold ${fmtN(c.held)}${c.held ? ` (🪙 ${fmtN(Math.round(c.held * c.index))})` : ''} · your cap here 🪙 ${fmtN(C.cap)}` })), trade({ col: c.planet }, 'c:' + c.planet, { tick: c.tick, held: c.held, price: c.index })));
        for (const b of L) box.appendChild(b.owner ? el('div', { class: 'cv-upthere' }, el('small', { text: `⭐ ${b.name} (${b.tick}) is ${b.mine ? 'yours' : `${b.owner}’s`}: see Player businesses above.` })) : bizRow(b));
        card.appendChild(box);
      }
      sec.appendChild(card);
    }
    body.appendChild(sec);
  }
  function rallyGame() { // optional: 15 seconds of arrows. The better you hit them, the more your side's odds go up (at most ST.EXCH.rally)
    const ARW = ['←', '↑', '↓', '→'], KEYS = ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight'], LEN = 15, FALL = 2, notes = [];
    for (let t = 1.2; t < LEN - 0.5; t += 0.45 + Math.random() * 0.5) notes.push({ at: t, lane: Math.floor(Math.random() * 4), got: 0 });
    const lanes = el('div', { class: 'rg-lanes' }), score = el('div', { class: 'rg-score', text: `Hits 0 / ${notes.length}` }), pads = el('div', { class: 'rg-pads' });
    const box = el('div', { class: 'cv-rally' }, el('h4', { text: '🚀 Rally the crowd!' }), el('p', { text: 'Hit each arrow as it crosses the line (arrow keys, or tap the pads). Skip any time: the chests decide without you.' }), lanes, pads, score);
    const close = el('button', { class: 'btn tiny', text: 'Skip', onclick: () => end(true) }); box.appendChild(close);
    const shade = el('div', { class: 'cv-rallyshade' }, box); document.body.appendChild(shade);
    const nodes = notes.map(n => { const e = el('div', { class: 'rg-note', text: ARW[n.lane], style: { left: (n.lane * 25 + 5) + '%' } }); lanes.appendChild(e); return e; });
    let t0 = performance.now(), done = false, hits = 0, pts = 0, raf = 0;
    const hit = lane => { if (done) return; const T = (performance.now() - t0) / 1000; let best = null; for (const n of notes) if (!n.got && n.lane === lane && Math.abs(n.at - T) < 0.35 && (!best || Math.abs(n.at - T) < Math.abs(best.at - T))) best = n;
      if (!best) return; const off = Math.abs(best.at - T); best.got = off < 0.18 ? 1 : 0.5; hits++; pts += best.got; nodes[notes.indexOf(best)].classList.add('hit'); score.textContent = `Hits ${hits} / ${notes.length}`; };
    ARW.forEach((a, i) => pads.appendChild(el('button', { class: 'rg-pad', text: a, onclick: () => hit(i) })));
    const key = e => { const i = KEYS.indexOf(e.key); if (i >= 0) { e.preventDefault(); hit(i); } }; addEventListener('keydown', key);
    const step = () => { const T = (performance.now() - t0) / 1000; notes.forEach((n, i) => { const y = 100 - (n.at - T) / FALL * 100; nodes[i].style.top = Math.max(-10, Math.min(110, y)) + '%'; nodes[i].style.display = y < -10 || y > 110 || n.got ? 'none' : ''; });
      if (T > LEN) return end(false); raf = requestAnimationFrame(step); };
    function end(skip) { if (done) return; done = true; cancelAnimationFrame(raf); removeEventListener('keydown', key); shade.remove();
      if (skip) return; const sc = Math.round(pts / notes.length * 100) / 100; hubAct('exrally', { score: sc }, () => toast(`🚀 The crowd roars: +${(sc * ST.EXCH.rally * 100).toFixed(1)}% to your side's odds today.`)); }
    rallyGame.hit = hit; rallyGame.end = end; rallyGame.notes = notes; rallyGame.t0 = () => t0;
    raf = requestAnimationFrame(step);
  }
  function hubTrade(body) {
    const resKeys = Object.keys(ST.RES).filter(k => !ST.RES[k].mat);
    const rows = (label) => {
      const wrap = el('div', { class: 'cv-trow' }, el('b', { text: label }));
      const list = [];
      const add = () => {
        if (list.length >= 4) return;
        const sel = el('select', {}, resKeys.map(k => el('option', { value: k, text: `${R(k).icon} ${R(k).name}` })));
        sel.value = resKeys[list.length] || 'metal';
        const n = el('input', { type: 'number', inputmode: 'numeric', min: 1, placeholder: 'how many' });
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
    const share = el('input', { type: 'number', inputmode: 'numeric', min: K.minShare, max: K.maxShare, value: 20, style: { width: '60px' } });
    const hours = el('input', { type: 'number', inputmode: 'numeric', min: K.minHours, max: K.maxHours, value: 4, style: { width: '60px' } });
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
    body.appendChild(el('p', { style: { fontSize: '12px', margin: '0 0 8px' }, text: 'Spend Bubbles on looks for your colonies and ships. These never change how strong you are' + (!lit(6) ? ': Bubbles can’t buy resources or power.' : `. Bubbles can also raise an Emergency Shield during a raid warning${lit(7) ? ', repair ships in the Hangar, and go to the galaxy project on the Today tab' : ' and repair ships in the Hangar'}.`) + ' Get Bubbles from daily logins, chatting, raids and events.' }));
    for (const [kind, title] of [['sky', '🎨 Colony skies'], ['paint', '🖌️ Ship paints'], ['hat', '🎩 Colonist hats'], ['flag', '🚩 Colony flags']]) {
      const grid = el('div', { class: 'cv-grid' });
      for (const [id, c] of Object.entries(COS()).filter(([, c]) => c.kind === kind)) {
        const have = owned(id);
        grid.appendChild(el('div', { class: 'item' + (have ? ' owned' : '') }, el('div', { class: 'prev' }, cosPreview(id, c)), el('div', { class: 'nm', text: c.name }), el('div', { class: 'ds', text: c.desc }),
          have ? el('span', { class: 'cv-badge', style: { background: '#61c235' }, text: '✓ Yours' })
            : c.price ? el('button', { class: 'btn tiny green', disabled: bubbles() < c.price, text: `🫧 ${c.price}`, onclick: async () => {
              const b = await hubAct('shopbuy', { item: id }, b => { if (S.me.eco && typeof b.bubbles === 'number') S.me.eco.points = b.bubbles; ding([784, 988, 1319]); });
              return b;
            } }) : el('span', { class: 'cv-badge', style: { background: '#7a5cf0' }, text: /:museum$/.test(id) ? '🏛️ Museum reward' : c.from ? `🎖️ ${c.from}` : '🌟 Event reward' })));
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
      if (MINI()) { // phones: one card per resource instead of the wide table
        for (const k of keys) {
          const tot = cols.reduce((a, c) => a + (c.rates[k] || 0), 0);
          const flow = L.flows.filter(f => f.res === k && f.started).reduce((a, f) => a + (f.out ? -f.perHour : f.perHour), 0);
          const buf = cols.reduce((a, c) => a + (c.buf[k] || 0), 0), cap = cols.reduce((a, c) => a + (c.caps[k] || 0), 0);
          const full = cols.some(c => c.caps[k] && (c.buf[k] || 0) >= c.caps[k] - 0.5);
          body.appendChild(el('div', { class: 'cv-sec cv-lres', 'data-res': k },
            el('h4', {}, `${R(k).icon} ${R(k).name} `, el('span', { class: tot + flow > 0 ? 'pos' : tot + flow < 0 ? 'neg' : 'dim', text: `${n1(tot + flow)}/h` })),
            el('div', { text: `Made ${n1(tot)}/h · Contracts ${n1(flow)}/h` }),
            el('div', { class: full ? 'full' : '', text: `Stored ${fmtN(Math.floor(buf))} / ${fmtN(Math.round(cap))}${full ? ' ⚠ a colony is full: collect it' : ''}` }),
            cols.length > 1 ? cols.map(c => el('div', { class: 'col', text: `${c.name}: ${n1(c.rates[k] || 0)}/h` })) : null));
        }
        if (!keys.length) body.appendChild(el('p', { text: 'Nothing is being produced yet.' }));
      } else {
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
      }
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
    hub.leaders.forEach((l, i) => tb.appendChild(el('tr', { class: l.name === S.me.name ? 'me' : '' }, [i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1, [l.name, rankTag(l.rank)], l.dev, l.colonies, l.tech, l.trophies, l.discoveries, l.cheers].map(v => el('td', {}, v)))));
    body.appendChild(el('div', { class: 'cv-sec' }, el('h4', { text: '🏆 Galaxy leaders' }), tb));
    const news = el('div', { class: 'cv-log' });
    if (!hub.news.length) news.appendChild(el('i', { text: 'Nothing has happened yet.' }));
    for (const n of hub.news) news.appendChild(el('div', {}, `${n.text} `, el('small', { text: new Date(n.ts).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) })));
    body.appendChild(el('div', { class: 'cv-sec' }, el('h4', { text: '📰 Galaxy news' }), news));
  }

  // =====================================================================
  // Tutorial (opened from the 📖 Tutorial button) and hover tips
  // =====================================================================
  // stage 32: the late game in a colony: what levels above 5 cost each day, and its Wonder
  function lateBox(c, d, P) {
    const L = ST.LATE, W = L.wonders[P.type], box = el('div', { class: 'cv-sec cv-late' });
    box.appendChild(el('p', { style: { fontSize: '12px', margin: '2px 0 6px' }, text: c.upkeep ? `Your buildings above level ${L.from} here cost ${fmtN(c.upkeep)} Money a day in upkeep. If you can’t pay it, they work at level ${L.from} until a day it is paid.` : `In a Thriving colony or better, buildings can go up to level ${L.top}. Each level above ${L.from} needs materials from businesses and costs ${L.upkeep} Money a day in upkeep.` }));
    if (!W) return box;
    const w = c.wonder, cost = L.wonderCost, thriving = d.tier >= 2;
    const what = `It gives this colony ${W.text} and ${Math.round(L.wonderMoney * 100)}% more Money, for good.`;
    box.appendChild(el('div', { class: 'cv-row cv-wonder' }, el('div', { class: 'ic', text: W.icon }), el('div', { class: 'grow' }, el('b', { text: `Wonder: ${W.name}` }),
      el('div', { text: w && w.on ? `Finished. This colony has ${W.text} and ${Math.round(L.wonderMoney * 100)}% more Money.` : w ? `Being built. It is ready in ${fmtDur(Math.max(0, w.at - now()))}. ${what}` : `Each colony can build one Wonder, and it takes ${L.wonderHours / 24} days. ${what} It needs a mix of materials, so you will need shares in businesses that make the kinds you don’t.` })),
      w ? null : el('div', { class: 'acts' }, el('button', { class: 'btn tiny green', disabled: !thriving || !canPay(cost), title: thriving ? '' : 'Your colony must be Thriving or better.', text: `${W.icon} Build it`, onclick: () => act('wonder') }), costEl(cost))));
    return box;
  }
  // stage 32: the material a business makes, and about how much a day (from its takings)
  const lateMat = b => ST.LATE && b && ST.LATE.matOf[b.kind];
  const lateMade = b => (b.take > 0 ? Math.max(b.lvl || 1, Math.round(b.take / ST.LATE.per)) : 0);
  const RES_TIP = {
    alloy: 'A late-game material made by Shipwrights. It is used for building levels above 5, Wonders and ship levels above 5. Buy shares in a Shipwright to get some.',
    cores: 'A late-game material made by Lab Supply businesses. It is used for building levels above 5, Wonders and ship levels above 5. Buy shares in a Lab Supply to get some.',
    luxury: 'A late-game material made by Cantinas. It is used for building levels above 5 and Wonders. Buy shares in a Cantina to get some.',
    contracts: 'A late-game material made by Trading Posts. It is used for building levels above 5 and Wonders. Buy shares in a Trading Post to get some.',
    get food() { return 'Feeds your colonists. Grown on farms, and spent on seeds, Colony Pods and trades.' + (lit(8) ? ` ${lit(10) ? `Colonists eat every hour. If there is none left, they start to starve after ${LT().hungerGrace || 2} hours.` : `Colonists eat a little every hour, but never your last ${LT().mealReserve}.`} The nicer the colony, the more they eat. Harvests fill your food store up to ${me.foodCap}; each Resource Storage level makes room for ${LT().foodCapPerStorage} more. Food you already have is never taken away.` : '') + (lit(10) ? ' Feasts and supply orders use it too, and orders pay best for Food.' : ''); },
    energy: 'Made by Energy Generators. Most buildings, research and ships need some.',
    metal: 'Dug by mines. The main building material for buildings and ships.',
    minerals: 'Dug by mines. Used for buildings, upgrades and research.',
    get crystal() { return 'A rare gem from crystal deposits (needs a level 2 mine). For fancy buildings and research.' + (ST.ALIEN ? ' The top building levels, new land and turret ammo need it too.' : ''); },
    get titanium() { return 'Rare, tough metal (needs a level 2 mine). For bigger ships and later research.' + (ST.ALIEN ? ' The more advanced a ship, the more it takes, and upgrades take more each level.' : ''); },
    get quantum() { return 'Very rare. Found by exploring, deep mining, raids and events. For top research.' + (ST.ALIEN ? ' The highest building levels need it too.' : ''); },
    get alientech() { return 'The rarest thing in the galaxy. Won from aliens and the mothership, mined on Mysterious planets, and found by lucky explorers.' + (ST.ALIEN ? ' It can’t be bought at the Market.' : '') + (ST.ALIEN ? ' Buys permanent Alien upgrades on the Research page.' : ''); },
    science: 'Made by Research Labs and Moonberries, and found by exploring. Spent on Research.',
    get money() { return 'Colonists pay taxes and Trade Markets make more. Also from exploring, the daily crate, won raids and events. ' + (lit(20) ? 'Spent on research, building upgrades, ships, exploring and new colonies, the Market and the Exchange, hired guards, quick repairs and president outfits.' : 'Spent on rushing construction, quick repairs and some late buildings.') + ' Not Bubbles: ' + (lit(6) ? `those are for chat, your pet, cosmetics, the Emergency Shield${lit(7) ? ', ship repairs and galaxy projects' : ' and ship repairs'}.` : 'those stay for chat, your pet and cosmetics.'); },
  };
  const NAV_TIP = {
    galaxy: 'Your pet’s little galaxy from the chat app.', map: 'The shared Star Map: every player’s colonies, unexplored planets, flying ships and alien raids.',
    colony: 'Your colony: build, farm, mine and collect.', mine: 'Choose what each mine digs, and upgrade your mines.', research: 'The technology tree: permanent upgrades for everything you do.',
    hangar: 'Build and manage your spaceships.', hub: 'Daily crate, goals, the month, elite raids, the Market and Exchange, trading, the shop, events and the leaderboard.',
    logi: 'Total output of every colony per hour, what is stored, and what contracts send or bring in.',
    pres: 'Dress up your president: the little leader who stands in your colony. Fancy outfits cost Money.',
  };
  const FACT_TIP = {
    planet: 'How friendly the planet itself is. Lush and Ocean worlds start higher; Volcanic and Frozen ones start low.',
    housing: 'Habitat Domes give colonists room. A crowded colony is a grumpy colony.',
    food: 'Farming Stations and Water Purifiers. Well-fed colonists are happy colonists.',
    energy: 'Having more power than your buildings use. Build Energy Generators.',
    env: 'Oxygen Gardens, Water Purifiers, the Climate Stabilizer and the Environment Shield make the planet nicer.',
    tech: 'Research Labs and the Spaceport make life easier.',
    get infra() { return 'Storage, Trade Markets, parks, turrets, the Environment Shield and decorations.' + (lit(5) ? ' Mines add 1 here too, but take 1 away as Industry.' : ''); },
    pet: 'Your pet lives in one colony and cheers it up. A happy, grown pet helps more; a sick one can’t help.',
    industry: 'Mines and the Spaceport make the planet less pleasant, 1 point per level. The Clean Extraction research removes this.',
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
  const careWin = () => { const t = q('.win.float .titlebar', 'My Pet'); return t ? t.closest('.win') : null; };
  const CHAPTERS = [
    { id: 'basics', icon: '👋', name: 'Welcome aboard', desc: 'Land your colony and learn your way around.', steps: [
      { go: toCiv, t: 'Welcome, Captain! 👋', text: 'This tour shows you around Star Colonies. A glowing outline shows where to look or click. You can leave any time with ✕, and come back from the 📖 Tutorial button.' },
      { skip: () => !!me.home, go: () => current !== 'found' && openFound(), el: () => q('.cv-homes'), t: 'Pick a home world', get text() { return lit(24) ? 'Each world is good at different things. Lush grows lots of food and has more room for colonists, Ocean earns more Money, Crystal has gems, Science and 3 more building spots, and Desert is full of metal. Click the one you like.' : 'Each world is good at different things. Lush grows lots of food, Ocean is calm and gentle, Crystal has gems, and Desert is full of metal. Click the one you like.'; } },
      { skip: () => !!me.home, el: () => q('.cv-launch input'), t: 'Name your planet', text: 'Give it a name. You can rename it later.' },
      { skip: () => !!me.home, el: () => q('.cv-launch .btn.green') || q('button', 'Launch'), t: 'Blast off! 🚀', text: 'Launch your colony ship to land.', wait: () => !!me.home },
      { go: () => toColony(), el: () => q('.cv-res'), t: 'Your resources', text: 'Everything you own is up here. Hover over one (or press and hold on a phone) to see what it’s for.' },
      { el: () => q('.cv-nav'), t: 'Getting around', text: 'These buttons go to your pet galaxy, the Star Map, your colony, Research, the Hangar, Logistics, the Hub and your President.' },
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
      { stage: 4, el: () => q('.cv-plot.wilted') || q('.cv-plot.ready') || q('.cv-plot') || q('.cv-crops'), t: 'Fresh is best 🥕', text: 'Ripe crops stay fresh for 2 to 6 hours. After that they wilt and give only half. The seed list shows how long each crop lasts, so pick one that fits how often you visit. The Auto-Replanter upgrade harvests crops just before they wilt, for up to a day after your last visit.' },
    ] },
    { id: 'collect', icon: '📦', name: 'Mining & collecting', desc: 'Collect what your colony makes.', steps: [
      { go: () => toColony(), el: () => sideTab('Overview'), t: 'Overview', text: 'Click the Overview tab.', wait: () => colTab === 'overview' },
      { el: () => secOf('.cv-side .cv-sec h4', 'Ready to collect'), t: 'Piling up', text: 'Mines, generators and labs fill these up over time, until storage is full. Hover a bar to see how much it holds.' },
      { stage: 4, el: () => secOf('.cv-side .cv-sec h4', 'Ready to collect'), t: 'When storage is full 🫙', text: 'Not everything is lost: 60% of the extra goes straight to your resources, except rare ones like Crystal. That stops 24 hours after your last visit, and collecting in time gets you all of it.' },
      { el: () => q('.cv-side button', 'Collect everything'), t: 'Collect', text: 'Press Collect everything to add it all to your resources.', wait: 'click' },
      { el: () => sideTab('Mine'), t: 'Mines', text: 'On the Mine tab you choose what each mine digs. ★★★ deposits dig fastest, and rare ones need a higher-level mine.' },
    ] },
    { id: 'hab', icon: '💖', name: 'Survival', desc: 'Habitability, tiers and defense.', steps: [
      { go: () => toColony('overview'), el: () => q('.cv-hab'), t: 'Habitability', text: 'This shows how nice your colony is to live in. At Settled (40), Thriving (65) and Paradise (85) you get more building spots, more production, new buildings and new skies.' },
      { el: () => q('.cv-fac'), t: 'What makes it nicer', text: 'These add up to your habitability. Hover each one to see how to raise it.' },
      { stage: 5, el: () => [...document.querySelectorAll('.cv-fac span')].find(x => x.textContent === 'Industry') || q('.cv-fac'), t: 'Industry has a price ⛏️', text: 'Mines and the Spaceport lower habitability by 1 point per level. Colonies from before this rule have 3 days before it starts. Domes, farms and gardens make up for it, and the Clean Extraction research removes it.' },
      { stage: 6, el: () => [...document.querySelectorAll('.cv-fac span')].find(x => x.textContent === 'Your pet') || q('.cv-scene .cv-pet') || q('.cv-fac'), t: 'Your pet helps out 🐾', text: 'Your pet lives in one colony and makes it nicer. As it grows up, crops there give more too, and a happy grown-up pet spots raiders earlier. A sick pet can’t help. Got a second colony? Press “Move your pet here” on its Overview tab.' },
      { el: () => secOf('.cv-side .cv-sec h4', 'Colonists'), t: 'Colonists & power', text: 'Buildings need workers and power. If you run short, everything slows down, so build domes and generators as you grow.' },
      { stage: 8, el: () => q('.cv-meals') || secOf('.cv-side .cv-sec h4', 'Colonists'), t: 'Dinner time 🍲', get text() { return 'Colonists eat a little Food from your stockpile every hour. A well fed colony makes 15% more of everything and grows 25% faster. The nicer the colony, the more they eat. ' + (lit(10) ? `Careful: they eat the last Food too, and after ${LT().hungerGrace || 2} hours without any they start to starve.` : 'They never touch your last 50 Food, and nobody starves: without meals you only miss the bonus.') + ' Your food store has a limit too: harvests stop filling it when it’s full, and Resource Storage makes it bigger.' + (lit(10) ? ' Got Food to spare? Throw a feast: 15% more of everything for 8 hours.' : ''); } },
      { el: () => secOf('.cv-side .cv-sec h4', 'Defense'), t: 'Raiders ☠️', text: 'Growing colonies get raided, but never in your first 48 hours. After that you get a warning first. If they break through they steal supplies, kill colonists and wreck buildings, and an undefended outpost can be wiped out. Your home colony always survives. Defense Turrets, shields and fighting ships keep you alive.' },
      { stage: 2, el: () => q('.cv-preps') || secOf('.cv-side .cv-sec h4', 'Defense'), t: 'Be there for a raid 🛡️', get text() { return 'Open Star Colonies while raiders are on their way and that colony defends 30% better. You can also pick one preparation per raid: seal the stores, divert power or shelter your colonists. Each one costs you something, and its button says what.' + (lit(24) ? ' A lost raid hurts: supplies, colonists, building levels, and no building until the repairs are done. A strong raid that overruns a colony destroys it, but never your home. Away for a day or more? Then losses are halved.' : ' Away for 12 hours or more? Then losses are halved and no buildings are hit.'); } },
      { stage: 3, el: () => q('.cv-inv .cv-hint') || secOf('.cv-side .cv-sec h4', 'Defense'), t: 'Know your enemy 👾', text: 'Every kind of raider has its own strengths and weak spots, so one kind of defense won’t stop them all. When a raid is coming, its card has a tip about that kind. For example, shields work best against the Gloom Swarm, and turrets against the Shard Hive.' },
      { stage: 8, el: () => q('.cv-odds') || secOf('.cv-side .cv-sec h4', 'Defense'), t: 'Know your odds 🎲', text: 'A raid’s card shows your chance to hold, the most you can lose, and how each choice changes your chance. Turret ammo and Hull plating are extra boosts you pay for with resources. You can use each once per raid, on top of your one preparation.' },
      { stage: 6, el: () => q('.cv-preps .btn', 'Emergency Shield') || secOf('.cv-side .cv-sec h4', 'Defense'), t: 'Emergency Shield 🫧', text: 'Not ready for a raid? While raiders are on their way, 120 Bubbles turns them all back. Each colony can do this once a day. But winning a raid earns you 20 to 80 Bubbles, so fight when you can!' },
      { stage: 11, el: () => q('.cv-orders') || secOf('.cv-side .cv-sec h4', 'Defense'), t: 'Standing orders 📋', text: 'Leaving for a while? A standing order is the plan your colony follows when raiders come and you’re not there. Each one is made for certain aliens, so look at who is likely to come. It’s locked until you’re a Rookie: win one raid you prepared for.' },
    ] },
    { id: 'research', icon: '🧪', name: 'Research', desc: 'Unlock upgrades on the tech tree.', steps: [
      { go: toCiv, el: () => navBtn('Research'), t: 'Research', text: 'Click Research.', wait: () => current === 'research' },
      { el: () => q('.cv-tree'), place: 'center', t: 'The tech tree', text: 'Six branches of upgrades that last forever. Green ones are done, glowing ones are ready, and 🔒 ones need earlier research first.' },
      { stage: 5, el: () => q('.cv-or'), t: 'One or the other 🔀', text: 'At the bottom of each branch, two upgrades are joined by “or”. You can only have one of them: researching one closes the other for good. Click both to compare them before you choose.' },
      { el: () => q('.cv-tech.avail') || q('.cv-tech.busy'), t: 'Take a look', text: 'Click a glowing one to see what it does.', wait: () => !!q('.cv-tcard') },
      { el: () => q('.cv-tcard'), t: 'Start researching', get text() { return 'This shows the cost and how long it takes. Press Research if you can afford it. One research runs at a time, and Science comes from Research Labs, Moonberries and exploring.' + (lit(24) ? ' From tier 3 on, research costs Money too.' : '') + (lit(26) ? ' The top two tiers need a lot of Science, so build more Research Labs: every level also makes research faster.' : ''); } },
    ] },
    { id: 'ships', icon: '🚀', name: 'Ships & exploring', desc: 'The Hangar and the Star Map.', steps: [
      { go: toCiv, el: () => navBtn('Hangar'), t: 'The Hangar', text: 'Click Hangar.', wait: () => current === 'hangar' },
      { el: () => q('.cv-hangar > .win:last-child'), t: 'Shipyard', get text() { return 'Build ships here once your colony has a Spaceport. Explorers find new planets, Defenders fight aliens, and Colony Pods settle new worlds.' + (lit(24) ? ' Warships need Titanium: the more advanced the ship, the more it takes.' : ''); } },
      { el: () => q('.cv-hangar > .win'), t: 'Your fleet', text: 'Each ship shows its health, stats and what it’s doing. You can upgrade, repair, repaint and rename ships here. Ships at zero health after a lost battle are destroyed, so repair them between fights.' },
      { stage: 6, el: () => q('.cv-hangar .btn', 'Repair · 🫧') || q('.cv-hangar > .win'), t: 'Repair with Bubbles 🔧', text: 'Damaged ships have repair buttons for Metal, Money or Bubbles. It costs 1 Bubble for every 2 health, and the ship is as good as new right away.' },
      { el: () => navBtn('Star Map'), t: 'The Star Map', text: 'Now open the Star Map.', wait: () => current === 'map' },
      { el: () => [...document.querySelectorAll('.cv-pl')].find(x => vis(x) && /^Unexplored/.test(x.dataset.tip || x.title || '')), t: 'Unexplored planets ❓', text: 'Click a “?” planet, then send an Explorer to discover it. Everyone sees who found it first!' },
      { stage: 9, el: () => q('.cv-sig:not(.been)') || q('.cv-sig'), t: 'Signals from deep space 🛰️', text: 'New signals turn up every day, so there’s always something to explore. Click one to see what you could do there, then pick up to 3 ships. More stars means more risk and a bigger reward. The card shows your chances before anybody flies.' },
      { el: () => q('.cv-pl.mine'), t: 'Your colony on the map', text: 'When raiders are inbound, a planet glows red and friends can send ships to help. A Colony Pod lets you settle an explored, empty planet. Far planets and later colonies take hours, so send ships before you log off.' },
    ] },
    { id: 'hub', icon: '🌟', name: 'The Hub', desc: 'Daily crate, goals, trading, shop and events.', steps: [
      { go: toCiv, el: () => navBtn('Hub'), t: 'The Hub', text: 'Click Hub.', wait: () => current === 'hub' },
      { go: () => { if (hubTab !== 'today') { hubTab = 'today'; drawHub(); } }, el: () => q('.cv-crate'), t: 'Daily crate 📦', text: 'Open a free supply crate every day. Keep your streak going for bigger crates.' },
      { el: () => q('.cv-event:not(.cv-proj):not(.cv-nest):not(.cv-exp)') || secOf('.cv-hub .cv-sec h4', 'Galaxy events'), t: 'Galaxy events 🌟', text: 'Every few hours something happens. Some events give everyone a bonus, and some ask the whole galaxy to team up.' },
      { stage: 8, el: () => q('.cv-nest') || q('.cv-event:not(.cv-proj):not(.cv-nest):not(.cv-exp)') || secOf('.cv-hub .cv-sec h4', 'Galaxy events'), t: 'Raider nests 👾', text: 'After a raid, the raiders’ nest is in the open for 6 hours and shows up here. Send fighting ships to destroy it together and share the loot. They can’t guard your colony while they’re away! With few players around a nest is weaker, so you can try it alone. A destroyed nest leaves a wreck for 3 hours: Cargo Ships and Star Cruisers can bring home Metal and Titanium.' },
      { stage: 9, el: () => q('.cv-exp'), t: 'Expeditions 🛰️', text: 'When your ships reach a signal, you choose what to do here. You can always play it safe. If a risky choice goes wrong, ships come home late or damaged, but they’re never destroyed. Friends can join each other’s expeditions, and everyone gets a full share.' },
      { stage: 10, el: () => q('.cv-supply'), t: 'Supply orders 🧺', text: 'Every day your colonists ask for two things. You get Money for whatever you bring, and Bubbles when an order is full. Can’t fill it? A friend can bring the rest. You can help with 3 friends’ orders a day.' },
      { stage: 7, el: () => q('.cv-proj'), t: 'Galaxy projects 🏗️', text: 'Everyone builds these together, one at a time. Give resources or Bubbles: the small number next to each shows how many points one is worth. Food and Energy count for a quarter here. You can give up to 2500 points a day, so there is always something left for your friends to do. When a stage is finished, everyone who helped gets 15 Bubbles. When the whole project is done, every player gets its bonus for good!' },
      { el: () => secOf('.cv-hub .cv-sec h4', 'Captain'), t: 'Captain’s Guide 🧭', text: 'Goals to try next. Finish one and claim its reward here.' },
      { stage: 11, el: () => hubTabBtn('Month'), t: 'This month 🎖️', text: 'Click Month.', wait: () => current === 'hub' && hubTab === 'month' },
      { stage: 11, el: () => q('.cv-month'), t: 'Ranks and goals', text: 'Earn ranks from Rookie to Hero, and keep them forever. Every week brings three goals: easy, hard and heroic. They stay open until you claim them, so missing a day costs you nothing.' },
      { stage: 12, el: () => hubTabBtn('Elite') || q('.cv-month'), t: 'Elite raids 💥', text: 'From week 2 on you can start hard raids yourself, in the Elite tab. Each has a twist, like jammed turrets, so there is no one best defense. You see your real chance before you say yes, and losing costs little. You get a new chance every 12 hours and can save up to 4.' },
      { stage: 13, el: () => q('.cv-month'), t: 'Colony roles 🏭', text: 'From week 3 on a colony can become a farm, a factory or a fortress. You choose it in the colony’s Overview, under Defense. Each role is better at one job and worse at others, and some aliens hit it harder. An all-round colony stays a good choice too.' },
      { stage: 14, el: () => q('.cv-month'), t: 'The Hive Ark ⚔️', text: 'In week 4 the Hive Ark comes for the whole galaxy. It has three shields, and at most one falls each day. Strike it with fighting ships, or send supplies and repairs: it all counts. Everyone who helped gets Bubbles when it falls. While it’s up, its card is on the Today tab.' },
      { stage: 15, el: () => [...document.querySelectorAll('.cv-month')].filter(vis).pop() || null, t: 'Patrol weeks 📅', text: 'After the month, a new patrol week starts every week, for as long as you play. Each one has an easy, a hard and a heroic goal, and like all goals they wait until you claim them.' },
      { el: () => hubTabBtn('Trade'), t: 'Trading', text: 'Click Trade.', wait: () => current === 'hub' && hubTab === 'trade' },
      { el: () => q('.cv-hub .cv-sec'), t: 'Swap with friends 🤝', text: 'Offer resources to everyone or one friend, or send a gift. What you offer is held safely until someone accepts.' },
      { el: () => hubTabBtn('Shop'), t: 'The shop', text: 'Click Shop.', wait: () => current === 'hub' && hubTab === 'shop' },
      { el: () => q('.cv-hub .cv-grid'), t: 'Looking good 🛍️', text: 'Spend Bubbles on skies, ship paints, hats and flags. They’re just for looks, so they never make anyone stronger.' },
      { stage: 10, el: () => hubTabBtn('Museum'), t: 'The museum', text: 'Click Museum.', wait: () => current === 'hub' && hubTab === 'museum' },
      { stage: 10, go: () => { if (current === 'hub' && hubTab !== 'museum') { hubTab = 'museum'; drawHub(); } }, el: () => q('.cv-museum'), t: 'Discovery museum 🏛️', text: 'Risky choices on expeditions can bring home a find. The whole galaxy fills these sets together. A full set gives everyone a bonus for good.' },
      { el: () => hubTabBtn('Galaxy'), t: 'The galaxy', text: 'Click Galaxy.', wait: () => current === 'hub' && hubTab === 'galaxy' },
      { el: () => q('.cv-lead'), t: 'Leaders & news 🏆', text: 'See how everyone’s colonies are doing and catch up on galaxy news. The next chapters cover the newer parts of the game.' },
    ] },
    { id: 'enemy', icon: '🔭', name: 'Know your enemy', desc: 'Who raids you, and how to beat them.', steps: [
      { go: () => toColony('overview'), el: () => q('.cv-chart') || q('.cv-orders') || secOf('.cv-side .cv-sec h4', 'Defense'), t: 'Who’s coming 🔭', get text() { return 'Each colony shows which raiders are likely to come, what they do, and which standing order is made for them.' + (lit(18) ? ' An order helps a lot against its own aliens and not at all against the rest, so pick it by who comes. From week 3 of your month, normal raids get stronger.' : ''); } },
      { stage: 24, go: () => current !== 'hangar' && openHangar(), el: () => q('.cv-hangar > .win:last-child'), t: 'Ships for one job 🚢', text: 'Some warships hit certain aliens twice as hard: the Flame Corvette the Gloom Swarm and Blight Spores, the Lance Frigate the Shard Hive and Null Legion. A Shield Tender makes the fighting ships beside it stronger. Build the ones that fit who raids you.' },
      { stage: 18, go: () => me.elite && openHub('elite'), el: () => q('.cv-scout') || hubTabBtn('Elite') || null, t: 'Scout report 🔭', text: 'Before an elite raid, a scout tells you how it looks: easy, even or tough. Losing one pushes your next chance back a little.', none: 'Elite raids open in week 2 of your month. Come back to this chapter then.' },
      { stage: 18, go: () => toColony('log'), el: () => q('.cv-reason') || q('.cv-side .pane-title', 'Battle reports') || sideTab('Log'), t: 'Why a raid was lost 👉', text: 'After a lost raid, its report in the Log tells you the main reason: the standing order, the kind of aliens, bad luck, or simply too many of them. Use it to plan for the next one.' },
    ] },
    { id: 'market', icon: '🪙', name: 'Money & the Market', desc: 'Buy and sell resources, and invest.', steps: [
      { go: toCiv, el: () => navBtn('Hub'), t: 'The Hub', text: 'Click Hub.', wait: () => current === 'hub' },
      { stage: 16, el: () => hubTabBtn('Market'), t: 'The Market', text: 'Click Market.', wait: () => current === 'hub' && hubTab === 'market', none: 'The Market isn’t open for you yet. Press Next to keep going.' },
      { stage: 16, el: () => q('.cv-market'), t: 'Galaxy Market 🪙', get text() { return (lit(29) ? 'Buy or sell any amount of a resource: type how much.' : lit(25) ? 'Buy a lot of a resource with Money, or sell any amount you like for less.' : 'Buy a lot of a resource with Money, or sell one back for less.') + ' A few lots come in every day and pile up for a few days, so there’s no need to come daily.' + (lit(20) ? ' Buying lifts a price for everybody, and selling lowers it.' : '') + (lit(24) ? ' Crystal and Titanium aren’t sold here, and Alien Tech can only be sold.' : ' Crystal and Titanium aren’t sold here.'); } },
      { stage: 17, el: () => hubTabBtn('Exchange'), t: 'The Exchange', text: 'Click Exchange.', wait: () => current === 'hub' && hubTab === 'exchange', none: 'The Exchange isn’t open for you yet. Press Next to keep going.' },
      { stage: 17, el: () => q('.cv-hub .cv-sec'), t: 'Shares and businesses 🎩', get text() { return lit(24) ? 'Buy shares in trading planets and businesses: they pay you for every full day you hold them. Backing another player’s business pays more, and owning one pays the most. A new business starts by taking over one of the AI businesses.' : 'Buy shares in trading planets and businesses, and sell them when the price is right.'; } },
    ] },
    { id: 'alien', icon: '👾', name: 'Alien Tech & Titanium', desc: 'Upgrades for good, endless research, rare metal.', steps: [
      { go: toCiv, el: () => navBtn('Research'), t: 'Research', text: 'Click Research.', wait: () => current === 'research' },
      { stage: 24, el: () => q('div.cv-alien'), t: 'Alien upgrades 👾', text: 'Alien Tech buys upgrades that last forever: Military, Business or Industry, each +5% a level. There are only 3 levels in all, so choose. Alien Tech can’t be bought: win it from aliens, mine it on mysterious planets, or find it exploring.' },
      { stage: 24, el: () => q('.cv-deep'), t: 'Deep research 🔬', text: 'Finish the last research of a branch to open its endless line. Every level helps a bit more and costs more, in rare resources and Money too.' },
      { stage: 26, el: () => q('.cv-tree'), t: 'The long climb ⛰️', text: 'The first days go fast. Building levels 3 to 5 and the top research take hours or days, so start something big before you leave. If raiders knock a building down a level, it goes back up at the old, quick speed.' },
      { stage: 24, go: () => current !== 'hangar' && openHangar(), el: () => q('.cv-hangar > .win:last-child'), t: 'Titanium 🔩', text: 'Warships need Titanium: the more advanced the ship, the more it takes, and upgrades take more each level. Explorers, Defenders, Colony Pods, Cargo Ships and Tourist Liners need none. Titanium comes from level 2 mines.' },
    ] },
    { id: 'pets', icon: '🐾', name: 'Your pet', desc: 'Forms, tricks, games, races, Pebble and eggs.', steps: [
      { go: () => A.openCare && A.openCare(), el: careWin, t: 'Your pet 🐾', text: 'Your pet lives in the chat with you. Feed it, play with it and pat it. It never dies: left alone it gets sad and sleepy, and one visit cheers it up.', none: 'Your pet’s window didn’t open. Press Next to keep going.' },
      { el: () => q('.win.float .care-card', 'Growing toward') || q('.win.float .care-card', 'Tricks in the chat') || careWin(), t: 'Growing up 🌱', text: 'What it eats most and what you do together decide its grown-up form: Explorer, Racer, Stargazer, Gamer and more. No form is better than another, and each one has its own little moves when it’s idle.' },
      { el: () => q('.win.float .care-card', 'Tricks in the chat') || careWin(), t: 'Tricks 🎩', text: 'As your friendship grows, your pet learns tricks to show off in the chat. Type /me dances, and later /me spins, /me flips and /me moonwalks. A grown-up pet also has its own trick: /me shows off.' },
      { el: () => q('.win.float button', 'Catch the bubbles') || careWin(), t: 'Mini-games 🫧', text: 'Catch the bubbles tests your reflexes, and Copy the pattern your memory. A win gives your pet Fun and you a few Bubbles, up to 15 a day for all games and races together.' },
      { el: () => q('.win.float .care-card', 'Games and races') || q('.win.float .care-card', 'Tricks in the chat') || careWin(), t: 'Races 🏁', text: 'Type /race in a chat room to start or join a race of 2 to 6 pets. Stats help, but luck matters most. Type /cheer and a pet’s name to give it a little push.' },
      { t: 'Pebble, the Lobby pet 🪨', text: 'Pebble lives in the Lobby and belongs to everyone. Feed it and play with it once a day, and it remembers who helped. When it’s sick, three people have to help it.' },
      { el: () => q('.win.float .care-card', 'Pet friends') || careWin(), t: 'Eggs 🥚', text: 'When two pets are best friends, click your friend’s pet and ask for an egg. If both owners say yes, you each get an egg that mixes both pets. Your first pet stays. That’s the whole tour. Have fun, Captain!' },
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
    tut.ch.steps = tut.ch.steps.filter(s => !s.stage || lit(s.stage)); // steps about rules that aren't live yet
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
        tut.i > 0 ? el('button', { class: 'btn tiny silver', text: '‹ Back', title: 'Back', onclick: () => { do { tut.i--; } while (tut.i > 0 && tut.ch.steps[tut.i].skip && tut.ch.steps[tut.i].skip()); runStep(); } }) : null,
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
  // on a phone a redraw would close the keyboard under your thumbs: live redraws wait until you stop typing
  const whenIdle = (fn, ms, slot) => setTimeout(() => {
    const a = document.activeElement;
    if (MINI() && a && a.matches('#galaxy input:not([type=checkbox]):not([type=radio]), #galaxy textarea')) onEvent[slot] = whenIdle(fn, 1000, slot); else if ($('galaxy').classList.contains('civ')) fn();
  }, ms);
  function onEvent(dt) {
    if (dt.kind === 'galaxy2') { // the admin started Galaxy 2.0: everyone starts again, like a new game
      me = null; closeTutMenu();
      toast('🌌 Galaxy 2.0 has begun! Pick a new home world to start again.', { ms: 9000 }); ding([523, 659, 784, 1047]);
      if (current) { stopLive(); ensure().then(ok => { if (ok) openFound(); }); }
      return;
    }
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
    if (dt.kind === 'wilt') { const t = `🌾 ${dt.n} crop${dt.n === 1 ? '' : 's'} on ${dt.name} will wilt soon. Harvest for the full yield.`; toast(t, { ms: 6000 }); desktop(t); }
    if (dt.kind === 'event' && dt.event) {
      toast(`${dt.event.icon} Galaxy event: ${dt.event.name}! Open the 🌟 Hub.`, { ms: 8000 });
      ding([523, 659, 784, 1047]);
      desktop(`${dt.event.icon} Galaxy event: ${dt.event.name}! ${dt.event.desc}`);
      if (me) me.event = dt.event;
    } else if (dt.kind === 'event' && me) me.event = null;
    if (dt.kind === 'nest' && dt.open) { const t = `👾 The ${dt.open} gave away their nest! Strike it from the 🌟 Hub in the next ${dt.hours} hours.`; toast(t, { ms: 8000 }); desktop(t); }
    if (dt.kind === 'exp' && current === 'map' && $('galaxy').classList.contains('civ') && !document.querySelector('.cv-sigplan input[type=checkbox]:checked')) { clearTimeout(onEvent.x); onEvent.x = setTimeout(() => { if (current === 'map') openMap(mapSel); }, 500); } // not while somebody is picking ships
    if (['event', 'eventprogress', 'trades', 'nest', 'ark', 'exp', 'orders', 'museum'].includes(dt.kind) && current === 'hub' && $('galaxy').classList.contains('civ')) {
      clearTimeout(onEvent.h);
      onEvent.h = whenIdle(() => { if (current === 'hub') openHub(); }, 500, 'h');
    }
    if (['player', 'battle', 'invasion'].includes(dt.kind) && $('galaxy').classList.contains('civ')) {
      clearTimeout(onEvent.t);
      onEvent.t = whenIdle(() => { if (current === 'research') openResearch(); else if (current === 'hangar') openHangar(); else if (current === 'hub') openHub(); else if (current === 'map') openMap(mapSel); else if (current === 'colony' && colony) openColony(colony.planet.id); }, 400, 't');
    }
    if (dt.kind === 'walkers' && guestFeed) guestFeed(dt.planet, dt.list || [], dt.ownerHere);
    if (dt.kind === 'ceogone') { if (current === 'colony' && colony && colony.planet.id === dt.planet) openColony(dt.planet); else if (current === 'hub' && !/^(INPUT|SELECT)$/.test(document.activeElement.tagName)) api('civ.hub', {}, { quiet: true }).then(h => { if (h.ok && h.body.hub && current === 'hub') { hub = h.body.hub; drawHub(); } }); return; }
    if (dt.kind === 'ceo' && $('galaxy').classList.contains('civ')) { toast('💼 A CEO has landed on your colony with an offer. See it on the Exchange, or click the CEO.', { ms: 6000 }); if (current === 'colony' && colony && colony.planet.id === dt.planet) openColony(dt.planet); }
    if (dt.kind === 'pact' && pactFeed) pactFeed(dt);
    const viewing = current === 'colony' && colony && colony.own && $('galaxy').classList.contains('civ');
    if (viewing && (dt.kind === 'colony' || dt.kind === 'crops') && dt.planet === colony.planet.id) openColony(colony.planet.id);
  }

  return { openPeople: () => { colTab = 'people'; return openColony(); }, openMap, openColony, openResearch, openHangar, openHub, openTutorial: openTutMenu, onEvent, reset: () => { phoneView = 'defense'; stopTutorial(); closeTutMenu(); me = null; colony = null; mapCam = null; current = null; } };
};
