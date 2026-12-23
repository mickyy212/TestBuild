// AeroChat voice calls: 1-on-1, peer-to-peer audio (WebRTC), open mic with a mute button.
// The chat server only relays the call steps (api type 'call', live event 'call');
// the sound itself goes straight between the two PCs. There is no relay (TURN) server,
// so a few strict networks can't connect: the call then ends with a clear note.
window.AeroVoice = function AeroVoice({ api, el, S, toast, tone, makeWindow, openIM, ims, openDM, dmWins, isFriendN, iconEl, lower, onChange }) {
  // STUN, plus the chat server's TURN relay when it has one (sent with 'hello'), for strict networks.
  const ice = () => (S.ice && S.ice.length ? S.ice : [{ urls: 'stun:stun.l.google.com:19302' }]);
  const RING_MS = 40000;        // give up on an unanswered call
  const DROP_MS = 8000;         // a dropped connection gets this long to come back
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
    .vc .vc-mini { display: none; }
    .dm .dm-call, .dc-dmpart .dm-call { display: inline-flex; gap: 6px; align-items: center; background: rgba(255,255,255,.9); border: 1px solid rgba(0,60,110,.2); border-radius: 6px; padding: 3px 8px; color: #1e5a34; }
    .dm .dm-call.missed, .dc-dmpart .dm-call.missed { color: #b3261e; }
    .im-tools .fbtn.vc-call.live { background: #c8f7cf; border-radius: 3px; }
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
  function note(name, text) {
    const w = ims.get(lower(name));
    if (!w) return;
    w.log.appendChild(el('div', { class: 'note', text: '📞 ' + text }));
    w.log.scrollTop = w.log.scrollHeight;
  }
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
    for (const [k, w] of [...ims, ...dmWins]) {
      const b = w.el.querySelector('.vc-call');
      if (b) b.classList.toggle('live', !!call && call.peer === k);
    }
  }

  // ---------- the call window ----------
  function drawWindow() {
    const c = call;
    const { el: w } = makeWindow('voicecall', { title: `Call with ${c.name}`, width: 320, height: 236, x: innerWidth - 330, y: 70, onClose: () => { if (call === c && !c.ending) hangUp(); } });
    w.classList.add('vc');
    w.querySelectorAll('.vc-body, .vc-btns, .vc-dev').forEach(n => n.remove());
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
    w.append(body, btns, dev);
    body.append(el('button', { class: 'btn small silver vc-mini', text: '⌄ Chat', title: 'Make the call small', onclick: e => { e.stopPropagation(); full(false); if (isFriendN(c.name)) openDM(c.name); } }));
    body.onclick = () => { if (onPhone() && !w.classList.contains('full')) full(true); };
    c.ui = { w, state, bars, btns, micSel, spkSel };
    if (sized) sized.observe(w);
    full(true);
    fillDevices();
    drawState();
  }
  function drawState() {
    const c = call; if (!c || !c.ui) return;
    const { w, state, btns } = c.ui;
    w.classList.toggle('ringing', c.state === 'in');
    w.classList.toggle('off', c.muted);
    state.textContent = { out: c.rings ? 'Ringing…' : 'Calling…', in: 'is calling you…', connecting: 'Connecting…', live: (c.muted ? '🔇 Muted · ' : '🎤 ') + fmt(Date.now() - c.liveAt) }[c.state];
    btns.innerHTML = '';
    if (c.state === 'in') {
      btns.append(el('button', { class: 'btn small green', text: '📞 Answer', onclick: answer }),
        el('button', { class: 'btn small red', text: 'Decline', onclick: decline }));
    } else {
      if (c.state !== 'out') btns.append(el('button', { class: 'btn small silver' + (c.muted ? ' on' : ''), text: c.muted ? '🎤 Unmute' : '🔇 Mute', onclick: toggleMute }));
      if (c.state === 'live') btns.append(el('button', { class: 'btn small silver vc-share' + (c.screen ? ' on' : ''), text: c.screen ? '🖥 Stop' : '🖥 Share', title: 'Share your screen', onclick: toggleScreen }));
      if (!canShare) btns.querySelector('.vc-share')?.remove();
      btns.append(el('button', { class: 'btn small red', text: c.state === 'out' ? 'Cancel' : 'Hang Up', onclick: hangUp }));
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
    if (vr) { for (const p of vr.peers.values()) if (p.audio) useSpeaker(p.audio, id); return; }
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
      if (e.track.kind === 'video') { c.vtrack = e.track; if (c.theirScreen) watch('call', `${c.name}’s screen`, c.vtrack); return; }
      if (!c.audio) { c.audio = player(); useSpeaker(c.audio, saved(SPK_KEY)); }
      c.audio.srcObject = e.streams[0] || new MediaStream([e.track]);
      playNow(c.audio);
      meter(e.streams[0] || new MediaStream([e.track]));
    };
    pc.onconnectionstatechange = () => {
      if (call !== c) return;
      const st = pc.connectionState;
      if (st === 'connected') {
        clearTimeout(c.dropT); c.dropT = null;
        if (c.state !== 'live') { c.state = 'live'; c.liveAt = Date.now(); c.tick = setInterval(drawState, 1000); note(c.name, 'Call started'); drawState(); }
      } else if (st === 'failed') {
        step('hangup'); finish(c.state === 'live' ? 'Call dropped' : 'Couldn’t connect the call. A network or firewall may be blocking it.', true);
      } else if (st === 'disconnected' && !c.dropT) {
        c.dropT = setTimeout(() => { if (call === c && pc.connectionState !== 'connected') { step('hangup'); finish('Call dropped', true); } }, DROP_MS);
      }
    };
    return pc;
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
  async function start(name) {
    if (call) { toast(call.peer === lower(name) ? 'You’re already on a call with them.' : 'Hang up your current call first.'); return; }
    if (vr) { toast('Leave the voice room first.'); return; }
    if (!window.RTCPeerConnection || !navigator.mediaDevices) { toast('Voice calls don’t work here.', { err: true }); return; }
    const c = call = { id: newId(), peer: lower(name), name, state: 'out', role: 'caller' };
    drawWindow(); markButtons();
    const mic = await getMic();
    if (call !== c) { if (mic) mic.getTracks().forEach(t => t.stop()); return; }
    if (!mic) return finish(null);
    c.mic = mic;
    fillDevices(); // names show once the mic is allowed
    const r = await api('call', { to: name, kind: 'ring', id: c.id });
    if (call !== c) return;
    if (!r.ok) return finish(null);
    c.rings = !(r.body && r.body.waiting); drawState(); // waiting: they aren't on, their phone got a notification
    note(name, `Calling ${name}…`);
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
    clearInterval(c.ring); clearInterval(c.tick); clearInterval(c.meterT); clearTimeout(c.giveUp); clearTimeout(c.dropT);
    if (c.mic) c.mic.getTracks().forEach(t => t.stop());
    if (c.screen) c.screen.getTracks().forEach(t => t.stop());
    unwatch('call');
    if (c.pc) { try { c.pc.close(); } catch { /* closed */ } }
    if (c.audio) { c.audio.srcObject = null; c.audio.remove(); }
    if (c.meterCtx) c.meterCtx.close().catch(() => {});
    if (c.ui) c.ui.w.close();
    dock();
    if (text) { note(c.name, text); if (err) toast(text, { err: true, ms: 6000 }); }
    if (text && !err && c.state === 'out') tone([480, 360], { gap: .2, dur: .25, type: 'triangle', vol: .06 });
    markButtons();
  }

  // ---------- screen sharing (calls and voice rooms) ----------
  const watching = new Map(); // id -> window showing someone's screen
  function videoSender(pc) { const t = pc.getTransceivers().find(x => x.receiver.track && x.receiver.track.kind === 'video'); return t && t.sender; }
  function armVideo(pc) { for (const t of pc.getTransceivers()) if (t.receiver.track && t.receiver.track.kind === 'video' && t.direction !== 'stopped') t.direction = 'sendrecv'; }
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
      let picked = null;
      const { el: w } = makeWindow('screenpick', { title: 'Share your screen', width: 560, height: 420, onClose: () => done(picked) });
      w.classList.add('vc-pick');
      w.querySelectorAll('.vc-grid').forEach(n => n.remove());
      const grid = el('div', { class: 'vc-grid' });
      for (const x of list) grid.appendChild(el('button', { class: 'vc-src', title: x.name, onclick: () => { picked = x.id; w.close(); } }, el('img', { src: x.thumb, alt: '' }), el('span', { text: x.name })));
      w.appendChild(grid);
    });
  }
  async function grabScreen() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) { toast('Screen sharing doesn’t work here.', { err: true }); return null; }
    if (window.aero && !window.aero.screenSources) { toast('Update the AeroChat app to share your screen (the web page works too).', { err: true, ms: 6000 }); return null; }
    try {
      if (window.aero) { const id = await pickSource(); if (!id) return null; await window.aero.pickScreen(id); }
      return await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 15, max: 30 } }, audio: false });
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
    const track = st.getVideoTracks()[0];
    track.onended = () => { if (call === c && c.screen === st) stopCallScreen(); };
    await sender.replaceTrack(track).catch(() => {});
    c.screen = st;
    step('screen', { on: true });
    note(c.name, 'You’re sharing your screen');
    drawState();
  }
  function stopCallScreen() {
    const c = call; if (!c || !c.screen) return;
    c.screen.getTracks().forEach(t => t.stop()); c.screen = null;
    const sender = c.pc && videoSender(c.pc);
    if (sender) sender.replaceTrack(null).catch(() => {});
    step('screen', { on: false });
    drawState();
  }

  // ---------- voice rooms: everyone in the room links to everyone (fine up to ~8 people) ----------
  let vr = null; // { room, mic, muted, peers: Map lname -> peer, list, screen, ui, ctx, t }
  const vsig = (to, data) => api('voice', { kind: 'sig', to, data }, { quiet: true });
  const vstate = () => vr && api('voice', { kind: 'state', muted: !!vr.muted, screen: !!vr.screen }, { quiet: true });
  function levelOf(stream) {
    if (!vr || !vr.ctx) return () => 0;
    try {
      const an = vr.ctx.createAnalyser(); an.fftSize = 256;
      vr.ctx.createMediaStreamSource(stream).connect(an);
      const buf = new Uint8Array(an.frequencyBinCount);
      return () => { an.getByteTimeDomainData(buf); let pk = 0; for (const v of buf) pk = Math.max(pk, Math.abs(v - 128)); return pk; };
    } catch { return () => 0; }
  }
  async function joinRoom(room) {
    if (call) { toast('Hang up your call first.'); return; }
    if (vr && vr.room === room) { if (vr.ui) vr.ui.w.style.zIndex = 99999; return; }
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
    vDraw();
    if (!soundsOff()) tone([523, 784], { gap: .08, dur: .12, type: 'triangle', vol: .05 });
    for (const p of v.list) if (lower(p.name) !== lower(S.me.name)) vOffer(p.name).catch(() => {});
    v.t = setInterval(vTalk, 150);
    if (onChange) onChange();
  }
  function vPeer(name, offerer) {
    const v = vr, key = lower(name);
    const old = v.peers.get(key); if (old) vDrop(key);
    const pc = new RTCPeerConnection({ iceServers: ice() });
    const p = { name, pc, pendingIce: [] };
    v.peers.set(key, p);
    v.mic.getTracks().forEach(t => pc.addTrack(t, v.mic));
    if (offerer) pc.addTransceiver('video', { direction: 'sendrecv' });
    pc.onicecandidate = e => { if (e.candidate && vr === v) vsig(name, { cand: e.candidate.toJSON() }); };
    pc.ontrack = e => {
      if (vr !== v) return;
      if (e.track.kind === 'video') { p.vtrack = e.track; vDraw(); return; }
      const st = e.streams[0] || new MediaStream([e.track]);
      if (!p.audio) { p.audio = player(); useSpeaker(p.audio, saved(SPK_KEY)); }
      p.audio.srcObject = st; playNow(p.audio);
      p.level = levelOf(st);
    };
    pc.onconnectionstatechange = () => { if (vr === v && v.peers.get(key) === p) { p.bad = pc.connectionState === 'failed'; vDraw(); } };
    return p;
  }
  async function vOffer(name) {
    const v = vr, p = vPeer(name, true);
    if (v.screen) { const s = videoSender(p.pc); if (s) await s.replaceTrack(v.screen.getVideoTracks()[0]).catch(() => {}); }
    const offer = await p.pc.createOffer();
    await p.pc.setLocalDescription(offer);
    if (vr === v) vsig(name, { sdp: { type: offer.type, sdp: offer.sdp } });
  }
  async function onVsig(d) {
    const v = vr; if (!v || !d.data) return;
    const key = lower(d.from), data = d.data;
    if (data.sdp && data.sdp.type === 'offer') {
      const p = vPeer(d.from, false);
      await p.pc.setRemoteDescription(data.sdp);
      armVideo(p.pc);
      if (v.screen) { const s = videoSender(p.pc); if (s) await s.replaceTrack(v.screen.getVideoTracks()[0]).catch(() => {}); }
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
    if (p.audio) p.audio.srcObject = null;
    unwatch('v:' + key);
  }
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
    vDraw();
  }
  function vDraw() {
    const v = vr; if (!v) return;
    if (!v.ui) {
      const { el: w } = makeWindow('voiceroom', { title: `🎧 Voice · ${v.room}`, width: 300, height: 330, x: innerWidth - 310, y: 70, onClose: () => { if (vr === v && !v.ending) leaveRoom(); } });
      w.classList.add('vc', 'vr');
      w.querySelectorAll('.vr-list, .vc-btns, .vc-dev').forEach(n => n.remove());
      const list = el('ul', { class: 'vr-list' });
      const btns = el('div', { class: 'vc-btns' });
      const micSel = el('select', { title: 'Microphone', onchange: () => pickMic(micSel.value) });
      const spkSel = el('select', { title: 'Speaker', onchange: () => pickSpeaker(spkSel.value) });
      const dev = el('div', { class: 'vc-dev' }, el('label', {}, el('b', { text: '🎤' }), micSel), el('label', {}, el('b', { text: '🔊' }), spkSel));
      w.append(list, btns, dev);
      v.ui = { w, list, btns, micSel, spkSel, rows: new Map() };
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
        x.muted ? el('span', { class: 'tag', title: 'Muted', text: '🔇' }) : null,
        p && p.bad ? el('span', { class: 'tag', title: 'Couldn’t connect to them (network or firewall)', text: '⚠️' }) : null,
        x.screen && me ? el('span', { class: 'tag', text: '🖥 sharing' }) : null,
        x.screen && !me && p && p.vtrack ? el('button', { class: 'btn small silver vr-watch', text: '🖥 Watch', onclick: () => watch('v:' + k, `${x.name}’s screen`, p.vtrack) }) : null);
      rows.set(k, li);
      list.appendChild(li);
    }
    btns.innerHTML = '';
    btns.append(
      el('button', { class: 'btn small silver vr-mute' + (v.muted ? ' on' : ''), text: v.muted ? '🎤 Unmute' : '🔇 Mute', onclick: vMute }),
      el('button', { class: 'btn small silver vr-share' + (v.screen ? ' on' : ''), text: v.screen ? '🖥 Stop' : '🖥 Share', title: 'Share your screen', onclick: vScreen }),
      el('button', { class: 'btn small red vr-leave', text: 'Leave', onclick: leaveRoom }));
    if (!canShare) btns.querySelector('.vr-share').remove();
  }
  function vTalk() {
    const v = vr; if (!v || !v.ui) return;
    for (const [k, li] of v.ui.rows) {
      const me = k === lower(S.me.name), p = v.peers.get(k);
      const lvl = me ? (v.muted ? 0 : v.myLevel()) : (p && p.level ? p.level() : 0);
      li.classList.toggle('talk', lvl > 9);
    }
  }
  function vMute() {
    const v = vr; if (!v) return;
    v.muted = !v.muted;
    v.mic.getAudioTracks().forEach(t => { t.enabled = !v.muted; });
    vstate(); vDraw();
  }
  async function vPickMic() {
    const v = vr; const fresh = await getMic(); if (!fresh || vr !== v) { if (fresh) fresh.getTracks().forEach(t => t.stop()); return; }
    const track = fresh.getAudioTracks()[0]; track.enabled = !v.muted;
    for (const p of v.peers.values()) { const s = p.pc.getSenders().find(x => x.track && x.track.kind === 'audio'); if (s) await s.replaceTrack(track).catch(() => {}); }
    v.mic.getTracks().forEach(t => t.stop());
    v.mic = fresh; v.myLevel = levelOf(fresh);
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
    for (const p of v.peers.values()) { const s = videoSender(p.pc); if (s) await s.replaceTrack(track).catch(() => {}); }
    vstate(); vDraw();
  }
  function vStopScreen() {
    const v = vr; if (!v || !v.screen) return;
    v.screen.getTracks().forEach(t => t.stop()); v.screen = null;
    for (const p of v.peers.values()) { const s = videoSender(p.pc); if (s) s.replaceTrack(null).catch(() => {}); }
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
    for (const k of [...v.peers.keys()]) { const p = v.peers.get(k); try { p.pc.close(); } catch { /* closed */ } if (p.audio) { p.audio.srcObject = null; p.audio.remove(); } unwatch('v:' + k); }
    v.mic.getTracks().forEach(t => t.stop());
    if (v.screen) v.screen.getTracks().forEach(t => t.stop());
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
        call = { id: d.id, peer: from, name: d.from, state: 'in', role: 'callee', mic: old.mic };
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
      if (call || vr) { api('call', { to: d.from, kind: 'busy', id: d.id }, { quiet: true }); note(d.from, `Missed call from ${d.from} (you were on another call)`); return; }
      call = { id: d.id, peer: from, name: d.from, state: 'in', role: 'callee' };
      if (!isFriendN(d.from)) openIM(d.from); // a friend's call is kept in the DMs: nothing opens over what you are doing
      note(d.from, `${d.from} is calling…`);
      drawWindow(); markButtons();
      ringLoop('in');
      if (window.aero) window.aero.notify('im', d.from, 'is calling you on AeroChat');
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
        if (call === c) step('answer', { type: ans.type, sdp: ans.sdp });
        return;
      }
      case 'answer': {
        if (!c.pc) return;
        await c.pc.setRemoteDescription(d.data);
        await flushIce();
        return;
      }
      case 'ice': return addIce(d.data);
      case 'screen': {
        c.theirScreen = !!(d.data && d.data.on);
        if (c.theirScreen && c.vtrack) watch('call', `${c.name}’s screen`, c.vtrack); else if (!c.theirScreen) unwatch('call');
        note(c.name, c.theirScreen ? `${c.name} is sharing their screen` : `${c.name} stopped sharing`);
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
    get room() { return vr ? { room: vr.room, muted: !!vr.muted, screen: !!vr.screen, peers: vr.peers.size } : null; },
    async roomBytesIn() { // for tests
      let n = 0; if (!vr) return 0;
      for (const p of vr.peers.values()) (await p.pc.getStats()).forEach(r => { if (r.type === 'inbound-rtp' && r.kind === 'audio') n += r.bytesReceived || 0; });
      return n;
    },
    button(name) {
      const b = el('button', { class: 'fbtn vc-call', title: 'Call: start a voice call', text: '📞', onclick: () => start(name) });
      if (call && call.peer === lower(name)) b.classList.add('live');
      return b;
    },
    async bytesIn() { // for tests: audio bytes received so far
      if (!call || !call.pc) return 0;
      let n = 0; (await call.pc.getStats()).forEach(r => { if (r.type === 'inbound-rtp' && r.kind === 'audio') n += r.bytesReceived || 0; });
      return n;
    },
    get active() { return call ? { name: call.name, state: call.state, muted: !!call.muted } : null; },
  };
};
