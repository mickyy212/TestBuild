// Stage 46: the simple phone layout, in the way people know from WhatsApp. Phones and tablets only (.phone on <html>, see phone.js); a computer never shows any of it.
// Chats (rooms, groups and friends in one list), Play (the pet and Star Colonies) and Me (the few settings people use), a header and a + menu for every chat,
// and a page about the chat behind its name. The chat itself is still app.js: this file shows its parts in another way and presses its buttons. Looks: simple.css.
(function () {
  const html = document.documentElement, $ = id => document.getElementById(id), H = () => window.AeroDCHooks;
  const el = (...a) => H().el(...a), phone = () => html.classList.contains('phone');
  const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* until the next reload */ } }, kept = k => { try { return localStorage.getItem(k); } catch { return null; } };

  // ---------- line icons ----------
  const I = {
    chats: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>', play: '<rect x="2.5" y="7" width="19" height="11" rx="5"/><path d="M8 10.5v4M6 12.5h4M15.5 11.5h.01M18 13.5h.01"/>', me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3.5-7 8-7s8 2 8 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', find: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>', back: '<path d="M15 5l-7 7 7 7"/>', go: '<path d="M9 5l7 7-7 7"/>',
    phone: '<path d="M5 3h4l2 5-2.5 1.5a12 12 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>', video: '<rect x="2.5" y="6" width="13" height="12" rx="2.5"/><path d="M15.5 11l6-3.5v9l-6-3.5"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>', cam: '<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.5"/>',
    pic: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M4 18l5.5-5 4 3.5 3-2.5 4 4"/>', file: '<path d="M6 3h8l5 5v13H6zM14 3v5h5"/>', poll: '<path d="M5 20V11M12 20V4M19 20v-6"/>',
    smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14c1 2 2.5 2.7 4 2.7s3-.7 4-2.7M9 9.5h.01M15 9.5h.01"/>', gif: '<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M10 10.200a2.2 2.2 0 1 0 0 3.600V12H8.500M13 9.500v5M19 9.500h-3v5M16 12h2.3"/>',
    group: '<circle cx="9" cy="9" r="3.3"/><path d="M2.5 19c0-4 2.5-5.5 6.5-5.500s6.5 1.5 6.5 5.500M15.5 6.200a3 3 0 0 1 0 5.700M18 14c2.4.7 3.5 2.3 3.5 5"/>',
    bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 1.5h-15zM10.5 21h3"/>', sound: '<path d="M4 9.5h4l5-4.5v14l-5-4.5H4zM16.5 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/>', text: '<path d="M3 19L8.5 5 14 19M5 14.500h7M15 19l3-8 3 8M16 16.500h4"/>',
    moon: '<path d="M20 14.500A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.500z"/>', gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', out: '<path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/>',
    star: '<circle cx="12" cy="12" r="5"/><path d="M4.5 17.500C1 20 2 21 6 19c5-2.3 10-6.5 13-10.5 2.5-3.5 1-4.5-3-2.5"/>', pin: '<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>', edit: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>',
    add: '<circle cx="10" cy="8" r="4"/><path d="M3 21c0-5 3-7 7-7 1.5 0 2.8.3 3.8.8M18 14v6M15 17h6"/>', block: '<circle cx="12" cy="12" r="9"/><path d="M6 6l12 12"/>', warn: '<path d="M12 4l9 16H3zM12 10v4M12 17h.01"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500h.01"/>',
    book: '<path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12"/>', shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>', heart: '<path d="M12 20C5 15 3 12 3 8.500A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.500C21 12 19 15 12 20z"/>', bag: '<path d="M5 8h14l1 12H4zM9 8a3 3 0 0 1 6 0"/>',
  };
  const icon = k => `<svg class="sp-i" viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
  const ic = k => { const t = document.createElement('template'); t.innerHTML = icon(k); return t.content.firstChild; };

  // ---------- dark (the default) or light, and how big the words are: kept on this phone ----------
  const SIZES = [['normal', 'Normal', 1], ['large', 'Large', 1.15], ['xl', 'Extra large', 1.3]];
  const dark = () => kept('aeroPhoneTheme') !== 'light', size = () => SIZES.find(x => x[0] === kept('aeroPhoneText')) || SIZES[0];
  function look() {
    html.classList.toggle('sp-dark', dark()); html.classList.toggle('sp-light', !dark());
    html.style.setProperty('--fs', size()[2]);
    const m = document.querySelector('meta[name="theme-color"]'); if (m && phone()) m.content = dark() ? '#123a5e' : '#d3ebfa';
  }
  look();

  // ---------- small parts ----------
  let sheetEl = null;
  function closeSheet() { if (sheetEl) { sheetEl.remove(); sheetEl = null; } }
  function sheet(rows, title) { // a menu from the bottom edge, every line with a picture and words
    closeSheet(); H().closePop(); if (document.activeElement) document.activeElement.blur();
    const box = el('div', { class: 'sp-sheet', role: 'menu' }, title ? el('b', { class: 'sp-stitle', text: title }) : null, ...rows.filter(Boolean).map(r => op(r[0], r[1], e => { closeSheet(); r[2](e); }, r[3])));
    sheetEl = el('div', { class: 'sp-dim', onclick: e => { if (e.target === sheetEl) closeSheet(); } }, box);
    document.body.appendChild(sheetEl);
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
  function op(k, label, click, { sub, cls = '', id, val } = {}) {
    const b = el('button', { type: 'button', class: 'sp-op ' + cls, onclick: click, 'data-pop': '' }, ic(k), el('span', { class: 'l' }, label, sub ? el('small', { text: sub }) : null), val ? el('span', { class: 'v', text: val }) : null);
    if (id) b.id = id; return b;
  }
  function sw(k, label, on, click, id) {
    const b = op(k, label, click, { id, cls: 'sp-sw' }); b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(!!on)); b.appendChild(el('i', { class: 'knob' })); return b;
  }
  const round = (k, title, click, cls = '') => { const b = el('button', { type: 'button', class: 'sp-rd ' + cls, title, 'aria-label': title, onclick: click }); b.appendChild(ic(k)); return b; };
  const groupPic = () => { const d = el('span', { class: 'sp-grp' }); d.appendChild(ic('group')); return d; };
  const friendPic = (name, n = 64) => { const h = H(), p = h.S.online.get(h.lower(name)); return h.iconEl(p ? p.icon : h.S.iconCache[h.lower(name)] || null, name, n); };
  function page(id, title) { // a full-screen page with a back button (one of app.js's windows)
    const { el: w, existed } = H().makeWindow(id, { title }); if (existed) { w.querySelectorAll('.body').forEach(n => n.remove()); w.setTitle(title); }
    w.classList.add('sp-win'); const body = el('div', { class: 'body' }); w.append(body); return { w, body };
  }
  const closeWin = id => { const w = document.querySelector('.win.sp-' + id); if (w) w.close(); };
  const tab = t => window.AeroPhone && AeroPhone.setTab(t);

  // ---------- the list of chats ----------
  let prev = { rooms: {}, dms: {} }, here = 0, pending = 0, term = ''; // prev: the newest line of each chat. here: new messages in the room I'm in while I look at something else
  const secs = f => f.secs ? `, ${Math.floor(f.secs / 60)}:${String(Math.floor(f.secs % 60)).padStart(2, '0')}` : '';
  const lineOf = m => ({ from: m.from, ts: m.ts, text: m.call ? `${m.call.missed ? 'Missed ' : ''}${m.call.video ? (m.call.missed ? 'video' : 'Video') : m.call.missed ? 'voice' : 'Voice'} call` : m.poll ? 'Poll: ' + m.poll.q
    : m.pic ? 'Photo' : m.file ? (m.file.kind === 'voice' ? 'Voice message' + secs(m.file) : m.file.kind === 'video' ? 'Video' : 'File: ' + m.file.name) : String(m.text || '').slice(0, 160) });
  let loadT = null;
  function load(ms = 0) { clearTimeout(loadT); loadT = setTimeout(async () => { if (!phone()) return; const r = await H().api('chats', {}, { quiet: true }); if (r.ok && r.body.rooms) { prev = { rooms: r.body.rooms, dms: r.body.dms }; draw(); } }, ms); }
  function when(ts) {
    const d = new Date(ts), n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(ts).setHours(0, 0, 0, 0)) / 86400000);
    return n <= 0 ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : n === 1 ? 'Yesterday' : n < 7 ? d.toLocaleDateString([], { weekday: 'short' }) : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }
  function chats() {
    const h = H(), S = h.S, L = [], F = S.friends || { friends: [], unread: {}, groups: [] }, mode = n => (S.settings && S.settings.roomNotify && S.settings.roomNotify[h.lower(n)]) || 'all';
    for (const r of S.roomList || []) L.push({ key: 'r:' + r.name, name: r.name, lock: r.private, room: r, pic: groupPic, last: prev.rooms[r.name], n: r.name === S.room ? here : mode(r.name) === 'none' ? 0 : r.unread || 0, at: r.name !== S.room && r.mentions, talk: r.voice,
      sub: r.pending ? `${r.pending} waiting for you` : r.topic || 'Room', open: () => h.joinRoom(r.name), menu: (x, y) => h.roomMenu(r, x, y) });
    for (const g of F.groups || []) L.push({ key: g.id, name: h.groupTitle(g), pic: groupPic, last: prev.dms[g.id], n: g.unread || 0, talk: (S.voiceLists[g.id] || []).length, sub: `Group of ${g.members.length}`, open: () => h.writeDM(g.id), menu: () => info({ group: g.id }) });
    for (const n of F.friends || []) if (!h.blocked(n)) L.push({ key: 'f:' + h.lower(n), name: n, one: true, pic: () => friendPic(n), st: h.stateOf(S.online.get(h.lower(n))), last: prev.dms[h.lower(n)], n: F.unread[n] || 0, sub: 'Say hello', open: () => h.writeDM(n), menu: (x, y) => h.personMenu(n, x, y) });
    return L.sort((a, b) => (b.last ? b.last.ts : 0) - (a.last ? a.last.ts : 0) || (b.name === 'Lobby') - (a.name === 'Lobby') || a.name.localeCompare(b.name, undefined, { numeric: true }));
  }
  function row(c) {
    const h = H(), S = h.S, sub = el('span', { class: 'p' }), mine = c.last && h.lower(c.last.from) === h.lower(S.me.name);
    if (c.talk) sub.appendChild(el('em', { text: `${c.talk} in the call  ` }));
    if (c.last) { const pre = mine ? 'You: ' : c.one ? '' : c.last.from + ': '; if (pre) sub.append(pre); h.richText(sub, c.last.text.replace(/\s+/g, ' ')); } else if (!c.talk) sub.append(c.sub);
    const pic = el('span', { class: 'sp-pic' }, c.pic(), c.st ? el('i', { class: 'sp-st ' + c.st }) : null), b = el('div', { class: 'sp-row' + (c.n ? ' new' : ''), role: 'button', tabindex: 0, 'data-chat': c.key }, pic,
      el('span', { class: 't' }, el('b', { text: (c.lock ? '🔒 ' : '') + c.name }), sub), el('span', { class: 'r' }, el('span', { class: 'w', text: c.last ? when(c.last.ts) : '' }), c.n || c.at ? el('span', { class: 'n', text: (c.at ? '@' : '') + (c.n > 98 ? '99+' : c.n || '') }) : null));
    b.onclick = c.open; b.onkeydown = e => { if (e.key === 'Enter') c.open(); };
    b.oncontextmenu = e => { e.preventDefault(); c.menu(e.clientX, e.clientY); };
    return b;
  }
  let drawT = null;
  function draw() { if (!drawT) drawT = setTimeout(() => { drawT = null; drawNow(); }, 40); }
  function drawNow() {
    const h = H(), box = $('spList'); if (!box || !phone() || !h || !h.S.me || !h.S.settings) return;
    const all = chats(), q = h.lower(term.trim()), L = q ? all.filter(c => h.lower(c.name).includes(q) || (c.last && h.lower(c.last.text).includes(q))) : all, y = box.scrollTop;
    const asks = (h.S.friends.incoming || []).filter(n => !h.blocked(n)).map(n => el('div', { class: 'sp-ask' }, friendPic(n, 40), el('span', { class: 't', text: `${n} wants to be friends` }),
      el('button', { class: 'sp-big fill', type: 'button', text: 'Accept', onclick: () => h.friendAct('accept', n) }), el('button', { class: 'sp-big', type: 'button', text: 'No', onclick: () => h.friendAct('decline', n) })));
    box.replaceChildren(...(q ? [] : asks), ...L.map(row), ...(L.length ? [] : [el('p', { class: 'sp-none', text: 'Nothing found.' })]));
    box.scrollTop = y;
    if (window.AeroPhone) AeroPhone.dot('chats', all.reduce((n, c) => n + c.n, 0) + (h.S.friends.incoming || []).length);
    head(); me();
  }
  function newChat() {
    const h = H(), F = h.S.friends, silent = F.friends.filter(n => !h.blocked(n));
    sheet([['add', 'Add a friend', () => h.addFriendAsk()], ['group', 'New group', () => h.newGroup(), { sub: 'You and at least two friends' }], ['chats', 'New room', newRoom, { sub: 'Open to everybody, or only to people you invite' }],
      silent.length ? ['me', 'Message a friend', () => pickFriend(silent)] : null, ['book', 'Find people', () => h.openDirectory()]], 'New chat');
  }
  function pickFriend(L) { const { w, body } = page('spfriends', 'Message a friend'); for (const n of [...L].sort((a, b) => a.localeCompare(b))) body.appendChild(person(n, () => { w.close(); H().writeDM(n); })); }
  function person(name, click, sub) {
    const b = el('button', { type: 'button', class: 'sp-op sp-person', onclick: click, 'data-pop': '' }, el('span', { class: 'sp-pic' }, friendPic(name, 40), el('i', { class: 'sp-st ' + H().stateOf(H().S.online.get(H().lower(name))) })), el('span', { class: 'l' }, name, sub ? el('small', { text: sub }) : null)); return b;
  }
  function newRoom() {
    const { w, body } = page('sproom', 'New room'); let lock = false;
    const name = el('input', { type: 'text', maxlength: 24, placeholder: 'Name of the room', id: 'spRoomName' });
    const priv = sw('shield', 'Only people I invite', false, () => { lock = !lock; priv.setAttribute('aria-checked', String(lock)); }, 'spRoomLock');
    const go = async () => { const n = name.value.trim(); if (!n) return name.focus(); pending = Date.now(); const r = await H().api('room', { room: n, private: lock }); if (r.ok) w.close(); else pending = 0; };
    name.onkeydown = e => { if (e.key === 'Enter') go(); };
    body.append(el('div', { class: 'sp-form' }, name), priv, el('div', { class: 'sp-form' }, el('button', { type: 'button', class: 'sp-big fill', id: 'spRoomGo', text: 'Open the room', onclick: go })));
  }

  // ---------- a chat: the header, the + menu, and hold the microphone to talk ----------
  function head() {
    const h = H(), box = $('spHead'); if (!box || !h.S.room) return; const S = h.S, n = (S.peopleList || []).length, v = (S.voiceLists[S.room] || []).length;
    box.querySelector('b').textContent = S.room; box.querySelector('.t span').textContent = v ? `${v} in the call` : n ? `${n} here now` : 'Room'; box.querySelector('.call').classList.toggle('live', !!v);
  }
  function files(pick, conv) { // conv: null for the room, or an open DM
    const i = el('input', { type: 'file', style: { display: 'none' }, ...(pick.accept ? { accept: pick.accept } : {}), ...(pick.cam ? { capture: 'environment' } : { multiple: true }) });
    i.onchange = () => { const L = [...i.files]; i.remove(); if (conv) L.forEach(f => H().sendDmFile(conv, f)); else H().roomFiles(L); };
    document.body.appendChild(i); i.click(); setTimeout(() => { if (!i.files.length) i.remove(); }, 600000);
  }
  function plus(btn, conv) {
    const h = H(), input = conv ? conv.input : $('msgIn'); if (input.disabled) return;
    sheet([['cam', 'Camera', () => files({ accept: 'image/*,video/*', cam: true }, conv)], ['pic', 'Photo or video', () => files({ accept: 'image/*,video/*' }, conv)], ['file', 'File', () => files({}, conv)],
      ['smile', 'Emoji', () => h.emojiPicker(btn, t => h.insertAt(input, t))], h.S.gifs ? ['gif', 'GIF', () => h.daily.gifPicker(btn, conv ? { to: conv.name } : { room: h.S.room }, conv ? conv.ups : $('roomUps'))] : null, ['poll', 'Poll', () => poll(conv)]]);
  }
  function poll(conv) {
    const { w, body } = page('sppoll', 'New poll'), box = el('div', { class: 'sp-form' }), add = () => { const n = box.querySelectorAll('.o').length + 1; if (n <= 6) box.appendChild(el('input', { type: 'text', class: 'o', maxlength: 60, placeholder: 'Answer ' + n })); if (n >= 6) more.remove(); };
    const q = el('input', { type: 'text', maxlength: 150, placeholder: 'Your question' }), more = op('plus', 'Another answer', add); box.appendChild(q); add(); add();
    const clean = s => s.replace(/\|/g, '/').trim();
    body.append(box, more, el('div', { class: 'sp-form' }, el('button', { type: 'button', class: 'sp-big fill', id: 'spPollGo', text: 'Send the poll', onclick: async () => {
      const o = [...box.querySelectorAll('.o')].map(x => clean(x.value)).filter(Boolean); if (!clean(q.value) || o.length < 2) return H().toast('Write a question and at least two answers.', { err: true });
      const r = await H().api('poll', { ...(conv ? { with: conv.name } : {}), text: [clean(q.value), ...o].join(' | ') }); if (r.ok) w.close(); } })));
  }
  function holdMic(btn) { // a tap starts a recording with Cancel and Send; holding the button sends it when you let go
    let t = null, held = false; const press = () => btn.dispatchEvent(new CustomEvent('sp-rec'));
    btn.addEventListener('pointerdown', () => { held = false; clearTimeout(t); t = setTimeout(() => { held = true; if (!H().daily.recording) press(); }, 350); });
    btn.addEventListener('pointerup', () => { clearTimeout(t); if (held && H().daily.recording) press(); });
    for (const ev of ['pointercancel', 'pointerleave']) btn.addEventListener(ev, () => clearTimeout(t));
    btn.addEventListener('click', e => { if (held) { held = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
    btn.addEventListener('contextmenu', e => e.preventDefault());
  }
  const stay = b => { for (const ev of ['mousedown', 'pointerdown']) b.addEventListener(ev, e => { if (phone()) e.preventDefault(); }); }; // Send keeps the keyboard up
  const NAMES = 6, hue = n => { let x = 7; for (const c of H().lower(n)) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x % NAMES; };
  function lines(log) { // which bubbles are mine, and which follow one of the same person
    const me = H().S.me && H().lower(H().S.me.name); let last = null;
    for (const n of log.children) {
      if (!n.classList.contains('line') || !n.dataset.from) { last = null; continue; }
      const from = H().lower(n.dataset.from); n.classList.toggle('sp-mine', from === me); n.classList.toggle('sp-cont', from === last); if (!n.dataset.nc) n.dataset.nc = hue(from); last = from;
    }
  }
  const watch = log => { lines(log); new MutationObserver(() => lines(log)).observe(log, { childList: true }); };
  function dm(w) { // app.js opened a DM or a group
    if (!phone()) return; const h = H(), grp = h.isGroupN(w.name);
    for (const o of [...h.dmWins.values()]) if (o !== w) o.el.close(); // one chat at a time: back leads to the list
    w.el.classList.toggle('sp-one', !grp); document.querySelectorAll('#toasts .toast:not(.err)').forEach(n => n.remove()); watch(w.log);
    const form = w.el.querySelector('form'), p = round('plus', 'Photo, file, emoji, poll', () => plus(p, w), 'sp-plus'), mic = form.querySelector('.rec-btn'), send = form.querySelector('.btn.green');
    form.prepend(p); send.classList.add('sp-send'); send.title = 'Send'; stay(send); mic.addEventListener('sp-rec', () => mic.onclick()); holdMic(mic);
    w.el.querySelector('.im-head').addEventListener('click', e => { if (!phone() || e.target.closest('button')) return; e.stopPropagation(); info(grp ? { group: h.lower(w.name) } : { friend: w.name }); }, true);
  }
  function news(m) { // a DM came in and its chat isn't open: it counts in the list, and a tap on the note opens it
    if (!phone() || document.hidden || (document.documentElement.dataset.tab === 'chats' && !document.querySelector('.win.float'))) return; /* the list shows it */ const h = H(), g = h.isGroupN(m.with) && h.groupOf(m.with), t = lineOf(m).text;
    h.toast(`${g ? `${m.from} in ${h.groupTitle(g)}` : m.from}: ${t.length > 80 ? t.slice(0, 80) + '…' : t}`, { ms: 4500, onclick: () => h.writeDM(m.with) });
  }

  // ---------- the page behind a chat's name ----------
  let about = null;
  function info(c) {
    about = c; const h = H(), S = h.S, { w, body } = page('spinfo', 'About this chat'); w.classList.add('sp-spinfo');
    const top = (pic, name, sub) => body.append(el('div', { class: 'sp-who' }, pic, el('b', { text: name }), sub ? el('span', { text: sub }) : null)), away = f => e => { w.close(); f(e); };
    if (c.room) {
      const r = (S.roomList || []).find(x => x.name === S.room) || { name: S.room }, pins = (S.pins || []).length;
      top(groupPic(), S.room, r.topic || '');
      body.append(op('find', 'Search', away(() => h.openSearch())), op('pin', 'Pinned messages', away(() => setTimeout(() => $('pinBtn').click())), { val: pins ? String(pins) : '' }), op('edit', 'Topic', () => $('topicBtn').click()), op('add', 'Invite people', () => h.openInvite()),
        op('bell', 'Notifications and more', e => h.roomMenu(r, e.clientX, e.clientY)), el('h5', { text: 'Here now' }));
      for (const p of S.peopleList || []) { const mine = h.lower(p.name) === h.lower(S.me.name); body.appendChild(person(p.name + '', e => { if (!mine) h.personMenu(p.name, e.clientX, e.clientY); }, mine ? 'You' : h.subLine(p).text)); }
    } else if (c.group) {
      const g = h.groupOf(c.group); if (!g) { w.close(); return; }
      top(groupPic(), h.groupTitle(g), `Group of ${g.members.length}`);
      body.append(op('find', 'Search', away(() => h.openSearch(c.group))), op('add', 'Add a friend', e => h.groupAddMenu(g, e)), op('edit', 'Rename', () => h.groupRename(g)), op('out', 'Leave the group', e => h.groupLeave(g, e), { cls: 'bad' }), el('h5', { text: 'Members' }));
      for (const n of g.members) { const mine = h.lower(n) === h.lower(S.me.name); body.appendChild(person(n, e => { if (!mine) h.personMenu(n, e.clientX, e.clientY); }, mine ? 'You' : '')); }
    } else {
      const n = c.friend, p = S.online.get(h.lower(n)), b = h.blocked(n);
      top(friendPic(n, 96), n, h.subLine(p).text || 'Available');
      body.append(op('info', 'Profile', () => h.openInfo(n)), op('find', 'Search', away(() => h.openSearch(n))), op('group', 'New group', () => h.newGroup(n), { sub: `With ${n} and others` }), op('warn', 'Warn', () => h.warn(n)), op('block', b ? 'Unblock' : 'Block', () => { h.toggleBlock(n); info(c); }, { cls: b ? '' : 'bad' }));
    }
    const sc = w._y; if (sc) body.scrollTop = sc; body.onscroll = () => { w._y = body.scrollTop; };
  }
  const reinfo = () => { if (about && document.querySelector('.win.sp-spinfo')) info(about); };

  // ---------- Play: the pet and Star Colonies ----------
  let petSig = '', starAt = 0;
  function mood(c) {
    if (!c) return ''; if (c.dead) return 'Floated off to the stars'; if (c.stage === 'egg') return 'The egg is warming up'; if (c.daycare) return 'At Daycare'; if (c.trip) return 'Out on an adventure'; if (c.asleep) return 'Sleeping';
    if (c.sick) return 'Not feeling well'; if (c.poops) return 'Needs cleaning up'; if (c.food < 30) return 'Very hungry'; if (c.fun < 30) return 'Wants to play'; if (c.energy < 25) return 'Tired'; if (c.food < 60) return 'A little hungry'; if (c.fun < 60) return 'A little bored'; return 'Happy';
  }
  function play() {
    const h = H(), box = $('spPlay'), e = h && h.S.me && h.S.me.eco; if (!box || !e) return; const c = e.care || {}, sig = JSON.stringify([e.pet, mood(c)]);
    const awake = !(c.dead || c.stage === 'egg' || c.daycare || c.trip);
    $('spPetName').textContent = e.pet.name; $('spPetMood').textContent = mood(c); $('spPetBtns').classList.toggle('off', !awake);
    if (sig !== petSig) { petSig = sig; const p = $('spPet'); p.replaceChildren(); h.habitatInto(p, h.withCare(e), 120, false); }
  }
  async function petDo(kind) {
    const h = H(), e = h.S.me.eco, c = e.care || {}, cat = h.S.petCat; if (!cat || c.dead || c.stage === 'egg' || c.daycare || c.trip || !c.v) return h.openCare();
    const box = $('spPetBtns'); if (box.dataset.busy) return; box.dataset.busy = 1;
    try {
      if (kind === 'toy') await h.careAct('toy', (c.known && c.known.toy) || Object.keys(cat.toys)[0]);
      else { const like = k => c.known && c.known.foods && c.known.foods[k], M = Object.entries(cat.foods).filter(([, f]) => f.kind === 'meal').map(x => x[0]); await h.careAct('meal', M.find(k => like(k) === 'fav') || M.find(k => like(k) !== 'hate') || 'riceball'); }
    } finally { delete box.dataset.busy; } play();
  }
  async function star() { // one true line about the colony: what waits for you, or that all is quiet
    if (Date.now() - starAt < 20000) return; starAt = Date.now(); const h = H(), say = t => { $('spStar').textContent = t; };
    const r = await h.api('civ.state', {}, { quiet: true }); if (!r.ok || !r.body.me) return say('Build a colony, farm and explore'); const m = r.body.me; if (!m.home) return say('Pick your home world to start');
    const C = (await Promise.all((m.colonies || []).slice(0, 6).map(id => h.api('civ.colony', { planet: id }, { quiet: true })))).filter(x => x.ok).map(x => x.body.colony), t = Date.now() + (h.S.offset || 0);
    const raid = C[0] && (m.invasions || []).find(i => i.ownerKey === C[0].ownerKey), ripe = C.reduce((n, c) => n + c.plots.filter(p => p.crop && p.ready <= t).length, 0), full = C.find(c => Object.values(c.buf || {}).some(n => n >= 1)), busy = C.find(c => c.buildings.some(b => b.done && b.done > t));
    say(raid ? `A raid is heading for ${raid.planetName}` : ripe ? `${ripe} crop${ripe === 1 ? '' : 's'} ready to harvest` : full ? `${full.planet.name} has something to collect` : busy ? `Building on ${busy.planet.name}` : 'All is quiet');
  }

  // ---------- Me ----------
  let meSig = '';
  function me() {
    const h = H(), box = $('spMe'), S = h && h.S; if (!box || !S.me) return; const sig = JSON.stringify([S.me.name, S.me.icon]); if (sig === meSig) return; meSig = sig;
    $('spMeWho').replaceChildren(h.iconEl(S.me.icon, S.me.name, 96), el('b', { text: S.me.name }), el('button', { type: 'button', class: 'sp-link', id: 'spEdit', text: 'Edit picture and profile', onclick: () => h.openPrefs('profile') }));
  }
  async function bell() { const b = $('spBell'); if (b && window.AeroPush) b.setAttribute('aria-checked', String(await AeroPush.status() === 'on')); }
  async function bellTap() {
    const st = await AeroPush.status(), T = H().toast;
    if (st === 'install') return T('On iPhone, add AeroChat to your Home Screen first (Share, then Add to Home Screen), then open it from there.', { ms: 8000 });
    if (st === 'denied') return T('Notifications are blocked for AeroChat. Turn them on in your phone’s Settings.', { ms: 8000 }); if (st === 'unsupported') return T('This browser can’t show notifications.', { err: true });
    try { await (st === 'on' ? AeroPush.disable() : AeroPush.enable()); } catch (e) { T('Could not change notifications: ' + e.message, { err: true }); } bell();
  }
  function more() {
    const h = H(), S = h.S, { body } = page('spmore', 'More settings'), pick = el('select', { id: 'spStatus' }, [...$('statusSel').options].map(o => el('option', { value: o.value, text: o.text }))), mind = el('input', { type: 'text', id: 'spMind', maxlength: 80, placeholder: 'What’s on your mind?' });
    pick.value = S.status; pick.onchange = () => { $('statusSel').value = pick.value; $('statusSel').dispatchEvent(new Event('change')); }; mind.value = S.mood || ''; mind.onchange = () => { $('moodIn').value = mind.value; $('moodIn').dispatchEvent(new Event('change')); };
    const snd = sw('sound', 'Sounds', !S.settings.prefs.muted, () => { $('muteBtn').click(); snd.setAttribute('aria-checked', String(!S.settings.prefs.muted)); }, 'spSound');
    body.append(el('div', { class: 'sp-form' }, el('label', {}, 'My status', pick), el('label', {}, 'Shown under my name', mind)), snd,
      op('gear', 'All preferences', () => h.openPrefs('general'), { sub: 'Sounds, privacy, password and the rest' }), op('add', 'Invite a friend to AeroChat', () => h.openFriendInvite()), op('book', 'Find people', () => h.openDirectory()), S.me.admin ? op('shield', 'Admin', () => $('adminBtn').click()) : '');
  }

  // ---------- put it on the page (phone.js calls this once, on a phone) ----------
  function build() {
    const app = $('app'), cols = app.querySelectorAll(':scope > .col'), sec = (id, title, ...kids) => { const s = el('section', { class: 'sp-page', id }, title ? el('h1', { text: title }) : null, ...kids); app.appendChild(s); return s; };
    const q = el('input', { type: 'text', id: 'spFind', placeholder: 'Search', 'aria-label': 'Search chats', autocomplete: 'off' }); q.oninput = () => { term = q.value; draw(); };
    const fab = el('button', { type: 'button', id: 'spNew', onclick: newChat }); fab.append(ic('plus'), 'New chat');
    const find = el('label', { class: 'sp-find' }); find.append(ic('find'), q);
    sec('spChats', 'Chats', find, el('div', { id: 'spList' }), fab);
    const stars = el('button', { type: 'button', class: 'sp-card sp-star', id: 'spStars', onclick: () => $('coloniesBtn').click() }), orb = el('span', { class: 'sp-grp' }); orb.appendChild(ic('star')); stars.append(orb, el('span', { class: 't' }, el('b', { text: 'Star Colonies' }), el('span', { id: 'spStar', text: 'Build a colony, farm and explore' })), ic('go'));
    sec('spPlay', 'Play', el('div', { class: 'sp-card sp-petcard' }, el('div', { id: 'spPet', onclick: () => H().careAct('pat').then(play) }), el('b', { id: 'spPetName' }), el('span', { id: 'spPetMood' }),
      el('div', { id: 'spPetBtns' }, el('button', { type: 'button', class: 'sp-big fill', id: 'spFeed', text: 'Feed', onclick: () => petDo('meal') }), el('button', { type: 'button', class: 'sp-big', id: 'spToy', text: 'Play', onclick: () => petDo('toy') }))), stars,
    op('heart', 'More with my pet', () => H().openCare(), { id: 'spCare' }), op('bag', 'Bubble Pocket, pet shop and galaxy', () => tab('pocket'), { id: 'spPocketGo' }));
    const txt = op('text', 'Text size', () => sheet(SIZES.map(([k, l]) => ['text', l, () => { keep('aeroPhoneText', k); look(); txt.querySelector('.v').textContent = l; }, { val: size()[0] === k ? '✓' : '' }]), 'Text size'), { id: 'spText', val: size()[1] });
    const moon = sw('moon', 'Dark mode', dark(), () => { keep('aeroPhoneTheme', dark() ? 'light' : 'dark'); look(); moon.setAttribute('aria-checked', String(dark())); }, 'spDark');
    sec('spMe', '', el('div', { class: 'sp-who', id: 'spMeWho' }), sw('bell', 'Notifications', false, bellTap, 'spBell'), moon, txt, el('hr'), op('gear', 'More settings', more, { id: 'spMore' }), op('out', 'Sign out', () => $('signOffBtn').click(), { id: 'spOut' }));
    // the room
    const hd = el('div', { id: 'spHead', class: 'sp-head' }, round('back', 'Back', () => tab('chats'), 'sp-back'), groupPic(), el('button', { type: 'button', class: 't', title: 'About this chat', onclick: () => info({ room: true }) }, el('b'), el('span')), round('video', 'Video call', () => H().voice && H().voice.joinRoom(H().S.room, { cam: true })), round('phone', 'Call', () => $('voiceBtn').click(), 'call'));
    cols[1].prepend(hd);
    const box = document.querySelector('.composer'), p = round('plus', 'Photo, file, emoji, poll', () => plus(p, null), 'sp-plus'), rec = () => { const r = $('fmtBar').querySelector('.rec-btn'); if (r) r.onclick(); }, mic = round('mic', 'Voice message: tap, or hold and talk', rec, 'sp-mic');
    mic.addEventListener('sp-rec', rec); holdMic(mic); box.prepend(p); box.insertBefore(mic, $('sendBtn')); $('sendBtn').classList.add('sp-send'); stay($('sendBtn')); watch($('log'));
    // Bubble Pocket, the shop and the galaxy
    cols[0].prepend(el('div', { class: 'sp-head', id: 'spPocketHead' }, round('back', 'Back', () => tab('play'), 'sp-back'), el('b', { text: 'Bubble Pocket and more' })));
    look(); addEventListener('focus', bell); setTimeout(bell, 1500); setInterval(() => { if (!document.hidden && html.dataset.tab === 'play') star(); }, 60000);
  }
  addEventListener('aero-tab', e => {
    const t = e.detail; if (t === 'chat') here = 0; if (t === 'chats') draw(); if (t === 'play' && H()) { play(); if (H().S.me) star(); } if (t === 'me') bell();
    if (t === 'chat') draw();
  });
  function showRoom() { pending = 0; for (const w of [...H().dmWins.values()]) w.el.close(); closeWin('spinfo'); tab('chat'); }
  window.AeroSimple = { build, draw, dm, news, icon,
    joining(name) { // somebody picked a room: show it as soon as it is there. True: it is already open
      if (!phone()) return false; if (!name) { pending = 0; return false; }
      if (H().lower(name) === H().lower(H().S.room || '')) { showRoom(); return true; } pending = Date.now(); return false;
    },
    event(ev, d) { // app.js passes on every live event after it dealt with it
      if (!phone()) return; const h = H(), S = h.S;
      if (ev === 'hello') { load(); draw(); play(); }
      else if (ev === 'room') {
        const L = (d.history || []).filter(m => !m.sys && !h.blocked(m.from)); if (L.length) prev.rooms[d.room] = lineOf(L.at(-1));
        if (pending && Date.now() - pending < 15000) showRoom(); else if (html.dataset.tab !== 'chat') here = d.seen ? Math.min(99, L.filter(m => m.ts > d.seen && m.from !== S.me.name).length) : 0;
        draw();
      } else if (ev === 'msg') { if (d.sys || h.blocked(d.from) || d.room !== S.room) return; prev.rooms[d.room] = lineOf(d); if (html.dataset.tab !== 'chat' && d.from !== S.me.name) here++; draw(); }
      else if (ev === 'unread') { if (d.last) prev.rooms[d.room] = d.last; draw(); }
      else if (ev === 'dm') { if (!d.sys && !h.blocked(d.from)) prev.dms[h.lower(d.with)] = lineOf(d); draw(); }
      else if (ev === 'delmsg' || ev === 'msgupd' || ev === 'clearroom') load(500);
      else if (ev === 'friends') { load(300); reinfo(); } else if (ev === 'people') { draw(); reinfo(); } else if (ev === 'voice' || ev === 'rooms') draw(); else if (ev === 'eco') play(); else if (ev === 'pins') reinfo();
    } };
})();
