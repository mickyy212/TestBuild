// Pixel layer (pixel stage 1). Look only: no ids, events or saved server data change.
// Off with ?classic, ?nopixel or localStorage.aeroPixel = 'off'. Cursor colour: localStorage.pxCursor.
(function () {
  'use strict';
  let off = /[?&](classic|nopixel)\b/.test(location.search);
  try { off = off || localStorage.aeroPixel === 'off' || localStorage.aeroClassic === '1'; } catch (e) {}
  if (off) return;
  const root = document.documentElement;
  root.classList.add('px');

  // ---- jellyfish cursor ----
  const COLOURS = ['blue', 'pink', 'mint', 'violet'];
  const getCur = () => { try { return localStorage.pxCursor || 'blue'; } catch (e) { return 'blue'; } };
  function applyCursor(c) {
    root.classList.toggle('px-cur-off', c === 'off');
    if (c !== 'off') {
      if (!COLOURS.includes(c)) c = 'blue';
      root.style.setProperty('--px-cur', `url(/art/px-cur-${c}.png) 1 1, auto`);
      root.style.setProperty('--px-hand', `url(/art/px-cur-${c}-hand.png) 1 1, pointer`);
    }
  }
  applyCursor(getCur());

  const ICON_BTNS = ['topicBtn', 'inviteBtn', 'muteBtn', 'addBuddyBtn', 'galaxyBtn2', 'dirBtn', 'inviteFriendBtn', 'prefsBtn', 'lockBtn', 'petShopBtn', 'galaxyBtn', 'coloniesBtn', 'sendBtn'];
  const ONLY = ['muteBtn', 'addBuddyBtn', 'galaxyBtn2', 'dirBtn', 'inviteFriendBtn', 'prefsBtn', 'lockBtn'];
  const TITLE_ICONS = [['#rooms', 'chat'], ['#people', 'heart'], ['#buddies', 'add']];
  const ROOM_ICONS = { lobby: 'r-lobby', gaming: 'r-gaming', music: 'r-music', 'sky lounge': 'r-sky' };
  const hash = t => { let h = 7; for (const ch of String(t || '').toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  const roomIcon = name => { const k = String(name || '').toLowerCase().replace(/ \d+$/, ''); return '/art/px-i-' + (ROOM_ICONS[k] || 'r-' + (hash(k) % 6)) + '.png'; };

  function bubbles(box, n) {
    if (!box || box.querySelector('.px-bub')) return;
    for (let i = 0; i < n; i++) {
      const im = document.createElement('img'); im.className = 'px-bub'; im.alt = ''; im.setAttribute('aria-hidden', 'true');
      const big = Math.random() < .4; im.src = big ? '/art/px-bubble-9.png' : '/art/px-bubble-5.png';
      const scale = big ? 3 : 2 + Math.round(Math.random()); im.style.width = (big ? 21 : 13) * scale + 'px';
      im.style.left = (Math.random() * 96) + '%';
      im.style.animationDuration = (22 + Math.random() * 20) + 's';
      im.style.animationDelay = (-Math.random() * 40) + 's';
      box.appendChild(im);
    }
  }

  // the cursor picker lives in Preferences > General
  function cursorPicker() {
    const tab = document.querySelector('.float .tab[data-t="general"]'); if (!tab) return;
    const win = tab.closest('.float'), panes = win.querySelectorAll('.body > .pane'), pane = panes[panes.length - 1];
    if (!pane || pane.querySelector('.px-curpick')) return;
    const h = document.createElement('h4'); h.textContent = 'Mouse pointer';
    const row = document.createElement('div'); row.className = 'px-curpick';
    const draw = () => row.querySelectorAll('.px-swatch').forEach(b => b.classList.toggle('on', b.dataset.c === getCur()));
    for (const c of [...COLOURS, 'off']) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'px-swatch' + (c === 'off' ? ' off' : ''); b.dataset.c = c;
      if (c === 'off') b.textContent = 'Normal'; else { b.style.backgroundImage = `url(/art/px-cur-${c}.png)`; b.title = c[0].toUpperCase() + c.slice(1) + ' jellyfish'; b.setAttribute('aria-label', b.title); }
      b.onclick = () => { try { localStorage.pxCursor = c; } catch (e) {} applyCursor(c); draw(); };
      row.appendChild(b);
    }
    draw(); pane.prepend(h, row);
  }

  let queued = false;
  function pass() {
    queued = false;
    for (const id of ICON_BTNS) { const b = document.getElementById(id); if (b && !b.classList.contains('px-ico')) { b.classList.add('px-ico'); if (ONLY.includes(id)) b.classList.add('px-only'); } }
    const mute = document.getElementById('muteBtn'); if (mute) mute.classList.toggle('px-muted', /🔇/.test(mute.textContent));
    for (const [sel, ic] of TITLE_ICONS) {
      const bar = document.querySelector(sel)?.closest('.win')?.querySelector(':scope > .titlebar');
      if (bar && !bar.querySelector('.px-ti')) { const i = document.createElement('img'); i.className = 'px-ti'; i.alt = ''; i.src = '/art/px-i-' + ic + '.png'; const g = bar.querySelector(':scope > .grow'); if (g) g.prepend(i); else bar.prepend(i); }
    }
    document.querySelectorAll('img.room-av').forEach(im => { const n = im.closest('li')?.querySelector('.nm')?.textContent || im.closest('li')?.textContent; const want = roomIcon((n || '').trim()); if (!im.src.endsWith(want)) im.src = want; });
    // emoji buttons (room format bar, IM windows) show a pixel sticker instead of a Unicode smiley
    document.querySelectorAll('.fbtn[title="Emoji"]:not(.px-emobtn)').forEach(btn => { btn.classList.add('px-emobtn'); btn.textContent = ''; const i = document.createElement('img'); i.alt = 'Emoji'; i.src = '/art/px-e-heart.png'; btn.appendChild(i); });
    cursorPicker();
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(pass); } };


  // ---- pixel icons for the common Star Colonies emoji (pixel stage 5; drawn by tools/pixel-icons.js -> /art/px-ic-<name>.png) ----
  // Each emoji in a TEXT node inside the Star Colonies screens becomes <span class="px-ic">emoji</span> with the sprite as its background:
  // the emoji stays in textContent (copy, search and tests see the same text); <option>, inputs, textareas and attributes are left alone.
  const ICONS = { '🥕': 'carrot', '⚡': 'bolt', '🔩': 'nut', '🪨': 'rock', '💎': 'gem', '🔷': 'diamond', '✨': 'sparkle', '👾': 'alien', '🧪': 'flask', '🌱': 'sprout', '🏘': 'houses', '🌈': 'rainbow', '🏠': 'house', '⛏': 'pick', '🔆': 'bright', '📦': 'box', '🛰': 'satellite', '🫧': 'bubbles', '💧': 'drop', '🎯': 'target', '🛡': 'shield', '🏮': 'lantern', '🔮': 'crystalball', '🤖': 'robot', '🌿': 'leaf', '⭐': 'star', '🌾': 'wheat', '🌸': 'blossom', '🍄': 'mushroom', '🔁': 'repeat', '🔭': 'telescope', '🔧': 'wrench', '🚀': 'rocket', '🗺': 'map', '🕳': 'hole', '🏗': 'crane', '🌍': 'globe', '💥': 'boom', '🧺': 'basket', '🌟': 'glowstar', '🏳': 'whiteflag', '🟢': 'greendot', '🚨': 'siren', '☠': 'skull', '🌌': 'galaxy', '🥇': 'medal', '🎖': 'medal', '💖': 'sparkheart', '🛸': 'ufo', '🤝': 'handshake', '🎁': 'gift', '🛍': 'bags', '📖': 'book', '🪐': 'planet', '🏡': 'homegarden', '👋': 'wave', '⚓': 'anchor', '⬆': 'up', '🔨': 'hammer', '📜': 'scroll', '🎨': 'palette', '🔒': 'lock', '🚩': 'redflag', '🎩': 'tophat', '🏆': 'trophy', '⏱': 'stopwatch', '🔬': 'microscope', '✅': 'check', '❤': 'heart', '🧭': 'compass', '📮': 'postbox', '▶': 'play', '🪙': 'coin', '🏭': 'factory', '🏰': 'castle', '🥫': 'can', '⚔': 'swords', '🏛': 'temple', '📡': 'dish', '👑': 'kingcrown', '🌠': 'shootstar', '🔥': 'flame', '📅': 'calendar', '🌅': 'sunrise', '🍲': 'stew', '🐾': 'paws', '◀': 'back', '📋': 'clipboard', '🌺': 'hibiscus', '🪱': 'worm', '📶': 'signal', '🎲': 'dice', '🔀': 'shuffle', '🧑‍🔬': 'scientist', '🫐': 'moonberry', '🌽': 'corn', '🍈': 'melon' };
  const IC_RE = new RegExp('(' + Object.keys(ICONS).join('|') + ')\uFE0F?(?!\u200D)', 'g');
  const IC_SCOPE = '#galaxy.civ, .cv-tip, .cv-tut, .cv-tutmenu, .cv-float, .ph-float';
  const IC_SKIP = 'option, select, textarea, input, script, style, .px-ic, [contenteditable]';
  function iconText(t) {
    const p = t.parentElement; if (!p || p.closest(IC_SKIP) || !p.closest(IC_SCOPE)) return;
    const s = t.data; IC_RE.lastIndex = 0; if (!IC_RE.test(s)) return;
    IC_RE.lastIndex = 0; const frag = document.createDocumentFragment(); let at = 0, m;
    while ((m = IC_RE.exec(s))) {
      if (m.index > at) frag.appendChild(document.createTextNode(s.slice(at, m.index)));
      const sp = document.createElement('span'); sp.className = 'px-ic'; sp.textContent = m[0];
      sp.style.backgroundImage = 'url(/art/px-ic-' + ICONS[m[1]] + '.png)'; frag.appendChild(sp); at = m.index + m[0].length;
    }
    if (at < s.length) frag.appendChild(document.createTextNode(s.slice(at)));
    p.replaceChild(frag, t);
  }
  function iconTree(node) {
    if (node.nodeType === 3) return iconText(node);
    if (node.nodeType !== 1 || node.matches(IC_SKIP)) return;
    const w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT), list = [];
    while (w.nextNode()) list.push(w.currentNode);
    list.forEach(iconText);
  }
  // runs in the MutationObserver callback (a microtask, before the next paint), so plain emoji never flash on screen
  function icWatch(recs) {
    const todo = new Set();
    for (const r of recs) {
      if (r.type === 'characterData') todo.add(r.target);
      else if (r.type === 'attributes') { if (r.target.id === 'galaxy') todo.add(r.target); }
      else r.addedNodes.forEach(n => todo.add(n));
    }
    for (const n of todo) if (n.isConnected) iconTree(n);
  }

  function start() {
    if (window.AeroScene) window.AeroScene.roomPhoto = roomIcon;
    bubbles(document.getElementById('sky'), 10);
    bubbles(document.getElementById('signonScene'), 8);
    pass();
    new MutationObserver(queue).observe(document.body, { childList: true, subtree: true, characterData: true });
    new MutationObserver(icWatch).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
    document.querySelectorAll(IC_SCOPE).forEach(iconTree);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  // pixel stickers, sent as :code: (drawn by tools/pixel-art.js -> /art/px-e-<code>.png)
  const EMOJI = ['heart', 'star', 'sparkle', 'bubble', 'globe', 'drop', 'cloud', 'sun', 'moon', 'rainbow', 'daisy', 'butterfly', 'dolphin', 'goldfish', 'clownfish', 'jellyfish', 'slime', 'cd', 'phone', 'pc', 'gamepad', 'note', 'gem', 'cherry', 'kitty', 'swan', 'penguin'];
  window.AeroPixel = { applyCursor, roomIcon, EMOJI, ICONS, iconTree };
})();
