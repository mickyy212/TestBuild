// Stage 33: the new chat layout (server and channel style), a layer on top of the Aero Classic Layout.
// The admin's switch turns it on or off for everyone (AeroDC.set). It moves the page's own parts into new places
// and keeps every id, so turning it off puts each part back exactly where it was. Light, Dark or Auto: AeroDC.theme.
(function () {
  const $ = id => document.getElementById(id);
  const html = document.documentElement;
  let on = false, mode = 'auto', rail = null, obs = null, timer = null;
  const moved = []; // [element, parent, next sibling] to put back
  const titles = []; // [element, old text]

  const move = (node, parent, before = null) => { if (!node) return; moved.push([node, node.parentNode, node.nextSibling]); parent.insertBefore(node, before); };
  const retitle = (node, text) => { if (!node) return; titles.push([node, node.textContent]); node.textContent = text; };
  const cols = () => { const app = $('app'); return { app, rooms: app.querySelector(':scope > .col:not(#dcRail)'), stack: app.querySelector(':scope > .stack') }; };

  // ---- messages: picture on the left, name and time on top, a person's lines run together ----
  function plate(line, prev) {
    const who = line.querySelector(':scope > .who');
    if (!who || line.classList.contains('sys')) return '';
    const from = line.dataset.from || '';
    line.classList.add('dc-msg');
    line.classList.toggle('dc-cont', !!from && from === prev);
    return from;
  }
  function plateAll() { if (thr && H() && H().S.room !== thr.room) closeThread(); let prev = ''; for (const l of $('log').children) prev = l.classList.contains('line') ? plate(l, prev) : ''; }
  function unplate() { for (const l of document.querySelectorAll('#log .line')) l.classList.remove('dc-msg', 'dc-cont'); }

  // ---- the rail on the far left ----
  function orb(id, title, img, onclick) {
    const b = document.createElement('button');
    b.className = 'btn dc-orb'; b.id = id; b.title = title; b.setAttribute('aria-label', title);
    b.innerHTML = `<img src="/art/${img}" alt="">`;
    b.onclick = onclick;
    return b;
  }
  const sep = () => { const d = document.createElement('div'); d.className = 'dc-sep'; return d; };
  const click = id => () => { const b = $(id); if (b) b.click(); };

  // ---- Home (Friends button): the Direct Messages list on the left; in the middle the Friends page (the Buddy List)
  // or the open DM, which fills the middle like a room; on the right that person's profile. IMs stay in their own windows.
  const H = () => window.AeroDCHooks;
  let view = 'room', dmName = '', dmObj = null;
  const homeParts = []; // Buddy List parts moved for the Friends page
  const dmParts = []; // the DM window's parts moved into the middle
  const put = list => { for (const [n, p, nx] of list.reverse()) p.insertBefore(n, nx && nx.parentNode === p ? nx : null); list.length = 0; };
  const chatCol = () => cols().app.children[2];
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  function dmList() {
    const h = H(); if (!h || !h.S.friends) return;
    let ul = $('dcDms');
    if (!ul) { ul = el('ul', 'list'); ul.id = 'dcDms'; const { rooms } = cols(); rooms.insertBefore(ul, rooms.querySelector('.pet-pod')); }
    ul.innerHTML = '';
    const f = h.S.friends;
    const fr = el('li', 'dc-friends' + (view === 'friends' ? ' on' : ''));
    fr.innerHTML = '<img class="room-av" src="/art/px-i-dir.png" alt="">';
    fr.append(el('span', 'who-text', 'Friends'));
    if ((f.incoming || []).length) fr.append(el('span', 'dc-badge', String(f.incoming.length)));
    fr.onclick = () => go('friends');
    ul.append(fr);
    const head = el('li', 'group-h', 'Direct Messages');
    const plus = el('span', 'dc-plus', '＋'); plus.title = 'New group chat'; plus.onclick = e => { e.stopPropagation(); const b = $('newGroupBtn'); if (b) b.click(); };
    head.append(plus); ul.append(head);
    const row = (key, title, sub, pic, n, state) => {
      const li = el('li', 'dc-dm' + (view === 'dm' && h.lower(dmName) === h.lower(key) ? ' on' : ''));
      li.dataset.dm = key;
      if (state) li.append(el('span', 'st ' + state));
      li.append(pic);
      const t = el('span', 'who-text'); t.append(el('span', 'nm', title), el('span', 'sub', sub)); li.append(t);
      if (n) li.append(el('span', 'dc-badge', String(n)));
      li.onclick = () => go('dm', key);
      ul.append(li);
    };
    const on = n => h.S.online.get(h.lower(n));
    const friends = [...(f.friends || [])].sort((a, b) => (on(a) ? 0 : 1) - (on(b) ? 0 : 1) || a.localeCompare(b));
    for (const n of friends) { const p = on(n); row(n, n, p ? h.subLine(p).text || 'Online' : 'Offline', h.iconEl(p ? p.icon : h.S.iconCache[h.lower(n)] || null, n, 32), (f.unread || {})[n] || 0, h.stateOf(p)); }
    for (const g of f.groups || []) { const pic = el('img', 'room-av dc-grp'); pic.src = '/art/px-i-chat.png'; pic.alt = ''; row(g.id, h.groupTitle(g), `${g.members.length} members`, pic, g.unread || 0, ''); }
    if (!friends.length && !(f.groups || []).length) ul.append(el('li', 'empty', 'Add friends to send them messages here.'));
  }

  function profile(key) {
    const h = H(); const { stack } = cols();
    let box = $('dcProf'); if (box) box.remove();
    box = el('div', 'win'); box.id = 'dcProf';
    stack.insertBefore(box, stack.children[1]); // between the member list and the Buddy List, which the layout keeps hidden
    if (h.isGroupN(key)) {
      const g = h.groupOf(key);
      box.append(el('div', 'dc-pbanner'), el('div', 'dc-pname', g ? h.groupTitle(g) : 'Group chat'), el('div', 'dc-plab', 'Members'));
      for (const m of g ? g.members : []) box.append(el('div', 'dc-ptx', m));
      return;
    }
    const p = h.S.online.get(h.lower(key));
    const av = el('div', 'dc-pav'); av.append(h.iconEl(p ? p.icon : h.S.iconCache[h.lower(key)] || null, key, 64));
    const st = el('div', 'dc-pst', p ? h.subLine(p).text || 'Online' : 'Offline');
    const about = el('div', 'dc-ptx', '…'), since = el('div', 'dc-ptx', '');
    const btns = el('div', 'dc-pbtns');
    const b1 = el('button', 'btn small', 'Send a TC'); b1.onclick = () => h.openIM(key).input.focus();
    const b2 = el('button', 'btn small silver', 'Get Info'); b2.onclick = () => h.openInfo(key);
    btns.append(b1, b2);
    if (window.aeroVoice && h.isFriendN(key)) { const b3 = el('button', 'btn small green dc-call', '📞 Voice call'); b3.onclick = () => window.aeroVoice.start(key); btns.prepend(b3); }
    box.append(el('div', 'dc-pbanner'), av, el('div', 'dc-pname', key), st, el('div', 'dc-plab', 'About me'), about, el('div', 'dc-plab', 'Member since'), since, btns);
    h.api('info', { name: key }, { quiet: true }).then(r => {
      if (!r.ok || !box.isConnected) return;
      about.textContent = r.body.profile || 'Nothing here yet.';
      since.textContent = r.body.created ? h.fmtDate(r.body.created) : '';
    });
  }

  function leaveDm() {
    if (!dmObj) return;
    dmObs.disconnect();
    const w = dmObj.el;
    for (const [n] of dmParts) n.classList.remove('dc-dmpart', 'dc-solo');
    put(dmParts);
    w.style.display = '';
    dmObj = null; dmName = '';
    if (w.close) w.close();
    const p = $('dcProf'); if (p) p.remove();
  }
  function leaveFriends() { for (const [n] of homeParts) n.classList.remove('dc-fpart'); put(homeParts); }
  function hideRoom(v) { const c = chatCol(); for (const x of [...c.children].slice(1)) if (!x.classList.contains('dc-dmpart') && !x.classList.contains('dc-fpart')) x.classList.toggle('dc-hide', v); }
  function atTitle(text) {
    const g = chatCol().querySelector('.titlebar .grow');
    let at = $('dcAt'); if (!at) { at = el('span'); at.id = 'dcAt'; g.prepend(at); }
    at.textContent = text;
  }

  // view: 'room' (chat rooms), 'friends' (the Friends page) or 'dm' (one DM or group chat, key = name or group id)
  function go(v, key) {
    if (!on) return;
    const h = H();
    if (v === 'dm' && view === 'dm' && dmObj && h.lower(dmName) === h.lower(key)) return dmObj;
    leaveDm(); leaveFriends();
    if (v !== 'room') closeThread();
    view = v;
    html.classList.toggle('dc-home', v !== 'room'); html.classList.toggle('dc-room', v === 'room'); html.classList.toggle('dc-dmview', v === 'dm');
    const { rooms, stack } = cols();
    const t = rooms.querySelector('.titlebar .grow');
    hideRoom(v !== 'room');
    if (v === 'room') { t.textContent = 'AeroChat'; const l = $('dcDms'); if (l) l.remove(); const a = $('dcAt'); if (a) a.remove(); markRail(); return; }
    t.textContent = 'Direct Messages';
    if (v === 'friends') {
      const c = chatCol();
      const bar = $('buddies').parentNode.querySelector('.titlebar');
      const tools = el('div', 'dc-ftools dc-fpart');
      homeParts.push([tools, c, null]); c.append(tools);
      for (const b of [...bar.querySelectorAll('.tb-btn')]) { homeParts.push([b, b.parentNode, b.nextSibling]); tools.append(b); }
      const bl = $('buddies'); homeParts.push([bl, bl.parentNode, bl.nextSibling]); bl.classList.add('dc-fpart'); c.append(bl);
      atTitle('Friends');
    } else {
      window.AeroDC.opening = true;
      try { dmObj = h.openDM(key); } finally { window.AeroDC.opening = false; }
      dmName = key;
      const c = chatCol(), w = dmObj.el;
      for (const part of [...w.children].slice(1)) { dmParts.push([part, w, part.nextSibling]); part.classList.add('dc-dmpart'); part.classList.toggle('dc-solo', !h.isGroupN(key)); c.append(part); }
      w.style.display = 'none';
      const g = h.isGroupN(key) && h.groupOf(key);
      atTitle(h.isGroupN(key) ? (g ? h.groupTitle(g) : 'Group chat') : '@ ' + key);
      plateDm(); watchDm();
      profile(key);
    }
    dmList(); markRail();
    return dmObj;
  }
  function plateDm() {
    if (!dmObj) return;
    let prev = '';
    for (const l of dmObj.log.children) {
      if (!l.classList.contains('line') || l.classList.contains('dm-sys') || !l.dataset.from) { prev = ''; continue; }
      l.classList.add('dc-msg'); l.classList.toggle('dc-cont', l.dataset.from === prev); prev = l.dataset.from;
    }
  }
  const dmObs = new MutationObserver(() => plateDm());
  function watchDm() { dmObs.disconnect(); if (dmObj) dmObs.observe(dmObj.log, { childList: true }); }
  function markRail() { if (!rail) return; $('dcFriends').classList.toggle('on', view !== 'room'); $('dcRooms').classList.toggle('on', view === 'room'); }


  // ---- channel categories: folding groups of rooms the admin sets up; rooms in none come first; Voice lists who is talking ----
  const FOLD = 'aeroDcFolded';
  const folded = () => { try { const v = JSON.parse(localStorage.getItem(FOLD)); return Array.isArray(v) ? v : []; } catch { return []; } };
  const setFolded = v => { try { localStorage.setItem(FOLD, JSON.stringify(v)); } catch { /* storage off: folds last until reload */ } };
  let foldMem = null;
  function groupRooms() {
    const h = H(), ul = $('rooms'); if (!h || !ul) return;
    const lis = [...ul.querySelectorAll(':scope > li[data-room]')];
    const byName = new Map(lis.map(li => [li.dataset.room, li]));
    const cats = h.S.cats || [], shut = foldMem || (foldMem = folded());
    const inCat = new Set(cats.flatMap(c => c.rooms));
    ul.innerHTML = '';
    for (const li of lis) if (!inCat.has(li.dataset.room)) ul.append(li);
    for (const c of cats) {
      const closed = shut.includes(c.id);
      const hd = el('li', 'group-h dc-cat' + (closed ? ' closed' : '')); hd.dataset.cat = c.id;
      hd.append(el('span', 'arrow', '▼'), document.createTextNode(c.name));
      hd.onclick = () => { foldMem = closed ? shut.filter(x => x !== c.id) : [...shut, c.id]; setFolded(foldMem); h.renderRooms(h.S.roomList || []); };
      ul.append(hd);
      for (const n of c.rooms) { const li = byName.get(n); if (li && (!closed || li.classList.contains('on'))) ul.append(li); } // a folded category still shows the room you are in
    }
    const talking = (h.S.roomList || []).filter(r => r.voice > 0);
    if (talking.length) {
      ul.append(el('li', 'group-h dc-cat', 'Voice'));
      for (const r of talking) {
        const v = el('li', 'dc-voice'); v.dataset.voice = r.name;
        const img = el('img', 'room-av'); img.src = '/art/px-i-sound.png'; img.alt = '';
        const t = el('span', 'who-text'); t.append(el('span', 'nm', r.name), el('span', 'sub', `${r.voice} in voice`));
        v.append(img, t);
        const li = byName.get(r.name); if (li) v.onclick = () => li.click();
        ul.append(v);
        for (const p of h.S.voiceLists[r.name] || []) ul.append(el('li', 'dc-vp', p.name || String(p)));
      }
    }
  }


  // ---- threads: start one from any room message; it opens in a side panel in place of the member list ----
  let thr = null; // { room, id, log }
  function tline(m, parent) {
    const h = H();
    const d = el('div', 'line dc-msg' + (parent ? ' dc-thparent' : ''));
    d.dataset.id = m.id; d.dataset.from = m.from;
    const who = el('span', 'who', m.from); if (m.style && m.style.color) who.style.color = m.style.color;
    const body = el('span', 'msg-body'); h.richText(body, m.text || '');
    d.append(h.iconEl((h.S.online.get(h.lower(m.from)) || {}).icon || h.S.iconCache[h.lower(m.from)] || null, m.from, 22), who, el('span', 'ts', h.fmtTime(m.ts)), body);
    return d;
  }
  function closeThread() {
    if (!thr) return;
    const b = $('dcThread'); if (b) b.remove();
    thr = null; html.classList.remove('dc-thread');
  }
  async function openThread(m) {
    const h = H(); if (!on || !h || !m || !m.id) return;
    if (view !== 'room') go('room');
    closeThread();
    const { stack } = cols();
    const box = el('div', 'win'); box.id = 'dcThread';
    const bar = el('div', 'titlebar'); bar.append(el('span', 'orb'), el('span', 'grow', 'Thread'));
    const x = el('button', 'tb-btn', '✕'); x.id = 'dcThreadClose'; x.title = 'Close the thread'; x.onclick = closeThread; bar.append(x);
    const log = el('div', 'dc-thlog');
    const form = document.createElement('form'); form.className = 'dc-thform';
    const input = el('input'); input.type = 'text'; input.maxLength = 2000; input.placeholder = 'Reply in the thread…'; input.id = 'dcThreadIn';
    form.append(input, el('button', 'btn small green', 'Send'));
    form.onsubmit = async e => {
      e.preventDefault();
      const t = input.value.trim(); if (!t) return;
      input.value = '';
      const r = await h.api('thread', { action: 'say', id: m.id, text: t, style: h.S.settings.style });
      if (!r.ok) input.value = t;
    };
    box.append(bar, log, form);
    stack.insertBefore(box, stack.children[1]); // in place of the member list, which hides while a thread is open
    html.classList.add('dc-thread');
    thr = { room: h.S.room, id: m.id, log };
    log.append(tline(m, true), el('div', 'dc-thsep', 'Replies'));
    input.focus();
    const r = await h.api('thread', { action: 'get', id: m.id }, { quiet: true });
    if (!thr || thr.id !== m.id) return;
    if (!r.ok) return closeThread();
    for (const x of r.body.list) if (!log.querySelector(`[data-id="${x.id}"]`)) log.append(tline(x));
    if (!r.body.list.length) log.append(el('div', 'dc-thnone', 'No replies yet. Start the thread!'));
    log.scrollTop = log.scrollHeight;
  }
  function threadMsg(d) {
    if (!thr || d.room !== thr.room || d.id !== thr.id || thr.log.querySelector(`[data-id="${d.msg.id}"]`)) return;
    const none = thr.log.querySelector('.dc-thnone'); if (none) none.remove();
    thr.log.append(tline(d.msg)); thr.log.scrollTop = thr.log.scrollHeight;
  }


  // ---- status and profiles: the member list grouped by role, a status dot on each picture, and a profile card on click ----
  function groupPeople() {
    const h = H(), ul = $('people'); if (!h || !ul) return;
    const lis = [...ul.querySelectorAll(':scope > li[data-name]')];
    const role = li => h.S.roles[li.dataset.name] || '';
    ul.innerHTML = '';
    for (const [label, pick] of [['Admin', li => role(li) === 'admin'], ['Mods', li => role(li) === 'mod'], ['Online', li => !role(li)]]) {
      const group = lis.filter(pick);
      if (!group.length) continue;
      ul.append(el('li', 'group-h dc-cat', `${label} — ${group.length}`));
      for (const li of group) ul.append(li);
    }
  }
  function closeCard() { const c = $('dcCard'); if (c) c.remove(); }
  function card(name, x, y) {
    const h = H(); closeCard();
    const k = h.lower(name), p = h.S.online.get(k) || (h.S.peopleList || []).find(q => h.lower(q.name) === k);
    const me = h.S.me && h.lower(h.S.me.name) === k;
    const c = el('div', 'dc-card'); c.id = 'dcCard';
    const av = el('div', 'dc-pav'); av.append(h.iconEl(p ? p.icon : h.S.iconCache[k] || null, name, 64));
    const dot = el('span', 'st ' + h.stateOf(p)); av.append(dot);
    const nm = el('div', 'dc-pname', name);
    const r = h.S.roles[k]; if (r) nm.append(el('span', 'role-chip rc-' + r, r === 'admin' ? 'ADMIN' : 'MOD'));
    const sub = h.subLine(p);
    const about = el('div', 'dc-ptx', '…'), since = el('div', 'dc-ptx', '');
    const btns = el('div', 'dc-pbtns');
    if (!me) {
      const im = el('button', 'btn small', 'Send a TC'); im.onclick = () => { closeCard(); h.openIM(name).input.focus(); }; btns.append(im);
      if (h.isFriendN(name)) { const dm = el('button', 'btn small', 'Message'); dm.onclick = () => { closeCard(); go('dm', name); }; btns.append(dm); }
    }
    const info = el('button', 'btn small silver', 'Get Info'); info.onclick = () => { closeCard(); h.openInfo(name); }; btns.append(info);
    const LABEL = { available: 'Online', away: 'Away', busy: 'Busy', idle: 'Idle', invisible: 'Invisible', offline: 'Offline' };
    const stEl = el('div', 'dc-pst', LABEL[h.stateOf(p)] || 'Online'), moodEl = el('div', 'dc-pmood', sub.text || '');
    c.append(el('div', 'dc-pbanner'), av, nm, stEl, moodEl, el('div', 'dc-plab', 'About me'), about, el('div', 'dc-plab', 'Member since'), since, btns);
    document.body.append(c);
    const w = 260, ht = c.offsetHeight || 320;
    c.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w - 12 < 8 ? x + 12 : x - w - 12)) + 'px';
    c.style.top = Math.max(8, Math.min(innerHeight - ht - 8, y - 40)) + 'px';
    h.api('info', { name }, { quiet: true }).then(res => {
      if (!res.ok || !c.isConnected) return;
      about.textContent = res.body.profile || 'Nothing here yet.';
      since.textContent = res.body.created ? h.fmtDate(res.body.created) : '';
      const q = res.body.online ? { status: res.body.status, away: res.body.away, mood: res.body.mood, idleSince: res.body.idleSince } : null; // the newest status and mood
      const st = h.stateOf(q); stEl.textContent = LABEL[st] || 'Online'; dot.className = 'st ' + st; moodEl.textContent = h.subLine(q).text || '';
    });
  }
  // a click on a name or picture in the member list, the chat or the DM list opens the card (instead of an IM window)
  document.addEventListener('click', e => {
    if (!on) return;
    const t = e.target;
    if (!(t instanceof Element)) return;
    if ($('dcCard') && !t.closest('#dcCard')) closeCard();
    const li = t.closest('#people li[data-name]');
    const line = !li && t.closest('#log .line[data-from], .dc-dmpart .line[data-from], #dcThread .line');
    const onName = line && t.closest('.who, .bicon');
    if (!li && !onName) return;
    const name = li ? (H().S.peopleList || []).map(p => p.name).find(n => H().lower(n) === li.dataset.name) || li.dataset.name : line.dataset.from || line.querySelector('.who').firstChild.textContent;
    e.stopPropagation(); e.preventDefault();
    card(name, e.clientX, e.clientY);
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeCard(); });

  function enable() {
    const { app, rooms, stack } = cols();
    html.classList.add('dc', 'dc-room');
    rail = document.createElement('nav');
    rail.id = 'dcRail'; rail.className = 'col win'; rail.setAttribute('aria-label', 'Places');
    rail.append(
      orb('dcFriends', 'Friends and messages', 'px-i-chat.png', () => go(view === 'dm' ? 'dm' : 'friends', dmName)), sep(),
      orb('dcRooms', 'AeroChat chat rooms', 'px-i-r-lobby.png', () => go('room')),
      orb('dcPet', 'My Pet', 'px-i-heart.png', click('habitat')),
      orb('dcShop', 'Pet Shop', 'px-i-shop.png', click('petShopBtn')),
      orb('dcGalaxy', 'My Little Galaxy', 'px-i-galaxy.png', click('galaxyBtn')),
      orb('dcColonies', 'Star Colonies', 'px-i-rocket.png', click('coloniesBtn')), sep(),
      orb('dcNewRoom', 'Create a room', 'px-i-add.png', () => { go('room'); const i = $('newRoomIn'); if (i) i.focus(); }));
    app.insertBefore(rail, rooms);
    retitle(rooms.querySelector('.titlebar .grow'), 'AeroChat');
    retitle(stack.querySelector('#people').parentNode.querySelector('.titlebar .grow'), 'Members');
    // the me-panel sits at the bottom of the left column, with Preferences and Admin next to the name
    const me = document.querySelector('.me-panel');
    move(me, rooms);
    const row = me.querySelectorAll('.me-row')[1]; // next to the status, so the name keeps its room
    move($('adminBtn'), row);
    move($('prefsBtn'), row);
    groupRooms(); groupPeople();
    plateAll();
    obs = new MutationObserver(plateAll);
    obs.observe($('log'), { childList: true });
    markRail();
    applyTheme();
  }

  function disable() {
    go('room'); closeThread();
    if (obs) { obs.disconnect(); obs = null; }
    unplate();
    for (const [n, p, nx] of moved.reverse()) p.insertBefore(n, nx && nx.parentNode === p ? nx : null);
    moved.length = 0;
    for (const [n, t] of titles) n.textContent = t;
    titles.length = 0;
    if (rail) { rail.remove(); rail = null; }
    on = false; closeCard(); const h = H(); if (h && h.S.roomList) h.renderRooms(h.S.roomList); if (h && h.S.peopleList) h.renderPeople(h.S.peopleList); // the plain lists again
    html.classList.remove('dc', 'dc-room', 'dc-home', 'dc-dmview', 'dcdark');
  }

  // ---- Light, Dark or Auto (Auto: dark from 7 PM to 7 AM on this computer's clock) ----
  const isNight = (d = new Date()) => d.getHours() >= 19 || d.getHours() < 7;
  function applyTheme() { html.classList.toggle('dcdark', on && (mode === 'dark' || (mode === 'auto' && isNight()))); }

  window.AeroDC = {
    set(v) { v = !!v; if (v === on) return; on = v; if (on) enable(); else disable(); },
    theme(t) { mode = ['light', 'dark', 'auto'].includes(t) ? t : 'auto'; applyTheme(); if (!timer) timer = setInterval(applyTheme, 60000); },
    home: v => go(v ? 'friends' : 'room'),
    dm: key => go('dm', key),
    friends() { if (on && view !== 'room') dmList(); },
    rooms: groupRooms,
    thread: openThread, threadMsg, closeThread,
    people: groupPeople, card,
    get view() { return view; }, opening: false,
    get on() { return on; }, get mode() { return mode; }, isNight,
  };
})();
