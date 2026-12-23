// ChrisChat UI mod: the four main panels (Chat Rooms, the chat, People Here, Buddy List) work like Windows XP windows.
// Default: the normal layout. Drag a title bar or an edge and every panel becomes a free window you can move, resize,
// minimize (_), maximize (□) and close (×). Closed or minimized panels come back from the desktop icons behind them
// (double-click, as in XP). The "Default Layout" icon puts everything back. The layout is saved in this window only.
// The other windows (Requests, My Pet, shops, IMs…) get the same buttons and edges. Minimized things go to a taskbar
// at the bottom, which shows only while something is minimized. Requests also has a desktop icon.
(() => {
  if (window.__ccWM) return;
  window.__ccWM = true;
  const KEY = 'ccWindows', MINW = 170, MINH = 120;
  const PANELS = [
    { id: 'rooms', icon: '💬', name: 'Chat Rooms', find: () => document.querySelectorAll('#app > .col.win')[0] },
    { id: 'chat', icon: '🗨', name: 'Chat', find: () => document.querySelectorAll('#app > .col.win')[1] },
    { id: 'people', icon: '👥', name: 'People Here', find: () => document.querySelectorAll('#app > .col.stack > .win')[0] },
    { id: 'buddies', icon: '📇', name: 'Buddy List', find: () => document.querySelectorAll('#app > .col.stack > .win')[1] },
    { id: 'player', icon: '🎵', name: 'Media Player', fixedH: 70, find: () => document.getElementById('ccPlayer') }, // a bar: its height never changes
  ];
  let L = (() => { try { return JSON.parse(localStorage[KEY] || 'null'); } catch { return null; } })(); // null = the default layout
  const save = () => { try { if (L) localStorage[KEY] = JSON.stringify(L); else delete localStorage[KEY]; } catch { /* private mode */ } };
  const app = () => document.getElementById('app');

  const css = document.createElement('style');
  css.textContent = `
  html.cc-wm #app { pointer-events: none; background: transparent !important; border-color: transparent !important; box-shadow: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }
  html.cc-wm #app .cc-panel { pointer-events: auto; }
  html.cc-wm #app .col { position: static !important; background: transparent !important; border-color: transparent !important; box-shadow: none !important; }
  html.cc-wm #app .cc-panel { position: absolute !important; margin: 0 !important; flex: none !important; max-width: none !important; max-height: none !important; }
  html.cc-wm #app .cc-panel.cc-closed { display: none !important; }
  html.cc-wm #app > .cc-panel { grid-row: auto !important; grid-column: auto !important; } /* placed from the top of the chat area, not from a grid row */
  html.cc-wm #app .cc-panel > .titlebar, #app .cc-panel > .cc-dragbar { cursor: move; }
  .cc-panel .cc-tb { display: flex; gap: 2px; margin-left: 4px; flex: none; }
  .cc-panel .cc-tb button { all: unset; box-sizing: border-box; width: 19px; height: 19px; border-radius: 3px; cursor: pointer; text-align: center;
    font: bold 11px/16px Tahoma, Verdana, sans-serif; color: #fff; border: 1px solid #fff; text-shadow: none;
    background: linear-gradient(#5d9cf5, #2662d8); box-shadow: inset 0 0 2px #fff8; }
  .cc-panel .cc-tb button:hover { filter: brightness(1.15); }
  .cc-panel .cc-tb button.x { background: linear-gradient(#e98b6c, #c8401f); }
  #ccDesk { position: fixed; inset: 0; z-index: 1; display: none; pointer-events: none; user-select: none; background: center / cover no-repeat; }
  #ccDesk.on { display: block; pointer-events: auto; }
  html.cc-deskon #app { pointer-events: none; } /* the gaps between panels are desktop: clicks there go to it */
  html.cc-deskon #app > * { pointer-events: auto; }
  html.cc-deskon #app > .col.stack { pointer-events: none; } /* only the holder of People Here and Buddy List */
  html.cc-deskon #app > .col.stack > * { pointer-events: auto; }
  .cc-ctx { position: fixed; z-index: 99999; min-width: 170px; padding: 2px; background: #fff; border: 1px solid #aca899; box-shadow: 2px 2px 3px #0005;
    font: 11px Tahoma, Verdana, sans-serif; color: #000; user-select: none; }
  .cc-ctx .it { display: flex; align-items: center; height: 20px; padding-right: 6px; cursor: default; white-space: nowrap; }
  .cc-ctx .it:hover, .cc-ctx .it.open { background: #316ac5; color: #fff; }
  .cc-ctx .it.dis { color: #aca899; background: none; }
  .cc-ctx .ck { width: 22px; text-align: center; flex: none; }
  .cc-ctx .lb { flex: 1; padding-right: 14px; }
  .cc-ctx .sep { height: 1px; margin: 3px 2px; background: #aca899; }
  #ccDesk .ic { position: absolute; width: 76px; padding: 4px 2px; text-align: center; cursor: default; pointer-events: auto; user-select: none;
    font: 11px/1.2 Tahoma, Verdana, sans-serif; color: #fff; text-shadow: 1px 1px 2px #000, 0 0 3px #000; border-radius: 3px; }
  #ccDesk .ic .big { font-size: 30px; line-height: 36px; display: block; text-shadow: 1px 2px 3px #0008; }
  #ccDesk .ic.sel span:last-child { background: #316ac5; text-shadow: none; outline: 1px dotted #fff; }
  #ccDesk .ic.sel .big { filter: sepia(1) hue-rotate(180deg) saturate(3) brightness(.8); }`;
  css.textContent += `
  .win.float.cc-xp > .titlebar > .xbtn { display: none !important; }
  #ccTask { position: fixed; left: 0; right: 0; bottom: 0; height: 30px; z-index: 9500; display: none; align-items: center; gap: 3px; padding: 0 4px;
    background: linear-gradient(#3168d5, #4993e6 6%, #2157d7 12%, #2663da 88%, #1941a5); border-top: 1px solid #0c59b9; font: 11px Tahoma, Verdana, sans-serif; }
  #ccTask.on { display: flex; }
  #ccTask button { all: unset; box-sizing: border-box; height: 24px; max-width: 170px; min-width: 110px; padding: 0 8px; border-radius: 3px; cursor: pointer; color: #fff;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; background: linear-gradient(#5196f7, #3b80f1); border: 1px solid #1c4fb5; box-shadow: inset 0 1px 0 #ffffff55; }
  #ccTask button:hover { filter: brightness(1.12); }
  #ccTask button.flash { animation: ccTaskFlash 1s steps(2) infinite; }
  @keyframes ccTaskFlash { 50% { background: linear-gradient(#ffb348, #f28a1c); } }`;
  document.head.appendChild(css);

  // ---------- the desktop: icons behind the panels ----------
  const desk = document.createElement('div');
  desk.id = 'ccDesk';
  desk.className = 'emo-ok';
  const icons = [
    ...PANELS.map(p => ({ id: p.id, icon: p.icon, name: p.name, open: () => openPanel(p), front: () => frontPanel(p) })),
    { id: 'reqs', icon: '📝', name: 'Requests', open: openRequests, front: openRequests },
    { id: 'reset', icon: '🖥', name: 'Default Layout', open: resetLayout }];
  // desktop settings (this PC only): wallpaper and which shortcuts show
  const DKEY = 'ccDesktop';
  let D = {}; try { D = JSON.parse(localStorage[DKEY] || '{}') || {}; } catch { D = {}; }
  D.hide = Array.isArray(D.hide) ? D.hide : [];
  const saveD = () => { try { localStorage[DKEY] = JSON.stringify(D); return true; } catch { return false; } };
  const WALLS = [['a5', 'Paper Cranes'], ['a43', 'Earth in Hands'], ['a53', 'Seagulls'], ['a57', 'Aqua Screen'], ['a58', 'Ocean Wave'],
    ['a59', 'Fishbowl'], ['a61', 'Green Hills'], ['a79', 'Bubble Laptop'], ['a84', 'Bubble City'], ['a108', 'Music Meadow']];
  function paintWall() { desk.style.backgroundImage = D.wall ? `url("${D.wall.startsWith('data:') ? D.wall : '/img/' + D.wall + '.jpg'}")` : ''; }
  const selIcon = d => desk.querySelectorAll('.ic').forEach(x => x.classList.toggle('sel', x === d));
  function renderIcons() {
    desk.querySelectorAll('.ic').forEach(x => x.remove());
    const rows = Math.max(1, Math.floor((innerHeight - 40) / 74));
    icons.filter(ic => !D.hide.includes(ic.id)).forEach((ic, i) => {
      const d = document.createElement('div');
      d.className = 'ic'; d.tabIndex = 0; d.dataset.id = ic.id;
      d.title = ic.id === 'reset' ? 'Double-click to put every panel back where it started' : `Bring ${ic.name} to the front`;
      d.style.left = 14 + Math.floor(i / rows) * 84 + 'px'; d.style.top = 14 + (i % rows) * 74 + 'px';
      d.innerHTML = `<span class="big"></span><span></span>`;
      d.firstChild.textContent = ic.icon; d.lastChild.textContent = ic.name;
      d.onclick = () => { selIcon(d); if (ic.front) ic.front(); }; // as on XP's taskbar: one click and it's in front
      d.ondblclick = () => { selIcon(null); ic.open(); };
      d.onkeydown = e => { if (e.key === 'Enter') d.ondblclick(); };
      desk.appendChild(d);
    });
  }
  renderIcons(); paintWall();
  addEventListener('resize', renderIcons);
  // the background acts like a desktop: a click there selects nothing and changes nothing
  desk.addEventListener('mousedown', e => {
    if (e.target.closest('.ic')) return;
    e.preventDefault(); // no text selection starting from the background
    const sel = getSelection(); if (sel && !sel.isCollapsed) sel.removeAllRanges();
    selIcon(null); closeMenu();
  });
  // right-click menu
  let menus = [];
  function closeMenu() { menus.forEach(m => m.remove()); menus = []; }
  addEventListener('mousedown', e => { if (menus.length && !e.target.closest('.cc-ctx')) closeMenu(); }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
  addEventListener('blur', closeMenu);
  function showMenu(items, x, y, level = 0) {
    menus.slice(level).forEach(m => m.remove()); menus = menus.slice(0, level);
    const m = document.createElement('div'); m.className = 'cc-ctx emo-ok';
    for (const it of items) {
      if (it === '-') { const sp = document.createElement('div'); sp.className = 'sep'; m.appendChild(sp); continue; }
      const r = document.createElement('div'); r.className = 'it' + (it.dis ? ' dis' : '');
      r.innerHTML = '<span class="ck"></span><span class="lb"></span><span class="ar"></span>';
      r.children[0].textContent = it.check ? '✓' : it.dot ? '●' : '';
      r.children[1].textContent = it.label; r.children[2].textContent = it.sub ? '▸' : '';
      r.onmouseenter = () => {
        m.querySelectorAll('.it.open').forEach(x => x.classList.remove('open'));
        if (it.sub) { r.classList.add('open'); const b = r.getBoundingClientRect(); showMenu(it.sub(), b.right - 2, b.top - 3, level + 1); }
        else { menus.slice(level + 1).forEach(x => x.remove()); menus = menus.slice(0, level + 1); }
      };
      r.onclick = e => { e.stopPropagation(); if (it.sub || it.dis) return; closeMenu(); it.click(); };
      m.appendChild(r);
    }
    m.oncontextmenu = e => e.preventDefault();
    document.body.appendChild(m); menus.push(m);
    const w = m.offsetWidth, h = m.offsetHeight;
    if (x + w > innerWidth) x = level ? x - w - (menus[level - 1] ? menus[level - 1].offsetWidth - 4 : 0) : innerWidth - w - 2;
    m.style.left = Math.max(0, x) + 'px'; m.style.top = Math.max(0, Math.min(y, innerHeight - h - 2)) + 'px';
  }
  function setWall(w) { const old = D.wall; D.wall = w; if (!saveD()) { D.wall = old; saveD(); return false; } paintWall(); return true; }
  function pickPicture(store) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      const img = new Image(), url = URL.createObjectURL(f);
      img.onload = () => {
        URL.revokeObjectURL(url);
        // shrink it so it fits in this PC's saved settings
        for (const [mx, q] of [[1920, .85], [1600, .75], [1280, .65], [1024, .55]]) {
          const k = Math.min(1, mx / Math.max(img.width, img.height)), c = document.createElement('canvas');
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          if (store(c.toDataURL('image/jpeg', q))) return;
        }
      };
      img.src = url;
    };
    inp.click();
  }
  const wallMenu = () => [
    { label: 'None (the room scene)', dot: !D.wall, click: () => setWall('') },
    '-', ...WALLS.map(([id, n]) => ({ label: n, dot: D.wall === id, click: () => setWall(id) })),
    '-', { label: 'Picture from this PC…', dot: !!(D.wall && D.wall.startsWith('data:')), click: () => pickPicture(setWall) }];
  window.__ccDesk = { showMenu, closeMenu, pickPicture, WALLS }; // for the chat background mod
  const shortcutMenu = () => [
    ...icons.map(ic => ({ label: ic.name, check: !D.hide.includes(ic.id), click: () => { D.hide = D.hide.includes(ic.id) ? D.hide.filter(x => x !== ic.id) : [...D.hide, ic.id]; saveD(); renderIcons(); } })),
    '-', { label: 'Show all shortcuts', dis: !D.hide.length, click: () => { D.hide = []; saveD(); renderIcons(); } }];
  desk.addEventListener('contextmenu', e => {
    e.preventDefault();
    const d = e.target.closest('.ic'), ic = d && icons.find(x => x.id === d.dataset.id);
    if (ic) {
      selIcon(d);
      showMenu([{ label: ic.id === 'reset' ? 'Put panels back' : 'Open', click: ic.open },
        '-', { label: 'Remove shortcut', click: () => { D.hide = [...D.hide, ic.id]; saveD(); renderIcons(); } }], e.clientX, e.clientY);
    } else {
      selIcon(null);
      showMenu([{ label: 'Desktop Background', sub: wallMenu }, { label: 'Shortcuts', sub: shortcutMenu },
        '-', { label: 'Default Layout', click: resetLayout }], e.clientX, e.clientY);
    }
  });

  // ---------- free windows ----------
  let topZ = 10;
  const rectOf = el => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
  function freeze() { // switch from the grid to free windows, each staying exactly where it is now
    if (L) return;
    const rects = PANELS.map(p => { const el = p.find(); return el ? rectOf(el) : null; });
    L = { panels: {} };
    PANELS.forEach((p, i) => { if (rects[i]) L.panels[p.id] = { ...rects[i], z: ++topZ, closed: false }; });
    apply(); save();
  }
  function apply() {
    const on = !!L;
    document.documentElement.classList.toggle('cc-wm', on);
    { const on2 = !!app() && app().classList.contains('on'); desk.classList.toggle('on', on2); document.documentElement.classList.toggle('cc-deskon', on2); }
    for (const p of PANELS) {
      const el = p.find(); if (!el) continue;
      if (on && !L.panels[p.id]) { const A = app(); L.panels[p.id] = { x: 0, y: A.clientHeight - el.offsetHeight, w: A.clientWidth, h: el.offsetHeight || 70, z: ++topZ }; } // added after this layout was saved
      const s = on && L.panels[p.id];
      if (!s) { el.style.left = el.style.top = el.style.width = el.style.height = el.style.zIndex = ''; el.classList.remove('cc-closed'); continue; }
      const A = app(), maxW = A.clientWidth, maxH = A.clientHeight;
      s.w = Math.max(MINW, Math.min(s.w, maxW)); s.h = p.fixedH || Math.max(MINH, Math.min(s.h, maxH));
      s.x = Math.max(-s.w + 60, Math.min(s.x, maxW - 60)); s.y = Math.max(0, Math.min(s.y, maxH - 30)); // the title bar always stays reachable
      Object.assign(el.style, { left: s.x + 'px', top: s.y + 'px', width: s.w + 'px', height: s.h + 'px', zIndex: s.z });
      el.classList.toggle('cc-closed', !!(s.closed || s.min));
      topZ = Math.max(topZ, s.z || 0);
    }
    renderTask();
  }
  function focus(p) { if (!L || !L.panels[p.id]) return; L.panels[p.id].z = ++topZ; apply(); save(); }
  function frontPanel(p) {
    if (!L) return; // the default layout: nothing overlaps, everything is already in view
    const s = L.panels[p.id]; if (!s) return;
    if (s.closed || s.min) openPanel(p); else focus(p);
  }
  function openPanel(p) {
    freeze();
    const s = L.panels[p.id]; if (!s) return;
    s.closed = false; s.min = false; s.z = ++topZ; apply(); save();
  }
  function minPanel(p) { freeze(); L.panels[p.id].min = true; apply(); save(); }
  function closePanel(p) { freeze(); L.panels[p.id].closed = true; apply(); save(); }
  function maxPanel(p) {
    freeze();
    const s = L.panels[p.id], A = app();
    if (s.max) { Object.assign(s, s.max); s.max = null; }
    else { s.max = { x: s.x, y: s.y, w: s.w, h: s.h }; Object.assign(s, { x: 0, y: 0, w: A.clientWidth, h: A.clientHeight }); }
    s.z = ++topZ; apply(); save();
  }
  function resetLayout() {
    L = null; save();
    for (const w of [...floatMin.keys()]) restoreFloat(w);
    for (const p of PANELS) { const el = p.find(); if (el) { el.style.left = el.style.top = el.style.width = el.style.height = el.style.zIndex = ''; el.classList.remove('cc-closed'); } }
    apply();
  }

  // dragging a title bar moves a panel; dragging an edge or corner resizes it (the first drag frees the layout)
  function drag(e, p, dir) {
    if (e.button !== 0) return;
    const el = p.find(), x0 = e.clientX, y0 = e.clientY;
    let start = null;
    const mv = ev => {
      const dx = ev.clientX - x0, dy = ev.clientY - y0;
      if (!start) {
        if (Math.abs(dx) + Math.abs(dy) < 4) return;
        freeze(); focus(p); start = { ...L.panels[p.id] }; L.panels[p.id].max = null;
        document.body.style.userSelect = 'none';
      }
      const s = L.panels[p.id];
      if (!dir) { s.x = start.x + dx; s.y = start.y + dy; }
      else {
        if (dir.includes('e')) s.w = Math.max(MINW, start.w + dx);
        if (p.fixedH) dir = dir.replace(/[ns]/g, '');
        if (dir.includes('s')) s.h = Math.max(MINH, start.h + dy);
        if (dir.includes('w')) { const w = Math.max(MINW, start.w - dx); s.x = start.x + start.w - w; s.w = w; }
        if (dir.includes('n')) { const h = Math.max(MINH, start.h - dy); s.y = start.y + start.h - h; s.h = h; }
      }
      apply();
    };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); document.body.style.userSelect = ''; if (start) save(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
    if (el) e.preventDefault();
  }
  function wire(p) {
    const el = p.find(); if (!el || el.dataset.ccWin) return;
    el.dataset.ccWin = p.id; el.classList.add('cc-panel');
    const tb = el.querySelector(':scope > .titlebar, :scope > .cc-dragbar');
    if (tb) {
      const ctl = document.createElement('span');
      ctl.className = 'cc-tb emo-ok';
      const b = (t, cls, title, fn) => { const x = document.createElement('button'); x.textContent = t; x.className = cls; x.title = title; x.onclick = e => { e.stopPropagation(); fn(); }; return x; };
      ctl.append(b('_', '', 'Minimize to the taskbar', () => minPanel(p)), b('□', '', 'Maximize / restore', () => maxPanel(p)), b('×', 'x', 'Close (open it again from its desktop icon)', () => closePanel(p)));
      (el.querySelector('.cc-tbslot') || tb).appendChild(ctl);
      tb.addEventListener('pointerdown', e => { if (e.target.closest('button, input, select, a, textarea')) return; drag(e, p, ''); });
      tb.addEventListener('dblclick', e => { if (!e.target.closest('button, input, select')) maxPanel(p); }); // as in XP
    }
    // resizing from any edge or corner, as in XP: within 8 pixels of the border the cursor changes and a drag resizes
    const edge = e => {
      const r = el.getBoundingClientRect(), k = 8;
      let d = '';
      if (!e.isTrusted || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return '';
      if (e.clientY - r.top < k) d += 'n'; else if (r.bottom - e.clientY < k) d += 's';
      if (e.clientX - r.left < k) d += 'w'; else if (r.right - e.clientX < k) d += 'e';
      return d;
    };
    const CUR = { n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', ne: 'nesw-resize', sw: 'nesw-resize', nw: 'nwse-resize', se: 'nwse-resize' };
    el.addEventListener('pointermove', e => { if (e.buttons) return; const d = edge(e); el.style.cursor = d ? CUR[d] : ''; });
    el.addEventListener('pointerleave', () => { el.style.cursor = ''; });
    el.addEventListener('pointerdown', e => { const d = edge(e); if (!d) return; e.stopPropagation(); drag(e, p, d); }, true);
    el.addEventListener('pointerdown', () => { if (L) focus(p); }, true);
    el.addEventListener('lostpointercapture', () => { el.style.cursor = ''; });
  }

  // ---------- the taskbar: minimized panels and windows ----------
  const task = document.createElement('div');
  task.id = 'ccTask'; task.className = 'emo-ok';
  const floatMin = new Map(); // a minimized window -> its title
  function renderTask() {
    const items = [];
    if (L) for (const p of PANELS) if (L.panels[p.id] && L.panels[p.id].min && !L.panels[p.id].closed) items.push({ text: `${p.icon} ${p.name}`, go: () => openPanel(p) });
    for (const [w, t] of floatMin) items.push({ text: t, w, go: () => restoreFloat(w) });
    const sig = items.map(i => i.text).join('|');
    task.classList.toggle('on', items.length > 0);
    if (sig === task.dataset.sig) return;
    task.dataset.sig = sig;
    task.replaceChildren(...items.map(it => { const b = document.createElement('button'); b.textContent = it.text; b.title = it.text; b.onclick = it.go; b._w = it.w; return b; }));
    task.classList.toggle('on', items.length > 0);
  }
  function restoreFloat(w) { w.style.display = ''; floatMin.delete(w); w.dispatchEvent(new PointerEvent('pointerdown')); renderTask(); } // the page brings it to the front
  function openRequests() {
    for (const [w, t] of floatMin) if (/Requests/.test(t)) return restoreFloat(w);
    const open = [...document.querySelectorAll('.win.float')].find(w => w.style.display !== 'none' && /Requests/.test((w.querySelector('.titlebar') || {}).textContent || ''));
    if (open) return open.dispatchEvent(new PointerEvent('pointerdown')); // the page brings it to the front
    const li = [...document.querySelectorAll('#rooms li')].find(x => /^\s*Requests/.test(x.textContent));
    if (li) li.click();
  }

  // ---------- the other windows (Requests, My Pet, shops, IMs…): XP buttons, edges, maximize ----------
  function edgeOf(el, e) {
    const r = el.getBoundingClientRect(), k = 8; let d = '';
    if (!e.isTrusted || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return '';
    if (e.clientY - r.top < k) d += 'n'; else if (r.bottom - e.clientY < k) d += 's';
    if (e.clientX - r.left < k) d += 'w'; else if (r.right - e.clientX < k) d += 'e';
    return d;
  }
  const CURSOR = { n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', ne: 'nesw-resize', sw: 'nesw-resize', nw: 'nwse-resize', se: 'nwse-resize' };
  function maxFloat(w) {
    if (w.dataset.ccMax) { Object.assign(w.style, JSON.parse(w.dataset.ccMax)); delete w.dataset.ccMax; return; }
    w.dataset.ccMax = JSON.stringify({ left: w.style.left, top: w.style.top, width: w.style.width, height: w.style.height });
    Object.assign(w.style, { left: '0px', top: '0px', width: innerWidth + 'px', height: innerHeight - (task.classList.contains('on') ? 30 : 0) + 'px' });
  }
  function wireFloat(w) {
    if (w.dataset.ccXp) return;
    const tb = w.querySelector(':scope > .titlebar'); if (!tb) return;
    w.dataset.ccXp = '1'; w.classList.add('cc-xp');
    const x = tb.querySelector('.xbtn'), title = () => ((tb.querySelector('.grow') || tb).textContent || 'Window').trim().slice(0, 32);
    const ctl = document.createElement('span'); ctl.className = 'cc-tb emo-ok';
    const b = (t, cls, tip, fn) => { const k = document.createElement('button'); k.textContent = t; k.className = cls; k.title = tip; k.onclick = e => { e.stopPropagation(); fn(); }; return k; };
    ctl.append(b('_', '', 'Minimize to the taskbar', () => { w.style.display = 'none'; floatMin.set(w, title()); renderTask(); }),
      b('□', '', 'Maximize / restore', () => maxFloat(w)), b('×', 'x', 'Close', () => { if (x) x.click(); else w.remove(); }));
    tb.appendChild(ctl);
    tb.addEventListener('dblclick', e => { if (!e.target.closest('button, input, select, textarea')) maxFloat(w); });
    w.addEventListener('pointermove', e => { if (e.buttons) return; const d = edgeOf(w, e); w.style.cursor = d ? CURSOR[d] : ''; });
    w.addEventListener('pointerleave', () => { w.style.cursor = ''; });
    w.addEventListener('pointerdown', e => {
      const d = edgeOf(w, e); if (!d || e.button !== 0) return;
      e.stopPropagation(); e.preventDefault(); delete w.dataset.ccMax;
      const r = { x: w.offsetLeft, y: w.offsetTop, w: w.offsetWidth, h: w.offsetHeight }, x0 = e.clientX, y0 = e.clientY;
      const mw = parseInt(getComputedStyle(w).minWidth) || 200, mh = parseInt(getComputedStyle(w).minHeight) || 150;
      const mv = ev => {
        const dx = ev.clientX - x0, dy = ev.clientY - y0; let X = r.x, Y = r.y, W = r.w, H = r.h;
        if (d.includes('e')) W = Math.max(mw, r.w + dx);
        if (d.includes('s')) H = Math.max(mh, r.h + dy);
        if (d.includes('w')) { W = Math.max(mw, r.w - dx); X = r.x + r.w - W; }
        if (d.includes('n')) { H = Math.max(mh, r.h - dy); Y = Math.max(0, r.y + r.h - H); }
        Object.assign(w.style, { left: X + 'px', top: Y + 'px', width: W + 'px', height: H + 'px' });
      };
      const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); document.body.style.userSelect = ''; };
      document.body.style.userSelect = 'none';
      addEventListener('pointermove', mv); addEventListener('pointerup', up);
    }, true);
  }
  new MutationObserver(ms => {
    for (const m of ms) {
      m.addedNodes.forEach(n => { if (n.nodeType === 1 && n.matches('.win.float')) wireFloat(n); });
      m.removedNodes.forEach(n => { if (floatMin.has(n)) { floatMin.delete(n); renderTask(); } });
    }
  }).observe(document.body, { childList: true });
  document.querySelectorAll('.win.float').forEach(wireFloat);

  // set up once the chat screen exists, and keep the desktop shown only while signed in
  setInterval(() => {
    const A = app(); if (!A) return;
    if (!desk.isConnected) A.parentNode.insertBefore(desk, A);
    if (!task.isConnected) document.body.appendChild(task);
    task.querySelectorAll('button').forEach(b => b.classList.toggle('flash', !!(b._w && b._w.classList.contains('flash'))));
    PANELS.forEach(wire);
    const shown = A.classList.contains('on');
    if (L && shown && !A.dataset.ccApplied) { A.dataset.ccApplied = '1'; apply(); }
    if (!shown) delete A.dataset.ccApplied;
    desk.classList.toggle('on', shown); document.documentElement.classList.toggle('cc-deskon', shown); // always there, behind the panels (hidden by them until they move)
    if (!shown && task.classList.contains('on')) task.classList.remove('on'); else if (shown) renderTask();
  }, 500);
  addEventListener('resize', () => { if (L) apply(); });
})();
