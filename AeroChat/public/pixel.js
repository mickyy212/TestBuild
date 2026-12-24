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
  // the rest of the emoji AeroChat uses: food, toys, stickers, signals, faces, labels (drawn by tools/pixel-more.js; same list as its MORE_MAP)
  const MORE = {
    '🍙': 'food-riceball', '🍜': 'food-noodles', '🥞': 'food-pancakes', '🍓': 'food-berries', '🍪': 'food-cookie', '🍦': 'food-icecream', '🍿': 'food-popcorn', '⚽': 'food-ball', '🧸': 'food-teddy', '🪁': 'food-kite', '🪀': 'food-yoyo', '🎈': 'food-balloon', '💨': 'food-speed', '🧠': 'food-brains', '💫': 'food-charm', '💪': 'food-strength', '🍎': 'food-apple', '🎾': 'food-tennis', '🏖': 'food-beach', '🌲': 'food-forest', '⛰': 'food-mountain', '🏙': 'food-city', '🥁': 'food-drum', '🦆': 'food-duck', '🧩': 'food-puzzle', '✈': 'food-plane',
    '🐚': 'sticker-shell', '🦀': 'sticker-crab', '🐠': 'sticker-fish', '🍉': 'sticker-melon', '🥥': 'sticker-coconut', '🐬': 'sticker-dolphin', '🐙': 'sticker-octopus', '🐳': 'sticker-whale', '🌰': 'sticker-chestnut', '🐿': 'sticker-squirrel', '🦔': 'sticker-hedgehog', '🍁': 'sticker-maple', '🦉': 'sticker-owl', '🦊': 'sticker-fox', '🦄': 'sticker-unicorn', '🐐': 'sticker-goat', '❄': 'sticker-snowflake', '🐇': 'sticker-rabbit', '🦅': 'sticker-eagle', '🐻': 'sticker-bear', '🐉': 'sticker-dragon', '🚲': 'sticker-bike', '🍕': 'sticker-pizza', '🐈': 'sticker-cat', '☂': 'sticker-umbrella', '🎡': 'sticker-wheel', '🎷': 'sticker-sax', '🎆': 'sticker-fireworks', '🌙': 'sticker-moon', '☄': 'sticker-comet', '👽': 'sticker-martian',
    '🚢': 'museum-ship', '🆘': 'museum-sos', '🔐': 'museum-vault', '🌫': 'museum-nebula', '🏴': 'museum-pirate', '🧳': 'museum-suitcase', '💌': 'museum-loveletter', '⚙': 'museum-gear', '🎶': 'museum-notes', '🧊': 'museum-ice', '☕': 'museum-mug', '🔔': 'museum-bell', '📷': 'museum-photo', '🕰': 'museum-clock', '🗝': 'museum-key', '💡': 'museum-lamp', '💿': 'museum-record', '🎼': 'museum-tuningfork', '🫙': 'museum-jar', '🥄': 'museum-spoon', '🐞': 'museum-beetle', '🥚': 'museum-egg', '❔': 'museum-unknown',
    '👍': 'faces-thumbsup', '👎': 'faces-thumbsdown', '🙂': 'faces-smile', '😀': 'faces-grin', '😂': 'faces-laugh', '😮': 'faces-wow', '😢': 'faces-sad', '😭': 'faces-crying', '😡': 'faces-angry', '😍': 'faces-love', '😉': 'faces-wink', '😎': 'faces-cool', '😛': 'faces-tongue', '😊': 'faces-blush', '🤔': 'faces-think', '😴': 'faces-sleepy', '🥳': 'faces-party', '😘': 'faces-kiss', '😈': 'faces-devil', '👻': 'faces-ghost', '👏': 'faces-clap', '🙏': 'faces-pray', '💔': 'faces-brokenheart', '💯': 'faces-hundred',
    '💼': 'signs-briefcase', '🚚': 'signs-truck', '🛳': 'signs-liner', '🎉': 'signs-party', '🍽': 'signs-dinner', '🍼': 'signs-bottle', '⚠': 'signs-warning', '🎂': 'signs-cake', '🕯': 'signs-candle', '🏷': 'signs-tag', '👉': 'signs-point', '🌷': 'signs-tulip', '🦈': 'signs-shark', '📸': 'signs-camera', '💕': 'signs-hearts', '🖐': 'signs-hand', '👪': 'signs-family', '👤': 'signs-person', '👥': 'signs-people', '🧒': 'signs-kid', '👶': 'signs-baby', '⏳': 'signs-hourglass', '⏩': 'signs-ffwd', '❓': 'signs-question', '➕': 'signs-plus', '➖': 'signs-minus', '❌': 'signs-cross', '🛒': 'signs-cart', '🏪': 'signs-store', '🌡': 'signs-thermometer', '⛲': 'signs-fountain', '🗿': 'signs-statue', '🎐': 'signs-chime', '🧤': 'signs-glove', '🪟': 'signs-window', '🧬': 'signs-dna', '🚁': 'signs-helicopter', '📻': 'signs-radio', '🔰': 'signs-beginner', '🏫': 'signs-school', '🏚': 'signs-ruin', '🍭': 'signs-lollipop', '🤠': 'signs-cowboy', '⛑': 'signs-helmet', '🎓': 'signs-gradcap', '📣': 'signs-megaphone', '📺': 'signs-tv', '👔': 'signs-tie', '🎗': 'signs-ribbon', '💾': 'signs-floppy', '🥈': 'signs-silver', '🥉': 'signs-bronze', '📰': 'signs-newspaper', '📭': 'signs-mailbox', '📨': 'signs-inbox', '✍': 'signs-pen', '🖌': 'signs-brush', '🛠': 'signs-tools', '💤': 'signs-sleepz', '🗑': 'signs-trash', '📒': 'signs-scrapbook', '🏁': 'signs-crossedflags', '🌼': 'signs-daisy', '🥀': 'signs-wilted', '✉': 'signs-letter', '💬': 'signs-speech', '👀': 'signs-eyes2',
    '🖍': 'buttons-highlighter', '🖼': 'buttons-picture', '📌': 'buttons-pin', '🔍': 'buttons-search', '🎧': 'buttons-headphones', '🎤': 'buttons-mic', '🎥': 'buttons-cam', '📞': 'buttons-call', '🖥': 'buttons-screen',
  };
  // every other emoji in the picker and the app's labels, in the order they sit in their own picture (tools/pixel-emoji.js writes this list)
  const EMO = '😃 😄 😁 😆 😅 🤣 🙃 😇 🥰 🤩 😗 😚 😙 😋 😜 🤪 😝 🤑 🤗 🤭 🤫 🤐 🤨 😐 😑 😶 😏 😒 🙄 😬 😌 😔 😪 🤤 😷 🤒 🤕 🤢 🤮 🥵 🥶 🥴 😵 🤯 🤓 🧐 😕 😟 🙁 😯 😲 😳 🥺 😦 😧 😨 😰 😥 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😠 🤬 👿 🥲 🫠 🫢 🫣 🫡 🤥 🤡 💩 💀 ☺ 😶‍🌫 😮‍💨 😵‍💫 😺 😸 😹 😻 😼 🙀 😿 😾 🐱 🐶 🐼 🐸 🐧 🐢 🐨 🐰 🦁 🐯 🐮 🐷 🐵 🙈 🙉 🙊 🐭 🐹 🐺 🐗 🐔 🐦 🐤 🐣 🐝 🦋 🐌 🐍 🦑 🐟 🐡 🐊 🐘 🦒 🦘 🐕 🦜 🦢 🦩 🐴 🦓 🦌 🐑 🐫 🦙 🦥 🦦 🦨 🦇 🕊 🦖 🦕 🐛 🐜 🦗 🕷 🦂 🦭 🐋 🪼 ♥ 🧡 💛 💚 💙 💜 🤎 🖤 🤍 🩷 🩵 🩶 💗 💓 💞 💘 💝 💟 ❣ 💋 ❤‍🔥 ❤‍🩹 🫶 🌹 💐 🥂 💑 💏 ✋ 🤚 🖖 👌 🤌 ✌ 🤞 🤟 🤘 🤙 ☝ 👆 🖕 👇 👈 🫵 ✊ 👊 🤛 🤜 👐 🙌 🤲 💅 🫂 🫰 🫱 🫲 🤏 🤷 🤦 🙋 🙆 🙅 🙎 🙍 🧏 🙇 🧑‍🔧 💃 🕺 🏃 🧘 🏄 🏊 🏂 🚴 🦾 🦵 🦶 👂 👃 👅 👄 🌎 🌏 🌕 🌑 🌗 🌝 🌞 ☀ 🌤 ⛅ ☁ 🌧 ⛈ 🌩 ☃ 🌊 🌋 🌪 🌬 🏝 🌴 🏜 🌵 🏔 🌳 ☘ 🍀 🍃 🍂 🪷 🪴 🌻 🏵 💦 🍏 🍐 🍊 🍋 🍌 🍇 🍒 🍑 🥭 🍍 🥝 🍅 🥑 🍞 🧀 🧇 🥓 🍳 🍔 🍟 🌭 🌮 🌯 🍝 🍣 🍱 🍰 🍩 🍬 🍫 🧁 🧋 🥤 🍹 🍾 🥐 🥨 🥯 🥖 🧈 🥗 🥪 🥙 🧆 🍛 🥟 🍤 🍘 🍡 🥧 🍨 🍧 🍯 🥛 🍵 🧃 🍺 🍷 🏀 🏈 ⚾ 🏐 🎱 🏓 🏸 ⛳ 🎣 🛹 ⛸ 🎿 🎮 🕹 ♟ 🎳 🎸 🎻 🎹 🎺 🎵 🎬 🎭 🎪 🪅 🎊 🚗 🚕 🚓 🚌 🚑 🚒 🏎 🛴 🏍 ⛵ 🚂 🗽 🗼 🎢 🏥 🏨 ⛺ 🌃 🌆 🌇 🌉 🎇 🏳‍🌈 🏴‍☠ ⌚ 📱 💻 ⌨ 🖱 📀 📼 📹 ☎ 📟 📠 🔋 🔦 💸 💵 🧲 📚 ✂ 📬 ⏰ ⌛ 🎒 🔊 🔇 📎 📝 💊 📊 📈 🚪 🎀 🧽 🎟 ✏ 🔑 🧵 📍 🔕 👢 🧹 📤 ⚖ 🛏 📢 ❗ ‼ ⁉ 💢 💭 🗯 ♻ 🚫 ⛔ ✖ ✔ ➗ ♾ 💲 © ® ™ 🔴 🟠 🟡 🔵 🟣 ⚫ ⚪ 🔺 🔻 🔶 🟫 ⭕ 🆗 🆒 ℹ ↩ ⏭ ⏮ 🤠 ✍ 🌫 🎼 ▶ ◀';
  const EMO_LIST = EMO.split(' '), EMO_SHEET = '/art/px-emoji.png', EMO_ROWS = Math.ceil(EMO_LIST.length / 16);
  const ALL = { ...Object.fromEntries(EMO_LIST.map((e, i) => [e, i])), ...ICONS, ...MORE };
  // all of them in one picture, 16 across, in this order; one small download, asked for as the page starts, so icons don't pop in one by one
  const SHEET = '/art/px-more.png', SHEET_NAMES = [...new Set(Object.values({ ...ICONS, ...MORE }))], COLS = 16, ROWS = Math.ceil(SHEET_NAMES.length / COLS);
  new Image().src = SHEET;
  // these pictures only fit what the emoji means in Star Colonies (a hat, a tuning fork...), so chat uses the ones in the emoji sheet
  const CIV_ONLY = new Set(['🤠', '🌫', '🎼', '✍', '▶', '◀']);
  // these are ordinary signs in writing unless typed as an emoji
  const EMO_ONLY = new Set(['©', '®', '™', '‼', '⁉', '▶', '◀']);
  // an emoji that is part of a longer one without a picture (👩‍🚀) or has a skin colour (👍🏽) stays as typed; longer ones are looked for first
  const IC_RE = new RegExp('(' + Object.keys(ALL).sort((a, b) => b.length - a.length).map(k => k.split('\u200D').join('\uFE0F?\u200D')).join('|') + ')\uFE0F?(?![\uFE0F\u200D]|\uD83C[\uDFFB-\uDFFF])', 'g');
  const IC_SCOPE = '#galaxy.civ, .cv-tip, .cv-tut, .cv-tutmenu, .cv-float, .ph-float';
  const IC_SKIP = 'option, select, textarea, input, script, style, svg, .px-ic, .hm-emo, .cc-icons, #ccPlayer, [contenteditable]';
  // outside Star Colonies the hand-made layer hides emoji in buttons, titles and notices (handmade.js, rules 5 and 5b): leave those to it
  const IC_CHROME = 'button, .btn, .tab, .tb-btn, .titlebar, .gx-bar .title, .group-h, .pane-title, #toasts .toast, .float[data-zone] .tabs';
  const IC_SHOWN = '.emoji-pop, .t-orb, .bicon, .emo-ok, #log, .imlog, .item .prev, .fmt, .habitat, .icon-grid';
  function iconText(t) {
    const p = t.parentElement; if (!p) return;
    const s = t.data; IC_RE.lastIndex = 0; if (!IC_RE.test(s) || p.closest(IC_SKIP)) return;
    const civ = !!p.closest(IC_SCOPE); if (!civ && p.closest(IC_CHROME) && !p.closest(IC_SHOWN)) return;
    IC_RE.lastIndex = 0; const frag = document.createDocumentFragment(); let at = 0, m;
    while ((m = IC_RE.exec(s))) {
      const key = m[1].replace(/\uFE0F/g, '');
      if ((!(civ && ICONS[key]) && EMO_ONLY.has(key) && !m[0].endsWith('\uFE0F')) || s[m.index - 1] === '\u200D') continue;
      if (m.index > at) frag.appendChild(document.createTextNode(s.slice(at, m.index)));
      const sp = document.createElement('span'); sp.className = 'px-ic'; sp.textContent = m[0];
      const n = !civ && CIV_ONLY.has(key) ? EMO_LIST.indexOf(key) : ALL[key], own = typeof n === 'number', i = own ? n : SHEET_NAMES.indexOf(n), rows = own ? EMO_ROWS : ROWS;
      if (civ && ICONS[key]) sp.style.backgroundImage = 'url(/art/px-ic-' + n + '.png)';
      else { sp.dataset.ic = n; Object.assign(sp.style, { backgroundImage: 'url(' + (own ? EMO_SHEET : SHEET) + ')', backgroundSize: COLS * 100 + '% ' + rows * 100 + '%', backgroundPosition: (i % COLS) / (COLS - 1) * 100 + '% ' + Math.floor(i / COLS) / (rows - 1) * 100 + '%' }); }
      frag.appendChild(sp); at = m.index + m[0].length;
    }
    if (!at) return; // nothing swapped: leave the text alone (putting it back would wake the watcher again, for ever)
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
    setTimeout(() => { new Image().src = EMO_SHEET; }, 4000); // fetched once the page has settled, ready for the emoji picker
    if (window.AeroScene) window.AeroScene.roomPhoto = roomIcon;
    bubbles(document.getElementById('sky'), 10);
    bubbles(document.getElementById('signonScene'), 8);
    pass();
    new MutationObserver(queue).observe(document.body, { childList: true, subtree: true, characterData: true });
    new MutationObserver(icWatch).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
    iconTree(document.body);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  // pixel stickers, sent as :code: (drawn by tools/pixel-art.js -> /art/px-e-<code>.png)
  const EMOJI = ['heart', 'star', 'sparkle', 'bubble', 'globe', 'drop', 'cloud', 'sun', 'moon', 'rainbow', 'daisy', 'butterfly', 'dolphin', 'goldfish', 'clownfish', 'jellyfish', 'slime', 'cd', 'phone', 'pc', 'gamepad', 'note', 'gem', 'cherry', 'kitty', 'swan', 'penguin'];
  // a planet's ring: one half behind the planet, one in front
  const ring = size => ['back', 'front'].map(k => { const i = document.createElement('img'); i.className = 'pxring ' + k; i.alt = ''; i.draggable = false; i.src = '/art/px-big-ring-' + k + '.png'; i.style.width = size * 1.7 + 'px'; i.style.height = size * .8 + 'px'; return i; });
  window.AeroPixel = { applyCursor, roomIcon, EMOJI, ICONS, MORE, EMO: EMO_LIST, iconTree, ring };
})();
