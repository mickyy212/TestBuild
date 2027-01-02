// AeroChat voice and video calls between friends: 1-on-1, peer-to-peer (WebRTC), open mic with a mute button.
// The chat server only relays the call steps (api type 'call', live event 'call');
// the sound itself goes straight between the two PCs. There is no relay (TURN) server,
// so a few strict networks can't connect: the call then ends with a clear note.
window.AeroVoice = function AeroVoice({ api, el, S, toast, tone, makeWindow, openDM, dmWins, isFriendN, iconEl, lower, onChange, popup = () => {}, titleOf = r => r }) {
  // STUN, plus the chat server's TURN relay when it has one (sent with 'hello'), for strict networks.
  const ice = () => (S.ice && S.ice.length ? S.ice : [{ urls: 'stun:stun.l.google.com:19302' }]);
  const RING_MS = 40000;        // give up on an unanswered call
  const DROP_MS = 30000;        // a dropped connection gets this long to come back
  const RETRY_MS = 5000;        // and a new try this often
  async function freshIce() { const r = await Promise.race([api('ice', {}, { quiet: true }), new Promise(ok => setTimeout(ok, 3000))]); if (r && r.ok && r.body && r.body.ice) S.ice = r.body.ice; } // relay logins last a day
  let call = null;              // the one call at a time

  // ---------- look ----------
  document.head.appendChild(el('style', {}, `
    .vc { display: flex; flex-direction: column; }
    .vc .vc-body { flex: 1; display: flex; align-items: center; gap: 12px; padding: 12px 14px 6px; }
    .vc .vc-who { display: flex; flex-direction: column; min-width: 0; }
    .vc .vc-name { font-weight: 700; font-size: 15px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .vc .vc-state { font-size: 12px; opacity: .85; font-variant-numeric: tabular-nums; }
    .vc .vc-bars { display: flex; gap: 2px; align-items: flex-end; height: 16px; margin-left: auto; }
    .vc .vc-bars i { width: 4px; background: #2e9e4f; image-rendering: pixelated; height: 3px; transition: height .08s steps(3); }
    .vc.off .vc-bars i { background: #8a96a3; }
    .vc .vc-btns { display: flex; gap: 8px; justify-content: center; padding: 6px 10px 12px; }
    .vc .vc-btns .btn { min-width: 84px; }
    .vc.ringing .vc-body .ico { animation: vcshake .5s steps(2) infinite; }
    @keyframes vcshake { 0% { transform: translateX(-1px) } 100% { transform: translateX(1px) } }
    .vc .btn.red { background: linear-gradient(#ff8a80, #d32f2f); color: #fff; border-color: #9a1c1c; }
    .vc .btn.on { filter: saturate(.3) brightness(.92); }
    html.px.hm .vc .btn.red { border-color: #6e1a0e !important; color: #fff !important; text-shadow: 1px 1px 0 #6e1a0e !important;
      background: linear-gradient(#ffc4b8 0 3px, #f58a74 3px 50%, #df5a40 50% 75%, #c4422a 75%) !important; }
    html.px.hm .vc .btn.red:hover { background: linear-gradient(#ffd6cc 0 3px, #f89c88 3px 50%, #e66c52 50% 75%, #cf5038 75%) !important; }
    .vc .vc-dev { display: flex; flex-direction: column; gap: 4px; padding: 0 12px 10px; font-size: 12px; }
    .vc .vc-dev label { display: flex; align-items: center; gap: 6px; }
    .vc .vc-dev label b { width: 18px; text-align: center; font-weight: 400; }
    .vc .vc-dev select { flex: 1; min-width: 0; font-size: 12px; }
    html:not(.phone) .vc .vc-mini, html:not(.phone) .vc .vr-top { display: none !important; }
    .dm .dm-call, .dc-dmpart .dm-call { display: inline-flex; gap: 6px; align-items: center; background: rgba(255,255,255,.9); border: 1px solid rgba(0,60,110,.2); border-radius: 6px; padding: 3px 8px; color: #1e5a34; }
    .dm .dm-call.missed, .dc-dmpart .dm-call.missed { color: #b3261e; }
    .im-tools { display: flex; align-items: center; gap: 2px; }
    .im-tools .dm-ic, .im-head .dm-back { width: 40px; height: 40px; padding: 0; border: 0 !important; border-radius: 50% !important; background: transparent !important; box-shadow: none !important; color: #1b6b5a !important; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
    .im-tools .dm-ic:hover, .im-tools .dm-ic:focus-visible { background: rgba(20,110,90,.14) !important; }
    html:not(.phone) .im-head .dm-back { display: none !important; }
    .im-tools .dm-ic svg { width: 23px; height: 23px; } .im-tools .dm-ic .dm-dots { font-size: 22px; font-weight: 700; line-height: 1; }
    .im-tools .dm-ic.live { background: #25a35a !important; color: #fff !important; }
    .im-head .who-text { cursor: pointer; } .im-head .sub.typing { color: #1f8f4e; font-weight: 700; }
    .vc .vc-r { flex: none; background: none !important; border: 0 !important; box-shadow: none !important; padding: 0; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 4px; font: inherit; font-size: 11px; color: inherit; }
    .vc .vc-r i { width: 42px; height: 42px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: #dfe9ee; color: #17414f; }
    .vc .vc-r svg { width: 22px; height: 22px; } .vc .vc-r.on i { background: #17414f; color: #fff; }
    .vc .vc-r.red i { background: #e5383b; color: #fff; } .vc .vc-r.red.end svg { transform: rotate(135deg); } .vc .vc-r.green i { background: #25a35a; color: #fff; }
    .vc .vc-video { display: none; position: relative; background: #10141f; overflow: hidden; } .vc.video .vc-video { display: block; flex: 1 1 0; min-height: 0; }
    .vc .vc-far { width: 100%; height: 100%; object-fit: contain; display: none; } .vc.seen .vc-far { display: block; }
    .vc .vc-near { position: absolute; right: 10px; bottom: 10px; width: 26%; max-width: 130px; border-radius: 10px; border: 2px solid rgba(255,255,255,.8); display: none; } .vc.cam .vc-near { display: block; } .vc .vc-near.front { transform: scaleX(-1); }
    .vc.video .vc-body { flex: none; padding: 6px 14px 2px; }
    .vc .vc-btns { flex-wrap: wrap; }
    .vc .vc-btns .btn { min-width: 0; flex: 1; }
    .vc-watch video { flex: 1; min-height: 0; width: 100%; background: #10141f; object-fit: contain; display: block; }
    .vc-watch { display: flex; flex-direction: column; }
    .vc-pick .vc-grid { flex: 1; overflow: auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 8px; padding: 10px; }
    .vc-pick { display: flex; flex-direction: column; }
    .vc-src { display: flex; flex-direction: column; gap: 4px; align-items: stretch; padding: 4px; cursor: pointer; background: rgba(255,255,255,.7); border: 2px solid transparent; font: inherit; font-size: 12px; }
    .vc-src:hover { border-color: #3b8fd9; }
    .vc-src img { width: 100%; aspect-ratio: 16/9; object-fit: contain; background: #10141f; image-rendering: auto; }
    .vc-src span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .vr-list { flex: 1; overflow: auto; list-style: none; margin: 0; padding: 8px 10px 4px; display: flex; flex-direction: column; gap: 4px; }
    .vr-list li { display: flex; align-items: center; gap: 7px; padding: 2px 4px; font-size: 13px; }
    .vr-list li .ic-wrap { outline: 2px solid transparent; outline-offset: 1px; display: inline-flex; }
    .vr-list li.talk .ic-wrap { outline-color: #2e9e4f; }
    .vr-list li .nm { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .vr-list li .tag { font-size: 12px; opacity: .85; }
    .vr-list li .btn { padding: 0 6px; font-size: 11px; }
  `));

  // ---------- WhatsApp's way: round icon buttons ----------
  const ICON = {
    phone: 'M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z',
    video: 'M17 10.5V7c0-.6-.4-1-1-1H4c-.6 0-1 .4-1 1v10c0 .6.4 1 1 1h12c.6 0 1-.4 1-1v-3.5l4 4v-11z',
    mic: 'M12 14c1.7 0 3-1.3 3-3V5c0-1.7-1.3-3-3-3S9 3.300 9 5v6c0 1.700 1.300 3 3 3zm5-3c0 2.800-2.200 5-5 5s-5-2.200-5-5H5c0 3.500 2.600 6.400 6 6.900V21h2v-3.100c3.400-.5 6-3.400 6-6.900z',
    flip: 'M12 5V2L7 7l5 5V8c2.800 0 5 2.200 5 5 0 .8-.2 1.600-.5 2.300l1.500 1.500c.6-1.100 1-2.400 1-3.800 0-3.900-3.100-8-7-8zM7 13c0-.8.2-1.600.5-2.300L6 9.200C5.400 10.300 5 11.600 5 13c0 3.900 3.100 7 7 7v3l5-5-5-5v4c-2.800 0-5-1.200-5-4z',
    speaker: 'M3 9v6h4l5 5V4L7 9H3zm13.500 3c0-1.800-1-3.300-2.500-4v8c1.500-.7 2.500-2.200 2.500-4zM14 3.200v2.100c2.900.9 5 3.500 5 6.700s-2.100 5.800-5 6.700v2.100c4-.9 7-4.500 7-8.800s-3-7.900-7-8.800z',
    screen: 'M21 3H3c-1.100 0-2 .9-2 2v11c0 1.100.9 2 2 2h7l-1 3h6l-1-3h7c1.100 0 2-.9 2-2V5c0-1.100-.9-2-2-2zm0 13H3V5h18z',
  };
  function svg(name, off) {
    if (document.documentElement.classList.contains('px')) return el('em', { class: `px-call ${name}${off ? ' off' : ''}`, 'aria-hidden': 'true' }); // pixel look: drawn by tools/pixel-more.js, placed in pixel.css
    const n = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); n.setAttribute('viewBox', '0 0 24 24'); n.setAttribute('aria-hidden', 'true');
    const add = (d, a) => { const p = document.createElementNS(n.namespaceURI, 'path'); p.setAttribute('d', d); for (const k in a) p.setAttribute(k, a[k]); n.appendChild(p); };
    add(ICON[name], { fill: 'currentColor' }); if (off) add('M3 3l18 18', { stroke: 'currentColor', 'stroke-width': 2.4 });
    return n;
  }
  const round = (icon, label, cls, onclick, off) => el('button', { class: 'vc-r ' + cls, title: label, 'aria-label': label, onclick }, el('i', {}, svg(icon, off)), el('span', { text: label }));

  // ---------- helpers ----------
  const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const fmt = ms => { const t = Math.floor(ms / 1000); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
  const canShare = !!window.aero || !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia); // phones can't share their screen
  // a phone that goes to sleep drops out of the talk: keep the screen on while in voice
  let awake = null;
  async function stayAwake() {
    if (!document.documentElement.classList.contains('phone') || !navigator.wakeLock) return;
    const want = !!(call || vr) && !document.hidden;
    if (want && !awake) { const l = awake = await navigator.wakeLock.request('screen').catch(() => null); if (l) l.addEventListener('release', () => { if (awake === l) awake = null; }); }
    else if (!want && awake) { const l = awake; awake = null; l.release().catch(() => {}); }
  }
  setInterval(stayAwake, 3000);
  document.addEventListener('visibilitychange', stayAwake);
  const step = (kind, data) => call && api('call', { to: call.name, kind, id: call.id, data }, { quiet: true });
  // ---------- phones: a call fills the screen; made small it is a bar at the top, and the rest of the app moves down under it ----------
  const html = document.documentElement, onPhone = () => html.classList.contains('phone');
  const sized = window.ResizeObserver ? new ResizeObserver(() => dock()) : null;
  function dock() {
    const w = [call, vr].map(x => x && x.ui && x.ui.w).find(Boolean), bar = w && onPhone() && !w.classList.contains('full');
    html.classList.toggle('incall', !!bar);
    if (bar) html.style.setProperty('--callH', Math.ceil(w.getBoundingClientRect().height) + 'px'); else html.style.removeProperty('--callH');
  }
  function full(on) { const c = call; if (!c || !c.ui) return; c.ui.w.classList.toggle('full', on); if (on && document.activeElement && onPhone()) document.activeElement.blur(); dock(); }
  function soundsOff() { const p = S.settings && S.settings.prefs; return !p || p.muted; }
  function ringLoop(kind) {
    stopRing();
    const play = kind === 'in'
      ? () => { if (!soundsOff()) { tone([784, 988, 784, 988], { gap: .11, dur: .14, type: 'square', vol: .045 }); setTimeout(() => call && call.ring && tone([784, 988, 784, 988], { gap: .11, dur: .14, type: 'square', vol: .045 }), 600); } }
      : () => { if (!soundsOff()) tone([440, 480], { gap: 0, dur: .9, vol: .03 }); };
    play();
    call.ring = setInterval(play, kind === 'in' ? 2600 : 3000);
  }
  function stopRing() { if (call && call.ring) { clearInterval(call.ring); call.ring = null; } }
  function markButtons() {
    for (const [k, w] of dmWins) w.refreshHead && w.refreshHead();
  }

  // ---------- the call window ----------
  function drawWindow() {
    const c = call;
    const { el: w } = makeWindow('voicecall', { title: `${c.video ? 'Video call' : 'Call'} with ${c.name}`, width: 320, height: 250, x: innerWidth - 330, y: 70, onClose: () => { if (call === c && !c.ending) hangUp(); } });
    w.classList.add('vc');
    w.querySelectorAll('.vc-body, .vc-btns, .vc-dev, .vc-video').forEach(n => n.remove());
    const p = S.online.get(c.peer);
    const state = el('span', { class: 'vc-state' });
    const bars = el('span', { class: 'vc-bars', title: 'Their voice' }, ...[0, 1, 2, 3, 4].map(() => el('i')));
    const ic = iconEl(p ? p.icon : S.iconCache[c.peer], c.name, 40); ic.classList.add('ico');
    const body = el('div', { class: 'vc-body' }, ic, el('div', { class: 'vc-who' }, el('span', { class: 'vc-name', text: c.name }), state), bars);
    const btns = el('div', { class: 'vc-btns' });
    const micSel = el('select', { title: 'Microphone', onchange: () => pickMic(micSel.value) });
    const spkSel = el('select', { title: 'Speaker', onchange: () => pickSpeaker(spkSel.value) });
    const dev = el('div', { class: 'vc-dev' },
      el('label', {}, el('b', { text: '🎤' }), micSel),
      el('label', {}, el('b', { text: '🔊' }), spkSel));
    const vid = cls => { const v = el('video', { class: cls }); v.autoplay = true; v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); return v; };
    const far = vid('vc-far'), near = vid('vc-near front');
    w.append(el('div', { class: 'vc-video' }, far, near), body, btns, dev);
    body.append(el('button', { class: 'btn small silver vc-mini', text: '⌄ Chat', title: 'Make the call small', onclick: e => { e.stopPropagation(); full(false); if (isFriendN(c.name)) openDM(c.name); } }));
    body.onclick = () => { if (onPhone() && !w.classList.contains('full')) full(true); };
    c.ui = { w, state, bars, btns, micSel, spkSel, far, near };
    if (sized) sized.observe(w);
    full(true);
    fillDevices();
    drawState(); drawVideo();
  }
  // ---------- video: the camera goes over the same line as a shared screen, so it's one or the other ----------
  function drawVideo() {
    const c = call; if (!c || !c.ui) return; const { w, far, near } = c.ui, was = w.classList.contains('video');
    const show = (v, track) => { const cur = v.srcObject && v.srcObject.getVideoTracks()[0]; if (cur === track || (!cur && !track)) return; v.srcObject = track ? new MediaStream([track]) : null; if (track) v.play().catch(() => {}); };
    const seen = !!(c.theirCam && c.vtrack); show(far, seen ? c.vtrack : null); show(near, c.cam ? c.cam.getVideoTracks()[0] : null);
    near.classList.toggle('front', c.facing !== 'environment');
    w.classList.toggle('seen', seen); w.classList.toggle('cam', !!c.cam); w.classList.toggle('video', seen || !!c.cam);
    if (!was && (seen || c.cam) && !onPhone()) { w.style.width = Math.min(560, innerWidth - 20) + 'px'; w.style.height = Math.min(520, innerHeight - 90) + 'px'; w.style.left = Math.max(4, Math.min(w.offsetLeft, innerWidth - 580)) + 'px'; }
  }
  async function getCam(facing, small) {
    try { return await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing || 'user', width: { ideal: small ? 480 : 640 }, height: { ideal: small ? 360 : 480 }, frameRate: { ideal: small ? 20 : 24, max: 30 } } }); }
    catch (e) { toast(e && e.name === 'NotAllowedError' ? (window.aero ? 'The camera isn’t allowed. Update the AeroChat app, or check Windows Settings › Privacy › Camera.' : 'AeroChat isn’t allowed to use your camera. Allow it in your browser or phone settings.') : 'No camera was found.', { err: true, ms: 6000 }); return null; }
  }
  const stopCam = c => { if (c.cam) { c.cam.getTracks().forEach(t => t.stop()); c.cam = null; } };
  async function sendCam() { // the camera is on and the call is live: show it to them
    const c = call; if (!c || !c.cam || !c.pc) return; const sender = videoSender(c.pc); if (!sender) return;
    await sender.replaceTrack(c.cam.getVideoTracks()[0]).catch(() => {});
    if (call === c && c.cam) step('screen', { on: true, cam: true });
  }
  async function toggleCam() {
    const c = call; if (!c || c.state !== 'live' || c.busyCam) return;
    if (c.cam) { stopCam(c); const s = videoSender(c.pc); if (s) s.replaceTrack(null).catch(() => {}); step('screen', { on: false, cam: true }); drawState(); drawVideo(); return; }
    c.busyCam = true; const cam = await getCam(c.facing); c.busyCam = false; if (!cam) return;
    if (call !== c) { cam.getTracks().forEach(t => t.stop()); return; }
    if (c.screen) stopCallScreen();
    c.cam = cam; await sendCam(); drawState(); drawVideo();
  }
  async function flipCam() { // front and back camera; a phone has only one on at a time
    const c = call; if (!c || !c.cam || c.busyCam) return; c.busyCam = true;
    const want = c.facing === 'environment' ? 'user' : 'environment'; c.cam.getTracks().forEach(t => t.stop());
    const cam = await getCam(want) || await getCam(c.facing); c.busyCam = false;
    if (call !== c) { if (cam) cam.getTracks().forEach(t => t.stop()); return; }
    c.cam = cam; if (cam) { c.facing = want; await sendCam(); } else step('screen', { on: false, cam: true });
    drawState(); drawVideo();
  }
  function drawState() {
    const c = call; if (!c || !c.ui) return;
    const { w, state, btns } = c.ui;
    w.classList.toggle('ringing', c.state === 'in');
    w.classList.toggle('off', c.muted);
    state.textContent = { out: c.rings ? 'Ringing…' : 'Calling…', in: c.video ? 'is video calling you…' : 'is calling you…', connecting: 'Connecting…', live: c.lost ? 'Reconnecting…' : (c.muted ? 'Muted · ' : '') + fmt(Date.now() - c.liveAt) }[c.state];
    const key = [c.state, !!c.muted, !!c.screen, !!c.cam, !!c.deaf].join(); if (c.ui.key === key && btns.children.length) return; c.ui.key = key; // the timer runs every second: the buttons only change when something did
    btns.innerHTML = '';
    if (c.state === 'in') {
      btns.append(round('phone', 'Decline', 'red end', decline), round(c.video ? 'video' : 'phone', 'Answer', 'green', answer));
    } else {
      const live = c.state === 'live';
      if (live && onPhone() && c.cam) btns.append(round('flip', 'Flip', 'cam-flip', flipCam));
      if (live) btns.append(round('video', c.cam ? 'Video off' : 'Video', 'cam-btn' + (c.cam ? ' on' : ''), toggleCam, !c.cam));
      if (live && canShare) btns.append(round('screen', c.screen ? 'Stop' : 'Share', 'vc-share' + (c.screen ? ' on' : ''), toggleScreen));
      if (c.state !== 'out') btns.append(round('mic', c.muted ? 'Unmute' : 'Mute', 'mic-btn' + (c.muted ? ' on' : ''), toggleMute, c.muted));
      if (live && onPhone()) btns.append(round('speaker', c.deaf ? 'Speaker off' : 'Speaker', 'spk-btn' + (c.deaf ? ' on' : ''), () => { c.deaf = !c.deaf; if (c.audio) c.audio.muted = c.deaf; drawState(); }, c.deaf)); // a phone's browser can't pick the loudspeaker: this turns their sound off and on
      btns.append(round('phone', c.state === 'out' ? 'Cancel' : 'Hang Up', 'red end', hangUp));
    }
  }

  // ---------- microphone + connection ----------
  // ---------- chosen devices (kept on this computer) ----------
  const MIC_KEY = 'aeroMic', SPK_KEY = 'aeroSpeaker';
  const saved = k => { try { return localStorage.getItem(k) || 'default'; } catch { return 'default'; } };
  const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
  async function fillDevices() {
    const c = call || vr; if (!c || !c.ui || !navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    let list = [];
    try { list = await navigator.mediaDevices.enumerateDevices(); } catch { return; }
    if ((call || vr) !== c || !c.ui) return;
    const fill = (sel, kind, key, word) => {
      const ds = list.filter(d => d.kind === kind);
      const want = saved(key);
      sel.innerHTML = '';
      if (!ds.some(d => d.deviceId === 'default')) sel.appendChild(el('option', { value: 'default', text: onPhone() ? 'Phone microphone' : 'Windows default' }));
      ds.forEach((d, i) => sel.appendChild(el('option', { value: d.deviceId, text: d.deviceId === 'default' ? 'Windows default' + (d.label ? ' (' + d.label.replace(/^Default - /, '') + ')' : '') : d.label || `${word} ${i + 1}` })));
      sel.value = [...sel.options].some(o => o.value === want) ? want : 'default';
    };
    fill(c.ui.micSel, 'audioinput', MIC_KEY, 'Microphone');
    fill(c.ui.spkSel, 'audiooutput', SPK_KEY, 'Speaker');
    if (typeof HTMLMediaElement.prototype.setSinkId !== 'function') c.ui.spkSel.disabled = true;
  }
  if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener('devicechange', () => fillDevices());
  async function pickMic(id) {
    keep(MIC_KEY, id);
    if (vr && vr.mic) return vPickMic();
    const c = call; if (!c || !c.mic) return; // not on a call yet: used when the call starts
    const fresh = await getMic(id); if (!fresh) return;
    if (call !== c) { fresh.getTracks().forEach(t => t.stop()); return; }
    const track = fresh.getAudioTracks()[0];
    track.enabled = !c.muted;
    const sender = c.pc && c.pc.getSenders().find(x => x.track && x.track.kind === 'audio');
    if (sender) await sender.replaceTrack(track).catch(() => toast('Couldn’t switch the microphone.', { err: true }));
    c.mic.getTracks().forEach(t => t.stop());
    c.mic = fresh;
    toast('Microphone switched.');
  }
  async function pickSpeaker(id) {
    keep(SPK_KEY, id);
    if (vr) { for (const p of vr.peers.values()) for (const a of [p.audio, p.sound]) if (a) useSpeaker(a, id); return; }
    const c = call; if (!c || !c.audio) return; // set when their voice arrives
    await useSpeaker(c.audio, id);
  }
  async function useSpeaker(audio, id) {
    if (typeof audio.setSinkId !== 'function') return;
    try { await audio.setSinkId(id === 'default' ? '' : id); }
    catch { toast('Couldn’t use that speaker, so the Windows default is playing.', { err: true, ms: 5000 }); }
  }
  async function getMic(id) {
    const want = id || saved(MIC_KEY);
    const base = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
    try {
      if (want !== 'default') {
        try { return await navigator.mediaDevices.getUserMedia({ audio: { ...base, deviceId: { exact: want } }, video: false }); }
        catch (e) { if (e && e.name === 'NotAllowedError') throw e; /* unplugged: fall back to the default */ }
      }
      return await navigator.mediaDevices.getUserMedia({ audio: base, video: false });
    } catch (e) {
      toast(e && e.name === 'NotAllowedError' ? onPhone() ? 'AeroChat isn’t allowed to use your microphone. Allow it in your phone’s settings for this app or browser, then call again.' : 'AeroChat isn’t allowed to use your microphone. Check Windows Settings › Privacy › Microphone.' : 'No microphone was found.', { err: true, ms: 6000 });
      return null;
    }
  }
  // iPhones only play a voice reliably from a player that is in the page; if they still refuse, the next tap starts it
  function player() { const a = el('audio', { class: 'vc-audio' }); a.autoplay = true; a.setAttribute('playsinline', ''); a.style.display = 'none'; document.body.appendChild(a); return a; }
  function playNow(a) { a.play().catch(() => { document.addEventListener('pointerup', () => { if (a.isConnected) a.play().catch(() => {}); }, { once: true }); }); }
  function makePeer() {
    const c = call;
    const pc = c.pc = new RTCPeerConnection({ iceServers: ice() });
    c.mic.getTracks().forEach(t => pc.addTrack(t, c.mic));
    pc.onicecandidate = e => { if (e.candidate && call === c) step('ice', e.candidate.toJSON()); };
    pc.ontrack = e => {
      if (e.track.kind === 'audio' && pc.getTransceivers().indexOf(e.transceiver) === 2) { c.sound = player(); useSpeaker(c.sound, saved(SPK_KEY)); c.sound.srcObject = new MediaStream([e.track]); playNow(c.sound); return; } // the sound of their screen
      if (e.track.kind === 'video') { c.vtrack = e.track; drawVideo(); if (c.theirScreen) watch('call', `${c.name}’s screen`, c.vtrack); return; }
      if (!c.audio) { c.audio = player(); c.audio.muted = !!c.deaf; useSpeaker(c.audio, saved(SPK_KEY)); }
      c.audio.srcObject = e.streams[0] || new MediaStream([e.track]);
      playNow(c.audio);
      meter(e.streams[0] || new MediaStream([e.track]));
    };
    pc.onconnectionstatechange = () => {
      if (call !== c) return;
      const st = pc.connectionState;
      if (st === 'connected') {
        clearTimeout(c.dropT); clearInterval(c.retryT); c.dropT = c.retryT = null; if (c.lost) { c.lost = false; drawState(); }
        if (c.state !== 'live') { c.state = 'live'; c.liveAt = Date.now(); c.tick = setInterval(drawState, 1000); sendCam(); drawState(); }
      } else if (st === 'failed' && c.state === 'live') { lost(c); reconnect(c);
      } else if (st === 'failed') {
        step('hangup'); finish('Couldn’t connect the call. A network or firewall may be blocking it.', true);
      } else if (st === 'disconnected') lost(c);
    };
    return pc;
  }
  // The connection went away (other Wi-Fi, a tunnel, a phone switching to mobile data): look for a new way to each other while the call stays open.
  function lost(c) {
    if (c.dropT) return;
    c.lost = true; drawState();
    c.dropT = setTimeout(() => { if (call === c && c.pc.connectionState !== 'connected') { step('hangup'); finish('Call dropped', true); } }, DROP_MS);
    c.retryT = setInterval(() => reconnect(c), RETRY_MS);
  }
  async function reconnect(c, asked) { // only the caller makes offers, so two can't cross; the other side asks for one
    if (call !== c || !c.pc || c.mending || (c.pc.connectionState === 'connected' && !asked)) return; // asked: they lost us, even if it still looks fine from here
    if (c.role !== 'caller') { step('restart', { want: true }); return; }
    c.mending = true;
    try {
      await freshIce(); if (call !== c) return;
      c.pc.setConfiguration({ iceServers: ice() });
      const offer = await c.pc.createOffer({ iceRestart: true });
      await c.pc.setLocalDescription(offer);
      c.offerN = (c.offerN || 0) + 1;
      if (call === c) step('offer', { type: offer.type, sdp: offer.sdp, n: c.offerN });
    } catch { /* the next try comes in RETRY_MS */ } finally { c.mending = false; }
  }
  function meter(stream) {
    const c = call;
    try {
      const ctx = c.meterCtx = new (window.AudioContext || window.webkitAudioContext)();
      ctx.resume().catch(() => {});
      const an = ctx.createAnalyser(); an.fftSize = 256;
      ctx.createMediaStreamSource(stream).connect(an);
      const buf = new Uint8Array(an.frequencyBinCount);
      c.meterT = setInterval(() => {
        if (!c.ui) return;
        an.getByteTimeDomainData(buf);
        let peak = 0; for (const v of buf) peak = Math.max(peak, Math.abs(v - 128));
        const lvl = Math.min(5, Math.round(peak / 14));
        [...c.ui.bars.children].forEach((b, i) => { b.style.height = (i < lvl ? 4 + i * 3 : 3) + 'px'; });
      }, 120);
    } catch { /* no meter, the call still works */ }
  }
  async function addIce(cand) {
    const c = call;
    if (!c.pc || !c.pc.remoteDescription) { (c.pendingIce = c.pendingIce || []).push(cand); return; }
    try { await c.pc.addIceCandidate(cand); } catch { /* stale candidate */ }
  }
  async function flushIce() {
    const c = call, list = c.pendingIce || []; c.pendingIce = [];
    for (const cand of list) { try { await c.pc.addIceCandidate(cand); } catch { /* stale */ } }
  }

  // ---------- actions ----------
  async function start(name, video = false) {
    if (call) { toast(call.peer === lower(name) ? 'You’re already on a call with them.' : 'Hang up your current call first.'); return; }
    if (vr) { toast('Leave the voice room first.'); return; }
    if (!window.RTCPeerConnection || !navigator.mediaDevices) { toast('Voice calls don’t work here.', { err: true }); return; }
    const c = call = { id: newId(), peer: lower(name), name, state: 'out', role: 'caller', video: !!video, facing: 'user' };
    drawWindow(); markButtons();
    const mic = await getMic();
    if (call !== c) { if (mic) mic.getTracks().forEach(t => t.stop()); return; }
    if (!mic) return finish(null);
    c.mic = mic;
    fillDevices(); // names show once the mic is allowed
    if (video) { const cam = await getCam(); if (call !== c) { if (cam) cam.getTracks().forEach(t => t.stop()); return; } c.cam = cam; drawVideo(); }
    await freshIce(); if (call !== c) return;
    const r = await api('call', { to: name, kind: 'ring', id: c.id, video: !!video });
    if (call !== c) return;
    if (!r.ok) return finish(null);
    c.rings = !(r.body && r.body.waiting); drawState(); // waiting: they aren't on, their phone got a notification
    ringLoop('out');
    c.giveUp = setTimeout(() => { if (call === c && c.state === 'out') { step('hangup'); finish('No answer'); } }, RING_MS);
  }
  async function answer() {
    const c = call; if (!c || c.state !== 'in') return;
    stopRing(); c.state = 'connecting'; drawState();
    const mic = await getMic();
    if (call !== c) { if (mic) mic.getTracks().forEach(t => t.stop()); return; }
    if (!mic) { step('decline'); return finish('Missed call: no microphone'); }
    c.mic = mic;
    fillDevices(); // names show once the mic is allowed
    if (c.video) { const cam = await getCam(); if (call !== c) { if (cam) cam.getTracks().forEach(t => t.stop()); return; } c.cam = cam; drawVideo(); }
    await freshIce(); if (call !== c) return;
    makePeer();
    step('accept');
  }
  function decline() { if (!call) return; step('decline'); finish('Declined the call'); }
  function hangUp() { if (!call) return; step('hangup'); finish(call.state === 'live' ? 'Call ended · ' + fmt(Date.now() - call.liveAt) : 'Call cancelled'); }
  function toggleMute() {
    const c = call; if (!c || !c.mic) return;
    c.muted = !c.muted;
    c.mic.getAudioTracks().forEach(t => { t.enabled = !c.muted; });
    drawState();
  }
  function finish(text, err) {
    const c = call; if (!c) return;
    c.ending = true;
    call = null;
    clearInterval(c.ring); clearInterval(c.tick); clearInterval(c.meterT); clearTimeout(c.giveUp); clearTimeout(c.dropT); clearInterval(c.retryT);
    if (c.mic) c.mic.getTracks().forEach(t => t.stop());
    if (c.screen) c.screen.getTracks().forEach(t => t.stop());
    stopCam(c);
    unwatch('call');
    if (c.pc) { try { c.pc.close(); } catch { /* closed */ } }
    quiet(c);
    if (c.meterCtx) c.meterCtx.close().catch(() => {});
    if (c.ui) c.ui.w.close();
    dock();
    if (text && !/^(Call ended|Call cancelled|Declined|Missed call from)/.test(text)) toast(text, err ? { err: true, ms: 6000 } : {}); // the DM keeps a line for every call
    if (text && !err && c.state === 'out') tone([480, 360], { gap: .2, dur: .25, type: 'triangle', vol: .06 });
    markButtons();
  }

  // ---------- screen sharing (calls and voice rooms) ----------
  const watching = new Map(); // id -> window showing someone's screen
  function videoSender(pc) { const t = pc.getTransceivers().find(x => x.receiver.track && x.receiver.track.kind === 'video'); return t && t.sender; }
  function armVideo(pc) { for (const t of pc.getTransceivers()) if (t.direction !== 'stopped') t.direction = 'sendrecv'; }
  // Every link has its lines in the same order: 0 the microphone, 1 the screen (in a 1-to-1 call also the camera), 2 the screen's sound, 3 the camera (voice rooms)
  const MIC = 0, SCREEN = 1, SOUND = 2, CAM = 3;
  const line = (pc, i) => { const t = pc.getTransceivers()[i]; return t && t.sender; };
  const put = (pc, i, track) => { const s = line(pc, i); return s ? s.replaceTrack(track || null).catch(() => {}) : Promise.resolve(); };
  function limit(pc, i, kbps, smaller = 1) { // how much one picture may use: everybody sends to everybody
    const s = line(pc, i); if (!s || !s.track || !s.getParameters) return;
    try { const q = s.getParameters(); if (!q.encodings || !q.encodings.length) return; q.encodings[0].maxBitrate = kbps * 1000; q.encodings[0].scaleResolutionDownBy = smaller; s.setParameters(q).catch(() => {}); } catch { /* an old browser: it decides itself */ }
  }
  function watch(id, title, track) {
    if (watching.has(id)) return;
    const { el: w } = makeWindow('watch:' + id, { title: '🖥 ' + title, width: 640, height: 400, onClose: () => watching.delete(id) });
    w.classList.add('vc-watch');
    w.querySelectorAll('video').forEach(v => v.remove());
    const v = el('video', { title: 'Double-click for full screen' });
    v.autoplay = true; v.muted = true; v.playsInline = true;
    v.srcObject = new MediaStream([track]);
    v.play().catch(() => {});
    v.ondblclick = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else if (v.requestFullscreen) v.requestFullscreen().catch(() => {}); };
    w.appendChild(v);
    watching.set(id, w);
  }
  function unwatch(id) { const w = watching.get(id); if (w) { watching.delete(id); w.close(); } }
  function pickSource() {
    return new Promise(async done => {
      let list = [];
      try { list = await window.aero.screenSources(); } catch { /* none */ }
      if (!list || !list.length) { toast('No screens or windows to share.', { err: true }); return done(null); }
      let picked = null; const snd = el('input', { type: 'checkbox' });
      const { el: w } = makeWindow('screenpick', { title: 'Share your screen', width: 560, height: 420, onClose: () => done(picked && { id: picked, sound: snd.checked }) });
      w.classList.add('vc-pick');
      w.querySelectorAll('.vc-grid, .vc-snd').forEach(n => n.remove());
      if (window.aero.screenSound) w.appendChild(el('label', { class: 'check vc-snd', style: { padding: '8px 12px 0' } }, snd, 'Also share this computer’s sound'));
      const grid = el('div', { class: 'vc-grid' });
      for (const x of list) grid.appendChild(el('button', { class: 'vc-src', title: x.name, onclick: () => { picked = x.id; w.close(); } }, el('img', { src: x.thumb, alt: '' }), el('span', { text: x.name })));
      w.appendChild(grid);
    });
  }
  async function grabScreen() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) { toast('Screen sharing doesn’t work here.', { err: true }); return null; }
    if (window.aero && !window.aero.screenSources) { toast('Update the AeroChat app to share your screen (the web page works too).', { err: true, ms: 6000 }); return null; }
    let sound = true; // a browser asks in its own window whether the sound comes too
    try {
      if (window.aero) { const x = await pickSource(); if (!x) return null; sound = x.sound; await window.aero.pickScreen(x.id, x.sound); }
      // restrictOwnAudio: leaves out what AeroChat itself plays, so the others don't hear themselves
      return await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30, max: 30 } }, audio: sound && { echoCancellation: false, noiseSuppression: false, autoGainControl: false, restrictOwnAudio: true }, systemAudio: 'include' });
    } catch (e) {
      if (!(e && (e.name === 'NotAllowedError' || e.name === 'AbortError'))) toast('Couldn’t share the screen.', { err: true });
      return null;
    }
  }
  async function toggleScreen() {
    const c = call; if (!c || !c.pc || c.state !== 'live') return;
    const sender = videoSender(c.pc);
    if (!sender) { toast('Screen sharing needs both of you on the new AeroChat. Call again to try.', { err: true }); return; }
    if (c.screen) return stopCallScreen();
    const st = await grabScreen();
    if (!st) return;
    if (call !== c) { st.getTracks().forEach(t => t.stop()); return; }
    if (c.cam) { stopCam(c); step('screen', { on: false, cam: true }); drawVideo(); }
    const track = st.getVideoTracks()[0];
    track.onended = () => { if (call === c && c.screen === st) stopCallScreen(); };
    await sender.replaceTrack(track).catch(() => {});
    await put(c.pc, SOUND, st.getAudioTracks()[0]);
    c.screen = st;
    step('screen', { on: true });
    drawState();
  }
  function stopCallScreen() {
    const c = call; if (!c || !c.screen) return;
    c.screen.getTracks().forEach(t => t.stop()); c.screen = null;
    const sender = c.pc && videoSender(c.pc);
    if (sender) sender.replaceTrack(null).catch(() => {});
    if (c.pc) put(c.pc, SOUND, null);
    step('screen', { on: false });
    drawState();
  }

  // ---------- voice rooms: everyone in the room links to everyone (up to 10 people). A group call is the same, with the group's id as the room ----------
  let vr = null; // { room, mic, muted, peers: Map lname -> peer, list, screen, ui, ctx, t }
  const vsig = (to, data) => api('voice', { kind: 'sig', to, data }, { quiet: true });
  const vstate = () => vr && api('voice', { kind: 'state', muted: !!vr.muted, screen: !!vr.screen, cam: !!vr.cam, deaf: !!vr.deaf }, { quiet: true });
  // ---------- how loud each person is, for me only; kept on this device. Above 100% goes through an amplifier ----------
  let vols = {}; try { vols = JSON.parse(localStorage.getItem('aeroVols') || '{}') || {}; } catch { /* everybody at 100% */ }
  const volOf = k => (vols[k] >= 0 && vols[k] <= 2 ? vols[k] : 1);
  function setVol(k, v) { if (v === 1) delete vols[k]; else vols[k] = v; keep('aeroVols', JSON.stringify(vols)); const p = vr && vr.peers.get(k); if (p) loud(p, k); }
  function loud(p, k) {
    const v = volOf(k), off = !!(vr && vr.deaf);
    if (p.sound) { p.sound.volume = Math.min(1, v); p.sound.muted = off; }
    if (!p.audio || !p.stream) return;
    if (v > 1 && vr && vr.ctx && !p.amp) {
      try {
        const ctx = vr.ctx, g = ctx.createGain(), out = ctx.createMediaStreamDestination(); ctx.createMediaStreamSource(p.stream).connect(g); g.connect(out);
        p.raw = player(); p.raw.muted = true; p.raw.srcObject = p.stream; playNow(p.raw); // Chrome only feeds the amplifier while a player holds the sound too
        p.amp = g; p.audio.srcObject = out.stream; playNow(p.audio);
      } catch { /* 100% then */ }
    }
    if (p.amp) p.amp.gain.value = v;
    p.audio.volume = p.amp ? 1 : Math.min(1, v); p.audio.muted = off;
  }
  // ---------- push to talk: the microphone is only open while the key is held, and AeroChat is in front ----------
  const PTT = { on: saved('aeroPtt') === 'on', key: saved('aeroPttKey') === 'default' ? 'ControlRight' : saved('aeroPttKey'), held: false, pick: false };
  const pttOn = () => PTT.on && !onPhone();
  const keyName = k => ({ ControlRight: 'Right Ctrl', ControlLeft: 'Left Ctrl', AltRight: 'Right Alt', AltLeft: 'Left Alt', ShiftRight: 'Right Shift', ShiftLeft: 'Left Shift', Backquote: '`', Space: 'Space' }[k] || k.replace(/^(Key|Digit)/, ''));
  function micGate() { const v = vr; if (v) v.mic.getAudioTracks().forEach(t => { t.enabled = !v.muted && !v.deaf && (!pttOn() || PTT.held); }); }
  const typingIn = e => e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && !/^(Control|Alt|Shift|F\d)/.test(e.code); // a letter as the key still types in a text box
  addEventListener('keydown', e => {
    if (PTT.pick) { e.preventDefault(); e.stopPropagation(); PTT.pick = false; if (e.code && e.code !== 'Escape') { PTT.key = e.code; keep('aeroPttKey', e.code); } vDraw(); return; }
    if (vr && pttOn() && e.code === PTT.key && !typingIn(e) && !PTT.held) { PTT.held = true; micGate(); }
  }, true);
  addEventListener('keyup', e => { if (PTT.held && e.code === PTT.key) { PTT.held = false; micGate(); } }, true);
  addEventListener('blur', () => { if (PTT.held) { PTT.held = false; micGate(); } });
  function levelOf(stream) {
    if (!vr || !vr.ctx) return () => 0;
    try {
      const an = vr.ctx.createAnalyser(); an.fftSize = 256;
      vr.ctx.createMediaStreamSource(stream).connect(an);
      const buf = new Uint8Array(an.frequencyBinCount);
      return () => { an.getByteTimeDomainData(buf); let pk = 0; for (const v of buf) pk = Math.max(pk, Math.abs(v - 128)); return pk; };
    } catch { return () => 0; }
  }
  async function joinRoom(room, { cam = false } = {}) {
    if (call) { toast('Hang up your call first.'); return; }
    if (vr && vr.room === room) { if (vr.ui) vr.ui.w.style.zIndex = 99999; if (cam && !vr.cam) vCam(); return; }
    if (vr) leaveRoom();
    if (!window.RTCPeerConnection || !navigator.mediaDevices) { toast('Voice doesn’t work here.', { err: true }); return; }
    let ctx = null; // made during the click, so autoplay rules let it run
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.resume().catch(() => {}); } catch { /* no talk lights */ }
    const drop = m => { if (m) m.getTracks().forEach(t => t.stop()); if (ctx) ctx.close().catch(() => {}); };
    const mic = await getMic();
    if (!mic) return drop(null);
    if (call || vr) return drop(mic);
    const r = await api('voice', { kind: 'join', room });
    if (!r.ok || !r.body) return drop(mic);
    if (r.body.ice) S.ice = r.body.ice;
    const v = vr = { room: r.body.room, mic, muted: false, peers: new Map(), list: r.body.list, ctx };
    v.myLevel = levelOf(mic);
    micGate(); vDraw();
    if (!soundsOff()) tone([523, 784], { gap: .08, dur: .12, type: 'triangle', vol: .05 });
    for (const p of v.list) if (lower(p.name) !== lower(S.me.name)) vOffer(p.name).catch(() => {});
    v.t = setInterval(vTalk, 150);
    if (onChange) onChange();
    if (cam) vCam();
  }
  function vPeer(name, offerer) {
    const v = vr, key = lower(name);
    const old = v.peers.get(key); if (old) vDrop(key);
    const pc = new RTCPeerConnection({ iceServers: ice() });
    const p = { name, pc, pendingIce: [], offerer, tries: old ? old.tries || 0 : 0 };
    v.peers.set(key, p);
    v.mic.getTracks().forEach(t => pc.addTrack(t, v.mic));
    if (offerer) for (const kind of ['video', 'audio', 'video']) pc.addTransceiver(kind, { direction: 'sendrecv' }); // screen, its sound, camera: empty until somebody turns one on
    pc.onicecandidate = e => { if (e.candidate && vr === v) vsig(name, { cand: e.candidate.toJSON() }); };
    pc.ontrack = e => {
      if (vr !== v) return;
      const at = pc.getTransceivers().indexOf(e.transceiver);
      if (e.track.kind === 'video') { if (at === CAM) p.ctrack = e.track; else p.vtrack = e.track; vDraw(); return; }
      if (at === SOUND) { p.sound = player(); useSpeaker(p.sound, saved(SPK_KEY)); p.sound.srcObject = new MediaStream([e.track]); playNow(p.sound); loud(p, key); return; }
      const st = p.stream = e.streams[0] || new MediaStream([e.track]);
      if (!p.audio) { p.audio = player(); useSpeaker(p.audio, saved(SPK_KEY)); }
      p.audio.srcObject = st; playNow(p.audio);
      p.level = levelOf(st); loud(p, key);
    };
    pc.onconnectionstatechange = () => { if (vr === v && v.peers.get(key) === p) { p.bad = pc.connectionState === 'failed'; vDraw(); if (pc.connectionState === 'connected') { p.tries = 0; vLimits(); } else if (p.bad && p.offerer) vAgain(p); } };
    return p;
  }
  function vAgain(p) { // the one who made the first offer makes a new connection: after 2, 4, 8, 16 and 30 seconds, then it stays marked with a warning
    const v = vr, key = lower(p.name); if (p.tries >= 5) return;
    setTimeout(async () => { if (vr !== v || v.peers.get(key) !== p) return; p.tries++; await freshIce(); if (vr === v && v.peers.get(key) === p) vOffer(p.name).catch(() => {}); }, Math.min(30000, 2000 * 2 ** p.tries));
  }
  async function vOffer(name) {
    const v = vr, p = vPeer(name, true);
    await vSendAll(p);
    const offer = await p.pc.createOffer();
    await p.pc.setLocalDescription(offer);
    if (vr === v) vsig(name, { sdp: { type: offer.type, sdp: offer.sdp } });
  }
  async function vSendAll(p) { // what I show right now, for somebody who just came in
    const v = vr; if (!v) return;
    if (v.screen) { await put(p.pc, SCREEN, v.screen.getVideoTracks()[0]); await put(p.pc, SOUND, v.screen.getAudioTracks()[0]); }
    if (v.cam) await put(p.pc, CAM, v.cam.getVideoTracks()[0]);
  }
  function vLimits() { // the more people, the smaller each picture, so ten cameras still fit through a home connection
    const v = vr; if (!v) return; const n = v.peers.size;
    for (const p of v.peers.values()) { limit(p.pc, CAM, n <= 2 ? 600 : n <= 4 ? 300 : 140, n <= 4 ? 1 : 2); limit(p.pc, SCREEN, n <= 2 ? 4000 : n <= 4 ? 2000 : 1100); }
  }
  async function vCam() {
    const v = vr; if (!v || v.busyCam) return;
    if (v.cam) { v.cam.getTracks().forEach(t => t.stop()); v.cam = null; for (const p of v.peers.values()) put(p.pc, CAM, null); vstate(); vDraw(); return; }
    v.busyCam = true; const cam = await getCam('user', true); v.busyCam = false; if (!cam) return;
    if (vr !== v) { cam.getTracks().forEach(t => t.stop()); return; }
    v.cam = cam; cam.getVideoTracks()[0].onended = () => { if (vr === v && v.cam === cam) vCam(); };
    for (const p of v.peers.values()) await put(p.pc, CAM, cam.getVideoTracks()[0]);
    vLimits(); vstate(); vDraw();
  }
  function vDeaf() { // hear nobody, and nobody hears me
    const v = vr; if (!v) return; v.deaf = !v.deaf;
    for (const [k, p] of v.peers) loud(p, k);
    micGate(); vstate(); vDraw();
  }
  async function onVsig(d) {
    const v = vr; if (!v || !d.data) return;
    const key = lower(d.from), data = d.data;
    if (data.sdp && data.sdp.type === 'offer') {
      const p = vPeer(d.from, false);
      await p.pc.setRemoteDescription(data.sdp);
      armVideo(p.pc);
      await vSendAll(p);
      for (const c of p.pendingIce.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
      const ans = await p.pc.createAnswer();
      await p.pc.setLocalDescription(ans);
      if (vr === v) vsig(d.from, { sdp: { type: ans.type, sdp: ans.sdp } });
      return;
    }
    const p = v.peers.get(key); if (!p) return;
    if (data.sdp && data.sdp.type === 'answer') {
      await p.pc.setRemoteDescription(data.sdp);
      for (const c of p.pendingIce.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
    } else if (data.cand) {
      if (!p.pc.remoteDescription) p.pendingIce.push(data.cand);
      else await p.pc.addIceCandidate(data.cand).catch(() => {});
    }
  }
  function vDrop(key) {
    const p = vr && vr.peers.get(key); if (!p) return;
    vr.peers.delete(key);
    try { p.pc.close(); } catch { /* closed */ }
    quiet(p);
    unwatch('v:' + key);
  }
  function quiet(p) { for (const a of [p.audio, p.sound, p.raw]) if (a) { a.srcObject = null; a.remove(); } p.audio = p.sound = p.raw = p.amp = null; }
  function onVoice(d) {
    const v = vr;
    if (!v || d.room !== v.room) return;
    if (d.left || !d.list.some(x => lower(x.name) === lower(S.me.name))) { endRoom(); return; }
    const before = new Set(v.list.map(x => lower(x.name)));
    v.list = d.list;
    const now = new Set(d.list.map(x => lower(x.name)));
    for (const k of [...v.peers.keys()]) if (!now.has(k)) vDrop(k);
    for (const x of d.list) {
      const k = lower(x.name);
      if (!x.screen) unwatch('v:' + k);
      if (!before.has(k) && k !== lower(S.me.name) && !soundsOff()) tone([659], { dur: .1, type: 'triangle', vol: .04 });
    }
    if ([...before].some(k => !now.has(k)) && !soundsOff()) tone([523], { dur: .1, type: 'triangle', vol: .04 });
    vLimits(); vDraw();
  }
  function vDraw() {
    const v = vr; if (!v) return;
    if (!v.ui) {
      const { el: w } = makeWindow('voiceroom', { title: `🎧 ${/^g:/.test(v.room) ? 'Call' : 'Voice'} · ${titleOf(v.room)}`, width: 320, height: 380, x: innerWidth - 310, y: 70, onClose: () => { if (vr === v && !v.ending) leaveRoom(); } });
      w.classList.add('vc', 'vr');
      w.querySelectorAll('.vr-top, .vr-cams, .vr-list, .vc-btns, .vr-ptt, .vc-dev').forEach(n => n.remove());
      // phones: the call fills the screen, with who it is and how long on top; made small it is a bar
      const time = el('span', { class: 'vc-state' }), full = on => { w.classList.toggle('full', on); if (on && document.activeElement) document.activeElement.blur(); dock(); };
      const top = el('div', { class: 'vr-top' }, el('button', { class: 'btn small silver vc-mini', text: '⌄ Chat', title: 'Make the call small', onclick: e => { e.stopPropagation(); full(false); if (/^g:/.test(v.room)) openDM(v.room); } }), el('b', { class: 'vc-name', text: titleOf(v.room) }), time);
      w.addEventListener('click', e => { if (onPhone() && !w.classList.contains('full') && !e.target.closest('button, input')) full(true); });
      if (onPhone()) full(true);
      const cams = el('div', { class: 'vr-cams' }), ptt = el('div', { class: 'vr-ptt' });
      const list = el('ul', { class: 'vr-list' });
      const btns = el('div', { class: 'vc-btns' });
      const micSel = el('select', { title: 'Microphone', onchange: () => pickMic(micSel.value) });
      const spkSel = el('select', { title: 'Speaker', onchange: () => pickSpeaker(spkSel.value) });
      const dev = el('div', { class: 'vc-dev' }, el('label', {}, el('b', { text: '🎤' }), micSel), el('label', {}, el('b', { text: '🔊' }), spkSel));
      w.append(top, cams, list, btns, ptt, dev);
      v.at = v.at || Date.now();
      v.ui = { w, time, cams, tiles: new Map(), list, btns, ptt, micSel, spkSel, rows: new Map() };
      if (sized) sized.observe(w);
      dock();
      fillDevices();
    }
    const { list, btns, rows } = v.ui;
    list.innerHTML = ''; rows.clear();
    for (const x of v.list) {
      const k = lower(x.name), me = k === lower(S.me.name), p = v.peers.get(k);
      const o = S.online && S.online.get(k);
      const ic = el('span', { class: 'ic-wrap' }, iconEl(o ? o.icon : S.iconCache[k], x.name, 24));
      const li = el('li', { 'data-name': k }, ic, el('span', { class: 'nm', text: x.name + (me ? ' (you)' : '') }),
        x.deaf ? el('span', { class: 'tag', title: 'Hears nobody right now', text: '🙉' }) : x.muted ? el('span', { class: 'tag', title: 'Muted', text: '🔇' }) : null,
        p && p.bad ? el('span', { class: 'tag', title: 'Couldn’t connect to them (network or firewall)', text: '⚠️' }) : null,
        x.screen && me ? el('span', { class: 'tag', text: '🖥 sharing' }) : null,
        x.screen && !me && p && p.vtrack ? el('button', { class: 'btn small silver vr-watch', text: '🖥 Watch', onclick: () => watch('v:' + k, `${x.name}’s screen`, p.vtrack) }) : null,
        me ? null : vVol(k, x.name));
      rows.set(k, li);
      list.appendChild(li);
    }
    vTiles();
    const ptt = v.ui.ptt; ptt.innerHTML = '';
    ptt.append(el('label', { class: 'check', title: 'Your microphone is only open while you hold the key. Works while AeroChat is the window in front.' }, el('input', { type: 'checkbox', checked: PTT.on, onchange: e => { PTT.on = e.target.checked; keep('aeroPtt', PTT.on ? 'on' : 'off'); micGate(); vDraw(); } }), 'Push to talk'),
      PTT.on ? el('button', { class: 'btn tiny silver', text: PTT.pick ? 'Press a key…' : 'Hold ' + keyName(PTT.key), title: 'Click, then press the key you want', onclick: e => { e.currentTarget.blur(); PTT.pick = true; vDraw(); } }) : '');
    btns.innerHTML = '';
    if (onPhone()) return btns.append(round('mic', v.muted || v.deaf ? 'Unmute' : 'Mute', 'vr-mute' + (v.muted || v.deaf ? ' on' : ''), vMute, v.muted || v.deaf), round('video', 'Camera', 'vr-cam' + (v.cam ? ' on' : ''), vCam, !v.cam),
      round('speaker', v.deaf ? 'Speaker off' : 'Speaker', 'vr-deaf' + (v.deaf ? ' on' : ''), vDeaf, v.deaf), round('phone', 'Leave', 'red end vr-leave', leaveRoom));
    btns.append(
      el('button', { class: 'btn small silver vr-deaf' + (v.deaf ? ' on' : ''), text: v.deaf ? '🙉 Hear again' : '🎧 Deafen', title: 'Hear nobody, and nobody hears you', onclick: vDeaf }),
      el('button', { class: 'btn small silver vr-cam' + (v.cam ? ' on' : ''), text: v.cam ? '🎥 Camera off' : '🎥 Camera', onclick: vCam }),
      el('button', { class: 'btn small silver vr-mute' + (v.muted ? ' on' : ''), text: v.muted ? '🎤 Unmute' : '🔇 Mute', onclick: vMute }),
      el('button', { class: 'btn small silver vr-share' + (v.screen ? ' on' : ''), text: v.screen ? '🖥 Stop' : '🖥 Share', title: 'Share your screen', onclick: vScreen }),
      el('button', { class: 'btn small red vr-leave', text: 'Leave', onclick: leaveRoom }));
    if (!canShare) btns.querySelector('.vr-share').remove();
  }
  function vVol(k, name) {
    const r = el('input', { type: 'range', class: 'vr-vol', min: 0, max: 200, step: 5, title: `How loud ${name} is for you: ${Math.round(volOf(k) * 100)}%`, 'aria-label': `How loud ${name} is for you` });
    r.value = Math.round(volOf(k) * 100);
    r.oninput = () => { setVol(k, Number(r.value) / 100); r.title = `How loud ${name} is for you: ${r.value}%`; };
    r.ondblclick = () => { r.value = 100; r.oninput(); };
    return r;
  }
  function vTiles() { // cameras, above the list; a tile stays as it is while its picture does, so nothing flickers
    const v = vr, { w, cams, tiles } = v.ui, want = new Map();
    for (const x of v.list) { const k = lower(x.name), me = k === lower(S.me.name), p = v.peers.get(k), t = me ? v.cam && v.cam.getVideoTracks()[0] : x.cam && p && p.ctrack; if (t) want.set(k, { name: x.name, me, t }); }
    for (const [k, o] of [...tiles]) if (!want.has(k) || want.get(k).t !== o.t) { o.box.remove(); tiles.delete(k); }
    for (const [k, o] of want) {
      if (tiles.has(k)) continue;
      const vid = el('video'); vid.autoplay = true; vid.muted = true; vid.playsInline = true; vid.setAttribute('playsinline', ''); vid.srcObject = new MediaStream([o.t]); vid.play().catch(() => {});
      vid.ondblclick = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else if (vid.requestFullscreen) vid.requestFullscreen().catch(() => {}); };
      const box = el('div', { class: o.me ? 'me' : '', 'data-name': k }, vid, el('span', { text: o.me ? 'You' : o.name })); cams.appendChild(box); tiles.set(k, { t: o.t, box });
    }
    for (const [k, li] of v.ui.rows) li.classList.toggle('has-cam', want.has(k));
    const on = want.size > 0, was = w.classList.contains('cams'); w.classList.toggle('cams', on);
    if (on && !was && !onPhone()) { w.style.width = Math.max(w.offsetWidth, Math.min(460, innerWidth - 20)) + 'px'; w.style.height = Math.max(w.offsetHeight, Math.min(560, innerHeight - 90)) + 'px'; w.style.left = Math.max(4, Math.min(w.offsetLeft, innerWidth - 475)) + 'px'; }
    dock();
  }
  function vTalk() {
    const v = vr; if (!v || !v.ui) return;
    const t = fmt(Date.now() - v.at); if (v.ui.time.textContent !== t) v.ui.time.textContent = t;
    for (const [k, li] of v.ui.rows) {
      const me = k === lower(S.me.name), p = v.peers.get(k);
      const lvl = me ? (v.muted ? 0 : v.myLevel()) : (p && p.level ? p.level() : 0);
      li.classList.toggle('talk', lvl > 9);
    }
  }
  function vMute() {
    const v = vr; if (!v) return;
    if (v.deaf) { v.deaf = false; v.muted = false; for (const [k, p] of v.peers) loud(p, k); } else v.muted = !v.muted;
    micGate(); vstate(); vDraw();
  }
  async function vPickMic() {
    const v = vr; const fresh = await getMic(); if (!fresh || vr !== v) { if (fresh) fresh.getTracks().forEach(t => t.stop()); return; }
    const track = fresh.getAudioTracks()[0];
    for (const p of v.peers.values()) { const s = p.pc.getSenders().find(x => x.track && x.track.kind === 'audio'); if (s) await s.replaceTrack(track).catch(() => {}); }
    v.mic.getTracks().forEach(t => t.stop());
    v.mic = fresh; v.myLevel = levelOf(fresh); micGate();
    toast('Microphone switched.');
  }
  async function vScreen() {
    const v = vr; if (!v) return;
    if (v.screen) return vStopScreen();
    const st = await grabScreen();
    if (!st) return;
    if (vr !== v) { st.getTracks().forEach(t => t.stop()); return; }
    const track = st.getVideoTracks()[0];
    track.onended = () => { if (vr === v && v.screen === st) vStopScreen(); };
    v.screen = st;
    for (const p of v.peers.values()) { await put(p.pc, SCREEN, track); await put(p.pc, SOUND, st.getAudioTracks()[0]); }
    vLimits(); vstate(); vDraw();
  }
  function vStopScreen() {
    const v = vr; if (!v || !v.screen) return;
    v.screen.getTracks().forEach(t => t.stop()); v.screen = null;
    for (const p of v.peers.values()) { put(p.pc, SCREEN, null); put(p.pc, SOUND, null); }
    vstate(); vDraw();
  }
  function leaveRoom() {
    if (!vr) return;
    api('voice', { kind: 'leave' }, { quiet: true });
    endRoom();
    if (!soundsOff()) tone([784, 523], { gap: .08, dur: .12, type: 'triangle', vol: .05 });
  }
  function endRoom() {
    const v = vr; if (!v) return;
    v.ending = true; vr = null;
    clearInterval(v.t);
    for (const k of [...v.peers.keys()]) { const p = v.peers.get(k); try { p.pc.close(); } catch { /* closed */ } quiet(p); unwatch('v:' + k); }
    v.mic.getTracks().forEach(t => t.stop());
    if (v.screen) v.screen.getTracks().forEach(t => t.stop());
    if (v.cam) v.cam.getTracks().forEach(t => t.stop());
    if (v.ctx) v.ctx.close().catch(() => {});
    if (v.ui) v.ui.w.close();
    dock();
    if (onChange) onChange();
  }

  // ---------- steps from the other side ----------
  async function onSignal(d) {
    const from = lower(d.from);
    if (d.kind === 'ring') {
      if (call && call.peer === from && call.state === 'out') {
        // We called each other at the same moment: the name later in the alphabet gives way.
        if (lower(S.me.name) < from) return;
        const mine = call.id;
        api('call', { to: d.from, kind: 'hangup', id: mine, swap: true }, { quiet: true });
        call.ending = true; const old = call; call = null;
        clearInterval(old.ring); clearTimeout(old.giveUp);
        if (old.ui) old.ui.w.close();
        call = { id: d.id, peer: from, name: d.from, state: 'in', role: 'callee', mic: old.mic, cam: old.cam, video: old.video, facing: 'user' };
        drawWindow(); markButtons();
        call.state = 'connecting'; drawState();
        const now = call;
        if (!now.mic) { // the microphone was still being opened
          const mic = await getMic(); if (call !== now) { if (mic) mic.getTracks().forEach(t => t.stop()); return; }
          if (!mic) { step('decline'); return finish('Missed call: no microphone'); }
          now.mic = mic;
        }
        makePeer(); step('accept');
        return;
      }
      if (call && call.id === d.id) return; // the same call again, after a reconnect
      if (call || vr) { api('call', { to: d.from, kind: 'busy', id: d.id }, { quiet: true }); toast(`📞 ${d.from} called while you were on another call.`); return; }
      call = { id: d.id, peer: from, name: d.from, state: 'in', role: 'callee', video: !!(d.data && d.data.video), facing: 'user' };
      drawWindow(); markButtons();
      ringLoop('in');
      popup('im', d.from, 'is calling you on AeroChat', () => openDM(d.from));
      const c = call;
      c.giveUp = setTimeout(() => { if (call === c && c.state === 'in') finish(`Missed call from ${d.from}`); }, RING_MS + 5000);
      return;
    }
    const c = call;
    if (!c || c.peer !== from || c.id !== d.id) return;
    switch (d.kind) {
      case 'accept': {
        if (c.state !== 'out') return;
        stopRing(); clearTimeout(c.giveUp);
        c.state = 'connecting'; drawState();
        const pc = makePeer();
        pc.addTransceiver('video', { direction: 'sendrecv' }); // empty until someone shares a screen
        pc.addTransceiver('audio', { direction: 'sendrecv' }); // and its sound
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        if (call === c) step('offer', { type: offer.type, sdp: offer.sdp });
        return;
      }
      case 'offer': {
        if (!c.pc) return;
        await c.pc.setRemoteDescription(d.data);
        armVideo(c.pc);
        await flushIce();
        const ans = await c.pc.createAnswer();
        await c.pc.setLocalDescription(ans);
        if (call === c) step('answer', { type: ans.type, sdp: ans.sdp, n: d.data.n });
        return;
      }
      case 'answer': {
        if (!c.pc || c.pc.signalingState !== 'have-local-offer' || (d.data.n !== undefined && d.data.n !== c.offerN)) return; // the answer to an older try
        await c.pc.setRemoteDescription(d.data);
        await flushIce();
        return;
      }
      case 'restart': return c.state === 'live' ? reconnect(c, true) : undefined;
      case 'ice': return addIce(d.data);
      case 'screen': {
        if (d.data && d.data.cam) { c.theirCam = !!d.data.on; if (c.theirCam) { c.theirScreen = false; unwatch('call'); } drawVideo(); return; }
        c.theirScreen = !!(d.data && d.data.on); if (c.theirScreen) { c.theirCam = false; drawVideo(); }
        if (c.theirScreen && c.vtrack) watch('call', `${c.name}’s screen`, c.vtrack); else if (!c.theirScreen) unwatch('call');
        return;
      }
      case 'decline': return finish(`${c.name} declined the call`);
      case 'busy': return finish(`${c.name} is on another call`);
      case 'hangup': return finish(d.data && d.data.elsewhere ? 'Taken on your other device' : c.state === 'live' ? 'Call ended · ' + fmt(Date.now() - c.liveAt) : c.state === 'in' ? `Missed call from ${c.name}` : `${c.name} hung up`);
    }
  }

  // Leaving the page (quit, reload, sign-off) ends the call on both sides.
  addEventListener('pagehide', () => {
    if (vr && S.session) { try { fetch('/api', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ s: S.session, type: 'voice', kind: 'leave' }) }); } catch { /* leaving anyway */ } }
    if (!call || !S.session) return;
    try { fetch('/api', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ s: S.session, type: 'call', to: call.name, kind: 'hangup', id: call.id }) }); } catch { /* leaving anyway */ }
  });

  return {
    onSignal: d => { onSignal(d).catch(() => { if (call) { step('hangup'); finish('The call hit a problem and ended.', true); } }); },
    start,
    end: () => { if (call) hangUp(); if (vr) leaveRoom(); },
    joinRoom, leaveRoom,
    onVoice,
    onVsig: d => { onVsig(d).catch(() => {}); },
    onHello(d) { // after a reconnect: keep a live voice room, or free a seat the server still holds for us
      if (vr && d.voice !== vr.room) { endRoom(); toast('You were disconnected from voice.'); }
      else if (!vr && d.voice) api('voice', { kind: 'leave' }, { quiet: true });
    },
    get room() { return vr ? { room: vr.room, muted: !!vr.muted, screen: !!vr.screen, cam: !!vr.cam, deaf: !!vr.deaf, open: vr.mic.getAudioTracks().some(t => t.enabled), peers: vr.peers.size } : null; },
    async roomFramesIn() { // for tests: pictures received from cameras and screens
      let n = 0; if (!vr) return 0;
      for (const p of vr.peers.values()) (await p.pc.getStats()).forEach(r => { if (r.type === 'inbound-rtp' && r.kind === 'video') n += r.framesDecoded || 0; });
      return n;
    },
    async roomBytesIn() { // for tests
      let n = 0; if (!vr) return 0;
      for (const p of vr.peers.values()) (await p.pc.getStats()).forEach(r => { if (r.type === 'inbound-rtp' && r.kind === 'audio') n += r.bytesReceived || 0; });
      return n;
    },
    buttons(name) { // at the top right of a DM, as in WhatsApp: video call, then voice call
      const on = call && call.peer === lower(name), b = (icon, title, cls, video) => el('button', { type: 'button', class: 'dm-ic ' + cls + (on && !!call.video === video ? ' live' : ''), title, 'aria-label': title, onclick: e => { e.stopPropagation(); start(name, video); } }, svg(icon));
      return [b('video', 'Video call', 'vc-vcall', true), b('phone', 'Voice call', 'vc-call', false)];
    },
    async framesIn() { // for tests: pictures of their camera received
      if (!call || !call.pc) return 0;
      let n = 0; (await call.pc.getStats()).forEach(r => { if (r.type === 'inbound-rtp' && r.kind === 'video') n += r.framesDecoded || 0; });
      return n;
    },
    async bytesIn() { // for tests: audio bytes received so far
      if (!call || !call.pc) return 0;
      let n = 0; (await call.pc.getStats()).forEach(r => { if (r.type === 'inbound-rtp' && r.kind === 'audio') n += r.bytesReceived || 0; });
      return n;
    },
    get active() { return call ? { name: call.name, state: call.state, muted: !!call.muted } : null; },
  };
};
