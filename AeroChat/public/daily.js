// Stage 45, "daily chat": what a group of friends misses when they come from WhatsApp or Discord.
// Messages that didn't send, pop-ups on a computer, photos made smaller, videos and sound in the chat, voice messages,
// read receipts, the "new messages" line, older messages, ringing group calls, GIFs, the chat's own emoji, and the simple view.
// app.js makes one of these and calls it; the calls and voice rooms themselves are in voice.js.
window.AeroDaily = function AeroDaily({ S, api, el, $, toast, lower, tone, makeWindow, sfx, showPop, closePop, menu, ask, dmWins, groupOf, groupTitle, convTitle, openDM, joinRoom, addLine, roomLine, picSend, voice, fmtSize, saveSettings, blocked, save }) {
  const html = document.documentElement, onPhone = () => html.classList.contains('phone'), enc = encodeURIComponent;
  const prefs = () => (S.settings && S.settings.prefs) || {};
  const cid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

  // ---------- is somebody looking at this page? ----------
  let lastUse = Date.now();
  const attentive = () => !document.hidden && Date.now() - lastUse < 120000;
  const toRead = new Set(); // DMs on the screen that nobody has looked at yet
  function used() {
    const was = attentive(); lastUse = Date.now();
    if (!was || toRead.size) flushRead();
    if (!was) { roomMark = false; for (const w of dmWins.values()) w.marked = false; }
  }
  for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'click', 'input', 'touchstart']) addEventListener(ev, used, { passive: true, capture: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) used(); });
  let readT = null;
  function flushRead() {
    if (!toRead.size || document.hidden) return;
    clearTimeout(readT);
    readT = setTimeout(() => { if (!attentive()) return; for (const n of toRead) { const w = dmWins.get(lower(n)); if (w) { api('dmread', { with: n }, { quiet: true }); if (w.wasRead) w.wasRead(); } } toRead.clear(); }, 800);
  }
  function readDM(name) { toRead.add(name); if (attentive()) flushRead(); }

  // ---------- pop-ups: Windows notifications from the desktop app, or from the browser when the page is in the background ----------
  const POP = 'aeroPops';
  const canPop = () => !window.aero && !onPhone() && 'Notification' in window && window.isSecureContext;
  const popOn = () => canPop() && Notification.permission === 'granted' && localStorage.getItem(POP) !== 'off';
  function popup(kind, from, text, open) {
    if (S.status === 'busy') return;
    if (window.aero) return window.aero.notify(kind === 'msg' && prefs().popRooms !== false ? 'alert' : kind, from, text || '');
    if (!popOn() || (!document.hidden && document.hasFocus())) return;
    try {
      const n = new Notification(kind === 'im' ? `DM from ${from}` : from, { body: String(text || '').slice(0, 200), icon: '/art/app-192.png', tag: kind + ':' + from, silent: true });
      n.onclick = () => { window.focus(); n.close(); if (open) open(); };
    } catch { /* a browser that only allows them from a service worker */ }
  }
  function popPane(p) { // in Preferences, Sounds
    if (onPhone()) return;
    p.appendChild(el('p', { class: 'hint', style: { marginTop: '14px' }, text: 'Pop-ups on this computer' }));
    if (canPop()) {
      const b = el('button', { class: 'btn small', id: 'popBtn' }), note = el('p', { class: 'hint' });
      const upd = () => { const st = Notification.permission; b.style.display = st === 'denied' ? 'none' : ''; b.textContent = popOn() ? '🔔 Pop-ups are on: turn off' : '🔔 Turn on pop-ups';
        note.textContent = st === 'denied' ? 'Your browser blocks pop-ups from AeroChat. Allow notifications for this site in the browser’s settings.' : 'While AeroChat is open in a tab behind other windows, new messages and calls show up in the corner of your screen.'; };
      b.onclick = async () => { if (popOn()) localStorage.setItem(POP, 'off'); else { localStorage.removeItem(POP); await Notification.requestPermission(); } upd(); };
      upd(); p.append(note, b);
    }
    p.appendChild(el('label', { class: 'check', style: { marginTop: '8px' } }, el('input', { type: 'checkbox', id: 'popRoomsIn', checked: prefs().popRooms !== false, onchange: e => { prefs().popRooms = e.target.checked; saveSettings(); } }), 'Also for every message in the room I am in (not only @mentions)'));
  }

  // ---------- room messages that didn't send: they stay in the chat with Try again, and go out by themselves when the connection is back ----------
  const OUT = 'aeroUnsent';
  let out = []; try { out = JSON.parse(localStorage.getItem(OUT) || '[]').filter(x => Date.now() - x.ts < 86400000); } catch { /* none */ }
  const keepOut = () => { try { localStorage.setItem(OUT, JSON.stringify(out.slice(-30))); } catch { /* only until the next reload */ } };
  const mineHere = x => S.me && x.me === lower(S.me.name) && x.room === S.room;
  function unsentLine(x) {
    const line = el('div', { class: 'line mine unsent', 'data-cid': x.cid }, el('span', { class: 'who', text: S.me.name + ': ' }), el('span', { class: 'msg-body', text: x.text }),
      el('span', { class: 'unsent-bar' }, el('b', { text: 'Not sent' }), el('button', { class: 'btn tiny green', text: 'Try again', onclick: () => sendOut(x) }),
        el('button', { class: 'btn tiny silver', text: 'Delete', onclick: () => { out = out.filter(y => y !== x); keepOut(); line.remove(); } })));
    return line;
  }
  function drawUnsent() {
    const log = $('log'); log.querySelectorAll('.line.unsent').forEach(n => n.remove());
    const L = out.filter(mineHere); for (const x of L) log.appendChild(unsentLine(x)); if (L.length) log.scrollTop = log.scrollHeight;
  }
  async function sendOut(x) {
    if (x.busy || !mineHere(x)) return; x.busy = true;
    const r = await api('say', { text: x.text, style: x.style, reply: x.reply, cid: x.cid }, { quiet: true, ms: 15000 }); x.busy = false;
    if (r.ok) { out = out.filter(y => y !== x); keepOut(); drawUnsent(); return; }
    if (r.status && r.body && r.body.error) toast(r.body.error, { err: true });
  }
  async function say(text, reply) {
    const x = { cid: cid(), me: lower(S.me.name), room: S.room, text, reply, style: { ...S.settings.style }, ts: Date.now() };
    const r = await api('say', { text, style: x.style, reply, cid: x.cid }, { quiet: true, ms: 15000 });
    if (r.ok) return;
    if (r.status && r.status < 500 && r.status !== 401) { // the server said no: the words go back into the box
      toast((r.body && r.body.error) || 'Something went wrong.', { err: true });
      const box = $('msgIn'); if (!box.value.trim()) { box.value = text; box.focus(); return; }
    } else toast('Not sent: can’t reach the chat server. AeroChat tries again when it is back.', { err: true, ms: 5000 });
    out.push(x); keepOut(); drawUnsent();
  }
  // after (re)entering a room: the recent ones go by themselves, one after the other; older ones wait for a tap
  async function retry() { drawUnsent(); for (const x of out.filter(mineHere)) if (Date.now() - x.ts < 15 * 60000) { await sendOut(x); await new Promise(ok => setTimeout(ok, 700)); } }

  // ---------- the "new messages" line ----------
  let roomMark = false;
  const newLine = () => el('div', { class: 'new-line', role: 'separator' }, el('span', { text: 'New messages' }));
  const clearLine = log => log.querySelectorAll('.new-line').forEach(n => n.remove());
  function markBefore(log, line) { clearLine(log); if (line) line.before(newLine()); }
  function liveLine(log, line, key) { // somebody else wrote and nobody was looking: the line goes above the first of those
    if (attentive()) return;
    if (key ? key.marked : roomMark) return;
    if (key) key.marked = true; else roomMark = true;
    markBefore(log, line);
  }
  function enteredRoom(d) { // history is drawn: the line, and older messages above
    const log = $('log'), me = lower(S.me.name);
    roomMark = false;
    const first = d.seen ? [...log.querySelectorAll('.line[data-id]')].find(n => n._m && n._m.ts > d.seen && lower(n._m.from) !== me) : null;
    const last = d.history[0]; S.top = last ? { id: last.id, ts: last.ts } : null; S.moreRoom = !!d.more && !!S.top;
    drawMore();
    if (first) { markBefore(log, first); const l = log.querySelector('.new-line'); if (l && log.scrollHeight - l.offsetTop > log.clientHeight) log.scrollTop = Math.max(0, l.offsetTop - log.offsetTop - 30); }
    retry();
  }

  // ---------- older messages in a room: scroll to the top ----------
  function drawMore() {
    const log = $('log'), old = log.querySelector('.room-more'); if (old) old.remove();
    if (S.moreRoom) log.prepend(el('button', { class: 'btn tiny silver dm-more room-more', text: 'Show older messages', onclick: loadOlder }));
  }
  let loading = false;
  async function loadOlder() {
    if (loading || !S.moreRoom || !S.top) return; loading = true;
    const room = S.room, log = $('log'), r = await api('roomhist', { before: S.top.id, ts: S.top.ts }, { quiet: true });
    loading = false; if (!r.ok || S.room !== room) return;
    const h0 = log.scrollHeight, t0 = log.scrollTop, frag = document.createDocumentFragment(), L = r.body.list;
    for (const m of L) { if (['join', 'leave'].includes(m.sys) || (m.sys === 'galaxy' && !m.who) || (!m.sys && blocked(m.from)) || log.querySelector(`.line[data-id="${CSS.escape(m.id)}"]`)) continue; frag.appendChild(roomLine(m)); }
    if (L.length) S.top = { id: L[0].id, ts: L[0].ts };
    S.moreRoom = r.body.more && L.length > 0;
    const b = log.querySelector('.room-more'); if (b) b.remove();
    log.prepend(frag); drawMore();
    log.scrollTop = t0 + log.scrollHeight - h0;
  }
  let scrolledAt = 0;
  $('log').addEventListener('scroll', () => { if ($('log').scrollTop < 40 && Date.now() - scrolledAt > 800 && attentive()) { scrolledAt = Date.now(); loadOlder(); } }, { passive: true });

  // ---------- photos: made smaller before they are sent (this also drops where the photo was taken) ----------
  const SIDE = 2048;
  async function shrink(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 400 * 1024) return file;
    const u = URL.createObjectURL(file);
    try {
      const im = new Image(); await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = u; });
      const k = Math.min(1, SIDE / Math.max(im.naturalWidth, im.naturalHeight)), c = el('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      const to = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp'; // webp keeps what is see-through
      const b = await new Promise(ok => c.toBlob(ok, to, .85));
      return b && b.size < file.size && /^image\/(jpeg|webp|png)$/.test(b.type) ? new File([b], file.name || 'picture', { type: b.type }) : file;
    } catch { return file; } finally { URL.revokeObjectURL(u); }
  }

  // ---------- sending files, videos and voice messages ----------
  const MAX = 500 * 1024 * 1024;
  function sendFile(file, where, ups, { voice: secs = 0, reply, label } = {}) { // where: { room } or { to }
    if (!file.size) return toast(`${file.name || 'That file'} is empty.`, { err: true });
    if (file.size > MAX) return toast(`${file.name} is over 500 MB.`, { err: true });
    const name = label || file.name || 'file', bar = el('i'), pct = el('span', { class: 'sz', text: '0%' }), cancel = el('button', { class: 'btn tiny silver', text: 'Cancel' });
    const row = el('div', { class: 'dm-up' }, el('span', { text: `📤 ${name}` }), el('span', { class: 'dm-bar' }, bar), pct, cancel); ups.appendChild(row);
    const go = () => {
      const x = new XMLHttpRequest();
      x.open('POST', `/dmfile?s=${enc(S.session)}&${where.room ? 'room=' + enc(where.room) : 'to=' + enc(where.to)}&name=${enc(file.name || 'file')}${secs ? '&voice=' + secs : ''}${reply ? '&reply=' + enc(reply) : ''}`);
      x.upload.onprogress = e => { if (e.lengthComputable) { const p = Math.round(e.loaded / e.total * 100); bar.style.width = p + '%'; pct.textContent = p + '%'; } };
      const bad = m => { toast(m, { err: true }); pct.textContent = 'not sent'; cancel.textContent = 'Delete'; if (!row.querySelector('.again')) cancel.before(el('button', { class: 'btn tiny green again', text: 'Try again', onclick: e => { e.currentTarget.remove(); pct.textContent = '0%'; cancel.textContent = 'Cancel'; go(); } })); };
      x.onload = () => { if (x.status === 200) return row.remove(); let m = 'Could not send the file.'; try { m = JSON.parse(x.responseText).error || m; } catch { /* not json */ } bad(m); };
      x.onerror = () => bad(`${name} did not send (connection lost).`);
      cancel.onclick = () => { x.abort(); row.remove(); };
      x.send(file);
    };
    go();
  }

  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const VOICE_TYPES = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
  let rec = null; // the one voice message being recorded
  async function record(where, ups, reply) {
    if (rec) return rec.send();
    if (!window.MediaRecorder || !navigator.mediaDevices) return toast('Voice messages don’t work in this browser.', { err: true });
    let mic; try { let id = 'default'; try { id = localStorage.getItem('aeroMic') || 'default'; } catch { /* default */ } mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, ...(id !== 'default' ? { deviceId: id } : {}) } }); }
    catch (e) { return toast(e && e.name === 'NotAllowedError' ? 'AeroChat isn’t allowed to use your microphone. Allow it in your browser or phone settings.' : 'No microphone was found.', { err: true, ms: 6000 }); }
    if (rec) { mic.getTracks().forEach(t => t.stop()); return; }
    const type = VOICE_TYPES.find(t => MediaRecorder.isTypeSupported(t)), mr = new MediaRecorder(mic, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 40000 }), parts = [], at = Date.now();
    const time = el('b', { text: '0:00' }), row = el('div', { class: 'rec-row' }, el('i', { class: 'rec-dot' }), el('span', { text: 'Recording ' }), time, el('span', { class: 'grow' }),
      el('button', { class: 'btn tiny silver rec-no', text: 'Cancel', onclick: () => rec && rec.stop(false) }), el('button', { class: 'btn tiny green rec-yes', text: 'Send', onclick: () => rec && rec.stop(true) }));
    ups.appendChild(row);
    mr.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
    const t = setInterval(() => { const s = (Date.now() - at) / 1000; time.textContent = mmss(s); if (s >= 600 || !row.isConnected) me.stop(row.isConnected); }, 250);
    const me = rec = { send: () => me.stop(true), stop(ok) {
      if (me.over) return; me.over = true; rec = null; clearInterval(t); row.remove(); const secs = Math.max(1, Math.round((Date.now() - at) / 1000));
      mr.onstop = () => { mic.getTracks().forEach(x => x.stop()); if (!ok) return; if (Date.now() - at < 700 || !parts.length) return toast('That was too short.', { err: true }); sendFile(new File(parts, 'voice', { type: mr.mimeType || type || 'audio/webm' }), where, ups, { voice: secs, reply, label: 'Voice message' }); };
      if (mr.state !== 'inactive') mr.stop(); else mr.onstop();
    } };
    mr.start(1000);
  }

  // ---------- showing them ----------
  const fileUrl = f => `/dmfile/${f.id}?play=1&s=${enc(S.session)}`;
  let playing = null;
  function soundEl(f) {
    const a = new Audio(); a.preload = 'none'; let src = false;
    const btn = el('button', { class: 'snd-play', title: 'Play', 'aria-label': 'Play', text: '▶' }), fill = el('i'), bar = el('span', { class: 'snd-bar', title: 'Go to a place in it' }, fill), time = el('span', { class: 'sz', text: f.secs ? mmss(f.secs) : '' });
    const fast = el('button', { class: 'snd-fast', title: 'How fast it plays', text: '1×' }), box = el('span', { class: 'snd' + (f.kind === 'voice' ? ' voice' : '') }, btn, bar, time, fast);
    const total = () => f.secs || (isFinite(a.duration) ? a.duration : 0);
    const draw = () => { btn.textContent = a.paused ? '▶' : '❚❚'; btn.title = a.paused ? 'Play' : 'Pause'; const n = total(); fill.style.width = n ? Math.min(100, a.currentTime / n * 100) + '%' : '0'; time.textContent = a.currentTime > 0 ? mmss(a.currentTime) : n ? mmss(n) : ''; };
    btn.onclick = e => { e.stopPropagation(); if (!src) { src = true; a.src = fileUrl(f); } if (a.paused) { if (playing && playing !== a) playing.pause(); playing = a; a.play().catch(() => {}); } else a.pause(); };
    bar.onclick = e => { e.stopPropagation(); const r = bar.getBoundingClientRect(), n = total(); if (src && n) a.currentTime = (e.clientX - r.left) / r.width * n; };
    fast.onclick = e => { e.stopPropagation(); const next = { 1: 1.5, 1.5: 2, 2: 1 }[a.playbackRate] || 1; a.defaultPlaybackRate = a.playbackRate = next; fast.textContent = next + '×'; };
    a.ontimeupdate = a.onplay = a.onpause = a.onloadedmetadata = draw;
    a.onended = () => { a.currentTime = 0; draw(); };
    a.onerror = () => { if (src) box.replaceWith(el('span', { class: 'pic-gone', text: f.kind === 'voice' ? '🎤 This voice message was removed.' : 'This can’t be played here. Use Save.' })); };
    return box;
  }
  function fileEl(m) { // a file in a room or a DM
    const f = m.file, body = el('span', { class: 'msg-body file-body' });
    if (f.kind === 'voice') { body.append(el('span', { class: 'snd-mic', title: 'Voice message', text: '🎤' }), soundEl(f)); return body; }
    const row = el('span', { class: 'dm-file' }, '📎', el('b', { text: f.name }), el('span', { class: 'sz', text: fmtSize(f.size) }),
      /\.pdf$/i.test(f.name) ? el('button', { class: 'btn tiny silver', text: 'View', title: 'Open this PDF here', onclick: () => save.view(f) }) : '',
      el('button', { class: 'btn tiny silver', text: 'Save', title: 'Download this file. The server keeps it for 3 months', onclick: () => save.file(f) }));
    if (f.kind === 'video') {
      const v = el('video', { class: 'chat-vid' }); v.controls = true; v.preload = 'metadata'; v.playsInline = true; v.setAttribute('playsinline', ''); v.src = fileUrl(f);
      v.onerror = () => v.remove(); // a kind of video this browser can't play, or it is gone: Save is still there
      v.onplay = () => { if (playing && playing !== v) playing.pause(); playing = v; };
      body.append(v);
    } else if (f.kind === 'audio') body.append(soundEl(f));
    body.append(row);
    return body;
  }

  // ---------- read receipts: under the newest message I sent ----------
  const timeOf = ts => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  function drawSeen(w) {
    w.log.querySelectorAll('.dm-seen').forEach(n => n.remove());
    if (prefs().receipts === false || !S.me) return;
    const me = lower(S.me.name), m = [...w.msgs].reverse().find(x => !x.sys && !x.call); if (!m || lower(m.from) !== me) return;
    const line = w.log.querySelector(`.line[data-id="${CSS.escape(m.id)}"]`); if (!line) return;
    const who = Object.entries(w.seen || {}).filter(([, ts]) => ts >= m.ts), g = groupOf(lower(w.name));
    const text = !who.length ? '✓ Sent' : !g ? `✓✓ Seen ${timeOf(who[0][1])}` : who.length >= g.members.length - 1 ? '✓✓ Seen by everyone' : `✓✓ Seen by ${who.map(x => x[0]).join(', ')}`;
    line.appendChild(el('span', { class: 'dm-seen' + (who.length ? ' yes' : ''), text, title: who.map(([n, ts]) => `${n}: ${timeOf(ts)}`).join('\n') }));
  }
  function onSeen(d) { const w = dmWins.get(lower(d.with)); if (!w) return; (w.seen = w.seen || {})[d.name] = d.ts; drawSeen(w); }

  // ---------- group calls that ring ----------
  const rings = new Map(); // group id -> { w, t, end }
  function stopRing(id) { const r = rings.get(id); if (!r) return; rings.delete(id); clearInterval(r.t); clearTimeout(r.end); r.w.close(); }
  function onGcall(d) {
    if (d.over) return stopRing(d.with);
    if (blocked(d.from) || rings.has(d.with)) return;
    const V = voice(), inCall = V && V.room && V.room.room === d.with; if (inCall) return;
    const g = groupOf(d.with), name = g ? groupTitle(g) : 'Group', busy = V && (V.active || V.room);
    popup('alert', `📞 ${name}`, `${d.from} is calling the group`, () => openDM(d.with));
    if (busy) return toast(`📞 ${d.from} started a call in ${name}. Join it from the group chat.`, { ms: 8000 });
    const { el: w } = makeWindow('gcall:' + d.with, { title: 'Group call', width: 320, height: 190, x: innerWidth / 2 - 160, y: innerHeight / 3, onClose: () => { const r = rings.get(d.with); if (r) { rings.delete(d.with); clearInterval(r.t); clearTimeout(r.end); api('gcall', { id: d.with }, { quiet: true }); } } });
    w.classList.add('gcall');
    w.append(el('div', { class: 'body' }, el('b', { text: name }), el('div', { text: `${d.from} is calling the group` })),
      el('div', { class: 'foot' }, el('button', { class: 'btn small silver', text: 'Not now', onclick: () => w.close() }), el('button', { class: 'btn small green gcall-join', text: 'Join', onclick: () => { stopRing(d.with); openDM(d.with); voice().joinRoom(d.with); } })));
    const ring = () => { if (!prefs().muted && S.status !== 'busy') tone([784, 988, 784, 988], { gap: .11, dur: .14, type: 'square', vol: .045 }); }; ring();
    rings.set(d.with, { w, t: setInterval(ring, 2600), end: setTimeout(() => stopRing(d.with), d.ms || 40000) });
  }
  function onVoiceList(d) { // everybody left: it stops ringing. The group's buttons show how many are in
    if (!/^g:/.test(d.room)) return;
    if (!d.list.length || d.list.some(x => S.me && lower(x.name) === lower(S.me.name))) stopRing(d.room);
    const w = dmWins.get(d.room); if (w) w.refreshHead();
  }
  function groupButtons(id) {
    const V = voice(); if (!V) return [];
    const n = (S.voiceLists[id] || []).length, inIt = V.room && V.room.room === id;
    return [el('button', { class: 'fbtn grp-call' + (n ? ' live' : ''), title: inIt ? 'In the call' : n ? `Join: ${n} in the group call` : 'Call: ring everybody in the group', text: n ? `📞 ${n}` : '📞', 'data-hm-word': inIt ? `In call (${n})` : n ? `Join (${n})` : 'Call', onclick: e => { e.stopPropagation(); V.joinRoom(id); } }),
      el('button', { class: 'fbtn grp-vcall', title: 'Video: join the group call with your camera on', text: '🎥', onclick: e => { e.stopPropagation(); V.joinRoom(id, { cam: true }); } })];
  }

  // ---------- GIFs: searched through the chat server, sent like any picture (so they stay) ----------
  function gifPicker(anchor, where, ups) {
    const box = el('div', { class: 'gif-pop' }), q = el('input', { type: 'text', maxlength: 60, placeholder: 'Search GIFs' }), grid = el('div', { class: 'gif-grid' }); let n = 0, t;
    const u = x => `${x}&s=${enc(S.session)}`;
    const find = async () => {
      const mine = ++n, r = await api('gif', { q: q.value.trim() }, { quiet: true }); if (mine !== n) return;
      grid.innerHTML = ''; if (!r.ok || !r.body.list.length) return grid.appendChild(el('div', { class: 'note', text: r.ok ? 'Nothing found.' : (r.body && r.body.error) || 'GIF search doesn’t answer right now.' }));
      for (const g of r.body.list) grid.appendChild(el('button', { title: g.t || 'GIF', onclick: async () => {
        closePop(); try { const b = await (await fetch(u(g.b))).blob(); if (!/^image\//.test(b.type)) throw new Error('no'); picSend(new File([b], 'GIF', { type: b.type }), where, ups); } catch { toast('That GIF didn’t load. Try another one.', { err: true }); } } }, el('img', { src: u(g.a), alt: g.t || 'GIF', loading: 'lazy' })));
    };
    q.oninput = () => { clearTimeout(t); t = setTimeout(find, 400); };
    box.append(q, grid, el('div', { class: 'gif-by', text: 'Powered by GIPHY' }));
    const r = anchor.getBoundingClientRect(); showPop(box, r.left, r.top - 330); if (!onPhone()) q.focus(); find();
  }

  // ---------- the chat's own emoji ----------
  const emo = n => (S.emojis || []).find(e => e.name === n);
  const emoUrl = e => `/emoji/${e.id}?s=${enc(S.session)}`;
  const emoEl = n => { const e = emo(n); return e && el('img', { class: 'px-emo own-emo', src: emoUrl(e), alt: `:${n}:`, title: `:${n}:` }); };
  function emojiGrid(grid, insert) { // the "ours" tab of the emoji window
    for (const e of S.emojis || []) grid.appendChild(el('button', { title: `:${e.name}:`, 'aria-label': e.name, onclick: ev => { insert(`:${e.name}: `); if (!ev.shiftKey) closePop(); },
      oncontextmenu: ev => { ev.preventDefault(); if (e.by === lower(S.me.name) || S.me.admin || S.me.role) menu([{ icon: '🗑', label: `Remove :${e.name}:`, click: () => api('emoji', { act: 'del', name: e.name }) }], ev.clientX, ev.clientY); } }, el('img', { src: emoUrl(e), alt: '' })));
    grid.appendChild(el('button', { class: 'emo-add', title: 'Add: make your own emoji from a picture', text: '＋', onclick: addEmoji }));
  }
  function addEmoji() {
    closePop();
    const f = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp', style: { display: 'none' } }); document.body.appendChild(f);
    f.onchange = async () => {
      let file = f.files[0]; f.remove(); if (!file) return;
      const name = await ask({ title: 'New emoji', label: 'Its name, which people type between two colons (small letters, numbers or _):', value: (file.name || '').replace(/\.\w+$/, '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20), ok: 'Add' }); if (!name) return;
      if (file.type !== 'image/gif') { // small and square enough for a line of text
        const u = URL.createObjectURL(file); try { const im = new Image(); await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = u; }); const k = Math.min(1, 96 / Math.max(im.naturalWidth, im.naturalHeight)), c = el('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); file = await new Promise(ok => c.toBlob(ok, 'image/png')) || file; } catch { /* as it is */ } URL.revokeObjectURL(u);
      }
      const r = await fetch(`/emoji?s=${enc(S.session)}&name=${enc(name.trim().toLowerCase())}`, { method: 'POST', body: file }).catch(() => null), b = r && await r.json().catch(() => null);
      toast(r && r.ok ? `:${name.trim().toLowerCase()}: is ready for everybody.` : (b && b.error) || 'Could not add the emoji.', r && r.ok ? {} : { err: true });
    };
    f.click();
  }

  // ---------- who can open a private room ----------
  async function roomPeople(room) {
    const r = await api('roompeople', { room, act: 'list' }); if (!r.ok) return;
    const { el: w } = makeWindow('roompeople', { title: `People in ${room}`, width: 320, height: 380 }); w.querySelectorAll('.body, .foot').forEach(n => n.remove());
    const list = el('div', { class: 'card-list' });
    for (const n of r.body.members) list.appendChild(el('div', { class: 'card' }, el('span', { class: 'grow', text: n + (lower(n) === lower(r.body.owner) ? ' (made the room)' : '') }),
      r.body.mine && lower(n) !== lower(r.body.owner) ? el('button', { class: 'btn tiny silver', text: 'Remove', onclick: async () => { if ((await api('roompeople', { room, act: 'remove', name: n })).ok) roomPeople(room); } }) : ''));
    w.append(el('div', { class: 'body' }, el('p', { class: 'hint', text: 'Only these people see this room and can open it. Use Invite to add somebody.' }), list));
  }
  function roomItems(r) { // extra lines in a room's menu
    const out = [];
    if (r.private) out.push('-', { icon: '👥', label: 'Who can open this room', click: () => roomPeople(r.name) }, { icon: '🚪', label: 'Leave this private room', click: async () => { if (await ask({ title: 'Leave the room', label: `You won’t see "${r.name}" any more until somebody invites you again. Type LEAVE to go.`, placeholder: 'LEAVE', ok: 'Leave' }) === 'LEAVE') api('roompeople', { room: r.name, act: 'leave' }); } });
    if (r.mine) out.push('-', { icon: '🗑', label: 'Delete my room', click: async () => { const t = await ask({ title: 'Delete the room', label: `"${r.name}" and everything in it goes, for everybody. This can’t be undone. Type the room’s name:`, placeholder: r.name, ok: 'Delete' }); if (t === null) return; if (lower(t.trim()) !== lower(r.name)) return toast('That wasn’t the room’s name, so nothing was deleted.'); api('roompeople', { room: r.name, act: 'delete' }); } });
    return out;
  }

  // ---------- simple view ----------
  function simple() { html.classList.toggle('simple', !!prefs().simple); }

  return { attentive, readDM, popup, popPane, say, drawUnsent, enteredRoom, liveLine, markBefore, clearLine, shrink, sendFile, record, fileEl, drawSeen, onSeen, onGcall, onVoiceList, groupButtons, gifPicker, emo, emoEl, emojiGrid, roomItems, simple, cid, get unsent() { return out.length; }, get recording() { return !!rec; } };
};
