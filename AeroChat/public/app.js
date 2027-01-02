// The chat page: sign-on, rooms, messages, DMs, friends, preferences, pets and My Little Galaxy (moved out of index.html in Stage 39).
// Its own files: extras.js (events, account), voice.js, push.js, phone.js, dc.js (new layout); loaded when needed: civ-ui.js (Star Colonies), checkin.js.
(() => {
  const $ = id => document.getElementById(id);
  const el = (tag, props = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
      else if (k.startsWith('on')) e[k] = v;
      else if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(k.nodeType ? k : String(k));
    return e;
  };
  const lower = s => String(s || '').toLowerCase();

  // ---------- constants ----------
  const FONTS = ['Segoe UI', 'Comic Sans MS', 'Georgia', 'Courier New', 'Trebuchet MS', 'Verdana', 'Times New Roman', 'Impact'];
  const SIZES = { s: '12px', m: '14px', l: '17px', xl: '21px' };
  const TEXT_COLORS = ['#0b3354', '#1565c0', '#0097a7', '#00897b', '#2e7d32', '#7cb342', '#f9a825', '#ef6c00', '#d84315', '#c62828', '#c2185b', '#8e24aa', '#5e35b1', '#455a64', '#6d4c41', '#000000'];
  const BG_COLORS = ['', '#fff59d', '#ffe0b2', '#ffcdd2', '#f8bbd0', '#e1bee7', '#c5cae9', '#b3e5fc', '#b2dfdb', '#c8e6c9', '#f0f4c3', '#e0e0e0'];
  const ICON_EMOJI = ['😎', '🐱', '🐶', '🦊', '🐼', '🐸', '🐧', '🦄', '🐢', '🐙', '🦋', '🐝', '🐬', '🐨', '🐰', '🦁', '🌻', '🍀', '🌈', '⭐', '🌙', '☀️', '❄️', '🔥', '🎮', '🎧', '🎸', '🚀', '⚽', '🍕', '🍩', '👾', '🤖', '👽', '💎', '🫧', '🌊', '🌸', '🍉', '🧁'];
  const ICON_BGS = ['#5cc6f5', '#7ed957', '#f7a8d8', '#ffd36e', '#b9a6ff', '#7fe3d6', '#ff9f80', '#e0e7ee'];
  // Stage 35: real emoji for reacting to a message. QUICK_REACTS are one click on the hover bar; REACTS is the picker's first tab when reacting.
  const QUICK_REACTS = ['👍', '❤️', '😂', '😮', '😢', '🔥'];
  const REACTS = ['👍','👎','❤️','😂','🤣','😮','😢','😭','😡','🔥','🎉','👏','🙌','🙏','💯','✅','❌','👀','🤔','😍','🥰','😎','🤩','🥳','😅','😬','🙄','😴','🤯','😱','🥺','😇','😈','💀','🤡','🤝','💪','👋','🫶','💔','✨','⭐','🏆','🚀','👑','🎯','💡','⚡','🌈','🍿','☕','🤷','🤦','🫡','👌','✌️','🤞','🆗','🆒','‼️'];
  const EMOJI = {
    '😊': ['😀','😃','😄','😁','😆','😅','🤣','😂','🙂','🙃','😉','😊','😇','🥰','😍','🤩','😘','😗','😚','😙','😋','😛','😜','🤪','😝','🤑','🤗','🤭','🤫','🤔','🤐','🤨','😐','😑','😶','😏','😒','🙄','😬','😌','😔','😪','🤤','😴','😷','🤒','🤕','🤢','🤮','🥵','🥶','🥴','😵','🤯','🤠','🥳','😎','🤓','🧐','😕','😟','🙁','😮','😯','😲','😳','🥺','😦','😧','😨','😰','😥','😢','😭','😱','😖','😣','😞','😓','😩','😫','🥱','😤','😡','😠','🤬','😈','👿','💀','👻','👽','👾','🤖','💩','🤡','🥲','🫠','🫢','🫣','😶‍🌫️','😮‍💨','😵‍💫','🤥','☠️','😺','😸','😹','😼','🙀','😿','😾'],
    '💖': ['❤️','🧡','💛','💚','💙','💜','🤎','🖤','🤍','💖','💗','💓','💞','💕','💘','💝','💟','❣️','💔','💋','😻','💌','🌹','🫶','🥀','💐','✨','💫','⭐','🌟','❤️‍🔥','❤️‍🩹','🩷','🩵','🩶','💑','💏','🥂'],
    '👋': ['👋','🤚','✋','🖖','👌','🤌','✌️','🤞','🤟','🤘','🤙','👈','👉','👆','👇','☝️','👍','👎','✊','👊','🤛','🤜','👏','🙌','👐','🤲','🙏','💪','🫡','🤝','💅','👀','🧠','🫂','🙋','🙆','🙅','🤷','🤦','💃','🕺','🫰','🫵','🫱','🫲','🤏','🖕','✍️','🦾','🦵','🦶','👂','👃','👅','👄','🙇','🙎','🙍','🧏','🏃','🧘'],
    '🐱': ['🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼','🐨','🐯','🦁','🐮','🐷','🐸','🐵','🙈','🙉','🙊','🐔','🐧','🐦','🐤','🦆','🦉','🦄','🐝','🦋','🐌','🐞','🐢','🐍','🐙','🦑','🦀','🐠','🐟','🐬','🐳','🐋','🦈','🐊','🐘','🦒','🦘','🐕','🐈','🦜','🦢','🦩','🐾','🐺','🐗','🐴','🦓','🦌','🐑','🐐','🐫','🦙','🦥','🦦','🦨','🦔','🐿️','🦇','🦅','🕊️','🐉','🦖','🦕','🐛','🐜','🦗','🕷️','🦂','🐡','🦭'],
    '🌿': ['🌍','🌎','🌏','🌕','🌙','☀️','🌤️','⛅','☁️','🌧️','⛈️','🌩️','❄️','☃️','🌈','🌊','💧','🫧','🔥','🌋','🏝️','🏔️','🌲','🌳','🌴','🌵','🌿','☘️','🍀','🍃','🍂','🍁','🌾','🌷','🌸','🌼','🌻','🌺','🪷','🍄','🌑','🌗','🌝','🌞','🪐','☄️','🌠','🌪️','🌫️','⚡','💨','🌬️','🏜️','🪨','🌱','🪴'],
    '🍕': ['🍏','🍎','🍐','🍊','🍋','🍌','🍉','🍇','🍓','🫐','🍒','🍑','🥭','🍍','🥥','🥝','🍅','🥑','🌽','🥕','🍞','🧀','🍳','🥞','🧇','🥓','🍔','🍟','🍕','🌭','🌮','🌯','🍜','🍝','🍣','🍱','🍙','🍦','🍩','🍪','🎂','🍰','🧁','🍫','🍬','🍭','🍿','☕','🧋','🥤','🍹','🍾','🥐','🥨','🥯','🥖','🧈','🥚','🥗','🥪','🥙','🧆','🍛','🍲','🥟','🍤','🍘','🍡','🥧','🍨','🍧','🍯','🥛','🍵','🧃','🍺','🍷','🧊'],
    '🎮': ['⚽','🏀','🏈','⚾','🎾','🏐','🎱','🏓','🏸','⛳','🎣','🛹','⛸️','🎿','🏂','🏄','🏊','🚴','🏆','🥇','🎮','🕹️','🎲','♟️','🧩','🎯','🎳','🎸','🎹','🥁','🎺','🎷','🎻','🎤','🎧','🎬','🎨','🎭','🎪','🎟️','🎉','🎊','🎈','🎁','🪅'],
    '🚀': ['🚗','🚕','🚌','🏎️','🚓','🚑','🚒','🚲','🛴','🏍️','✈️','🚀','🛸','🚁','⛵','🚢','🚂','🗺️','🗽','🗼','🏰','🎡','🎢','🏠','🏡','🏫','🏥','⛺','🌃','🌆','🌇','🌉','🌌','🎆','🎇'],
    '💡': ['⌚','📱','💻','🖥️','⌨️','🖱️','💾','💿','📀','📼','📷','📹','📺','📻','☎️','📟','📠','🔋','💡','🔦','🕯️','💸','💵','💎','🔧','🔨','⚙️','🧲','🔮','🧸','🎀','📚','📖','✏️','📝','📌','📎','✂️','🔒','🔑','📬','📦','⏰','⌛','🧭'],
    '💯': ['💯','✅','❌','❓','❗','‼️','⁉️','💤','💢','💥','💦','💨','🕳️','💬','💭','🗯️','♻️','⚠️','🚫','⛔','🔆','🎵','🎶','➕','➖','✖️','➗','♾️','💲','©️','®️','™️','🔴','🟠','🟡','🟢','🔵','🟣','⚫','⚪','🔺','🔻','🔷','🔶','🏳️‍🌈','🏴‍☠️'],
  };
  // Classic text smileys, longest first; only replaced when they stand alone.
  const SMILEYS = [
    ['O:-)', '😇'], ['>:o', '😠'], [":'(", '😢'], [':-)', '🙂'], [';-)', '😉'], [':-(', '🙁'], [':-D', '😄'], [':-P', '😛'], ['=-O', '😲'], [':-O', '😮'], [':-*', '😘'],
    ['8-)', '😎'], ['B-)', '😎'], [':-$', '🤑'], [':-!', '🤐'], [':-[', '😳'], [':-\\', '😕'], [':-X', '🤐'], ['</3', '💔'], ['<3', '💖'], ['^_^', '😊'], ['-_-', '😑'],
    ['o_O', '😳'], ['XD', '😆'], [':)', '🙂'], [';)', '😉'], [':(', '🙁'], [':D', '😄'], [':P', '😛'], [':p', '😛'], [':O', '😮'], [':o', '😮'], [':*', '😘'],
  ];
  const SMILEY_MAP = Object.fromEntries(SMILEYS);
  const SMILEY_RE = new RegExp('(^|\\s)(' + SMILEYS.map(([k]) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?=\\s|$)', 'g');

  const DEFAULT_SETTINGS = {
    groups: [{ name: 'Buddies', members: [], open: true }, { name: 'Family', members: [], open: true }, { name: 'Co-Workers', members: [], open: true }],
    offlineOpen: false, everyoneOpen: true,
    blocked: [],
    awayPresets: ['Stepped away from the computer ☁️', 'Grabbing food 🍕 back soon!', 'Sleeping 😴 Leave me a message, %n!', 'In a game 🎮 I’ll reply between rounds.'],
    lastAway: '',
    pounces: [],
    prefs: { sounds: { im: true, msg: true, join: true, leave: true, buddyIn: true, buddyOut: true, alert: true }, timestamps: true, petsInChat: true, idleMinutes: 10, autoBack: true, muted: false, theme: 'auto' },
    style: { b: false, i: false, u: false, size: 'm', font: 'Segoe UI', color: '#1565c0', bg: '' },
  };

  // ---------- state ----------
  const S = {
    voiceLists: {}, roles: {},
    friends: { friends: [], incoming: [], outgoing: [], unread: {} },
    session: null, me: null, settings: null, room: 'Lobby', roomPrivate: false, es: null,
    online: new Map(), firstBuddies: true, offset: 0, status: 'available', away: '', mood: '', idle: false,
    creating: false, lockNew: false,
  };
  const blocked = n => S.settings && S.settings.blocked.map(lower).includes(lower(n));
  const inGroups = n => S.settings.groups.some(g => g.members.map(lower).includes(lower(n)));
  const serverNow = () => Date.now() + S.offset;

  // ---------- scenery ----------
  const sky = $('sky');
  [[8, 12, 260, 70], [55, 6, 320, 80], [30, 26, 200, 55], [75, 30, 240, 60]].forEach(([x, y, w, h]) => {
    sky.appendChild(el('div', { class: 'cloud', style: { left: x + '%', top: y + '%', width: w + 'px', height: h + 'px' } }));
  });
  for (let i = 0; i < 14; i++) {
    const s = 14 + Math.random() * 46;
    sky.appendChild(el('div', { class: 'bubble', style: {
      left: Math.random() * 100 + '%', width: s + 'px', height: s + 'px',
      animationDuration: 14 + Math.random() * 18 + 's', animationDelay: -Math.random() * 30 + 's' } }));
  }

  // sign-on scene: island backdrop, a glossy planet logo, rising bubbles (art.js; CSS look stays if it is missing)
  if (window.AeroArt) {
    const scene = $('signonScene');
    scene.append(AeroArt.backdrop('island', 'day', { width: '100%', height: '100%' }), el('div', { class: 'glare' }));
    for (let i = 0; i < 10; i++) {
      const s = 12 + Math.random() * 34;
      scene.appendChild(el('span', { class: 'aero-bubble', style: { left: Math.random() * 100 + '%', width: s + 'px', height: s + 'px', animationDuration: 12 + Math.random() * 14 + 's', animationDelay: -Math.random() * 20 + 's' } }));
    }
    const logo = document.querySelector('#signon .logo');
    logo.appendChild(AeroArt.planet('ocean', 'aerochat', 112, { ring: true, face: true }));
  }

  // ---------- sounds (synthesized, original) ----------
  let actx = null;
  function tone(freqs, { dur = .18, gap = .09, type = 'sine', vol = .12, slide = 0 } = {}) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = actx.currentTime;
      freqs.forEach((f, i) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = type;
        const t = t0 + i * gap;
        o.frequency.setValueAtTime(f, t);
        if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + dur);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(vol, t + .015);
        g.gain.exponentialRampToValueAtTime(.0001, t + dur);
        o.connect(g).connect(actx.destination);
        o.start(t); o.stop(t + dur + .02);
      });
    } catch { /* audio unavailable */ }
  }
  const SFX = {
    join: () => tone([659, 988], { type: 'triangle' }),
    leave: () => tone([784, 523], { type: 'triangle' }),
    im: () => tone([1047, 1319, 1568], { gap: .07, dur: .25 }),
    msg: () => tone([880], { dur: .08, vol: .05 }),
    buddyIn: () => tone([392, 523, 659, 784], { gap: .06, dur: .3, type: 'triangle', vol: .1 }),
    buddyOut: () => tone([440], { dur: .45, type: 'triangle', vol: .1, slide: .5 }),
    alert: () => tone([1319, 988, 1319, 988], { gap: .1, dur: .12, type: 'square', vol: .05 }),
    mention: () => tone([1047, 1568], { gap: .09, dur: .18, type: 'triangle', vol: .09 }),
    welcome: () => tone([523, 659, 784, 1047], { gap: .08, dur: .35 }),
  };
  function sfx(kind) {
    if (!S.settings) return;
    const p = S.settings.prefs;
    if (p.muted || S.status === 'busy') return;
    if (p.sounds[kind] === false) return;
    (SFX[kind] || SFX.msg)();
  }

  // ---------- small UI helpers ----------
  // Glossy toasts: an icon orb, the message and a bar that runs down until it closes (click to close early).
  function toast(msg, { err = false, icon = null, ms = 3500, kind = null, onclick = null } = {}) {
    kind = err ? 'err' : kind || (/🫧|Bubbles/.test(msg) ? 'bubbles' : /✨|^(Got|Added|Upgraded|Saved)\b/.test(msg) ? 'ok' : 'info');
    let orb = icon;
    if (!orb) orb = kind === 'bubbles' && window.AeroArt ? AeroArt.icon('bubbles', 20) : ({ ok: '✓', err: '!', info: '💬' })[kind] || '💬';
    const t = el('div', { class: 'toast ' + kind, role: 'status' }, el('span', { class: 't-orb' + (icon ? ' own' : '') }, orb), el('span', { text: msg }), el('span', { class: 't-time' }, el('i')));
    t.style.setProperty('--ms', ms + 'ms');
    const box = $('toasts');
    box.appendChild(t);
    while (box.children.length > (onPhone() ? 2 : 4)) box.firstChild.remove();
    const gone = () => { if (!t.isConnected || t.classList.contains('out')) return; t.classList.add('out'); setTimeout(() => t.remove(), 260); };
    t.onclick = onclick ? () => { gone(); onclick(); } : gone; // stage 35: a toast can lead somewhere
    if (onclick) t.style.cursor = 'pointer';
    setTimeout(gone, ms);
  }
  window.aeroApi = (...a) => api(...a); window.aeroSess = () => S.session; window.aeroOpenDM = n => openDM(n); window.aeroOpenRoom = n => { if (n !== S.room || window.AeroSimple) joinRoom(n); else showRoomChat(); }; window.aeroOpenRaid = id => civ.openColony(id, 'defense'); // for push.js
  async function api(type, data = {}, { quiet = false, ms = 0 } = {}) {
    if (!S.session) return { ok: false };
    try {
      const r = await fetch('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ s: S.session, type, ...data }), ...(ms && AbortSignal.timeout ? { signal: AbortSignal.timeout(ms) } : {}) });
      const body = r.status === 204 ? null : await r.json().catch(() => null);
      if (!r.ok && !quiet) toast((body && body.error) || 'Something went wrong.', { err: true });
      return { ok: r.ok, status: r.status, body };
    } catch {
      if (!quiet) toast('Can’t reach the chat server.', { err: true });
      return { ok: false };
    }
  }
  const fmtTime = ts => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const fmtDate = ts => new Date(ts).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
  function ago(ms) {
    const m = Math.max(0, Math.floor(ms / 60000));
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ${m % 60}m`;
    return `${Math.floor(h / 24)}d`;
  }
  const fillAway = (text, viewer) => String(text || '')
    .replace(/%n/g, viewer || '')
    .replace(/%t/g, fmtTime(Date.now()))
    .replace(/%d/g, fmtDate(Date.now()));
  function nearBottom(e) { return e.scrollHeight - e.scrollTop - e.clientHeight < 60; }

  // Text with emoticons + clickable links, all as safe DOM nodes.
  // Stage 2: the @names a message pinged, drawn as chips (set by roomLine just before richText).
  let atNames = null;
  function atText(parent, t) {
    if (!atNames || !atNames.length || t.indexOf('@') < 0) { parent.appendChild(document.createTextNode(t)); return; }
    const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp('(@(?:' + atNames.map(esc).join('|') + '))(?![A-Za-z0-9_])', 'gi');
    t.split(re).forEach((q, i) => {
      if (!q) return;
      if (i % 2) parent.appendChild(el('span', { class: 'at-name' + (S.me && (lower(q) === '@' + lower(S.me.name)) ? ' me' : ''), text: q }));
      else parent.appendChild(document.createTextNode(q));
    });
  }
  // Stage 3: ```code blocks``` (spacing kept), `inline code` and ||spoilers||, then links/emoticons/@names as before
  function richText(parent, text) {
    String(text).split(/```(?:[a-z0-9+#-]{0,15}\n)?([\s\S]*?)```/g).forEach((p, i, a) => {
      if (i % 2) { parent.appendChild(el('pre', { class: 'msg-code', text: p.replace(/^\n+|\n+$/g, '') })); return; }
      if (i > 0) p = p.replace(/^[ \t]*\n/, ''); // the line break right after a code block is part of the block
      if (i < a.length - 1) p = p.replace(/\n[ \t]*$/, '');
      if (p) spoilText(parent, p);
    });
  }
  function spoilText(parent, t) {
    t.split(/\|\|([\s\S]+?)\|\|/g).forEach((q, i) => {
      if (i % 2 === 0) { if (q) codeText(parent, q); return; }
      const sp = el('span', { class: 'spoiler', title: 'Spoiler: click to show' });
      codeText(sp, q);
      [...sp.childNodes].forEach(n => { if (n.nodeType === 3) n.replaceWith(el('span', { text: n.textContent })); });
      sp.onclick = e => { if (!sp.classList.contains('shown')) { e.preventDefault(); e.stopPropagation(); sp.classList.add('shown'); sp.title = ''; } };
      parent.appendChild(sp);
    });
  }
  function codeText(parent, t) {
    t.split(/`([^`\n]+)`/g).forEach((q, i) => {
      if (i % 2) parent.appendChild(el('code', { class: 'msg-ic', text: q }));
      else if (q) { const w = el('span'); linkText(w, q); parent.append(...w.childNodes); }
    });
  }
  function linkText(parent, text) {
    String(text).split(/(https?:\/\/[^\s<>"]+)/g).forEach((p, i) => {
      if (i % 2) parent.appendChild(el('a', { href: p, target: '_blank', rel: 'noopener noreferrer', text: p }));
      else {
        const t = p.replace(SMILEY_RE, (m, pre, k) => pre + SMILEY_MAP[k]);
        const PE = window.AeroPixel && AeroPixel.EMOJI;
        if (t.indexOf(':') < 0) { atText(parent, t); return; }
        t.split(/:([a-z0-9_]{2,20}):/g).forEach((q, j) => {
          if (j % 2 === 0) { if (q) atText(parent, q); }
          else if (daily.emo(q)) parent.appendChild(daily.emoEl(q));
          else if (PE && PE.includes(q)) parent.appendChild(el('img', { class: 'px-emo', src: `/art/px-e-${q}.png`, alt: `:${q}:`, title: `:${q}:` }));
          else parent.appendChild(document.createTextNode(`:${q}:`));
        });
      }
    });
  }
  function applyStyle(e, st) {
    if (!st) return;
    if (st.b) e.style.fontWeight = '700';
    if (st.i) e.style.fontStyle = 'italic';
    if (st.u) e.style.textDecoration = 'underline';
    e.style.fontSize = SIZES[st.size] || '';
    if (st.font) e.style.fontFamily = `"${st.font}", "Segoe UI", sans-serif`;
    if (st.color) e.style.color = st.color;
    if (st.bg) { e.style.background = st.bg; e.classList.add('bg'); }
  }
  function iconEl(icon, name, size = 28) {
    const d = el('span', { class: 'bicon', style: { width: size + 'px', height: size + 'px', fontSize: Math.round(size * .62) + 'px' } });
    if (window.AeroAvatar && (icon?.type === 'avatar' || (icon?.type !== 'image' && document.documentElement.classList.contains('px')))) {
      // pixel stage 2: the saved pixel avatar, or one picked from the name until the person makes their own
      // whole-pixel sizes only (32/64/96), so no pixel row gets dropped; tiny icons are smoothed instead
      const snap = size < 26 ? size : size <= 44 ? 32 : size < 80 ? 64 : 96;
      d.classList.add('pxav'); if (size < 26) d.classList.add('sm');
      d.style.width = d.style.height = snap + 'px';
      d.appendChild(el('img', { src: AeroAvatar.url(icon?.type === 'avatar' ? icon.a : AeroAvatar.fromName(name), snap / 32 >= 2 ? 3 : 1), alt: '' }));
    } else if (icon && icon.type === 'image') {
      d.style.background = '#fff';
      d.appendChild(el('img', { src: `/icon/${encodeURIComponent(name)}?v=${icon.v || 0}`, alt: '' }));
    } else if (window.AeroScene) {
      // Stage 4: a photo bubble picked from the name, with the chosen emoji as a little badge
      d.classList.add('ph');
      d.appendChild(el('img', { src: AeroScene.avatar(name), alt: '' }));
      if (size >= 26) d.appendChild(el('span', { class: 'emo', text: (icon && icon.emoji) || '🙂' }));
    } else {
      d.style.background = `radial-gradient(circle at 35% 25%, #fff 0 8%, ${(icon && icon.bg) || '#5cc6f5'} 60%)`;
      d.textContent = (icon && icon.emoji) || '🙂';
    }
    return d;
  }
  function stateOf(p) {
    if (!p) return 'offline';
    if (p.status === 'invisible') return 'invisible';
    if (p.status === 'away') return 'away';
    if (p.status === 'busy') return 'busy';
    if (p.idleSince) return 'idle';
    return 'available';
  }
  function subLine(p) {
    if (!p) return { text: 'Offline', cls: '' };
    const bits = [];
    if (p.status === 'away') return { text: '🌙 ' + (fillAway(p.away, S.me && S.me.name) || 'Away'), cls: 'away' };
    if (p.status === 'busy') bits.push('⛔ Busy');
    if (p.idleSince) bits.push(`Idle ${ago(serverNow() - p.idleSince)}`);
    if (p.mood) bits.push(p.mood);
    return { text: bits.join(' · '), cls: '' };
  }

  // ---------- floating windows ----------
  let zTop = 10, cascade = 0;
  const wins = new Map();
  function makeWindow(id, { title, width = 320, height = 360, x, y, onClose } = {}) {
    if (wins.has(id)) { const w = wins.get(id); w.style.zIndex = ++zTop; return { el: w, existed: true }; }
    const w = el('div', { class: 'win float' + (['care', 'shop', 'roompet', 'admin', 'daily', 'checkin'].includes(id) ? ' sp-keep' : ''), 'data-win': String(id).split(':')[0] }); // sp-keep: keeps its own colours in the phone's dark mode (simple.css)
    const left = x ?? Math.min(innerWidth - width - 20, 240 + (cascade % 7) * 28);
    const top = y ?? Math.min(innerHeight - height - 20, 70 + (cascade % 7) * 28);
    cascade++;
    Object.assign(w.style, { left: Math.max(4, left) + 'px', top: Math.max(4, top) + 'px', width: width + 'px', height: height + 'px', zIndex: ++zTop });
    const t = el('span', { class: 'grow', text: title });
    const close = el('button', { class: 'xbtn', title: 'Close', text: '✕' });
    const bar = el('div', { class: 'titlebar' }, el('span', { class: 'orb' }), t, close);
    w.appendChild(bar);
    document.body.appendChild(w);
    wins.set(id, w);
    w.setTitle = s => { t.textContent = s; };
    w.close = () => { w.remove(); wins.delete(id); if (onClose) onClose(); };
    close.onclick = w.close;
    w.addEventListener('pointerdown', () => { w.style.zIndex = ++zTop; });
    bar.onpointerdown = e => {
      if (e.target.closest('button')) return;
      const sx = e.clientX - w.offsetLeft, sy = e.clientY - w.offsetTop;
      bar.setPointerCapture(e.pointerId);
      bar.onpointermove = m => {
        w.style.left = Math.max(0, Math.min(innerWidth - 80, m.clientX - sx)) + 'px';
        w.style.top = Math.max(0, Math.min(innerHeight - 40, m.clientY - sy)) + 'px';
      };
      bar.onpointerup = () => { bar.onpointermove = null; };
    };
    return { el: w, existed: false };
  }
  function flashWin(w) { w.classList.remove('flash'); void w.offsetWidth; w.classList.add('flash'); }

  // A small form dialog (window.prompt doesn't work in the desktop app).
  // What's new: the updates since this player last read it, shown once after signing in (notes live in whatsnew.js)
  function showWhatsNew(list, all = false) { // all: the admin's full list (doesn't mark anything as read)
    const lines = list.reduce((n, e) => n + 2 + e.points.length * 1.7, 0);
    const { el: w } = makeWindow('whatsnew', { title: all ? `✨ All feature notices (${list.length})` : '✨ What’s new in AeroChat', width: 440, height: Math.min(innerHeight - 40, 150 + lines * 20), x: innerWidth / 2 - 220, y: 70 });
    const body = el('div', { class: 'body', style: { overflowY: 'auto', flex: '1', background: 'rgba(255,255,255,.82)' } });
    for (const e of list) body.append(
      el('h4', { style: { margin: '2px 0 2px', color: 'var(--aqua-deep)', fontSize: '15px' }, text: `${e.icon} ${e.title}` }),
      el('div', { style: { fontSize: '11px', color: 'var(--ink-soft)', marginBottom: '4px' }, text: new Date(e.at).toLocaleDateString([], { month: 'long', day: 'numeric' }) }),
      el('ul', { style: { margin: '0 0 10px', paddingLeft: '18px', fontSize: '13px' } }, e.points.map(t => el('li', { style: { marginBottom: '4px' }, text: t }))));
    const go = list.find(e => e.open === 'people');
    const foot = el('div', { style: { display: 'flex', gap: '6px', justifyContent: 'flex-end', padding: '8px 12px', background: 'rgba(255,255,255,.9)' } },
      go && civ ? el('button', { class: 'btn small', text: '👪 Meet your colonists', onclick: () => { w.close(); civ.openPeople(); } }) : null,
      el('button', { class: 'btn small green', text: 'Got it', onclick: () => w.close() }));
    w.append(body, foot);
    if (!all) api('whatsnew.seen', {}, { quiet: true }); // shown once: it won't come back at the next sign-in
  }
  function ask({ title, label, value = '', placeholder = '', multiline = false, ok = 'OK', extra = null }) {
    return new Promise(resolve => {
      const id = 'ask' + Math.random();
      const { el: w } = makeWindow(id, { title, width: 340, height: multiline ? 280 : 210, x: innerWidth / 2 - 170, y: innerHeight / 2 - 120, onClose: () => resolve(null) });
      const input = multiline
        ? el('textarea', { rows: 4, maxlength: 300, placeholder, style: { width: '100%', resize: 'none' } })
        : el('input', { type: 'text', maxlength: 120, placeholder, style: { width: '100%' } });
      input.value = value;
      const body = el('div', { class: 'body' }, el('div', { style: { marginBottom: '8px', fontSize: '13px' }, text: label }), input, extra);
      const done = v => { resolve(v); w.close(); };
      const okBtn = el('button', { class: 'btn green small', text: ok, onclick: () => done(input.value) });
      const cancel = el('button', { class: 'btn silver small', text: 'Cancel', onclick: () => done(null) });
      input.onkeydown = e => { if (e.key === 'Enter' && (!multiline || !e.shiftKey)) { e.preventDefault(); done(input.value); } if (e.key === 'Escape') done(null); };
      w.append(body, el('div', { class: 'foot' }, cancel, okBtn));
      setTimeout(() => input.focus(), 30);
    });
  }

  // ---------- popovers ----------
  let openPop = null;
  function closePop() { if (openPop) { openPop.remove(); openPop = null; } }
  function showPop(node, x, y) {
    closePop();
    openPop = node;
    node.classList.add('pop');
    node.style.left = '0px'; node.style.top = '0px';
    document.body.appendChild(node);
    const r = node.getBoundingClientRect();
    node.style.left = Math.max(6, Math.min(innerWidth - r.width - 6, x)) + 'px';
    node.style.top = Math.max(6, Math.min(innerHeight - r.height - 6, y)) + 'px';
  }
  document.addEventListener('pointerdown', e => { if (openPop && !openPop.contains(e.target) && !e.target.closest('[data-pop]')) closePop(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closePop(); });
  function menu(items, x, y) {
    const m = el('div', { class: 'menu' });
    for (const it of items) {
      if (it === '-') { m.appendChild(el('hr')); continue; }
      m.appendChild(el('button', { disabled: it.disabled, onclick: () => { closePop(); it.click(); } }, el('span', { class: 'mi', text: it.icon || '' }), it.label));
    }
    showPop(m, x, y);
  }

  function emojiPicker(anchor, insert, opts = {}) {
    const box = el('div', { class: 'emoji-pop' });
    const tabs = el('div', { class: 'emoji-tabs' });
    const grid = el('div', { class: 'emoji-grid' });
    const PE = window.AeroPixel && AeroPixel.EMOJI;
    const cats = [...(opts.react ? ['react'] : []), ...(PE ? ['px'] : []), 'own', ...Object.keys(EMOJI), ...(opts.react ? [] : [':-)'])];
    function show(cat) {
      [...tabs.children].forEach(b => b.classList.toggle('on', b.dataset.cat === cat));
      grid.innerHTML = '';
      grid.classList.toggle('classic', cat === ':-)');
      grid.classList.toggle('pxgrid', cat === 'px'); grid.classList.toggle('own', cat === 'own');
      if (cat === 'own') daily.emojiGrid(grid, insert);
      else if (cat === 'px') {
        for (const k of PE) grid.appendChild(el('button', { title: `:${k}:`, 'aria-label': k, onclick: e => { insert(`:${k}: `); if (!e.shiftKey) closePop(); } }, el('img', { src: `/art/px-e-${k}.png`, alt: '' })));
      } else if (cat === ':-)') {
        for (const [k, v] of SMILEYS.filter(([k], i, a) => a.findIndex(x => x[1] === SMILEY_MAP[k]) === i)) {
          grid.appendChild(el('button', { title: `Type ${k}`, onclick: e => { insert(k + ' '); if (!e.shiftKey) closePop(); } }, el('span', { text: v }), k));
        }
      } else {
        for (const em of cat === 'react' ? REACTS : EMOJI[cat]) grid.appendChild(el('button', { text: em, onclick: e => { insert(em); if (!e.shiftKey) closePop(); } }));
      }
    }
    for (const c of cats) tabs.appendChild(c === 'px'
      ? el('button', { title: 'Pixel stickers', 'data-cat': c, onclick: () => show(c) }, el('img', { src: '/art/px-e-dolphin.png', alt: 'Pixel', class: 'px-tabimg' }))
      : c === 'own' ? el('button', { text: '⭐', title: 'Our own emoji', 'data-cat': c, onclick: () => show(c) })
      : c === 'react' ? el('button', { text: '👍', title: 'Reactions', 'data-cat': c, onclick: () => show(c) })
      : el('button', { text: c === ':-)' ? '😃' : c, title: c === ':-)' ? 'Classic smileys' : '', 'data-cat': c, onclick: () => show(c) }));
    if (!opts.react) { tabs.lastChild.style.fontSize = '12px'; tabs.lastChild.textContent = ':-)'; }
    box.append(tabs, grid, el('div', { style: { fontSize: '11px', color: '#6b8aa3', marginTop: '4px' }, text: 'Shift-click to add several' }));
    show(cats[0]);
    const r = anchor.getBoundingClientRect();
    showPop(box, r.left, r.top - 290);
  }
  function insertAt(input, text) {
    const s = input.selectionStart ?? input.value.length, e = input.selectionEnd ?? input.value.length;
    input.value = input.value.slice(0, s) + text + input.value.slice(e);
    input.focus();
    input.selectionStart = input.selectionEnd = s + text.length;
  }
  function colorPicker(anchor, colors, current, onPick) {
    const box = el('div', { class: 'color-pop' });
    const sw = el('div', { class: 'swatches' });
    for (const c of colors) {
      sw.appendChild(el('div', { class: 'swatch' + (c === current ? ' on' : '') + (c ? '' : ' none'), title: c || 'None', style: c ? { background: c } : {}, onclick: () => { onPick(c); closePop(); } }));
    }
    box.appendChild(sw);
    const r = anchor.getBoundingClientRect();
    showPop(box, r.left, r.top - 120);
  }

  // ---------- sign on ----------
  function setMode(create, reset = false) { // reset: a new password with the admin's code
    S.creating = create; S.resetting = reset;
    $('signonTitle').textContent = create ? 'Get a Screen Name' : reset ? 'Pick a New Password' : 'Sign On';
    $('pw2Field').style.display = create || reset ? '' : 'none';
    $('resetField').style.display = reset ? '' : 'none';
    $('resetBtn').textContent = reset ? 'Back to Sign On' : 'I have a reset code';
    $('resetBtn').style.display = create ? 'none' : '';
    $('inviteField').style.display = create ? '' : 'none';
    $('signonBtn').textContent = create ? 'Create & Sign On' : 'Sign On';
    $('modeBtn').textContent = create ? 'I already have a screen name' : 'Get a Screen Name';
    $('pwIn').autocomplete = create || reset ? 'new-password' : 'current-password';
    signonMsg('');
  }
  function signonMsg(text, ok) { $('signonErr').textContent = text; $('signonErr').classList.toggle('ok', !!ok); }
  $('modeBtn').onclick = () => setMode(!S.creating);
  $('resetBtn').onclick = () => setMode(false, !S.resetting);
  $('nameIn').value = localStorage.aeroName || '';
  for (const id of ['nameIn', 'pwIn', 'pw2In', 'inviteIn', 'resetIn']) $(id).onkeydown = e => { if (e.key === 'Enter') signOn(); };
  $('signonBtn').onclick = signOn;

  async function doLogin(payload) {
    const r = await fetch('/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }).catch(() => null);
    if (!r) return { error: 'Can’t reach the chat server. Check your internet connection; the host may also be offline.' };
    const body = await r.json().catch(() => ({}));
    return r.ok ? body : { error: body.error || 'Sign on failed.' };
  }
  async function signOn() {
    const name = $('nameIn').value.trim();
    const pw = $('pwIn').value;
    if (!name) return signonMsg('Type your screen name.');
    if (!pw) return signonMsg('Type your password.');
    if (S.resetting && !$('resetIn').value.trim()) return signonMsg('Type the reset code you got from the admin.');
    if ((S.creating || S.resetting) && pw.length < 8) return signonMsg('Pick a password with at least 8 characters.');
    if ((S.creating || S.resetting) && pw !== $('pw2In').value) return signonMsg('The passwords don’t match.');
    signonMsg('Signing on…', true);
    const res = await doLogin({ name, password: pw, create: S.creating, reset: S.resetting ? $('resetIn').value.trim() : undefined, invite: S.creating ? $('inviteIn').value.trim() : undefined, remember: $('rememberIn').checked });
    if (res.error) return signonMsg(res.error);
    afterLogin(res);
  }
  function afterLogin(res) {
    S.session = res.session;
    localStorage.aeroName = res.name;
    if (res.remember) localStorage.aeroRemember = res.remember; else delete localStorage.aeroRemember;
    $('pwIn').value = ''; $('pw2In').value = ''; $('inviteIn').value = ''; $('resetIn').value = '';
    if (S.resetting) setMode(false);
    S.justCreated = res.created;
    civ.reset();
    connect();
  }
  async function autoSignOn() {
    if (!localStorage.aeroRemember || !localStorage.aeroName) return false;
    signonMsg('Signing on…', true);
    const res = await doLogin({ name: localStorage.aeroName, rememberToken: localStorage.aeroRemember });
    if (res.error) {
      if (!/reach/.test(res.error)) delete localStorage.aeroRemember;
      signonMsg(res.error);
      return false;
    }
    afterLogin(res);
    return true;
  }
  function showSignOn(msg) { showRoomChat(); dmDrafts.clear();
    if (S.es) { S.es.close(); S.es = null; }
    S.session = null;
    for (const w of [...wins.values()]) w.close();
    $('app').classList.remove('on');
    $('signon').style.display = '';
    setMode(false);
    if (msg) signonMsg(msg);
    $('nameIn').value = localStorage.aeroName || '';
    $(localStorage.aeroName ? 'pwIn' : 'nameIn').focus();
  }

  // ---------- connection ----------
  let lostToast = false;
  function connect() {
    if (S.es) S.es.close();
    if (window.AeroExtrasPC) AeroExtrasPC.state = S; // for Bubble Pocket when it is switched on later
    const es = S.es = new EventSource('/events?s=' + encodeURIComponent(S.session));
    const on = (ev, fn) => es.addEventListener(ev, e => { if (S.es !== es) return; const d = JSON.parse(e.data); fn(d); if (window.AeroSimple) AeroSimple.event(ev, d); });
    on('hello', onHello);
    on('room', d => {
      if (S.room !== d.room) { endReply(S, $('replyBar')); if (S.room) showRoomChat(); }
      S.room = d.room; S.roomPrivate = d.private; $('raceBar').style.display = 'none';
      S.pins = d.pins || []; S.canPin = !!d.canPin; drawPins();
      S.voiceLists[d.room] = d.voice || []; drawVoiceBtn();
      $('roomTitle').textContent = (d.private ? '🔒 ' : '') + d.room;
      $('roomTopic').textContent = d.topic ? '— ' + d.topic : '';
      $('log').innerHTML = '';
      // old enter/leave notices are clutter (restarts pile them up): history shows only real messages; live ones still appear
      d.history.forEach(m => { if (m.sys === 'join' || m.sys === 'leave' || (m.sys === 'galaxy' && !m.who)) return; /* old untagged galaxy news stays hidden */ if (m.sys || !blocked(m.from)) addLine(m, true); });
      (d.pending || []).forEach(m => addLine(m, true));
      $('typing').textContent = '';
      S.peopleList = []; petTalk.clear(); drawChatPets(); S.freshRoom = true;
      d.history.forEach(m => { if (m.from && (!m.sys || m.sys === 'roll')) petTalk.set(lower(m.from), m.ts); });
      document.querySelectorAll('#rooms li').forEach(li => li.classList.toggle('on', li.dataset.room === S.room));
      daily.enteredRoom(d);
    });
    on('msg', m => {
      if (m.room !== S.room) return;
      if (m.sys === 'topic') $('roomTopic').textContent = m.text ? '— ' + m.text : '';
      if (!m.sys && blocked(m.from)) return;
      addLine(m); petHears(m);
      if (m.from === S.me.name) return;
      if (!m.sys && mainDM()) mainDM().roomNews();
      if (!m.sys) daily.liveLine($('log'), $('log').lastElementChild);
      const mode = roomNotify(m.room);
      if (m.sys === 'join') { if (mode === 'all') sfx('join'); }
      else if (m.sys === 'leave') { if (mode === 'all') sfx('leave'); }
      else if (!m.sys && mentionsMe(m) && mode !== 'none') { sfx('mention'); if (document.hidden) bumpTitle(); daily.popup('alert', `${m.from} mentioned you`, m.text || ''); }
      else if (mode === 'all') { sfx('msg'); if (document.hidden) bumpTitle(); if (S.settings.prefs.popRooms !== false) daily.popup('msg', `${m.from} in ${m.room}`, m.text || (m.pic ? 'sent a picture' : m.file ? 'sent ' + (m.file.kind === 'voice' ? 'a voice message' : m.file.name) : '')); }
      typers.delete(m.from); drawTyping();
    });
    on('people', d => { if (d.room === S.room) renderPeople(d.list); });
    on('pet', onPet);
    on('race', onRace);
    on('roompet', onRoomPet);
    on('pins', d => { if (d.room !== S.room) return; S.pins = d.list || []; drawPins(); if (openPop && openPop.classList.contains('pins-pop')) showPins(); });
    on('rooms', d => renderRooms(d.list));
    on('mention', d => {
      if (blocked(d.from) || roomNotify(d.room) === 'none') return;
      sfx('mention');
      toast(`${d.from} mentioned you in ${d.room}: ${String(d.text || '').slice(0, 60)}`, { icon: '@', ms: 6000 });
      if (document.hidden) bumpTitle();
      daily.popup('alert', `${d.from} mentioned you in ${d.room}`, d.text || '', () => joinRoom(d.room));
    });
    on('buddies', d => onBuddies(d.list));
    on('friends', onFriends);
    on('dm', onDM);
    on('toast', d => toast(d.text, { ms: 5000 }));
    on('requpd', d => { // a change request was approved or declined
      if (d.room !== S.room) return;
      const n = $('log').querySelector(`.line[data-id="${CSS.escape(d.id)}"]`); if (n) reqDecor(n, { id: d.id, req: d.req });
    });
    on('reqdone', d => { // a waiting request was approved, denied or withdrawn
      const n = $('log').querySelector(`.line.pending[data-id="${CSS.escape(d.id)}"]`); if (n) n.remove();
    });
    on('delmsg', d => {
      const w = d.with ? dmWins.get(lower(d.with)) : null;
      if (w) w.msgs = w.msgs.filter(x => x.id !== d.id);
      const log = d.with ? w && w.log : d.room === S.room ? $('log') : null;
      const n = log && log.querySelector(`.line[data-id="${CSS.escape(d.id)}"]`);
      if (n) { if (toolsFor === n) hideTools(); n.remove(); }
      if (!d.with && S.reply && S.reply.id === d.id) endReply(S, $('replyBar'));
      if (w && w.reply && w.reply.id === d.id) endReply(w, w.replyBar);
    });
    on('msgupd', d => {
      const w = d.with ? dmWins.get(lower(d.with)) : null;
      const log = d.with ? w && w.log : d.room === S.room ? $('log') : null;
      const div = log && log.querySelector(`.line[data-id="${CSS.escape(d.id)}"]`);
      if (!div || !div._m) return;
      const m = div._m;
      for (const k of ['re', 'text', 'edited', 'mentions', 'poll', 'pinned', 'thread']) if (k in d) m[k] = d[k];
      if (!m.pinned) delete m.pinned;
      if (m.re && !Object.keys(m.re).length) delete m.re;
      if (div.classList.contains('editing') && !('text' in d)) return;
      const stick = nearBottom(log);
      if (toolsFor === div) hideTools();
      div.replaceWith(d.with ? dmLine(m, w.name) : roomLine(m));
      if (stick) log.scrollTop = log.scrollHeight;
    });
    on('clearroom', d => { if (d.room === S.room) { $('log').innerHTML = ''; toast('The admin cleared this room’s chat.'); } });
    on('call', d => { if (voice && !blocked(d.from)) voice.onSignal(d); });
    on('voice', d => { S.voiceLists[d.room] = d.list; drawVoiceBtn(); if (voice) voice.onVoice(d); daily.onVoiceList(d); });
    on('gcall', d => daily.onGcall(d));
    on('dmseen', d => daily.onSeen(d));
    on('emojis', d => { S.emojis = d.list || []; });
    on('vsig', d => { if (voice) voice.onVsig(d); });
    on('thread', d => { if (window.AeroDC && AeroDC.on) AeroDC.threadMsg(d); }); // Stage 33: a reply in a thread
    on('cats', d => { S.cats = d.cats || []; if (window.AeroDC && AeroDC.on) renderRooms(S.roomList || []); if (adminBody) drawAdmin(); });
    on('shelf', d => { // the admin shelved My Galaxy or brought it back
      setGalaxyOff(d.galaxy);
      toast(d.galaxy ? 'My Galaxy is shelved for now. Your galaxy is saved.' : '🪐 My Galaxy is back, with everything you had!');
      if (adminBody) drawAdmin();
    });
    on('layout', d => { // Stage 33: the admin switched everyone's layout
      if (d.on) showRoomChat();
      if (window.AeroDC) AeroDC.set(d.on);
      if ((d.news || []).length) showWhatsNew(d.news);
      else toast(d.on ? 'AeroChat switched to the new layout.' : 'AeroChat switched back to the Aero Classic Layout.');
      if (adminBody) drawAdmin();
    });
    on('roles', d => {
      S.roles = d.roles || {};
      S.me.role = S.roles[lower(S.me.name)];
      if (S.me.role) { S.canPin = true; drawPins(); }
      if (S.peopleList) renderPeople(S.peopleList);
    });
    on('dmtyping', d => { const w = dmWins.get(lower(d.from)); if (w && w.showTyping) w.showTyping(); });
    on('typing', d => { if (d.room === S.room && !blocked(d.name)) showTyping(d.name); });
    on('invite', onInvite);
    on('civ', d => civ.onEvent(d));
    on('nights', d => extras.nights(d.list));
    on('nightsoon', d => extras.nightSoon(d));
    on('unread', d => { // a message in a room I'm not in
      const r = (S.roomList || []).find(x => x.name === d.room); if (!r || r.name === S.room) return;
      r.unread = Math.min(99, (r.unread || 0) + 1); renderRooms(S.roomList);
    });
    on('eco', e => { if (S.me) setEco(e); });
    on('mystatus', myStatus);
    on('settings', d => { // changed on another device of mine
      clearTimeout(saveT);
      S.settings = mergeSettings(d.settings);
      document.body.classList.toggle('nots', !S.settings.prefs.timestamps);
      setMuteIcon(); drawFmt(); renderBuddies(); daily.simple();
      if (window.AeroDC) AeroDC.theme(S.settings.prefs.theme);
    });
    on('warned', d => {
      S.me.warn = d.level; drawMe();
      sfx('alert');
      toast(`${d.by ? d.by + ' warned you' : 'You were warned anonymously'}. Your warning level is now ${d.level}%.`, { err: true, ms: 6000 });
    });
    on('kicked', d => { if (voice) voice.end(); S.es.close(); S.es = null; delete localStorage.aeroRemember; showSignOn(d.reason); });
    es.onerror = () => {
      if (S.es !== es) return;
      if (es.readyState === EventSource.CLOSED) {
        // The server no longer knows this session (it restarted, or we were signed off).
        S.es = null;
        if (S.me) toast('Reconnecting…');
        autoSignOn().then(ok => { if (!ok) showSignOn(S.me ? 'You were signed off. Please sign on again.' : ''); });
      } else if (S.me && !lostToast) {
        lostToast = true; toast('Connection lost — reconnecting…', { err: true });
        setTimeout(() => { lostToast = false; }, 10000);
      }
    };
  }

  function mergeSettings(saved) {
    const d = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    if (!saved || typeof saved !== 'object') return d;
    const out = { ...d, ...saved };
    out.prefs = { ...d.prefs, ...(saved.prefs || {}) };
    out.prefs.sounds = { ...d.prefs.sounds, ...((saved.prefs || {}).sounds || {}) };
    out.style = { ...d.style, ...(saved.style || {}) };
    if (!Array.isArray(out.groups) || !out.groups.length) out.groups = d.groups;
    for (const k of ['blocked', 'awayPresets', 'pounces']) if (!Array.isArray(out[k])) out[k] = d[k];
    return out;
  }
  let saveT = null;
  function saveSettings() {
    clearTimeout(saveT);
    saveT = setTimeout(() => api('settings', { settings: S.settings }, { quiet: true }), 500);
  }

  function myStatus(d) { // status, away text and mood are shared by all my devices
    S.status = d.status; S.away = d.away; S.mood = d.mood;
    $('statusSel').value = S.status; $('moodIn').value = S.mood;
    drawMe();
  }
  function onHello(d) {
    const first = !S.me || S.me.name !== d.me.name;
    S.me = d.me;
    S.ice = d.ice;
    S.roles = d.roles || {};
    if (voice) voice.onHello(d);
    S.offset = d.now - Date.now();
    S.settings = mergeSettings(d.me.settings);
    S.emojis = d.emojis || []; S.gifs = !!d.gifs; Object.assign(S.voiceLists, d.gvoice || {}); daily.simple(); // Stage 45
    for (const w of dmWins.values()) w.load(); // after a lost connection: what came in meanwhile
    S.cats = d.cats || []; // Stage 33: channel categories
    S.shop = d.shop || {};
    S.petCat = d.petCat || null;
    S.firstBuddies = true;
    $('signon').style.display = 'none';
    $('app').classList.add('on');
    document.body.classList.toggle('nots', !S.settings.prefs.timestamps);
    setMuteIcon();
    drawFmt();
    drawMe();
    drawPet();
    claimDaily();
    if (first) {
      S.status = 'available'; S.away = ''; S.mood = ''; S.idle = false;
      myStatus(d.mine || S);
      sfx('welcome');
      if (S.justCreated) {
        S.justCreated = false;
        toast(`Welcome to AeroChat, ${d.me.name}! Click your buddy icon to set up your profile.`, { ms: 7000 });
      }
    } else if (d.mine && d.mine.others) myStatus(d.mine); // another device of mine is on: it knows best
    else if (S.status !== 'available' || S.mood) {
      api('status', { status: S.status, away: S.away, mood: S.mood }, { quiet: true }); // restore after reconnect
    }
    extras.nights(d.nights || []);
    if (first && d.missed) setTimeout(() => extras.missed(d.missed), 700);
    if (first && (d.whatsNew || []).length) setTimeout(() => showWhatsNew(d.whatsNew), 900);
    S.friends = d.friends || S.friends;
    $('adminBtn').style.display = d.me.admin ? '' : 'none';
    if (window.AeroDC) { AeroDC.theme(S.settings.prefs.theme); AeroDC.set(d.layout); } // Stage 33: the admin's layout switch
    setGalaxyOff(!!d.galaxyOff);
    const unreadFrom = Object.keys(S.friends.unread || {});
    if (unreadFrom.length && !onPhone()) toast(`New DMs from ${unreadFrom.join(', ')}. Click them under Friends.`, { ms: 6000 });
    if (S.friends.incoming.length) toast(`🤝 Friend request from ${S.friends.incoming.join(', ')}.`, { ms: 6000 });
    $('msgIn').focus();
  }

  // ---------- room log ----------
  function addLine(m, quiet) {
    const log = $('log'), stick = quiet || nearBottom(log);
    const div = roomLine(m);
    if (!quiet) div.classList.add('enter');
    log.appendChild(div);
    if (stick) log.scrollTop = log.scrollHeight;
  }
  function roomLine(m) {
    const div = el('div', { class: 'line' }, el('span', { class: 'ts', text: fmtTime(m.ts) }));
    atNames = m.sys ? null : [...(m.mentions || []), ...(m.atRoom ? ['room', 'everyone', 'here'] : [])];
    if (!m.sys && mentionsMe(m)) div.classList.add('mention-me');
    if (m.sys) {
      div.classList.add('sys'); div.dataset.sys = m.sys; div._m = m;
      if (m.sys === 'roll') div.classList.add('roll');
      if (m.sys === 'galaxy') div.classList.add('galaxy');
      if (m.sys === 'galaxy' && m.breaking) div.classList.add('breaking');
      if (m.sys === 'galaxy' && m.who) div.appendChild(el('span', { class: 'gx-who' + (m.who === 'Galaxy' ? ' all' : ''), text: m.who }));
      else div.appendChild(el('span', { class: 'host', text: 'AeroHost: ' }));
      const text = m.sys === 'join' ? `${m.from} has entered the room.`
        : m.sys === 'leave' ? `${m.from} has left the room.`
        : m.sys === 'topic' ? (m.text ? `${m.from} set the topic to "${m.text}".` : `${m.from} cleared the topic.`)
        : m.sys === 'roll' || m.sys === 'pin' ? `${m.from} ${m.text}`
        : m.text;
      div.append(text);
    } else if (m.me) {
      div.classList.add('action');
      const body = el('span', { class: 'msg-body' });
      applyStyle(body, m.style);
      body.append(`* ${m.from} `);
      richText(body, m.text);
      div.appendChild(body);
    } else {
      if (window.AeroScene) div.appendChild(iconEl(S.iconCache[lower(m.from)] || null, m.from, 22));
      const role = roleOfName(m.from);
      div.dataset.from = m.from;
      const who = el('span', { class: 'who' + (role ? ' role-' + role : '') }, m.from, roleChip(m.from), el('span', { class: 'colon', text: ': ' }));
      who.style.color = role ? ROLE_COLOR[role] : (m.style && m.style.color) || '#1565c0';
      if (m.poll) div.append(who, pollBox(m, null));
      else if (m.pic) div.append(who, picEl(m.pic));
      else if (m.file) div.append(who, daily.fileEl(m));
      else {
        const body = el('span', { class: 'msg-body' });
        applyStyle(body, m.style);
        richText(body, m.text);
        div.append(who, body);
        linkCards(div, m.text);
      }
    }
    if (m.pinned) div.appendChild(el('span', { class: 'pin-mark', title: 'Pinned in this room', text: '📌' }));
    if (!m.sys && S.me && m.from === S.me.name) div.classList.add('mine');
    if (m.id) div.dataset.id = m.id;
    if (m.pending) { pendingDecor(div, m); atNames = null; return div; }
    if (m.approved) div.appendChild(el('span', { class: 'req-ok', title: 'Approved by the admin', text: '✓ approved' }));
    if (m.req) reqDecor(div, m);
    if (m.id && S.me && S.me.admin) div.oncontextmenu = e => { e.preventDefault(); menu([{ icon: '🗑', label: 'Delete message', click: () => adminAct('delmsg', { room: S.room, id: m.id }) }], e.clientX, e.clientY); };
    if (m.id && !m.sys) msgDecor(div, m, null);
    atNames = null;
    return div;
  }
  // ---------- Requests room: posts wait for the admin ----------
  const reqAct = (id, act) => api('request', { id, act }).then(r => { if (wins.has('reqs')) drawReqs(); return r.ok && r.body && r.body.done && S.me.admin && toast(r.body.done); });
  // stage 35: Requests opens in its own window, so it stays readable next to any room or DM
  let reqTimer = 0;
  function openReqs() {
    const { el: w, existed } = makeWindow('reqs', { title: '📝 Requests', width: 460, height: 520, onClose: () => clearInterval(reqTimer) });
    if (existed) return drawReqs();
    w.classList.add('im', 'reqwin');
    const input = el('input', { type: 'text', maxlength: 2000, placeholder: 'Ask the admin for a change…' });
    const form = el('form', {}, input, el('button', { class: 'btn small green', text: 'Send' }));
    form.onsubmit = async e => { e.preventDefault(); const t = input.value.trim(); if (!t) return; input.value = ''; const r = await api('say', { room: 'Requests', text: t, style: S.settings.style }); if (r.ok) drawReqs(); };
    w.append(el('div', { class: 'im-head', text: 'Ask the admin for changes. The admin approves or declines each one and you get a DM.' }), el('div', { class: 'imlog reqlog' }), form);
    clearInterval(reqTimer); reqTimer = setInterval(() => { if (wins.has('reqs')) drawReqs(); else clearInterval(reqTimer); }, 15000);
    drawReqs();
  }
  async function drawReqs() {
    const w = wins.get('reqs'); if (!w) return;
    const r = await api('reqlist', {}, { quiet: true }); if (!r.ok) return;
    const log = w.querySelector('.reqlog'), atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 30;
    log.innerHTML = '';
    if (!r.body.msgs.length) log.appendChild(el('div', { class: 'note', text: 'No requests yet.' }));
    for (const m of r.body.msgs) { const d = el('div', { class: 'line' }, el('span', { class: 'ts', text: fmtTime(m.ts) + ' ' }), el('b', { text: m.from + ': ' }), el('span', { text: m.text })); if (m.req) reqDecor(d, m); log.appendChild(d); }
    if (atEnd) log.scrollTop = log.scrollHeight;
  }
  function reqDecor(div, m) { // Requests room: open / approved / declined, buttons for the admin
    const old = div.querySelector(':scope > .req-bar'); if (old) old.remove();
    div.classList.toggle('req-open', m.req === 'open');
    const bar = el('span', { class: 'req-bar' });
    if (m.req === 'approved') bar.append(el('span', { class: 'req-ok', text: '✅ Approved' }));
    else if (m.req === 'declined') bar.append(el('span', { class: 'req-no-tag', text: '❌ Declined' }));
    else if (S.me && S.me.admin) bar.append(
      el('button', { class: 'btn tiny green req-yes', text: '✓ Approve', title: 'Approve: they get a DM saying the change is approved', onclick: () => reqAct(m.id, 'approve') }),
      el('button', { class: 'btn tiny silver req-no', text: '✕ Decline', title: 'Decline: they get a DM saying it was declined', onclick: () => reqAct(m.id, 'deny') }));
    else bar.append(el('span', { class: 'req-wait', text: '⏳ Waiting for the admin' }));
    div.appendChild(bar);
  }
  function pendingDecor(div, m) {
    div.classList.add('pending');
    const bar = el('span', { class: 'req-bar' });
    if (S.me && S.me.admin) bar.append(
      el('button', { class: 'btn tiny green req-yes', text: '✓ Approve', title: 'Post it for everyone', onclick: () => reqAct(m.id, 'approve') }),
      el('button', { class: 'btn tiny silver req-no', text: '✕ Deny', title: 'Turn it down (the author is told)', onclick: () => reqAct(m.id, 'deny') }));
    else bar.append(el('span', { class: 'req-wait', text: '⏳ Waiting for the admin' }));
    div.appendChild(bar);
    if (S.me && lower(m.from) === lower(S.me.name)) div.oncontextmenu = e => { e.preventDefault(); menu([{ icon: '🗑', label: 'Withdraw request', click: () => reqAct(m.id, 'withdraw') }], e.clientX, e.clientY); };
    else if (S.me && S.me.admin) div.oncontextmenu = e => { e.preventDefault(); menu([{ icon: '✓', label: 'Approve', click: () => reqAct(m.id, 'approve') }, { icon: '✕', label: 'Deny', click: () => reqAct(m.id, 'deny') }], e.clientX, e.clientY); };
  }
  const mentionsMe = m => !!S.me && lower(m.from || '') !== lower(S.me.name) && (!!m.atRoom || (m.mentions || []).some(n => lower(n) === lower(S.me.name)));
  const roomNotifyRaw = room => (S.settings && S.settings.roomNotify && S.settings.roomNotify[lower(room)]) || 'all';
  const roomNotify = room => ['phone', 'pc'].includes(roomNotifyRaw(room)) ? 'all' : roomNotifyRaw(room); // 'all' also reaches my phone while I'm away (the server sends it); 'pc': not my phone. 'phone' is what 'all' does now, from before
  function setRoomNotify(room, mode) {
    S.settings.roomNotify = S.settings.roomNotify || {};
    if (mode === 'all') delete S.settings.roomNotify[lower(room)]; else S.settings.roomNotify[lower(room)] = mode;
    saveSettings();
    if (S.roomList) renderRooms(S.roomList);
  }
  // ---------- message extras (Stage 1): replies, reactions, edit/delete; withName = DM friend, null = the room ----------
  const msgAct = (m, withName, act, extra = {}) => api('msgact', { act, id: m.id, ...(withName ? { with: withName } : {}), ...extra });
  function jumpTo(from, id) { return jumpLog(from.closest('#log, .imlog'), id); }
  function jumpLog(log, id) {
    const n = log && log.querySelector(`.line[data-id="${CSS.escape(id)}"]`);
    if (!n) return toast('That message is no longer here.');
    if (log === $('log')) showRoomChat();
    n.scrollIntoView({ block: 'center', behavior: 'smooth' });
    n.classList.remove('msg-flash'); void n.offsetWidth; n.classList.add('msg-flash');
  }
  function whoReacted(anchor, re) { // Stage 35: every reaction on a message and the people who picked it
    const box = el('div', { class: 'who-pop' }, el('div', { class: 'who-h', text: 'Reactions' }));
    for (const [e, who] of Object.entries(re || {})) {
      const em = el('span', { class: 'who-e' }); richText(em, e);
      box.appendChild(el('div', { class: 'who-row' }, em, el('span', { class: 'who-n', text: String(who.length) }), el('span', { class: 'who-list', text: who.map(n => lower(n) === lower(S.me.name) ? 'You' : n).join(', ') })));
    }
    const r = anchor.getBoundingClientRect();
    showPop(box, r.left, r.bottom + 4);
  }
  function msgDecor(div, m, withName) {
    div._m = m;
    if (m.reply) {
      const q = el('div', { class: 'msg-quote', title: 'Jump to the message' }, el('b', { text: '↩ ' + m.reply.from + ': ' }));
      richText(q, m.reply.text || '');
      q.onclick = e => { e.preventDefault(); jumpTo(div, m.reply.id); };
      div.prepend(q);
      div.classList.add('has-quote');
    }
    if (m.edited) div.appendChild(el('span', { class: 'msg-edited', title: 'Edited ' + fmtTime(m.edited), text: ' (edited)' }));
    if (m.re && Object.keys(m.re).length) {
      const row = el('div', { class: 'msg-reacts' });
      for (const [e, who] of Object.entries(m.re)) {
        const names = who.map(n => lower(n) === lower(S.me.name) ? 'You' : n);
        const b = el('button', { class: 'fbtn msg-react' + (who.some(n => lower(n) === lower(S.me.name)) ? ' on' : ''), title: `${names.join(', ')} reacted with ${e}. Right-click to see everyone.`, onclick: () => msgAct(m, withName, 'react', { emoji: e }), oncontextmenu: ev => { ev.preventDefault(); ev.stopPropagation(); whoReacted(b, m.re); } });
        richText(b, e);
        b.appendChild(el('span', { class: 'n', text: String(who.length) }));
        row.appendChild(b);
      }
      row.appendChild(el('button', { class: 'fbtn msg-react who-btn', title: 'See who reacted', text: '👥', 'data-pop': '', onclick: ev => { ev.stopPropagation(); whoReacted(ev.currentTarget, m.re); } }));
      div.appendChild(row);
    }
    if (m.thread && !withName) { // Stage 33: "N replies" under a message with a thread (shown in the new layout only)
      const t = el('div', { class: 'dc-th', title: 'Open the thread', onclick: e => { e.stopPropagation(); if (window.AeroDC && AeroDC.on) AeroDC.thread(m); } },
        el('b', { text: `${m.thread.n} ${m.thread.n === 1 ? 'reply' : 'replies'}` }), el('span', { text: ` ${m.thread.last.from}: ${m.thread.last.text}` }));
      div.appendChild(t);
    }
    const mineM = S.me && lower(m.from) === lower(S.me.name);
    if (mineM || (S.me && (S.me.admin || S.me.role) && !withName)) div.oncontextmenu = e => { e.preventDefault(); hideTools(); menu([{ icon: '🗑', label: 'Delete message', click: () => msgAct(m, withName, 'del') }], e.clientX, e.clientY); };
    div.addEventListener('mouseenter', () => { if (!onPhone()) showTools(div, m, withName); });
    div.addEventListener('mouseleave', e => { if (!onPhone() && !msgTools.contains(e.relatedTarget)) hideTools(); });
    // phones have no hover: a tap on the message opens the tools, and holding a picture, sound or file (words stay selectable)
    div.addEventListener('click', e => {
      if (!onPhone() || e.defaultPrevented || e.target.closest('a, button, input, textarea, video, .chat-pic, .snd, .poll, .link-card, .msg-quote, .spoiler, .dc-th') || !getSelection().isCollapsed) return;
      if (toolsFor === div) hideTools(); else showTools(div, m, withName);
    });
    div.addEventListener('contextmenu', e => {
      if (!onPhone() || !e.target.closest('.chat-pic, .snd, .dm-file')) return;
      e.preventDefault(); e.stopImmediatePropagation(); showTools(div, m, withName);
    }, true);
  }
  const msgTools = el('div', { class: 'msg-tools' });
  let toolsFor = null;
  function hideTools() { toolsFor = null; msgTools.remove(); }
  msgTools.addEventListener('mouseleave', e => { if (!onPhone() && (!toolsFor || !toolsFor.contains(e.relatedTarget))) hideTools(); });
  document.addEventListener('pointerdown', e => { if (toolsFor && onPhone() && !msgTools.contains(e.target) && !toolsFor.contains(e.target)) hideTools(); });
  document.addEventListener('scroll', e => { if (toolsFor && !msgTools.contains(e.target)) hideTools(); }, true);
  function showTools(div, m, withName) {
    if (toolsFor === div || div.classList.contains('editing') || !S.me) return;
    const mine = lower(m.from) === lower(S.me.name), open = withName ? convOpen(withName) : true;
    toolsFor = div;
    msgTools.innerHTML = '';
    const btn = (text, title, fn) => msgTools.appendChild(el('button', { class: 'fbtn', title, text, 'data-pop': '', onclick: e => fn(e.currentTarget, e) }));
    if (open) btn('😊', 'React (more emoji)', b => { emojiPicker(b, t => msgAct(m, withName, 'react', { emoji: t.trim() }), { react: true }); if (onPhone()) hideTools(); });
    if (m.re && Object.keys(m.re).length) btn('👥', 'See who reacted', b => { whoReacted(b, m.re); if (onPhone()) hideTools(); });
    if (open) btn('↩', 'Reply', () => { hideTools(); startReply(m, withName); });
    if (!withName && window.AeroDC && AeroDC.on) btn('🧵', 'Thread: reply in a thread beside the chat', () => { hideTools(); AeroDC.thread(m); }); // Stage 33
    if (mine && !m.file && !m.pic && !m.poll) btn('✏️', 'Edit', () => { hideTools(); startEdit(div, m, withName); });
    if (!withName && S.canPin) btn(m.pinned ? '📍' : '📌', m.pinned ? 'Unpin' : 'Pin (adds it to this room’s pin list)', () => { hideTools(); api('pin', { id: m.id, on: !m.pinned }); });
    if (mine || ((S.me.admin || S.me.role) && !withName)) btn('🗑', 'Delete', () => { hideTools(); msgAct(m, withName, 'del'); });
    if (!msgTools.children.length) { toolsFor = null; return; }
    document.body.appendChild(msgTools);
    const r = div.getBoundingClientRect(), box = (div.closest('#log, .imlog') || div).getBoundingClientRect();
    msgTools.style.left = Math.max(box.left + 4, Math.min(r.right, box.right - 10) - msgTools.offsetWidth) + 'px';
    msgTools.style.top = Math.max(box.top + 2, r.top - msgTools.offsetHeight + 6) + 'px';
  }
  function startReply(m, withName) {
    const w = withName ? dmWins.get(lower(withName)) : null, target = w || S, bar = w ? w.replyBar : $('replyBar');
    target.reply = m;
    bar.innerHTML = '';
    bar.append(el('span', { text: '↩ Replying to ' }), el('b', { text: m.from }), el('span', { class: 'q', text: ': ' + (m.file ? '📎 ' + m.file.name : m.pic ? '🖼 Picture' : m.text) }),
      el('button', { class: 'fbtn', title: 'Cancel the reply (Esc)', text: '✕', onclick: () => endReply(target, bar) }));
    bar.style.display = 'flex';
    (w ? w.input : $('msgIn')).focus();
  }
  function endReply(target, bar) { target.reply = null; if (bar) bar.style.display = 'none'; }
  function startEdit(div, m, withName) {
    const ta = el('textarea', { class: 'msg-edit', maxlength: withName ? 2000 : 500 });
    ta.value = m.text;
    const box = el('div', { class: 'msg-editbox' }, ta, el('div', { class: 'msg-edit-hint', text: 'Enter saves · Esc cancels' }));
    const stop = () => { box.remove(); div.classList.remove('editing'); };
    ta.onkeydown = async e => {
      if (e.key === 'Escape') { e.stopPropagation(); stop(); return; }
      if (e.key !== 'Enter' || e.shiftKey) return;
      e.preventDefault();
      const t = ta.value.trim();
      if (!t || t === m.text) return stop();
      if ((await msgAct(m, withName, 'edit', { text: t })).ok) stop();
    };
    div.classList.add('editing');
    div.appendChild(box);
    ta.focus();
    ta.selectionStart = ta.selectionEnd = ta.value.length;
  }
  function localNote(text) { addLine({ sys: 'note', text, ts: Date.now() }); }

  // ---------- Stage 3: pinned messages (room owner / admin pin; everyone can read) ----------
  S.pins = []; S.canPin = false;
  function drawPins() {
    const b = $('pinBtn'), n = S.pins.length;
    b.title = n ? `Pinned messages (${n})` : 'Pinned messages';
    b.dataset.hmWord = n ? `Pins (${n})` : 'Pins'; // the handmade look labels icon buttons with a word
    if (b.classList.contains('hm-word')) { $('pinN').textContent = ''; b.dataset.hmLabel = b.dataset.hmWord; }
    else $('pinN').textContent = n ? ' ' + n : '';
  }
  function showPins() {
    const box = el('div', { class: 'pins-pop' }, el('div', { class: 'ph', text: `📌 Pinned in ${S.room}` }));
    if (!S.pins.length) box.appendChild(el('div', { class: 'note', text: S.canPin ? 'Nothing pinned yet. Hover a message and click 📌 to pin it.' : 'Nothing pinned yet. The room owner can pin messages.' }));
    for (const p of [...S.pins].reverse()) {
      const t = el('div');
      richText(t, p.text || '');
      const item = el('div', { class: 'pin-item', title: 'Jump to the message' },
        el('div', { class: 'meta' }, el('b', { text: p.from }), ` · ${fmtDate(p.ts)} ${fmtTime(p.ts)} · pinned by ${p.by}`), t);
      if (S.canPin) item.appendChild(el('button', { class: 'fbtn', title: 'Unpin', text: '✕', onclick: e => { e.stopPropagation(); api('pin', { id: p.id, on: false }); } }));
      item.onclick = () => { closePop(); jumpLog($('log'), p.id); };
      box.appendChild(item);
    }
    const r = $('pinBtn').getBoundingClientRect();
    showPop(box, r.right - 330, r.bottom + 4);
  }
  $('pinBtn').onclick = () => { if (openPop && openPop.classList.contains('pins-pop')) closePop(); else showPins(); };

  // ---------- Stage 4: search (room or DM/group history) ----------
  function markText(parent, text, words) {
    if (!words.length) { parent.textContent = text; return; }
    const re = new RegExp('(' + words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
    String(text).split(re).forEach((q, i) => { if (q) parent.appendChild(i % 2 ? el('mark', { text: q }) : document.createTextNode(q)); });
  }
  function openSearch(withName) {
    const id = 'search:' + (withName ? lower(withName) : 'room');
    const title = () => `Search: ${withName ? convTitle(withName) : S.room}`;
    const { el: w, existed } = makeWindow(id, { title: title(), width: 390, height: 470 });
    if (existed) { w.querySelector('input').focus(); return w; }
    w.classList.add('search-win');
    const q = el('input', { type: 'text', placeholder: 'Words to find…', maxlength: 80 });
    const from = el('input', { type: 'text', placeholder: 'From (name)', maxlength: 20 });
    const day = el('input', { type: 'date', title: 'Only this day' });
    const go = el('button', { class: 'btn small green', text: 'Search' });
    const info = el('div', { class: 'sr-info', text: withName ? 'Searches this chat’s messages, older ones too.' : 'Searches this room’s messages, older ones too.' });
    const list = el('div', { class: 'sr-list' });
    const run = async () => {
      const data = { q: q.value, from: from.value };
      if (day.value) { const d0 = new Date(day.value + 'T00:00').getTime(); data.after = d0; data.before = d0 + 86400000; }
      if (withName) data.with = withName;
      w.setTitle(title());
      const r = await api('search', data);
      if (!r.ok) return;
      list.innerHTML = '';
      const n = r.body.list.length;
      info.textContent = n ? `${n}${n >= 50 ? '+' : ''} found${n >= 50 ? ' (newest 50 shown)' : ''}. Click one to see it in the chat.` : 'Nothing found.';
      const words = lower(q.value).split(/\s+/).filter(Boolean);
      for (const m of r.body.list) {
        const t = el('div');
        markText(t, m.text, words);
        const item = el('div', { class: 'sr-item', title: 'Show this message' }, el('div', { class: 'meta' }, el('b', { text: m.from }), ` · ${fmtDate(m.ts)} ${fmtTime(m.ts)}`), t);
        item.onclick = () => showFound(withName, m);
        list.appendChild(item);
      }
    };
    go.onclick = run;
    for (const i of [q, from]) i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); run(); } };
    day.onchange = run;
    w.append(el('div', { class: 'body sr-body' }, el('div', { class: 'sr-form' }, q, go), el('div', { class: 'sr-form' }, from, day), info, list));
    setTimeout(() => q.focus(), 30);
    return w;
  }
  async function showFound(withName, m) {
    if (!withName) {
      if ($('log').querySelector(`.line[data-id="${CSS.escape(m.id)}"]`)) return jumpLog($('log'), m.id);
      return toast(`That message is older than the chat shown here. ${m.from}: ${String(m.text).slice(0, 80)}`, { ms: 6000 });
    }
    const w = openDM(withName);
    for (let i = 0; i < 25 && !w.msgs.some(x => x.id === m.id); i++) {
      if (!w.msgs.length) { await w.load(); continue; }
      if (!w.more) break;
      await w.load(w.msgs[0].id);
    }
    if (!w.msgs.some(x => x.id === m.id)) return toast(`That message is older than the chat shown here. ${m.from}: ${String(m.text).slice(0, 80)}`, { ms: 6000 });
    jumpLog(w.log, m.id);
  }
  $('searchBtn').onclick = () => openSearch(null);

  // ---------- Stage 4: link preview cards (the server fetches them; pictures come through /preview-img) ----------
  const previews = new Map(); // url -> Promise of a preview or null
  function linkCards(div, text) {
    if (S.settings && S.settings.prefs && S.settings.prefs.noPreviews) return;
    const plain = String(text || '').replace(/```[\s\S]*?```/g, ' ').replace(/\|\|[\s\S]*?\|\|/g, ' ').replace(/`[^`\n]+`/g, ' ');
    const urls = [...new Set((plain.match(/https?:\/\/[^\s<>"]+/g) || []).map(u => u.replace(/[).,!?;:'"\]]+$/, '')))].slice(0, 2);
    for (const u of urls) {
      if (!previews.has(u)) {
        previews.set(u, api('preview', { url: u }, { quiet: true }).then(r => r.ok ? r.body : null, () => null));
        if (previews.size > 300) previews.delete(previews.keys().next().value);
      }
      const card = el('a', { class: 'link-card', href: u, target: '_blank', rel: 'noopener noreferrer', style: { display: 'none' } });
      div.appendChild(card);
      previews.get(u).then(p => {
        if (!p || !card.isConnected) return;
        const log = card.closest('#log, .imlog'), stick = log && nearBottom(log);
        if (p.image) {
          const img = el('img', { src: p.image + '&s=' + encodeURIComponent(S.session), alt: '', loading: 'lazy' });
          img.onerror = () => { img.parentNode && img.parentNode.remove(); if (!p.title) card.remove(); };
          img.onload = () => { if (stick && log) log.scrollTop = log.scrollHeight; };
          card.appendChild(el('span', { class: 'lc-img' }, img));
        }
        if (p.pic) card.classList.add('pic');
        else card.appendChild(el('span', { class: 'lc-text' }, el('span', { class: 's', text: p.site || '' }), p.title ? el('span', { class: 't', text: p.title }) : null, p.desc ? el('span', { class: 'd', text: p.desc }) : null));
        if (p.yt) card.classList.add('yt');
        card.title = u;
        card.style.display = '';
        if (stick) log.scrollTop = log.scrollHeight;
      });
    }
  }

  // ---------- Stage 5: polls ----------
  function pollBox(m, withName) {
    const p = m.poll, total = p.opts.reduce((n, o) => n + o.v.length, 0), me = lower(S.me ? S.me.name : '');
    const can = withName ? convOpen(withName) : true;
    const box = el('div', { class: 'poll' }, el('div', { class: 'q', text: '📊 ' + p.q }));
    p.opts.forEach((o, i) => {
      const n = o.v.length, pc = total ? Math.round(n / total * 100) : 0, mine = o.v.some(x => lower(x) === me);
      box.appendChild(el('button', { class: 'poll-opt' + (mine ? ' mine' : ''), disabled: !can, title: n ? o.v.join(', ') : 'No votes yet', onclick: () => msgAct(m, withName, 'vote', { opt: i }) },
        el('i', { style: { width: pc + '%' } }), el('span', { text: (mine ? '✔ ' : '') + o.t }), el('span', { class: 'pc', text: `${n} · ${pc}%` })));
    });
    box.appendChild(el('div', { class: 'tot', text: `${total} vote${total === 1 ? '' : 's'} · click to vote, click again to take it back` }));
    return box;
  }

  // ---------- Stage 5: group DMs (3-10 friends; they open in a DM window, id 'g:…') ----------
  const isGroupN = n => /^g:/.test(String(n || ''));
  const groupOf = id => (S.friends.groups || []).find(g => g.id === id);
  const convOpen = n => isGroupN(n) ? !!groupOf(n) : isFriendN(n);
  const groupTitle = g => g.name || g.members.filter(x => !S.me || lower(x) !== lower(S.me.name)).join(', ') || 'Group';
  const convTitle = n => isGroupN(n) ? (groupOf(n) ? groupTitle(groupOf(n)) : 'Group') : n;
  function newGroup(preset) {
    const fr = S.friends.friends.filter(n => !blocked(n)).sort((a, b) => a.localeCompare(b));
    if (fr.length < 2) return toast('You need at least 2 friends to start a group chat.');
    const { el: w, existed } = makeWindow('newgroup', { title: 'New Group Chat', width: 320, height: 430 });
    if (existed) return;
    const name = el('input', { type: 'text', maxlength: 40, placeholder: 'Group name (optional)', style: { width: '100%' } });
    const picks = el('div', { class: 'gpick' });
    for (const n of fr) {
      const cb = el('input', { type: 'checkbox', value: n });
      cb.checked = !!preset && lower(preset) === lower(n);
      picks.appendChild(el('label', {}, cb, n));
    }
    const make = el('button', { class: 'btn small green', text: 'Start Group', onclick: async () => {
      const names = [...picks.querySelectorAll('input:checked')].map(i => i.value);
      if (names.length < 2) return toast('Pick at least 2 friends.', { err: true });
      if (names.length > 9) return toast('A group can have up to 10 people (you + 9).', { err: true });
      const r = await api('group', { act: 'create', names, name: name.value });
      if (!r.ok) return;
      w.close();
      writeDM(r.body.id);
    } });
    w.append(el('div', { class: 'body' }, name, el('div', { class: 'note', style: { fontSize: '12px', marginTop: '8px' }, text: 'Pick 2 to 9 friends. Everyone in the group can add their own friends later.' }), picks),
      el('div', { class: 'foot' }, el('button', { class: 'btn small silver', text: 'Cancel', onclick: () => w.close() }), make));
    setTimeout(() => name.focus(), 30);
  }
  function groupAddMenu(g, e) {
    const out = S.friends.friends.filter(n => !blocked(n) && !g.members.some(x => lower(x) === lower(n)));
    if (g.members.length >= 10) return toast('This group is full (10 people).');
    if (!out.length) return toast('All your friends are already in this group.');
    menu(out.sort((a, b) => a.localeCompare(b)).map(n => ({ icon: '＋', label: `Add ${n}`, click: () => api('group', { act: 'add', id: g.id, name: n }) })), e.clientX, e.clientY);
  }
  async function groupRename(g) {
    const n = await ask({ title: 'Rename Group', label: 'Group name (leave it empty to show the members’ names):', value: g.name || '' });
    if (n !== null) api('group', { act: 'rename', id: g.id, name: n.trim() });
  }
  function groupLeave(g, e) {
    menu([{ icon: '🚪', label: `Leave "${groupTitle(g)}"`, click: () => api('group', { act: 'leave', id: g.id }).then(r => r.ok && toast('You left the group. Its history stays in the window until you close it.')) }], e.clientX, e.clientY);
  }
  $('newGroupBtn').onclick = () => newGroup();

  // ---------- lists ----------
  function renderRooms(list) {
    S.roomList = list;
    const ul = $('rooms'); ul.innerHTML = '';
    list.sort((a, b) => (b.name === 'Lobby') - (a.name === 'Lobby') || a.name.localeCompare(b.name, undefined, { numeric: true }));
    for (const r of list) {
      const li = el('li', { class: r.name === S.room ? 'on' : '', 'data-room': r.name, title: r.topic || '' },
        window.AeroScene ? el('img', { class: 'room-av', src: AeroScene.roomPhoto(r.name), alt: '' }) : null,
        el('span', { class: 'who-text' }, el('span', { class: 'nm', text: (r.private ? '🔒 ' : '') + r.name }), r.topic ? el('span', { class: 'sub', text: r.topic }) : null),
        el('span', { class: 'count', text: r.count >= r.cap ? 'FULL' : `${r.count}` }));
      const mode = roomNotify(r.name);
      if (mode !== 'all') li.querySelector('.nm').appendChild(el('span', { class: 'notify-ic', title: mode === 'none' ? 'Notifications off' : 'Only @mentions', text: mode === 'none' ? '🔕' : '@' }));
      if (r.pending) li.appendChild(el('span', { class: 'count req-n', title: `${r.pending} request${r.pending > 1 ? 's' : ''} waiting for you`, text: '⏳' + r.pending }));
      if (r.voice) li.appendChild(el('span', { class: 'count voice-n', title: `${r.voice} in voice chat`, text: '🎧' + r.voice }));
      if (r.unread && mode !== 'none' && r.name !== S.room) { li.classList.add('unread'); li.appendChild(el('span', { class: 'count unread-n', title: `${r.unread >= 99 ? '99 or more' : r.unread} new message${r.unread > 1 ? 's' : ''}`, text: r.unread >= 99 ? '99+' : r.unread })); }
      if (r.mentions && mode !== 'none' && r.name !== S.room) li.appendChild(el('span', { class: 'count mention-n', title: `${r.mentions} mention${r.mentions > 1 ? 's' : ''} of you`, text: '@' + r.mentions }));
      li.onclick = () => joinRoom(r.name);
      li.oncontextmenu = e => { e.preventDefault(); roomMenu(r, e.clientX, e.clientY); };
      ul.appendChild(li);
    }
    if (window.AeroSimple) AeroSimple.draw();
    if (window.AeroDC && AeroDC.on) AeroDC.rooms(); // Stage 33: the new layout groups the rooms into categories
  }
  // ---------- Stage 7 roles: admin + mods get a coloured name and a small tag ----------
  const ROLE_COLOR = { admin: '#b8321f', mod: '#1f8a4c' };
  const roleOfName = n => S.roles[lower(n || '')];
  function roleChip(n) {
    const r = roleOfName(n);
    return r ? el('span', { class: 'role-chip rc-' + r, title: r === 'admin' ? 'Admin' : 'Mod: can pin, delete messages and remove people from rooms', text: r === 'admin' ? 'ADMIN' : 'MOD' }) : null;
  }
  function personRow(p, { name, offline = false, extra = null } = {}) {
    name = p ? p.name : name;
    const st = stateOf(p);
    const sub = subLine(p);
    const li = el('li', { class: st === 'idle' ? 'idle' : '', 'data-name': lower(name) },
      el('span', { class: 'st ' + st }),
      iconEl(p ? p.icon : (S.iconCache[lower(name)] || null), name, 26),
      el('span', { class: 'who-text' },
        el('span', { class: 'nm' }, name + (S.me && lower(name) === lower(S.me.name) ? ' (you)' : ''), roleChip(name)),
        sub.text ? el('span', { class: 'sub ' + sub.cls, text: sub.text }) : null),
      extra);
    if (offline) li.style.opacity = '.6';
    if (p && p.warn) li.title = `Warning level ${p.warn}%`;
    if (!S.me || lower(name) !== lower(S.me.name)) {
      li.onclick = () => talkTo(name);
      li.oncontextmenu = e => { e.preventDefault(); personMenu(name, e.clientX, e.clientY); };
    } else {
      li.onclick = () => openPrefs('profile');
    }
    return li;
  }
  S.iconCache = {};
  function renderPeople(list) {
    S.peopleList = list;
    const ul = $('people'); ul.innerHTML = '';
    list.sort((a, b) => a.name.localeCompare(b.name));
    for (const p of list) ul.appendChild(personRow(p, { extra: blocked(p.name) ? el('span', { class: 'count', text: 'blocked' }) : null }));
    $('hereCount').textContent = list.length;
    drawChatPets(S.freshRoom); S.freshRoom = false;
    if (window.AeroDC && AeroDC.on) AeroDC.people(); // Stage 33: the member list grouped by role
  }

  function onBuddies(list) {
    const prev = S.online;
    const next = new Map(list.map(p => [lower(p.name), p]));
    for (const p of list) S.iconCache[lower(p.name)] = p.icon;
    S.online = next;
    const arrivals = new Set(), departures = new Set();
    if (!S.firstBuddies) {
      for (const [k, p] of next) {
        if (S.me && k === lower(S.me.name)) continue;
        const was = prev.get(k);
        if (!was) {
          arrivals.add(k);
          if (inGroups(p.name)) sfx('buddyIn');
        }
        checkPounces(p, was);
      }
      for (const [k, p] of prev) {
        if (!next.has(k) && !(S.me && k === lower(S.me.name))) {
          departures.add(k);
          if (inGroups(p.name)) sfx('buddyOut');
        }
      }
    }
    S.firstBuddies = false;
    renderBuddies(arrivals, departures);
    for (const w of dmWins.values()) w.refreshHead();
  }
  function renderBuddies(arrivals = new Set(), departures = new Set()) {
    if (window.AeroSimple) AeroSimple.draw();
    if (window.AeroDC && AeroDC.on) queueMicrotask(() => AeroDC.friends()); // Stage 33: the Direct Messages list follows the Buddy List
    const ul = $('buddies'); ul.innerHTML = '';
    const me = S.me ? lower(S.me.name) : '';
    const grouped = new Set();
    const offline = [];
    const sortP = (a, b) => (stateOf(a) === 'available' ? 0 : 1) - (stateOf(b) === 'available' ? 0 : 1) || a.name.localeCompare(b.name);
    const header = (label, n, open, toggle, onMenu) => {
      const h = el('li', { class: 'group-h' + (open ? '' : ' closed') }, el('span', { class: 'arrow', text: '▼' }), label, el('span', { class: 'n', text: n }));
      h.onclick = toggle;
      if (onMenu) h.oncontextmenu = e => { e.preventDefault(); onMenu(e); };
      ul.appendChild(h);
    };
    const add = (li, k) => { if (arrivals.has(k)) li.classList.add('arrive'); ul.appendChild(li); };

    const F = S.friends;
    const fr = F.friends.filter(n => !blocked(n));
    fr.forEach(n => grouped.add(lower(n)));
    const fOn = fr.filter(n => S.online.has(lower(n)));
    header('Friends', ` (${fOn.length}/${fr.length})`, S.settings.friendsOpen !== false,
      () => { S.settings.friendsOpen = S.settings.friendsOpen === false; saveSettings(); renderBuddies(); },
      e => menu([{ icon: '＋', label: 'Add a friend…', click: addFriendAsk }, { icon: '👥', label: 'New group chat…', click: () => newGroup() }], e.clientX, e.clientY));
    if (S.settings.friendsOpen !== false) {
      F.incoming.filter(n => !blocked(n)).forEach(n => ul.appendChild(el('li', { class: 'freq' }, el('span', { class: 'grow', text: `🤝 ${n} wants to be friends` }),
        el('button', { class: 'btn tiny green', text: 'Accept', onclick: e => { e.stopPropagation(); friendAct('accept', n); } }),
        el('button', { class: 'btn tiny silver', text: 'No', onclick: e => { e.stopPropagation(); friendAct('decline', n); } }))));
      fr.sort((a, b) => (S.online.has(lower(a)) ? 0 : 1) - (S.online.has(lower(b)) ? 0 : 1) || a.localeCompare(b)).forEach(n => {
        const p = S.online.get(lower(n)), un = F.unread[n];
        const li = personRow(p || null, { name: n, offline: !p, extra: un ? el('span', { class: 'count dm-unread', text: String(un) }) : null });
        li.classList.add('friend');
        li.title = 'Click to open your DMs';
        li.onclick = () => writeDM(n);
        if (mainDM() && dmWins.has(lower(n))) li.classList.add('on');
        add(li, lower(n));
      });
      (F.groups || []).forEach(g => {
        const li = el('li', { class: 'friend grp', 'data-group': g.id, title: 'Group chat: ' + g.members.join(', ') },
          el('span', { class: 'grp-ic', text: '👥' }),
          el('span', { class: 'who-text' }, el('span', { class: 'nm', text: groupTitle(g) }), el('span', { class: 'sub', text: `Group · ${g.members.length} people` })),
          g.unread ? el('span', { class: 'count dm-unread', text: String(g.unread) }) : null);
        li.onclick = () => writeDM(g.id);
        if (mainDM() && dmWins.has(lower(g.id))) li.classList.add('on');
        li.oncontextmenu = e => { e.preventDefault(); menu([{ icon: '✉️', label: 'Open group chat', click: () => writeDM(g.id) }, { icon: '✎', label: 'Rename…', click: () => groupRename(g) }, '-', { icon: '🚪', label: 'Leave group', click: () => api('group', { act: 'leave', id: g.id }) }], e.clientX, e.clientY); };
        ul.appendChild(li);
      });
      if (!fr.length && !F.incoming.length) ul.appendChild(el('li', { class: 'empty', text: 'No friends yet. Right-click someone > Send friend request.' }));
    }
    for (const g of S.settings.groups) {
      const members = g.members.filter(n => !blocked(n) && !isFriendN(n));
      const on = members.map(n => S.online.get(lower(n))).filter(Boolean).sort(sortP);
      members.forEach(n => grouped.add(lower(n)));
      members.filter(n => !S.online.has(lower(n))).forEach(n => offline.push({ name: n, departed: departures.has(lower(n)) }));
      header(g.name, ` (${on.length}/${members.length})`, g.open, () => { g.open = !g.open; saveSettings(); renderBuddies(); }, e => groupMenu(g, e.clientX, e.clientY));
      if (g.open) on.forEach(p => add(personRow(p), lower(p.name)));
    }
    const others = [...S.online.values()].filter(p => !grouped.has(lower(p.name)) && lower(p.name) !== me && !blocked(p.name)).sort(sortP);
    header('Everyone Online', ` (${others.length})`, S.settings.everyoneOpen, () => { S.settings.everyoneOpen = !S.settings.everyoneOpen; saveSettings(); renderBuddies(); });
    if (S.settings.everyoneOpen) {
      others.forEach(p => add(personRow(p), lower(p.name)));
      if (!others.length) ul.appendChild(el('li', { class: 'empty', text: 'Nobody else yet — invite a friend!' }));
    }
    header('Offline', ` (${offline.length})`, S.settings.offlineOpen, () => { S.settings.offlineOpen = !S.settings.offlineOpen; saveSettings(); renderBuddies(); });
    if (S.settings.offlineOpen) offline.sort((a, b) => a.name.localeCompare(b.name)).forEach(o => {
      const li = personRow(null, { name: o.name, offline: true });
      if (o.departed) li.classList.add('depart');
      ul.appendChild(li);
    });
  }
  setInterval(() => { if (S.me) { renderBuddies(); for (const w of dmWins.values()) w.refreshHead(); } }, 60000); // refresh idle times

  function groupMenu(g, x, y) {
    menu([
      { icon: '✎', label: 'Rename group…', click: async () => { const n = await ask({ title: 'Rename Group', label: 'New name:', value: g.name }); if (n && n.trim()) { g.name = n.trim().slice(0, 24); saveSettings(); renderBuddies(); } } },
      { icon: '＋', label: 'New group…', click: async () => { const n = await ask({ title: 'New Group', label: 'Group name:' }); if (n && n.trim()) { S.settings.groups.push({ name: n.trim().slice(0, 24), members: [], open: true }); saveSettings(); renderBuddies(); } } },
      { icon: '🗑', label: 'Delete group', disabled: S.settings.groups.length <= 1, click: () => {
        const i = S.settings.groups.indexOf(g);
        const dest = S.settings.groups[i === 0 ? 1 : 0];
        dest.members.push(...g.members.filter(n => !dest.members.map(lower).includes(lower(n))));
        S.settings.groups.splice(i, 1); saveSettings(); renderBuddies();
        toast(`Moved its buddies to ${dest.name}.`);
      } },
    ], x, y);
  }
  function addBuddy(name, group) {
    for (const g of S.settings.groups) g.members = g.members.filter(n => lower(n) !== lower(name));
    group.members.push(name);
    saveSettings(); renderBuddies();
  }
  function removeBuddy(name) {
    for (const g of S.settings.groups) g.members = g.members.filter(n => lower(n) !== lower(name));
    saveSettings(); renderBuddies();
  }
  function personMenu(name, x, y) {
    const inG = S.settings.groups.find(g => g.members.map(lower).includes(lower(name)));
    const items = [
      ...(isFriendN(name) ? [{ icon: '✉️', label: 'Open DMs', click: () => writeDM(name) }, ...(voice ? [{ icon: '📞', label: 'Voice call', click: () => voice.start(name) }, { icon: '🎥', label: 'Video call', click: () => voice.start(name, true) }] : []), { icon: '👥', label: 'Start a group chat with…', click: () => newGroup(name) }] : []),
      { icon: 'ℹ️', label: 'Get Info', click: () => openInfo(name) },
      { icon: '✉', label: `Invite to ${S.room}`, disabled: !S.online.has(lower(name)), click: () => api('invite', { to: [name] }).then(r => r.ok && toast(`Invited ${name} to ${S.room}.`)) },
      '-',
    ];
    for (const g of S.settings.groups) if (g !== inG) items.push({ icon: '＋', label: `${inG ? 'Move' : 'Add'} to ${g.name}`, click: () => addBuddy(name, g) });
    if (inG) items.push({ icon: '－', label: `Remove from ${inG.name}`, click: () => removeBuddy(name) });
    items.push('-',
      { icon: '🐾', label: 'Buddy Pounce…', click: () => openPrefs('pounce', name) },
      { icon: blocked(name) ? '✅' : '🚫', label: blocked(name) ? 'Unblock' : 'Block', click: () => toggleBlock(name) });
    const here = (S.peopleList || []).some(p => lower(p.name) === lower(name));
    if (S.me && (S.me.admin || S.me.role) && here && roleOfName(name) !== 'admin' && (S.me.admin || !roleOfName(name)))
      items.push('-', { icon: '🚪', label: `Remove from ${S.room}`, click: () => api('roomkick', { name }).then(r => r.ok && r.body && toast(r.body.done)) });
    if (S.me && S.me.admin) items.push('-',
      roleOfName(name) === 'mod' ? { icon: '⭐', label: 'Remove Mod', click: () => adminAct('unmod', { name }) } : { icon: '⭐', label: 'Make Mod', click: () => adminAct('mod', { name }) },
      { icon: '👢', label: 'Kick (admin)', click: () => adminAct('kick', { name }) },
      { icon: '⛔', label: 'Ban… (admin)', click: () => banAsk(name) });
    const inc = S.friends.incoming.some(n => lower(n) === lower(name)), out = S.friends.outgoing.some(n => lower(n) === lower(name));
    items.push('-', isFriendN(name) ? { icon: '💔', label: 'Remove friend', click: () => friendAct('remove', name) }
      : inc ? { icon: '🤝', label: 'Accept friend request', click: () => friendAct('accept', name) }
      : out ? { icon: '↩', label: 'Cancel friend request', click: () => friendAct('cancel', name) }
      : { icon: '🤝', label: 'Send friend request', click: () => friendAct('request', name) });
    menu(items, x, y);
  }
  function toggleBlock(name) {
    if (blocked(name)) S.settings.blocked = S.settings.blocked.filter(n => lower(n) !== lower(name));
    else S.settings.blocked.push(name);
    saveSettings(); renderBuddies();
    toast(blocked(name) ? `${name} is blocked. They can’t DM or invite you, and you won’t see what they say in rooms.` : `${name} is unblocked.`);
    if (S.peopleList) renderPeople(S.peopleList);
    const w = dmWins.get(lower(name)); if (w) w.refreshHead();
  }

  // ---------- typing ----------
  const typers = new Map();
  function showTyping(name) {
    clearTimeout(typers.get(name));
    petMove(name, 'hop', 2400);
    typers.set(name, setTimeout(() => { typers.delete(name); drawTyping(); }, 3500));
    drawTyping();
  }
  function drawTyping() {
    const n = [...typers.keys()];
    $('typing').textContent = n.length ? `✎ ${n.join(', ')} ${n.length > 1 ? 'are' : 'is'} typing…` : '';
  }

  let unread = 0;
  function bumpTitle() { unread++; document.title = `(${unread}) AeroChat`; if (window.aero) window.aero.unread(unread); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { unread = 0; document.title = 'AeroChat'; if (window.aero) window.aero.unread(0); } });

  // ---------- formatting bar ----------
  // in a room: pictures, videos and any other file; in a DM sendDmFile does the same
  function roomFiles(files) {
    if (!S.room) return;
    const reply = S.reply && S.reply.id; if (reply) endReply(S, $('replyBar'));
    for (const f of files) isPic(f) ? sendPic(f, { room: S.room }, $('roomUps'), reply) : daily.sendFile(f, { room: S.room }, $('roomUps'), { reply });
  }
  function drawFmt() {
    const st = S.settings.style;
    const bar = $('fmtBar'); bar.innerHTML = '';
    const fontSel = el('select', { class: 'deco', title: 'Font' }, FONTS.map(f => el('option', { value: f, text: f, style: { fontFamily: f } })));
    fontSel.value = st.font;
    fontSel.onchange = () => { st.font = fontSel.value; styleChanged(); };
    const sizeSel = el('select', { class: 'deco', title: 'Size' }, Object.entries({ s: 'Small', m: 'Normal', l: 'Large', xl: 'Huge' }).map(([v, t]) => el('option', { value: v, text: t })));
    sizeSel.value = st.size;
    sizeSel.onchange = () => { st.size = sizeSel.value; styleChanged(); };
    const tog = (k, label, css) => {
      const b = el('button', { class: 'fbtn deco' + (st[k] ? ' on' : ''), title: { b: 'Bold', i: 'Italic', u: 'Underline' }[k] }, el('span', { text: label, style: css }));
      b.onclick = () => { st[k] = !st[k]; b.classList.toggle('on', st[k]); styleChanged(); };
      return b;
    };
    const colorBtn = el('button', { class: 'fbtn deco', title: 'Text color', 'data-pop': '' }, el('span', { class: 'sw', style: { background: st.color } }));
    colorBtn.onclick = () => colorPicker(colorBtn, TEXT_COLORS, st.color, c => { st.color = c; drawFmt(); styleChanged(); });
    const bgBtn = el('button', { class: 'fbtn deco', title: 'Highlight', 'data-pop': '' }, el('span', { text: '🖍' }), el('span', { class: 'sw' + (st.bg ? '' : ' none'), style: st.bg ? { background: st.bg, marginLeft: '3px' } : { marginLeft: '3px' } }));
    bgBtn.onclick = () => colorPicker(bgBtn, BG_COLORS, st.bg, c => { st.bg = c; drawFmt(); styleChanged(); });
    const emojiBtn = el('button', { class: 'fbtn', title: 'Emoji', 'data-pop': '' , text: '😊' });
    emojiBtn.onclick = () => emojiPicker(emojiBtn, t => insertAt($('msgIn'), t));
    const rollBtn = el('button', { class: 'fbtn deco', title: 'Roll dice (//roll)', text: '🎲', onclick: () => api('say', { text: '//roll' }) });
    const picIn = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp', multiple: true, style: { display: 'none' } });
    picIn.onchange = () => { roomPics([...picIn.files]); picIn.value = ''; };
    const fileIn = el('input', { type: 'file', multiple: true, style: { display: 'none' } });
    fileIn.onchange = () => { roomFiles([...fileIn.files]); fileIn.value = ''; };
    const fileBtn = el('button', { class: 'fbtn', title: 'File: a video or any other file (up to 500 MB)', text: '📎', onclick: () => fileIn.click() });
    const micBtn = el('button', { class: 'fbtn rec-btn', title: 'Voice: record a voice message', text: '🎤', onclick: () => { const reply = S.reply && S.reply.id; if (reply) endReply(S, $('replyBar')); daily.record({ room: S.room }, $('roomUps'), reply); } });
    const gifBtn = S.gifs ? el('button', { class: 'fbtn', title: 'GIF', text: 'GIF', 'data-pop': '' }) : ''; if (gifBtn) gifBtn.onclick = () => daily.gifPicker(gifBtn, { room: S.room }, $('roomUps'));
    const picBtn = el('button', { class: 'fbtn', title: 'Send a picture (or paste one, or drop it on the chat)', text: '🖼', onclick: () => picIn.click() });
    bar.append(fontSel, sizeSel, el('span', { class: 'sep' }), tog('b', 'B', { fontWeight: 700 }), tog('i', 'I', { fontStyle: 'italic', fontFamily: 'Georgia' }), tog('u', 'U', { textDecoration: 'underline' }),
      el('span', { class: 'sep' }), colorBtn, bgBtn, el('span', { class: 'sep' }), emojiBtn, ...(gifBtn ? [gifBtn] : []), picBtn, fileBtn, micBtn, rollBtn, picIn, fileIn);
    for (const n of bar.querySelectorAll('.sep')) n.classList.add('deco');
    previewStyle();
  }
  function previewStyle() {
    const st = S.settings.style, t = $('msgIn');
    t.style.fontWeight = st.b ? '700' : '';
    t.style.fontStyle = st.i ? 'italic' : '';
    t.style.textDecoration = st.u ? 'underline' : '';
    t.style.fontFamily = `"${st.font}", "Segoe UI", sans-serif`;
    t.style.color = st.color;
    t.style.fontSize = SIZES[st.size];
    t.style.background = st.bg ? `linear-gradient(${st.bg}, ${st.bg})` : '';
  }
  function styleChanged() { previewStyle(); saveSettings(); }

  // ---------- sending & commands ----------
  let lastTyping = 0;
  async function sendMsg() {
    const t = $('msgIn').value.trim();
    if (!t) return;
    $('msgIn').value = '';
    if (t.startsWith('/') && !t.startsWith('//roll') && !/^\/me\s/i.test(t)) return command(t);
    if (S.status === 'away' && S.settings.prefs.autoBack) setStatus('available');
    const reply = S.reply && S.reply.id;
    endReply(S, $('replyBar'));
    daily.say(t, reply);
  }
  async function command(t) {
    const [cmd, ...rest] = t.slice(1).split(' ');
    const arg = rest.join(' ').trim();
    switch (cmd.toLowerCase()) {
      case 'join': case 'go': if (arg) joinRoom(arg); break;
      case 'topic': api('topic', { text: arg }); break;
      case 'away': setStatus('away', arg || S.settings.lastAway || S.settings.awayPresets[0]); break;
      case 'back': setStatus('available'); break;
      case 'busy': setStatus('busy'); break;
      case 'clear': $('log').innerHTML = ''; break;
      case 'dm': case 'msg': {
        const [to, ...m] = rest;
        if (!to) break;
        if (!isFriendN(to)) { toast(`You can only DM friends. Add ${to} as a friend first.`, { err: true }); break; }
        openDM(to);
        if (m.length) api('dm', { to, text: m.join(' '), style: S.settings.style });
        break;
      }
      case 'invite': if (arg) api('invite', { to: arg.split(/[ ,]+/) }).then(r => r.ok && toast(`Invites sent: ${r.body.sent}`)); else openInvite(); break;
      case 'info': if (arg) openInfo(arg); break;
      case 'roll': api('say', { text: '//roll ' + arg }); break;
      case 'race': case 'cheer': api('say', { text: t }); break;
      case 'poll': api('poll', { text: arg }); break;
      case 'search': openSearch(null); break;
      default:
        [
          'Commands:',
          '/me waves — action message · //roll -dice 2 -sides 6 — roll dice',
          '/join Room Name — go to (or make) a room · /topic text — set this room’s topic',
          '/away message · /back · /busy — change your status',
          '/msg Name message — send a friend a DM · /invite Name — invite to this room',
          '/info Name — member profile · /clear — clear this window',
          '/race — start or join a pet race · /cheer Name — cheer for a pet in the race',
          '/poll Question | option | option — a poll (2 to 6 options) · /search — search this room',
          '```code``` keeps spacing (Shift+Enter for new lines) · `inline code` · ||spoiler||',
        ].forEach(localNote);
    }
  }
  $('sendBtn').onclick = sendMsg;
  $('msgIn').onkeydown = e => {
    if (atKey(e)) return;
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMsg(); return; }
    if (e.key === 'Escape' && S.reply) { endReply(S, $('replyBar')); return; }
    if (Date.now() - lastTyping > 2500 && !e.key.startsWith('Arrow')) { lastTyping = Date.now(); petMove(S.me.name, 'hop', 2400); api('typing', {}, { quiet: true }); }
  };
  const onPhone = () => document.documentElement.classList.contains('phone');
  function joinRoom(name) { if (name === 'Requests' && S.room !== 'Requests') return openReqs(); showRoomChat(); if (window.AeroSimple && AeroSimple.joining(name)) return; api('room', { room: name }).then(r => { if (!r.ok && window.AeroSimple) AeroSimple.joining(''); }); } // stage 35: Requests opens as a window, your room stays
  // ---------- Stage 2: @ name list while typing ----------
  let atPop = null, atSel = 0, atItems = [], atStart = -1;
  function atClose() { if (atPop) atPop.remove(); atPop = null; atItems = []; atStart = -1; }
  function atCandidates(q) {
    const seen = new Set(), out = [];
    const add = (name, sub) => { const k = lower(name); if (seen.has(k) || (S.me && k === lower(S.me.name))) return; seen.add(k); out.push({ name, sub }); };
    const room = (S.roomList || []).find(r => r.name === S.room);
    if (S.me && (S.me.admin || (room && room.mine))) add('room', 'everyone here');
    for (const p of S.peopleList || []) add(p.name, 'in room');
    for (const f of (S.friends && S.friends.friends) || []) add(typeof f === 'string' ? f : f.name, 'friend');
    for (const n of S.online.keys ? S.online.keys() : []) add(S.online.get(n).name || n, 'online');
    const ql = lower(q);
    return out.filter(o => lower(o.name).startsWith(ql)).concat(out.filter(o => !lower(o.name).startsWith(ql) && lower(o.name).includes(ql))).slice(0, 8);
  }
  function atUpdate() {
    const t = $('msgIn'), v = t.value, c = t.selectionStart;
    const m = /(^|[^A-Za-z0-9_])@([A-Za-z0-9 .\-_]{0,20})$/.exec(v.slice(0, c));
    if (!m || /\s\s/.test(m[2]) || (m[2].includes(' ') && !atCandidates(m[2]).length)) return atClose();
    atStart = c - m[2].length - 1;
    atItems = atCandidates(m[2]);
    if (!atItems.length) return atClose();
    atSel = Math.min(atSel, atItems.length - 1);
    if (!atPop) { atPop = el('div', { class: 'menu at-pop' }); document.body.appendChild(atPop); }
    atPop.innerHTML = '';
    atItems.forEach((o, i) => atPop.appendChild(el('button', { class: i === atSel ? 'sel' : '', onmousedown: e => { e.preventDefault(); atPick(i); } },
      el('span', { class: 'mi', text: '@' }), o.name, el('span', { class: 'sub', text: o.sub }))));
    const r = t.getBoundingClientRect();
    atPop.style.left = r.left + 'px';
    atPop.style.top = Math.max(4, r.top - atPop.offsetHeight - 4) + 'px';
  }
  function atPick(i) {
    const t = $('msgIn'), o = atItems[i];
    if (!o || atStart < 0) return atClose();
    const c = t.selectionStart;
    t.value = t.value.slice(0, atStart) + '@' + o.name + ' ' + t.value.slice(c);
    t.selectionStart = t.selectionEnd = atStart + o.name.length + 2;
    atClose(); t.focus();
  }
  function atKey(e) {
    if (!atPop) return false;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); atSel = (atSel + (e.key === 'ArrowDown' ? 1 : atItems.length - 1)) % atItems.length; atUpdate(); return true; }
    if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); atPick(atSel); return true; }
    if (e.key === 'Escape') { e.preventDefault(); atClose(); return true; }
    return false;
  }
  $('msgIn').addEventListener('input', () => { atSel = 0; atUpdate(); });
  $('msgIn').addEventListener('blur', () => setTimeout(atClose, 150));
  $('msgIn').addEventListener('paste', e => { const f = pastedPics(e); if (f.length) { e.preventDefault(); roomPics(f); } });
  { const lw = $('log').closest('.win') || $('log');
    lw.addEventListener('dragover', e => { if (!e.defaultPrevented && e.dataTransfer.types.includes('Files')) { e.preventDefault(); lw.classList.add('pic-drop'); } });
    lw.addEventListener('dragleave', e => { if (!lw.contains(e.relatedTarget)) lw.classList.remove('pic-drop'); });
    lw.addEventListener('drop', e => {
      if (e.defaultPrevented || !e.dataTransfer.files.length) return;
      e.preventDefault(); lw.classList.remove('pic-drop');
      const f = [...e.dataTransfer.files];
      roomFiles(f);
    }); }
  $('lockBtn').onclick = () => { S.lockNew = !S.lockNew; $('lockBtn').classList.toggle('on', S.lockNew); };
  $('newRoom').onsubmit = e => {
    e.preventDefault();
    const r = $('newRoomIn').value.trim();
    if (!r) return;
    api('room', { room: r, private: S.lockNew }).then(res => {
      if (res.ok && S.lockNew) toast(`Private room made. Only people you invite can see it or come in.`);
    });
    $('newRoomIn').value = '';
  };
  $('topicBtn').onclick = async () => {
    const t = await ask({ title: 'Room Topic', label: `Topic for ${S.room}:`, value: ($('roomTopic').textContent || '').replace(/^— /, ''), placeholder: 'What are we talking about?' });
    if (t !== null) api('topic', { text: t });
  };
  $('inviteBtn').onclick = () => openInvite();
  function setMuteIcon() { const m = !!(S.settings && S.settings.prefs.muted); $('muteBtn').textContent = m ? '🔇' : '🔊'; if (window.AeroExtrasPC) AeroExtrasPC.muted = m; }
  $('muteBtn').onclick = () => { S.settings.prefs.muted = !S.settings.prefs.muted; setMuteIcon(); saveSettings(); };

  // ---------- me panel & status ----------
  function drawMe() {
    const holder = $('meIcon'); holder.innerHTML = '';
    holder.appendChild(iconEl(S.me.icon, S.me.name, 36));
    $('meName').textContent = S.me.name;
    $('meWarn').textContent = S.me.warn ? `Warning level: ${S.me.warn}%` : (S.status === 'away' ? '🌙 ' + (S.away || 'Away') : S.status === 'invisible' ? 'You’re invisible' : S.idle ? 'Idle' : 'Online');
    $('meSt').className = 'st ' + (S.status === 'available' && S.idle ? 'idle' : S.status);
  }
  $('meIcon').onclick = () => openPrefs('profile');
  async function setStatus(status, away) {
    if (status === 'away') {
      if (away === undefined) {
        away = await chooseAway();
        if (away === null) { $('statusSel').value = S.status; return; }
      }
      S.away = away || 'Away';
      S.settings.lastAway = S.away; saveSettings();
    }
    S.status = status;
    $('statusSel').value = status;
    await api('status', { status, away: status === 'away' ? S.away : '' });
    if (status !== 'away') S.away = '';
    drawMe();
  }
  $('statusSel').onchange = () => setStatus($('statusSel').value);
  $('moodIn').onkeydown = e => { if (e.key === 'Enter') $('moodIn').blur(); };
  $('moodIn').onchange = () => { S.mood = $('moodIn').value.trim(); api('status', { mood: S.mood }); };
  $('signOffBtn').onclick = async () => {
    if (voice) voice.end();
    if (S.es) { S.es.close(); S.es = null; }
    await api('signoff', { forget: true, rememberToken: localStorage.aeroRemember }, { quiet: true });
    delete localStorage.aeroRemember;
    S.me = null;
    showSignOn('You have signed off. See you soon! 👋');
  };

  function chooseAway() {
    return new Promise(resolve => {
      const { el: w } = makeWindow('away', { title: 'Away Message', width: 380, height: 420, x: innerWidth / 2 - 190, y: innerHeight / 2 - 210, onClose: () => resolve(null) });
      let chosen = S.settings.lastAway || S.settings.awayPresets[0] || '';
      const ta = el('textarea', { rows: 3, maxlength: 300, style: { width: '100%', resize: 'none' } });
      ta.value = chosen;
      const list = el('div', { class: 'card-list' });
      const draw = () => {
        list.innerHTML = '';
        S.settings.awayPresets.forEach((p, i) => {
          const c = el('div', { class: 'card pick' + (p === ta.value ? ' sel' : '') }, el('span', { class: 'grow', text: p }),
            el('button', { class: 'btn tiny silver', text: '✕', title: 'Delete', onclick: e => { e.stopPropagation(); S.settings.awayPresets.splice(i, 1); saveSettings(); draw(); } }));
          c.onclick = () => { ta.value = p; draw(); };
          list.appendChild(c);
        });
      };
      draw();
      const saveP = el('button', { class: 'btn small silver', text: 'Save as preset', onclick: () => {
        const v = ta.value.trim(); if (v && !S.settings.awayPresets.includes(v)) { S.settings.awayPresets.push(v); saveSettings(); draw(); }
      } });
      const done = v => { resolve(v); w.close(); };
      w.append(
        el('div', { class: 'body' },
          el('div', { class: 'pane-title', style: { padding: '0 0 6px' }, text: 'Saved away messages' }), list,
          el('div', { class: 'pane-title', style: { padding: '4px 0 6px' }, text: 'Message' }), ta,
          el('p', { class: 'hint', style: { fontSize: '12px', color: '#3d6584' }, text: 'Tip: %n becomes the name of whoever reads it, %t the time, %d the date.' })),
        el('div', { class: 'foot' }, saveP, el('button', { class: 'btn silver small', text: 'Cancel', onclick: () => done(null) }), el('button', { class: 'btn green small', text: 'I’m Away', onclick: () => done(ta.value.trim()) })));
    });
  }

  // ---------- idle ----------
  let lastActive = Date.now();
  for (const ev of ['pointermove', 'keydown', 'pointerdown', 'wheel']) addEventListener(ev, () => { lastActive = Date.now(); if (S.idle) checkIdle(); }, { passive: true });
  async function checkIdle() {
    if (!S.me) return;
    let secs = (Date.now() - lastActive) / 1000;
    if (window.aero && window.aero.idleSeconds) { try { secs = Math.min(secs, await window.aero.idleSeconds()); } catch { /* ignore */ } }
    const limit = (S.settings.prefs.idleMinutes || 10) * 60;
    if (!S.idle && secs >= limit) { S.idle = true; api('idle', { idle: true, idleSeconds: secs }, { quiet: true }); drawMe(); }
    else if (S.idle && secs < 30) { S.idle = false; api('idle', { idle: false }, { quiet: true }); drawMe(); }
  }
  setInterval(checkIdle, 20000);

  // ---------- buddy pounce ----------
  function checkPounces(p, was) {
    const k = lower(p.name);
    const signedOn = !was;
    const returned = was && (was.status === 'away' || was.idleSince || was.status === 'busy') && p.status === 'available' && !p.idleSince;
    let changed = false;
    for (const po of [...S.settings.pounces]) {
      if (lower(po.who) !== k) continue;
      if (!((po.when !== 'return' && signedOn) || (po.when !== 'signon' && returned))) continue;
      sfx('alert');
      const what = signedOn ? 'signed on' : 'is back';
      if (po.msg) {
        if (isFriendN(p.name)) api('dm', { to: p.name, text: po.msg, style: S.settings.style });
        toast(!isFriendN(p.name) ? `🐾 Buddy Pounce: ${p.name} ${what}! Your message wasn’t sent: you can only DM friends.` : `🐾 Buddy Pounce: ${p.name} ${what}, so your message was sent.`, { ms: 6000 });
      } else {
        toast(`🐾 Buddy Pounce: ${p.name} ${what}!`, { ms: 6000 });
      }
      if (po.openIM && isFriendN(p.name)) openDM(p.name);
      daily.popup('alert', 'Buddy Pounce', `${p.name} ${what}!`);
      if (!po.repeat) { S.settings.pounces.splice(S.settings.pounces.indexOf(po), 1); changed = true; }
    }
    if (changed) saveSettings();
  }

  // opens a DM ready to type; on a phone it only opens, so the keyboard doesn't cover it until you tap the message box
  function writeDM(name) { const w = openDM(name); if (!document.documentElement.classList.contains('phone')) w.input.focus(); return w; }
  // a click on somebody: a friend's DM, anybody else's profile (with Add Friend)
  function talkTo(name) { if (isFriendN(name)) writeDM(name); else openInfo(name); }
  // ---------- admin (host account only; the server checks too) ----------
  async function adminAct(action, data = {}) {
    const r = await api('admin', { action, ...data });
    if (r.ok && r.body && r.body.done) toast(r.body.done);
    if (wins.has('admin')) drawAdmin();
    return r;
  }
  async function banAsk(name) {
    const reason = await ask({ title: `Ban ${name}?`, label: `${name} is signed off and can’t sign on again until you unban them. Reason (optional, they see it):`, ok: 'Ban' });
    if (reason !== null) adminAct('ban', { name, reason });
  }
  function roomMenu(r, x, y) {
    const raw = roomNotifyRaw(r.name), mode = raw === 'phone' ? 'all' : raw, tick = m => mode === m ? '✓' : '';
    const items = [
      { icon: tick('all'), label: 'Notify: All messages, also on my phone', click: () => { setRoomNotify(r.name, 'all'); toast('Your phone buzzes for this room while you’re away, at most once a minute. Turn on notifications in the phone app first (Preferences > Sounds).', { ms: 8000 }); } },
      { icon: tick('pc'), label: 'Notify: All messages, not on my phone', click: () => setRoomNotify(r.name, 'pc') },
      { icon: tick('mentions'), label: 'Notify: Only @mentions', click: () => setRoomNotify(r.name, 'mentions') },
      { icon: tick('none'), label: 'Notify: Nothing', click: () => setRoomNotify(r.name, 'none') },
    ];
    items.push(...daily.roomItems(r));
    if (S.me && S.me.admin) items.push('-', ...roomAdminItems(r.name));
    menu(items, x, y);
  }
  function roomAdminMenu(room, x, y) { menu(roomAdminItems(room), x, y); }
  function roomAdminItems(room) {
    return ([
      { icon: '🧹', label: 'Clear chat history', click: () => adminAct('clearroom', { room }) },
      { icon: '📌', label: 'Keep room (permanent)', click: () => adminAct('addroom', { room }) },
      { icon: '🗑', label: 'Delete room', disabled: room === 'Lobby' || room === 'Galaxy News', click: () => adminAct('delroom', { room }) },
    ]);
  }
  let adminBody = null;
  async function drawAdmin() {
    const r = await api('admin', { action: 'list' });
    if (!r.ok || !adminBody) return;
    const d = r.body;
    adminBody.innerHTML = '';
    const roomIn = el('input', { type: 'text', maxlength: 24, placeholder: 'New room name', style: { flex: 1 } });
    adminBody.append(
      el('h4', { text: 'Feature notices' }),
      el('div', { class: 'card' }, el('span', { class: 'grow', text: 'Every What’s new note so far, newest first.' }),
        el('button', { class: 'btn tiny green', id: 'adminNewsBtn', text: '✨ Show all feature notices', onclick: async () => { const n = await api('admin', { action: 'whatsnew' }); if (n.ok && n.body.news) { if (wins.has('whatsnew')) wins.get('whatsnew').close(); showWhatsNew(n.body.news, true); } } })),
      ...extras.adminNights(d),
      el('h4', { text: 'My Galaxy' }),
      el('div', { class: 'card', id: 'adminShelf' },
        el('span', { class: 'grow', text: d.galaxyOff ? 'My Galaxy is shelved: hidden, and its shop is closed. Everyone’s galaxy is saved.' : 'My Galaxy is on for everyone.' }),
        el('button', { class: 'btn tiny ' + (d.galaxyOff ? 'green' : 'silver'), id: 'adminShelfBtn', text: d.galaxyOff ? 'Bring back My Galaxy' : 'Shelve My Galaxy', onclick: () => adminAct('shelf', { galaxy: !d.galaxyOff }) })),
      el('h4', { text: 'Chat layout' }),
      el('div', { class: 'card', id: 'adminLayout' },
        el('span', { class: 'grow', text: d.layout ? 'Everyone is on the new layout.' : 'Everyone is on the Aero Classic Layout.' }),
        el('button', { class: 'btn tiny ' + (d.layout ? 'silver' : 'green'), id: 'adminLayoutBtn', text: d.layout ? 'Switch back to Aero Classic' : 'Turn on the new layout',
          onclick: e => { // two clicks: it changes the chat for everyone at once
            const b = e.currentTarget;
            if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Click again to switch everyone'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = d.layout ? 'Switch back to Aero Classic' : 'Turn on the new layout'; } }, 4000); return; }
            adminAct('layout', { on: !d.layout });
          } })),
      el('p', { class: 'hint', text: 'This switches everyone at once. The first time the new layout is turned on, everyone gets a note in What’s new that explains it.' }),
      el('h4', { text: 'Channel categories' }),
      el('p', { class: 'hint', text: 'Categories are the folding groups of rooms in the new layout. Put each room in one below, next to its name.' }),
      ...(d.cats || []).map((c, i, all) => el('div', { class: 'card', 'data-cat': c.id }, el('span', { class: 'grow', text: `${c.name} (${c.rooms.length})` }),
        el('button', { class: 'btn tiny silver', text: '↑', title: 'Move up', disabled: i === 0, onclick: () => adminAct('catmove', { id: c.id, dir: -1 }) }),
        el('button', { class: 'btn tiny silver', text: '↓', title: 'Move down', disabled: i === all.length - 1, onclick: () => adminAct('catmove', { id: c.id, dir: 1 }) }),
        el('button', { class: 'btn tiny silver', text: 'Rename', onclick: async () => { const n = await ask({ title: 'Rename category', label: 'New name:', value: c.name }); if (n && n.trim()) adminAct('catrename', { id: c.id, name: n.trim() }); } }),
        el('button', { class: 'btn tiny silver', text: 'Delete', title: 'Its rooms stay; they just leave the category', onclick: () => adminAct('catdel', { id: c.id }) }))),
      (() => { const ci = el('input', { type: 'text', maxlength: 24, placeholder: 'New category name', style: { flex: 1 }, id: 'catNameIn' });
        return el('div', { class: 'card' }, ci, el('button', { class: 'btn tiny green', text: 'Add category', id: 'catAddBtn', onclick: () => { if (ci.value.trim()) adminAct('catadd', { name: ci.value.trim() }); } })); })(),
      el('h4', { text: 'Rooms' }),
      ...d.rooms.map(x => el('div', { class: 'card' }, el('span', { class: 'grow', text: `${x.name} (${x.count})${x.perm ? '' : ' · temporary'}` }),
        (() => { const sel = el('select', { title: 'Category in the new layout', 'data-catroom': x.name }, el('option', { value: '', text: 'No category' }), ...(d.cats || []).map(c => el('option', { value: c.id, text: c.name })));
          sel.value = ((d.cats || []).find(c => c.rooms.includes(x.name)) || {}).id || '';
          sel.onchange = () => adminAct('catroom', { room: x.name, id: sel.value }); return sel; })(),
        x.perm ? null : el('button', { class: 'btn tiny silver', text: 'Keep', onclick: () => adminAct('addroom', { room: x.name }) }),
        el('button', { class: 'btn tiny silver', text: 'Clear chat', onclick: () => adminAct('clearroom', { room: x.name }) }),
        x.name === 'Lobby' || x.name === 'Galaxy News' ? null : el('button', { class: 'btn tiny silver', text: 'Delete', onclick: () => adminAct('delroom', { room: x.name }) }))),
      el('div', { class: 'card' }, roomIn, el('button', { class: 'btn tiny green', text: 'Add room', onclick: () => { if (roomIn.value.trim()) adminAct('addroom', { room: roomIn.value.trim() }); } })),
      el('h4', { text: 'Members' }),
      ...d.members.filter(n => lower(n) !== lower(S.me.name)).map(n => {
        const b = d.banned.find(x => x.name === n);
        const mod = (d.mods || []).includes(n);
        return el('div', { class: 'card' }, el('span', { class: 'grow', text: n + (mod ? ' · mod' : '') + (b ? ` · banned${b.reason ? ': ' + b.reason : ''}` : S.online.has(lower(n)) ? ' · online' : '') }),
          el('button', { class: 'btn tiny silver', text: 'Reset code', title: 'They forgot their password: make a one-day code', onclick: () => extras.resetCode(n) }),
          el('button', { class: 'btn tiny silver', text: mod ? 'Unmod' : 'Mod', title: mod ? 'Remove Mod' : 'Make Mod', onclick: () => adminAct(mod ? 'unmod' : 'mod', { name: n }) }),
          b ? el('button', { class: 'btn tiny green', text: 'Unban', onclick: () => adminAct('unban', { name: n }) })
            : [S.online.has(lower(n)) ? el('button', { class: 'btn tiny silver', text: 'Kick', onclick: () => adminAct('kick', { name: n }) }) : null,
               el('button', { class: 'btn tiny silver', text: 'Ban', onclick: () => banAsk(n) })]);
      }),
      el('div', { class: 'note', text: 'Tip: right-click a chat line to delete it, a room to clear or delete it, a person to kick or ban.' }));
  }
  function openAdmin() {
    const { el: w, existed } = makeWindow('admin', { title: 'Admin', width: 400, height: 520, onClose: () => { adminBody = null; } });
    if (existed) return;
    adminBody = el('div', { class: 'body admin' });
    w.appendChild(adminBody);
    drawAdmin();
  }
  $('adminBtn').onclick = openAdmin;

  // ---------- friends + persistent DMs ----------
  const dmWins = new Map();
  const isFriendN = n => S.friends.friends.some(f => lower(f) === lower(n));
  const dayKeyOf = ts => new Date(ts).toDateString();
  const fmtSize = b => b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(0)} KB` : b < 1073741824 ? `${(b / 1048576).toFixed(1)} MB` : `${(b / 1073741824).toFixed(2)} GB`;
  async function addFriendAsk() {
    const n = await ask({ title: 'Add a Friend', label: 'Screen name to send a friend request to:' });
    if (n && n.trim()) friendAct('request', n.trim());
  }
  async function friendAct(action, name) {
    const r = await api('friend', { action, name });
    if (!r.ok) return;
    S.friends = r.body;
    renderBuddies();
    for (const w of dmWins.values()) w.refreshHead();
    const now = isFriendN(name);
    toast(action === 'remove' ? `${name} is no longer your friend. Your DM history stays.`
      : now ? `🤝 You and ${name} are friends now! ${onPhone() ? 'You’ll find them in Chats.' : 'Click them under Friends to DM.'}`
      : action === 'request' ? `Friend request sent to ${name}.`
      : action === 'cancel' ? 'Friend request cancelled.' : 'Friend request declined.');
  }
  function onFriends(d) {
    S.friends = d;
    renderBuddies();
    for (const w of dmWins.values()) w.refreshHead();
    if (d.note && !blocked(d.note.name)) {
      sfx('im');
      if (d.note.kind === 'request') toast(`🤝 ${d.note.name} wants to be your friend. ${onPhone() ? 'Accept in Chats.' : 'Accept in your buddy list.'}`, { ms: 7000 });
      else toast(`🤝 ${d.note.name} accepted your friend request! ${onPhone() ? 'You’ll find them in Chats.' : 'Click them under Friends to DM.'}`, { ms: 7000 });
      daily.popup('im', d.note.name, d.note.kind === 'request' ? 'sent you a friend request' : 'accepted your friend request');
    }
  }
  async function saveDmFile(f) {
    const url = `/dmfile/${f.id}?s=${encodeURIComponent(S.session)}`;
    const r = await fetch(url + '&check=1').catch(() => null);
    if (!r || !r.ok) return toast('That file was removed. The server keeps files for 3 months.', { err: true });
    const a = el('a', { href: url, download: f.name });
    document.body.appendChild(a); a.click(); a.remove();
  }
  // PDF viewer (pdf.js 4.10.38). The library files sit in public/art as .png only because that route
  // serves new files without a server restart; they are fetched as text and loaded from blob URLs.
  let pdfLib = null;
  async function loadPdfLib() {
    if (pdfLib) return pdfLib;
    const blobUrl = async name => {
      const r = await fetch('/art/' + name + '.png');
      if (!r.ok) throw new Error('pdf viewer files missing');
      return URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'text/javascript' }));
    };
    const [lib, worker] = await Promise.all([blobUrl('pdfjs-lib'), blobUrl('pdfjs-worker')]);
    const m = await import(lib);
    m.GlobalWorkerOptions.workerPort = new Worker(worker, { type: 'module' });
    pdfLib = m;
    return m;
  }
  async function viewPdf(f) {
    const { el: w, existed } = makeWindow('pdf:' + f.id, { title: f.name, width: Math.min(760, innerWidth - 40), height: Math.min(860, innerHeight - 40) });
    if (existed) return;
    w.classList.add('pdf');
    let scale = 1.2, doc = null;
    const info = el('span', { class: 'grow', text: 'Loading…' });
    const pages = el('div', { class: 'pdfv' });
    const zoom = d => { scale = Math.max(0.5, Math.min(3, scale + d)); draw(); };
    w.appendChild(el('div', { class: 'pdfbar' }, info,
      el('button', { class: 'btn tiny silver', text: '−', title: 'Zoom out', onclick: () => zoom(-0.2) }),
      el('button', { class: 'btn tiny silver', text: '+', title: 'Zoom in', onclick: () => zoom(0.2) }),
      el('button', { class: 'btn tiny silver', text: 'Save', title: 'Download this file', onclick: () => saveDmFile(f) })));
    w.appendChild(pages);
    let gen = 0;
    async function draw() {
      if (!doc) return;
      const my = ++gen;
      pages.textContent = '';
      for (let i = 1; i <= doc.numPages; i++) {
        if (my !== gen || !w.isConnected) return;
        const page = await doc.getPage(i);
        const vp = page.getViewport({ scale });
        const c = el('canvas');
        const r = devicePixelRatio || 1;
        c.width = Math.floor(vp.width * r); c.height = Math.floor(vp.height * r);
        c.style.width = Math.floor(vp.width) + 'px'; c.style.height = Math.floor(vp.height) + 'px';
        pages.appendChild(c);
        await page.render({ canvasContext: c.getContext('2d'), viewport: vp, transform: r !== 1 ? [r, 0, 0, r, 0, 0] : null }).promise;
      }
    }
    try {
      const r = await fetch(`/dmfile/${f.id}?s=${encodeURIComponent(S.session)}`);
      if (!r.ok) throw new Error('That file was removed. The server keeps files for 3 months.');
      const lib = await loadPdfLib();
      doc = await lib.getDocument({ data: new Uint8Array(await r.arrayBuffer()), isEvalSupported: false }).promise;
      info.textContent = `${doc.numPages} page${doc.numPages === 1 ? '' : 's'}`;
      await draw();
    } catch (e) {
      info.textContent = 'Could not open this PDF.';
      pages.textContent = '';
      pages.appendChild(el('div', { style: { color: '#fff', padding: '20px' }, text: e.message || 'It may be damaged. Try Save instead.' }));
    }
  }
  function dmLine(m, withName) {
    if (m.sys) return el('div', { class: 'line dm-sys', 'data-id': m.id, text: `${fmtTime(m.ts)} · ${m.from} ${m.text}` });
    const mine = S.me && lower(m.from) === lower(S.me.name);
    const div = el('div', { class: 'line', 'data-id': m.id }, el('span', { class: 'ts', text: fmtTime(m.ts) }));
    const pic = iconEl(mine ? S.me.icon : (S.online.get(lower(m.from)) || {}).icon || S.iconCache[lower(m.from)] || null, m.from, 22);
    pic.classList.add('dm-pic'); div.dataset.from = m.from; // Stage 33: the picture shows only in the new layout
    const who = el('span', { class: 'who' }, m.from, el('span', { class: 'colon', text: ': ' }));
    who.style.color = (m.style && m.style.color) || (mine ? '#1565c0' : '#c2185b');
    div.append(pic, who);
    if (m.file) div.appendChild(daily.fileEl(m));
    else if (m.call) div.appendChild(callLine(m, mine, withName));
    else if (m.pic) div.appendChild(picEl(m.pic));
    else if (m.poll) div.appendChild(pollBox(m, withName));
    else { const body = el('span', { class: 'msg-body' }); applyStyle(body, m.style); richText(body, m.text); div.appendChild(body); linkCards(div, m.text); }
    if (m.id) msgDecor(div, m, withName);
    return div;
  }
  // a call in the DM's history: how long it was, or that it was missed, with a button to call (back)
  const callText = (m, mine) => {
    const c = m.call, kind = c.video ? 'Video call' : 'Voice call';
    return c.missed ? (mine ? `${kind} · no answer` : `Missed ${kind.toLowerCase()}`) : c.declined ? `${kind} · declined` : `${kind} · ${c.secs < 60 ? `${c.secs} sec` : `${Math.floor(c.secs / 60)} min`}`;
  };
  function callLine(m, mine, withName) {
    return el('span', { class: 'dm-call' + (m.call.missed && !mine ? ' missed' : '') }, m.call.video ? '🎥' : '📞', el('b', { text: callText(m, mine) }),
      voice && withName && isFriendN(withName) ? el('button', { class: 'btn tiny green', text: mine ? 'Call again' : 'Call back', onclick: () => voice.start(withName, !!m.call.video) }) : '');
  }
  const dayLine = ts => el('div', { class: 'dm-day' }, el('span', { text: fmtDate(ts) }));
  // ---------- ChrisChat: pictures in rooms, DMs and groups (POST /pic, GET /pic/<id>) ----------
  const PIC_TYPES = /^image\/(png|jpeg|gif|webp)$/, PIC_MAX = 10 * 1024 * 1024;
  const isPic = f => f && PIC_TYPES.test(f.type) && f.size > 0 && f.size <= (f.type === 'image/gif' ? PIC_MAX : 60 * 1024 * 1024); // big photos are made smaller first (daily.js)
  const picUrl = p => `/pic/${p.id}?s=${encodeURIComponent(S.session)}`;
  function picEl(p) {
    const box = el('span', { class: 'msg-body pic-body' });
    // reserve the space before it loads so the chat doesn't jump (shown at most 280 x 220)
    const k = p.w && p.h ? Math.min(1, 280 / p.w, 220 / p.h) : 0;
    const img = el('img', { class: 'chat-pic', alt: 'Picture', title: 'Click to see it full size', loading: 'lazy', src: picUrl(p) });
    if (k) { img.width = Math.round(p.w * k); img.height = Math.round(p.h * k); }
    img.onerror = () => box.replaceChildren(el('span', { class: 'pic-gone', text: '🖼 This picture was removed (the server keeps them for a year, or less when it is full).' }));
    img.onclick = () => openPicView(p);
    box.appendChild(img);
    return box;
  }
  function openPicView(p) {
    const close = () => { bg.remove(); document.removeEventListener('keydown', esc, true); };
    const esc = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    const save = el('button', { class: 'btn small silver', text: 'Save', onclick: e => {
      e.stopPropagation();
      const a = el('a', { href: picUrl(p), download: 'picture-' + p.id.slice(0, 6) });
      document.body.appendChild(a); a.click(); a.remove();
    } });
    const bg = el('div', { class: 'pic-view', onclick: close }, el('img', { src: picUrl(p), alt: 'Picture' }),
      el('div', { class: 'pic-view-bar' }, save, el('button', { class: 'btn small silver', text: 'Close', onclick: close })));
    document.body.appendChild(bg);
    document.addEventListener('keydown', esc, true);
  }
  const picSize = f => new Promise(ok => {
    const u = URL.createObjectURL(f), i = new Image();
    i.onload = () => { URL.revokeObjectURL(u); ok([i.naturalWidth, i.naturalHeight]); };
    i.onerror = () => { URL.revokeObjectURL(u); ok([0, 0]); };
    i.src = u;
  });
  // where: { room } or { to }; ups: the box for the progress row; onOld: what to do on a server without /pic (404)
  async function sendPic(file, where, ups, reply, onOld) {
    if (!file.size) return toast(`${file.name || 'That picture'} is empty.`, { err: true });
    if (!PIC_TYPES.test(file.type)) return toast('Pictures can be PNG, JPEG, GIF or WebP.', { err: true });
    file = await daily.shrink(file);
    if (file.size > PIC_MAX) return toast(`${file.name || 'That picture'} is over 10 MB.`, { err: true });
    const [w, h] = await picSize(file), enc = encodeURIComponent;
    const bar = el('i'), pct = el('span', { class: 'sz', text: '0%' }), cancel = el('button', { class: 'btn tiny silver', text: 'Cancel' });
    const row = el('div', { class: 'dm-up' }, el('span', { text: `🖼 ${file.name || 'Picture'}` }), el('span', { class: 'dm-bar' }, bar), pct, cancel);
    ups.appendChild(row);
    const x = new XMLHttpRequest();
    const q = where.room ? `room=${enc(where.room)}` : `to=${enc(where.to)}`;
    x.open('POST', `/pic?s=${enc(S.session)}&${q}&w=${w}&h=${h}${reply ? '&reply=' + enc(reply) : ''}`);
    x.setRequestHeader('Content-Type', file.type);
    x.upload.onprogress = e => { if (e.lengthComputable) { const p = Math.round(e.loaded / e.total * 100); bar.style.width = p + '%'; pct.textContent = p + '%'; } };
    x.onload = () => {
      row.remove();
      if (x.status === 200) return;
      if (x.status === 404 && !/^\s*\{/.test(x.responseText)) return onOld ? onOld() : toast('This server can’t take pictures yet.', { err: true });
      let m = 'Could not send the picture.'; try { m = JSON.parse(x.responseText).error || m; } catch { /* not json */ }
      toast(m, { err: true });
    };
    x.onerror = () => { row.remove(); toast(`${file.name || 'The picture'} did not send (connection lost).`, { err: true }); };
    cancel.onclick = () => { x.abort(); row.remove(); };
    x.send(file);
  }
  // a picture pasted with Ctrl+V (a screenshot, or a copied image); text pastes go through as usual
  const pastedPics = e => [...(e.clipboardData ? e.clipboardData.files : [])].filter(f => PIC_TYPES.test(f.type));
  function roomPics(files) {
    if (!S.room) return;
    const reply = S.reply && S.reply.id;
    if (reply) endReply(S, $('replyBar'));
    for (const f of files) sendPic(f, { room: S.room }, $('roomUps'), reply);
  }
  function sendDmFile(w, file, asFile) {
    if (!asFile && isPic(file) && convOpen(w.name)) {
      const reply = w.reply && w.reply.id;
      if (reply) endReply(w, w.replyBar);
      return sendPic(file, { to: w.name }, w.ups, reply, () => sendDmFile(w, file, true));
    }
    if (!convOpen(w.name)) return toast(isGroupN(w.name) ? 'You’re not in that group anymore.' : 'You can only send files to friends.', { err: true });
    daily.sendFile(file, { to: w.name }, w.ups);
  }
  // On a computer a DM or group takes the place of the room's chat (the window sits over it; the room stays joined). Not on phones or in the admin's new layout,
  // and not while Star Colonies covers the page: there a DM floats on top.
  const dmInMain = () => !onPhone() && !(window.AeroDC && AeroDC.on) && !$('galaxy').classList.contains('on'), dmDrafts = new Map();
  const mainDM = () => document.querySelector('#app .win.dm-main');
  function showRoomChat() { const w = mainDM(); if (w) w.close(); }
  function openDM(name) {
    if (window.AeroDC && AeroDC.on && !AeroDC.opening) return AeroDC.dm(name); // Stage 33: DMs open in the middle of the new layout
    const k = lower(name);
    if (!dmInMain()) showRoomChat(); // one left open under the game
    else if (dmWins.has(k) && !dmWins.get(k).el.classList.contains('dm-main')) dmWins.get(k).el.close(); // one that floated over the game moves into the page
    if (dmWins.has(k)) { const w = dmWins.get(k); w.el.style.zIndex = ++zTop; return w; }
    const grp = isGroupN(name);
    const main = dmInMain(); if (main) showRoomChat(); // one chat at a time, as in Discord
    const { el: w } = makeWindow('dm:' + k, { title: grp ? `Group: ${convTitle(name)}` : `DMs with ${name}`, width: 430, height: 500, onClose: () => { if (input.value) dmDrafts.set(k, input.value); else dmDrafts.delete(k); dmWins.delete(k); if (main && S.me) renderBuddies(); } });
    w.classList.add('im', 'dm');
    if (main) {
      w.classList.add('dm-main');
      const back = el('button', { class: 'tb-btn dm-room', onclick: showRoomChat }); let missed = 0;
      w.roomNews = (n = 1) => { missed += n; back.textContent = `‹ ${S.room || 'Room'}${missed ? ` (${missed})` : ''}`; back.title = missed ? `Back to the room: ${missed} new` : 'Back to the room'; };
      w.roomNews(0); w.querySelector('.titlebar .orb').after(back);
      $('log').closest('.win').append(w);
    }
    const head = el('div', { class: 'im-head' });
    const backBtn = () => el('button', { class: 'dm-ic dm-back', title: 'Back', 'aria-label': 'Back', onclick: () => w.close() }, el('span', { class: 'dm-dots', text: '‹' })); // phones: one row at the top, as in WhatsApp
    const log = el('div', { class: 'imlog' });
    const ups = el('div', { class: 'dm-ups' });
    const input = el('input', { type: 'text', maxlength: 2000, placeholder: 'Message…' }); input.value = dmDrafts.get(k) || '';
    const emoji = el('button', { type: 'button', class: 'fbtn', title: 'Emoji', text: '😊', 'data-pop': '' });
    emoji.onclick = () => emojiPicker(emoji, t => insertAt(input, t));
    const fileIn = el('input', { type: 'file', multiple: true, style: { display: 'none' } });
    const clip = el('button', { type: 'button', class: 'fbtn', title: 'File', text: '📎', onclick: () => fileIn.click() });
    const sendBtn = el('button', { class: 'btn small green', text: 'Send' });
    const mic = el('button', { type: 'button', class: 'fbtn rec-btn', title: 'Voice: record a voice message', text: '🎤', onclick: () => { const reply = obj.reply && obj.reply.id; if (reply) endReply(obj, replyBar); daily.record({ to: obj.name }, ups, reply); } });
    const gif = S.gifs ? el('button', { type: 'button', class: 'fbtn', title: 'GIF', text: 'GIF', 'data-pop': '' }) : ''; if (gif) gif.onclick = () => daily.gifPicker(gif, { to: obj.name }, ups);
    const form = el('form', {}, emoji, clip, ...(gif ? [gif] : []), mic, input, sendBtn, fileIn);
    const replyBar = el('div', { class: 'reply-bar' });
    w.append(head, log, ups, replyBar, form);
    input.addEventListener('keydown', e => { if (e.key === 'Escape' && obj.reply) { e.stopPropagation(); endReply(obj, replyBar); } });
    if (!grp) input.addEventListener('input', () => { if (Date.now() - (obj.typed || 0) > 2500 && input.value) { obj.typed = Date.now(); api('dmtyping', { to: name }, { quiet: true }); } });
    const st = S.settings.style;
    input.style.fontFamily = `"${st.font}", "Segoe UI", sans-serif`; input.style.color = st.color;
    const obj = {
      el: w, log, ups, input, replyBar, reply: null, name, msgs: [], more: false,
      refreshHead() {
        if (grp) {
          const g = groupOf(k);
          w.setTitle(`Group: ${g ? groupTitle(g) : 'Group chat'}`);
          head.innerHTML = '';
          head.append(backBtn(), el('span', { class: 'grp-ic big', text: '👥' }),
            el('div', { class: 'who-text' }, el('span', { class: 'nm', text: g ? groupTitle(g) : 'Group chat' }),
              el('span', { class: 'sub grp-members', text: g ? g.members.join(', ') : 'You’re not in this group: history only' })),
            el('div', { class: 'im-tools', style: { marginLeft: 'auto' } }, ...(g ? daily.groupButtons(k) : []),
              el('button', { class: 'fbtn', title: 'Search: find messages in this chat', text: '🔍', onclick: () => openSearch(k) }),
              g ? el('button', { class: 'fbtn', title: 'Add: a friend to the group', text: '＋', 'data-pop': '', onclick: e => groupAddMenu(g, e) }) : null,
              g ? el('button', { class: 'fbtn', title: 'Rename: change the group name', text: '✎', onclick: () => groupRename(g) }) : null,
              g ? el('button', { class: 'fbtn', title: 'Leave: quit the group', text: '🚪', 'data-pop': '', onclick: e => groupLeave(g, e) }) : null));
          for (const c of [input, sendBtn, clip, emoji, mic]) c.disabled = !g;
          input.placeholder = g ? (onPhone() ? 'Message…' : 'Message the group… (/poll Question | a | b)') : 'You’re not in this group';
          return;
        }
        const p = S.online.get(k);
        if (p) name = obj.name = p.name;
        const fr = isFriendN(name);
        head.innerHTML = '';
        const sub = subLine(p);
        head.append(backBtn(), iconEl(p ? p.icon : S.iconCache[k], name, 44),
          el('div', { class: 'who-text' },
            el('span', { class: 'nm' }, el('span', { class: 'st ' + stateOf(p), style: { display: 'inline-block', marginRight: '6px' } }), name),
            el('span', { class: 'sub ' + sub.cls, text: fr ? (p ? sub.text || 'Available' : 'Offline: they’ll see it when they sign on') : 'Not friends: history only' })),
          el('div', { class: 'im-tools', style: { marginLeft: 'auto' } },
            ...(voice && fr && !blocked(name) ? voice.buttons(name) : []),
            el('button', { class: 'dm-ic dm-more-btn', title: 'More', 'aria-label': 'More', 'data-pop': '', onclick: e => { e.stopPropagation(); menu([
              { icon: '🔍', label: 'Search this chat', click: () => openSearch(name) }, { icon: 'ℹ️', label: 'Get Info', click: () => openInfo(name) },
              '-', { icon: '⚠️', label: 'Warn', click: () => warn(name) }, { icon: blocked(name) ? '✅' : '🚫', label: blocked(name) ? 'Unblock' : 'Block', click: () => toggleBlock(name) }], e.clientX, e.clientY); } }, el('span', { class: 'dm-dots', text: '⋮' }))));
        head.querySelector('.who-text').onclick = () => openInfo(name); // like WhatsApp: the name opens the profile
        for (const c of [input, sendBtn, clip, emoji, mic]) c.disabled = !fr;
        input.placeholder = fr ? 'Message…' : 'You’re not friends anymore';
      },
      showTyping() { // under the name, where the status is
        const n = head.querySelector('.sub'); if (!n) return;
        n.textContent = 'typing…'; n.classList.add('typing'); clearTimeout(obj.typT); obj.typT = setTimeout(() => obj.refreshHead(), 3500);
      },
      render(keep) {
        const h0 = log.scrollHeight, t0 = log.scrollTop;
        log.innerHTML = '';
        if (obj.more) log.appendChild(el('button', { class: 'btn tiny silver dm-more', text: 'Show older messages', onclick: () => obj.load(obj.msgs[0]) }));
        if (!obj.msgs.length) log.appendChild(el('div', { class: 'note dm-start', text: grp ? 'This is the start of the group chat. Messages and files are saved here.' : `This is the start of your DMs with ${name}. Messages and files are saved here.` }));
        let prev = null;
        for (const m of obj.msgs) { if (!prev || dayKeyOf(prev.ts) !== dayKeyOf(m.ts)) log.appendChild(dayLine(m.ts)); log.appendChild(dmLine(m, obj.name)); prev = m; }
        daily.drawSeen(obj);
        const fresh = obj.fresh && log.querySelector(`.line[data-id="${CSS.escape(obj.fresh)}"]`); if (fresh) daily.markBefore(log, fresh);
        log.scrollTop = keep ? log.scrollHeight - h0 + t0 : log.scrollHeight;
      },
      add(m) {
        if (obj.msgs.some(x => x.id === m.id)) return;
        const last = obj.msgs[obj.msgs.length - 1];
        const stick = nearBottom(log) || lower(m.from) === lower(S.me.name);
        obj.msgs.push(m);
        const start = log.querySelector('.dm-start'); if (start) start.remove();
        if (!last || dayKeyOf(last.ts) !== dayKeyOf(m.ts)) log.appendChild(dayLine(m.ts));
        const line = log.appendChild(dmLine(m, obj.name));
        if (lower(m.from) === lower(S.me.name)) { daily.clearLine(log); obj.fresh = null; } else if (!m.sys) daily.liveLine(log, line, obj);
        daily.drawSeen(obj);
        if (stick) log.scrollTop = log.scrollHeight;
      },
      wasRead() {
        if (S.friends.unread[name]) { delete S.friends.unread[name]; renderBuddies(); }
        if (grp && groupOf(k) && groupOf(k).unread) { groupOf(k).unread = 0; renderBuddies(); }
      },
      async load(before) { // before: the oldest message here. peek: the window opened by itself, so this doesn't count as reading
        const peek = !before && !daily.attentive();
        const r = await api('dmhist', before ? { with: name, before: before.id, ts: before.ts } : { with: name, peek }, { quiet: !!before });
        if (!r.ok) return;
        if (!before) {
          obj.seen = r.body.seen || {};
          let n = r.body.unread || 0; if (n) for (const m of [...r.body.list].reverse()) { if (m.sys || lower(m.from) === lower(S.me.name) || (m.call && !m.call.missed)) continue; obj.fresh = m.id; if (--n <= 0) break; }
          if (peek) daily.readDM(name);
        }
        const ids = new Set(obj.msgs.map(m => m.id));
        obj.msgs = [...r.body.list.filter(m => !ids.has(m.id)), ...obj.msgs].sort((a, b) => a.ts - b.ts);
        obj.more = r.body.more;
        obj.render(!!before);
        if (!before && !peek) obj.wasRead();
      },
    };
    fileIn.onchange = () => { [...fileIn.files].forEach(f => sendDmFile(obj, f)); fileIn.value = ''; };
    input.addEventListener('paste', e => { const f = pastedPics(e); if (f.length && !input.disabled) { e.preventDefault(); f.forEach(x => sendDmFile(obj, x)); } });
    // stopPropagation: this window can sit inside the room's pane, which takes dropped files too; they must go to this chat only
    w.addEventListener('dragover', e => { e.stopPropagation(); if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); w.classList.add('drop'); } });
    w.addEventListener('dragleave', e => { e.stopPropagation(); if (!w.contains(e.relatedTarget)) w.classList.remove('drop'); });
    w.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); w.classList.remove('drop'); [...e.dataTransfer.files].forEach(f => sendDmFile(obj, f)); });
    form.onsubmit = async e => {
      e.preventDefault();
      const t = input.value.trim();
      if (!t) return;
      input.value = '';
      if (/^\/poll\s/i.test(t)) { const r = await api('poll', { with: name, text: t.replace(/^\/poll\s+/i, '') }); if (!r.ok) input.value = t; return; }
      if (S.status === 'away' && S.settings.prefs.autoBack) setStatus('available');
      const cid = obj.failed && obj.failed.t === t ? obj.failed.cid : daily.cid(); // the same words sent again after a lost connection: the server takes them once
      const r = await api('dm', { to: name, text: t, style: S.settings.style, reply: obj.reply && obj.reply.id, cid }, { ms: 15000 });
      if (!r.ok) { obj.failed = { t, cid }; input.value = input.value.trim() ? t + ' ' + input.value : t; } else { obj.failed = null; endReply(obj, replyBar); }
    };
    obj.refreshHead();
    obj.render();
    dmWins.set(k, obj);
    obj.load();
    if (window.AeroSimple) AeroSimple.dm(obj);
    if (main) renderBuddies();
    return obj;
  }
  function onDM(m) {
    const mine = lower(m.from) === lower(S.me.name);
    if (!mine && blocked(m.from)) return;
    if (!dmInMain()) showRoomChat(); // Star Colonies covers it: nobody reads it there
    if (!(m.call && !m.call.missed) && !dmWins.has(lower(m.with))) { // it counts in the list of friends (a phone: in its list of chats) and a note says so; the chat you are reading stays
      if (mine) return;
      if (!onPhone() && !(window.AeroDC && AeroDC.on)) {
        const g = isGroupN(m.with) && groupOf(m.with), t = m.call ? `Missed ${m.call.video ? 'video' : 'voice'} call` : m.file ? (m.file.kind === 'voice' ? '🎤 Voice message' : '📎 ' + m.file.name) : m.pic ? '🖼 Picture' : m.poll ? '📊 Poll' : m.text || '';
        toast(`${g ? `${m.from} in ${groupTitle(g)}` : m.from}: ${t.length > 80 ? t.slice(0, 80) + '…' : t}`, { ms: 5000, onclick: () => writeDM(m.with) });
      }
      if (window.AeroSimple) AeroSimple.news(m);
      if (isGroupN(m.with)) { const g = groupOf(m.with); if (g) g.unread = (g.unread || 0) + 1; } else S.friends.unread[m.with] = (S.friends.unread[m.with] || 0) + 1;
      sfx('im'); renderBuddies();
      if (document.hidden) bumpTitle();
      daily.popup('im', m.from, m.call ? `Missed ${m.call.video ? 'video' : 'voice'} call` : m.file ? (m.file.kind === 'voice' ? 'sent a voice message' : `sent a file: ${m.file.name}`) : m.pic ? 'sent a picture' : m.text, () => openDM(m.with));
      return;
    }
    if (m.call && !m.call.missed) { const w = dmWins.get(lower(m.with)); if (w) w.add(m); return; } // a call that was answered: just a line in the chat
    const w = openDM(m.with); // it is open
    w.add(m);
    if (!mine) {
      sfx('im'); if (!w.el.classList.contains('dm-main')) flashWin(w.el);
      if (document.hidden) bumpTitle();
      daily.popup('im', m.from, m.call ? `Missed ${m.call.video ? 'video' : 'voice'} call` : m.file ? (m.file.kind === 'voice' ? 'sent a voice message' : `sent a file: ${m.file.name}`) : m.pic ? 'sent a picture' : m.text, () => openDM(m.with));
      daily.readDM(w.name); // read once somebody is really looking; until then it stays unread on my other devices, and my phone gets it
    }
  }
  window.AeroDCHooks = { S, api, renderRooms, renderPeople, richText, fmtTime, isFriendN, openDM, talkTo, openInfo, dmWins, iconEl, stateOf, subLine, groupOf, groupTitle, isGroupN, lower, fmtDate, // Stage 33: what dc.js needs from the page
    el, toast, menu, ask, makeWindow, closePop, emojiPicker, insertAt, blocked, roomMenu, personMenu, joinRoom, writeDM, newGroup, groupAddMenu, groupRename, groupLeave, openSearch, openInvite, addFriendAsk, friendAct, roomFiles, sendDmFile, endReply, // and simple.js (stage 46)
    openPrefs, openDirectory, openFriendInvite, toggleBlock, warn, habitatInto: (...a) => habitatInto(...a), withCare: e => withCare(e), openCare: () => openCare(), careAct: (...a) => careAct(...a), openShop: (...a) => openShop(...a), roleOfName, subText: fillAway, showWhatsNew,
    get daily() { return daily; }, get voice() { return voice; } };
  async function warn(name) {
    const anon = el('label', { class: 'check', style: { marginTop: '8px' } }, el('input', { type: 'checkbox', id: 'warnAnon' }), 'Warn anonymously (smaller warning)');
    const ok = await ask({ title: `Warn ${name}?`, label: `Warning ${name} raises their warning level, which slows down how fast they can send messages. You can only warn someone right after they send you a DM.`, value: 'Being rude', ok: 'Warn', extra: anon });
    if (ok === null) return;
    const r = await api('warn', { name, anon: anon.querySelector('input').checked });
    if (r.ok) toast(`${name}’s warning level is now ${r.body.level}%.`);
  }

  // ---------- info, directory, invites ----------
  // A sky banner behind a profile, its colors picked from the screen name so each person keeps theirs.
  function infoBanner(name) {
    const themes = ['day', 'sunset', 'aurora', 'candy', 'sakura'];
    let h = 0; for (const c of lower(name)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const b = el('div', { class: 'info-banner' });
    if (PXON()) { b.classList.add('px-ban'); b.style.backgroundImage = `url(/art/px-banner-${themes[h % themes.length]}.png)`; }
    else if (window.AeroArt) b.appendChild(AeroArt.backdrop('island', themes[h % themes.length], { width: '100%', height: '100%' }));
    else b.style.background = 'linear-gradient(#5cc0f6, #c2eafd)';
    return b;
  }
  async function openInfo(name) {
    const r = await api('info', { name });
    if (!r.ok) return;
    const p = r.body;
    const { el: w, existed } = makeWindow('info:' + lower(name), { title: `Buddy Info: ${p.name}`, width: 380, height: 560 });
    if (existed) w.querySelector('.body')?.remove(), w.querySelector('.foot')?.remove();
    const statusText = { available: 'Available', away: 'Away', busy: 'Busy', invisible: 'Invisible', offline: 'Offline' }[p.status] || p.status;
    const kv = el('div', { class: 'kv' },
      el('b', { text: 'Status' }), el('span', {}, el('span', { class: 'st ' + (p.online ? stateOf(p) : 'offline'), style: { display: 'inline-block', marginRight: '6px', verticalAlign: 'middle' } }), statusText + (p.idleSince ? ` (idle ${ago(serverNow() - p.idleSince)})` : '')),
      p.online && p.signOnAt ? [el('b', { text: 'Online for' }), el('span', { text: ago(serverNow() - p.signOnAt) })] : [el('b', { text: 'Last seen' }), el('span', { text: p.lastSeen ? `${fmtDate(p.lastSeen)} ${fmtTime(p.lastSeen)}` : '—' })],
      p.role ? [el('b', { text: 'Role' }), el('span', {}, p.role === 'admin' ? 'Admin' : 'Mod', roleChip(p.name))] : null,
      el('b', { text: 'Member since' }), el('span', { text: fmtDate(p.created) }),
      el('b', { text: 'Warning level' }), el('span', {}, el('span', { class: 'meter' }, el('i', { style: { width: p.warn + '%' } })), ` ${p.warn}%`),
      p.mood ? [el('b', { text: 'On their mind' }), el('span', { text: p.mood })] : null);
    const away = p.status === 'away' && p.away ? el('div', { style: { marginBottom: '10px' } }, el('div', { class: 'pane-title', style: { padding: '0 0 4px' }, text: 'Away message' }), el('div', { class: 'profile-box', text: fillAway(p.away, S.me.name) })) : null;
    const prof = el('div', { class: 'profile-box' });
    if (p.profile) richText(prof, p.profile); else prof.append(el('i', { style: { color: '#8aa7bd' }, text: 'No profile yet.' }));
    w.append(
      el('div', { class: 'body' },
        infoBanner(p.name),
        el('div', { class: 'info-top' }, iconEl(p.icon, p.name, 72), el('div', {}, el('div', { class: 'nm', text: p.name }), el('span', { class: 'online-chip' + (p.online ? '' : ' off') }, el('span', { class: 'st ' + (p.online ? stateOf(p) : 'offline') }), p.online ? 'Online now' : 'Offline'))),
        kv, away, el('div', { class: 'pane-title', style: { padding: '0 0 4px' }, text: 'Profile' }), prof,
        p.pet ? (() => {
          const hab = el('div', { class: 'habitat', style: { height: '96px', cursor: 'default', flex: '1' } });
          habitatInto(hab, { ...p.pet, care: p.care ? { ...p.care, alerts: [], lights: p.care.lights } : null }, 60);
          const cs = p.care ? (p.care.dead ? ' · floated off to the stars' : p.care.daycare ? ' · at Daycare' : p.care.asleep ? ' · sleeping' : p.care.sick ? ' · sick' : '') : '';
          return el('div', { style: { marginTop: '10px' } },
            el('div', { class: 'pane-title', style: { padding: '0 0 4px' }, text: p.care ? `Pet: ${p.pet.name} · ${p.care.stageName}, ${fmtAge(p.care.ageMs)} old${p.care.pers ? ' · ' + p.care.pers : ''}${cs}` : `Pet: ${p.pet.name} ${'★'.repeat(p.pet.level || 1)}` }),
            el('div', { style: { display: 'flex', gap: '10px', alignItems: 'center' } }, hab,
              el('button', { class: 'btn small galaxy gx-visit', text: '🪐 Visit Galaxy', onclick: () => { w.close(); showGalaxy(p.name, p.galaxy); } })));
        })() : null,
        p.colony && civ ? el('div', { style: { marginTop: '10px' } },
          el('div', { class: 'pane-title', style: { padding: '0 0 4px' }, text: 'Star Colony' }),
          el('div', { style: { display: 'flex', gap: '10px', alignItems: 'center' } },
            el('div', { style: { flex: 1, fontSize: '13px' }, text: `🏡 ${p.colony.name} · ${p.colony.type[0].toUpperCase() + p.colony.type.slice(1)} world · habitability ${p.colony.hab} · ${p.colony.pop} colonists${p.colony.colonies > 1 ? ` · ${p.colony.colonies} colonies` : ''}` }),
            el('button', { class: 'btn small green', text: '👋 Visit Colony', onclick: () => { w.close(); civ.openColony(p.colony.planet); } }))) : null),
      lower(p.name) === lower(S.me.name)
        ? el('div', { class: 'foot' }, el('button', { class: 'btn small', text: 'Edit My Profile', onclick: () => { w.close(); openPrefs('profile'); } }))
        : el('div', { class: 'foot' },
          el('button', { class: 'btn small silver', text: 'Add Buddy', 'data-pop': '', onclick: e => menu(S.settings.groups.map(g => ({ icon: '＋', label: g.name, click: () => { addBuddy(p.name, g); toast(`Added ${p.name} to ${g.name}.`); } })), e.clientX, e.clientY - 100) }),
          isFriendN(p.name) ? el('button', { class: 'btn small green', text: 'Message', onclick: () => writeDM(p.name) })
            : el('button', { class: 'btn small green', text: 'Add Friend', onclick: e => { e.currentTarget.disabled = true; friendAct((S.friends.incoming || []).some(n => lower(n) === lower(p.name)) ? 'accept' : 'request', p.name); } })));
  }

  async function openDirectory() {
    const r = await api('directory');
    if (!r.ok) return;
    const { el: w, existed } = makeWindow('directory', { title: 'Member Directory', width: 420, height: 480 });
    if (existed) { w.querySelector('.body')?.remove(); }
    const search = el('input', { type: 'text', placeholder: 'Search names, profiles, moods…', style: { width: '100%', marginBottom: '10px' } });
    const list = el('div', { class: 'card-list' });
    const draw = () => {
      const q = lower(search.value);
      list.innerHTML = '';
      const rows = r.body.list.filter(m => !q || lower(m.name + ' ' + m.profile + ' ' + m.mood).includes(q));
      for (const m of rows) {
        const c = el('div', { class: 'card pick' }, iconEl(m.icon, m.name, 34),
          el('div', { class: 'grow' },
            el('div', { style: { fontWeight: 600 } }, el('span', { class: 'st ' + (m.online ? stateOf(m) : 'offline'), style: { display: 'inline-block', marginRight: '6px' } }), m.name),
            el('div', { style: { fontSize: '12px', color: '#3d6584' }, text: m.mood || m.profile || (m.online ? 'Online' : m.lastSeen ? 'Last seen ' + fmtDate(m.lastSeen) : '') })));
        c.onclick = () => openInfo(m.name);
        list.appendChild(c);
      }
      if (!rows.length) list.appendChild(el('div', { class: 'note', text: 'No members match.' }));
    };
    search.oninput = draw;
    draw();
    w.append(el('div', { class: 'body' }, search, list));
    search.focus();
  }
  $('dirBtn').onclick = openDirectory;

  // A one-use code a friend types when they get a screen name.
  async function openFriendInvite() {
    const r = await api('newinvite');
    if (!r.ok) return;
    const { el: w, existed } = makeWindow('friendinvite', { title: 'Invite a Friend', width: 360, height: 300 });
    if (existed) { w.querySelector('.body')?.remove(); }
    const code = el('input', { type: 'text', readonly: true, value: r.body.code, style: { width: '100%', fontSize: '20px', textAlign: 'center', letterSpacing: '2px', fontWeight: 600, margin: '8px 0' } });
    code.value = r.body.code;
    const copy = el('button', { class: 'btn green', text: 'Copy code', style: { width: '100%' } });
    copy.onclick = () => {
      code.select();
      (navigator.clipboard ? navigator.clipboard.writeText(r.body.code) : Promise.reject()).catch(() => document.execCommand('copy'))
        .finally(() => toast('Invite code copied'));
    };
    w.append(el('div', { class: 'body' },
      el('div', { text: 'Send your friend the AeroChat installer and this code. They pick “Get a Screen Name” and type it in.' }),
      code, copy,
      el('div', { class: 'note', style: { marginTop: '10px' }, text: `Each code works once and expires in ${r.body.days} days. You have ${r.body.open} unused.` })));
    code.focus(); code.select();
  }
  $('inviteFriendBtn').onclick = openFriendInvite;

  function openInvite() {
    const people = [...S.online.values()].filter(p => lower(p.name) !== lower(S.me.name) && !blocked(p.name));
    if (S.roomPrivate) for (const n of S.friends.friends) if (!S.online.has(lower(n)) && !blocked(n)) people.push({ name: n, icon: S.iconCache[lower(n)], off: true }); // a private room: friends who aren't on can be let in too
    const { el: w, existed } = makeWindow('invite', { title: `Invite to ${S.room}`, width: 340, height: 420 });
    if (existed) return;
    const list = el('div', { class: 'card-list' });
    for (const p of people.sort((a, b) => (inGroups(b.name) - inGroups(a.name)) || a.name.localeCompare(b.name))) {
      list.appendChild(el('label', { class: 'card pick' }, el('input', { type: 'checkbox', value: p.name }), iconEl(p.icon, p.name, 24), el('span', { class: 'grow', text: p.name + (p.room === S.room ? ' (here)' : p.off ? ' (offline)' : '') })));
    }
    if (!people.length) list.appendChild(el('div', { class: 'note', text: 'Nobody else is online right now.' }));
    const msg = el('input', { type: 'text', maxlength: 140, placeholder: 'Message (optional)', style: { width: '100%' } });
    msg.value = `Come hang out in ${S.room}!`;
    w.append(el('div', { class: 'body' }, list, msg),
      el('div', { class: 'foot' }, el('button', { class: 'btn small silver', text: 'Cancel', onclick: () => w.close() }),
        el('button', { class: 'btn small green', text: 'Send Invites', onclick: async () => {
          const to = [...list.querySelectorAll('input:checked')].map(i => i.value);
          if (!to.length) return toast('Tick at least one person.', { err: true });
          const r = await api('invite', { to, message: msg.value });
          if (r.ok) { toast(`Sent ${r.body.sent} invite${r.body.sent === 1 ? '' : 's'}.`); w.close(); }
        } })));
  }
  function onInvite(d) {
    if (blocked(d.from)) return;
    sfx('alert');
    daily.popup('alert', `Chat invitation from ${d.from}`, d.message || `Join ${d.room}`);
    const { el: w } = makeWindow('inv:' + Math.random(), { title: 'Chat Invitation', width: 330, height: 250, x: innerWidth / 2 - 165, y: innerHeight / 3 });
    flashWin(w);
    const p = S.online.get(lower(d.from));
    w.append(el('div', { class: 'body' },
      el('div', { class: 'info-top' }, iconEl(p ? p.icon : null, d.from, 44), el('div', {}, el('b', { text: d.from }), ' invites you to ', el('b', { text: (d.private ? '🔒 ' : '') + d.room }))),
      d.message ? el('div', { class: 'profile-box', text: d.message }) : null),
      el('div', { class: 'foot' }, el('button', { class: 'btn small silver', text: 'Decline', onclick: () => w.close() }),
        el('button', { class: 'btn small green', text: 'Go There', onclick: () => { joinRoom(d.room); w.close(); } })));
  }

  // ---------- preferences ----------
  function openPrefs(tab = 'profile', pounceWho = '') {
    const { el: w, existed } = makeWindow('prefs', { title: 'My Profile & Preferences', width: 470, height: 520 });
    if (existed) { w.querySelector('.tabs')?.remove(); w.querySelector('.body')?.remove(); }
    const tabs = el('div', { class: 'tabs' });
    const body = el('div', { class: 'body' });
    const panes = {};
    const TABS = [['profile', '👤 Profile'], ['away', '🌙 Away'], ['sounds', '🔊 Sounds'], ['pounce', '🐾 Pounce'], ['privacy', '🚫 Privacy'], ['general', '⚙ General'], ['account', '🔑 Account']];
    const show = id => { for (const [k] of TABS) { panes[k].classList.toggle('on', k === id); tabs.querySelector(`[data-t="${k}"]`).classList.toggle('on', k === id); } };
    for (const [k, label] of TABS) {
      tabs.appendChild(el('button', { class: 'tab', 'data-t': k, text: label, onclick: () => show(k) }));
      panes[k] = el('div', { class: 'pane' });
      body.appendChild(panes[k]);
    }

    // Profile
    {
      const p = panes.profile;
      const preview = el('div', { class: 'info-top' });
      const drawPreview = () => { preview.innerHTML = ''; preview.append(iconEl(S.me.icon, S.me.name, 64), el('div', {}, el('div', { class: 'nm', text: S.me.name }), el('div', { style: { fontSize: '12px', color: '#3d6584' }, text: `Member since ${fmtDate(S.me.created)}` }))); };
      drawPreview();
      let bg = S.me.icon.bg || ICON_BGS[0];
      const grid = el('div', { class: 'icon-grid' });
      const LAST_AV = 'pxLastAvatar'; // the last avatar saved here, so a picture can be swapped back
      const lastAvatar = () => { try { const v = JSON.parse(localStorage.getItem(LAST_AV)); if (v && typeof v === 'object') return v; } catch {} return AeroAvatar.fromName(S.me.name); };
      let backBtn = null;
      const setIcon = async data => {
        if (data.avatar) try { localStorage.setItem(LAST_AV, JSON.stringify(data.avatar)); } catch {}
        const r = await api('icon', data);
        if (r.ok) { S.me.icon = r.body.icon; drawPreview(); drawMe(); }
        if (backBtn) backBtn.style.display = S.me.icon.type === 'image' ? '' : 'none';
        return r.ok;
      };
      const avBox = window.AeroAvatar && document.documentElement.classList.contains('px')
        ? AeroAvatar.builder(S.me.icon.type === 'avatar' ? S.me.icon.a : AeroAvatar.fromName(S.me.name), a => setIcon({ avatar: a }).then(ok => { if (ok) toast('Avatar saved.'); return ok; }))
        : null;
      for (const em of ICON_EMOJI) grid.appendChild(el('button', { text: em, class: S.me.icon.emoji === em ? 'on' : '', onclick: () => setIcon({ emoji: em, bg }) }));
      const bgs = el('div', { class: 'swatches', style: { marginBottom: '10px' } });
      for (const c of ICON_BGS) bgs.appendChild(el('div', { class: 'swatch' + (c === bg ? ' on' : ''), style: { background: c }, onclick: e => {
        bg = c; [...bgs.children].forEach(x => x.classList.toggle('on', x === e.target));
        if (S.me.icon.type === 'emoji') setIcon({ emoji: S.me.icon.emoji, bg });
      } }));
      const file = el('input', { type: 'file', accept: 'image/*', style: { display: 'none' } });
      file.onchange = () => {
        const f = file.files[0]; if (!f) return;
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas'); c.width = c.height = 96;
          const s = Math.min(img.width, img.height);
          c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 96, 96);
          setIcon({ image: c.toDataURL('image/png') });
          URL.revokeObjectURL(img.src);
        };
        img.onerror = () => toast('That file isn’t a picture I can read.', { err: true });
        img.src = URL.createObjectURL(f);
      };
      const prof = el('textarea', { rows: 6, maxlength: 2000, style: { width: '100%', resize: 'vertical' }, placeholder: 'Tell people about yourself: hobbies, favorite music, a quote you love…' });
      prof.value = S.me.profile || '';
      const saveProf = el('button', { class: 'btn small green', text: 'Save Profile', onclick: async () => { const r = await api('profile', { profile: prof.value }); if (r.ok) { S.me.profile = prof.value; toast('Profile saved.'); } } });
      const upload = el('div', { class: 'row' }, el('button', { class: 'btn small silver', text: '🖼 Use my own picture…', onclick: () => file.click() }), file);
      if (avBox) {
        backBtn = el('button', { class: 'btn small green', text: '↩ Use my avatar instead', onclick: () => setIcon({ avatar: lastAvatar() }).then(ok => { if (ok) toast('Back to your avatar.'); }) });
        backBtn.style.display = S.me.icon.type === 'image' ? '' : 'none';
        upload.appendChild(backBtn);
      }
      if (avBox) p.append(preview, el('h4', { text: 'Avatar' }), avBox, el('h4', { text: 'Or use your own picture' }), upload,
        el('h4', { text: 'Profile' }), prof, el('div', { class: 'row', style: { marginTop: '8px', justifyContent: 'flex-end' } }, saveProf));
      else p.append(preview,
        el('h4', { text: 'Buddy icon' }), grid,
        el('div', { class: 'row' }, el('span', { style: { fontSize: '12px', color: '#3d6584' }, text: 'Background:' }), bgs),
        upload,
        el('h4', { text: 'Profile' }), prof, el('div', { class: 'row', style: { marginTop: '8px', justifyContent: 'flex-end' } }, saveProf));
    }
    // Away
    {
      const p = panes.away;
      const list = el('div', { class: 'card-list' });
      const draw = () => {
        list.innerHTML = '';
        S.settings.awayPresets.forEach((m, i) => list.appendChild(el('div', { class: 'card' }, el('span', { class: 'grow', text: m }),
          el('button', { class: 'btn tiny', text: 'Use', onclick: () => setStatus('away', m) }),
          el('button', { class: 'btn tiny silver', text: '✕', onclick: () => { S.settings.awayPresets.splice(i, 1); saveSettings(); draw(); } }))));
        if (!S.settings.awayPresets.length) list.appendChild(el('div', { class: 'note', text: 'No saved away messages.' }));
      };
      draw();
      const ta = el('textarea', { rows: 2, maxlength: 300, style: { width: '100%', resize: 'none' }, placeholder: 'New away message… (%n = their name)' });
      p.append(el('p', { class: 'hint', text: 'When you’re away, people see your away message next to your name and at the top of your DMs. %n becomes their name, %t the time, %d the date.' }),
        list, ta, el('div', { class: 'row', style: { marginTop: '8px', justifyContent: 'flex-end' } },
          el('button', { class: 'btn small green', text: 'Add', onclick: () => { const v = ta.value.trim(); if (v) { S.settings.awayPresets.push(v); ta.value = ''; saveSettings(); draw(); } } })),
        el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: S.settings.prefs.autoBack, onchange: e => { S.settings.prefs.autoBack = e.target.checked; saveSettings(); } }), 'Come back automatically when I send a message'));
    }
    // Sounds
    {
      const p = panes.sounds;
      const names = { im: 'New DM', msg: 'Chat room message', join: 'Someone enters the room', leave: 'Someone leaves the room', buddyIn: 'Buddy signs on', buddyOut: 'Buddy signs off', alert: 'Invites, pounces & warnings', mention: 'Someone @mentions me' };
      p.append(el('p', { class: 'hint', text: 'Busy status silences everything.' }));
      for (const [k, label] of Object.entries(names)) {
        p.appendChild(el('div', { class: 'row' },
          el('label', { class: 'check', style: { flex: 1 } }, el('input', { type: 'checkbox', checked: S.settings.prefs.sounds[k] !== false, onchange: e => { S.settings.prefs.sounds[k] = e.target.checked; saveSettings(); } }), label),
          el('button', { class: 'btn tiny silver', text: '▶ Play', onclick: () => SFX[k]() })));
      }
      p.appendChild(el('label', { class: 'check', style: { marginTop: '10px' } }, el('input', { type: 'checkbox', checked: S.settings.prefs.muted, onchange: e => { S.settings.prefs.muted = e.target.checked; setMuteIcon(); saveSettings(); } }), 'Mute all sounds'));
      daily.popPane(p);
    }
    // Phone notifications (Stage 38): only on the phone app
    if (document.documentElement.classList.contains('phone') && window.AeroPush) {
      const p = panes.sounds, note = el('p', { class: 'hint' }), b = el('button', { class: 'btn small' });
      const upd = async () => {
        const st = await AeroPush.status();
        b.style.display = st === 'unsupported' || st === 'install' || st === 'denied' ? 'none' : '';
        b.textContent = st === 'on' ? '🔔 Notifications are on: turn off' : '🔔 Turn on notifications';
        note.textContent = { on: 'You get a notification for new DMs and room messages, calls, @mentions, friend requests and raids on your colonies while you are away.', off: 'Get a notification for new DMs and room messages, calls, @mentions, friend requests and raids on your colonies while you are away.', denied: 'Notifications are blocked for AeroChat. Turn them on in your phone’s Settings.', install: 'On iPhone, add AeroChat to your Home Screen first (Share, then Add to Home Screen), then open it from there.', unsupported: 'This phone or browser can’t get notifications from AeroChat.' }[st];
      };
      b.onclick = async () => { b.disabled = true; try { (await AeroPush.status()) === 'on' ? await AeroPush.disable() : await AeroPush.enable(); } catch (e) { toast('Could not change notifications: ' + e.message, { err: true }); } b.disabled = false; upd(); };
      p.append(el('p', { class: 'hint', style: { marginTop: '14px' }, text: 'Phone notifications' }), note, b);
      upd();
    }
    // Pounce
    {
      const p = panes.pounce;
      const list = el('div', { class: 'card-list' });
      const whenText = { signon: 'signs on', return: 'returns from away/idle', both: 'signs on or returns' };
      const draw = () => {
        list.innerHTML = '';
        S.settings.pounces.forEach((po, i) => list.appendChild(el('div', { class: 'card' },
          el('span', { class: 'grow', text: `When ${po.who} ${whenText[po.when]}: ${po.msg ? `send “${po.msg}”` : 'alert me'}${po.openIM ? ', open the DM' : ''}${po.repeat ? ' (every time)' : ''}` }),
          el('button', { class: 'btn tiny silver', text: '✕', onclick: () => { S.settings.pounces.splice(i, 1); saveSettings(); draw(); } }))));
        if (!S.settings.pounces.length) list.appendChild(el('div', { class: 'note', text: 'No pounces set.' }));
      };
      draw();
      const who = el('input', { type: 'text', maxlength: 20, placeholder: 'Screen name', style: { flex: 1 } });
      who.value = pounceWho;
      const when = el('select', {}, Object.entries(whenText).map(([v, t]) => el('option', { value: v, text: t })));
      const msg = el('input', { type: 'text', maxlength: 300, placeholder: 'Send this DM (leave empty to just alert me)', style: { width: '100%' } });
      const openC = el('input', { type: 'checkbox', checked: true });
      const repC = el('input', { type: 'checkbox' });
      p.append(el('p', { class: 'hint', text: 'Buddy Pounce watches for someone and alerts you, or sends them a message, the moment they show up.' }),
        list, el('h4', { text: 'New pounce' }),
        el('div', { class: 'row' }, who, when), msg,
        el('div', { class: 'row', style: { marginTop: '8px' } }, el('label', { class: 'check' }, openC, 'Open the DM'), el('label', { class: 'check' }, repC, 'Keep it (don’t remove after it fires)')),
        el('div', { class: 'row', style: { justifyContent: 'flex-end' } }, el('button', { class: 'btn small green', text: 'Add Pounce', onclick: () => {
          const n = who.value.trim(); if (!n) return toast('Type a screen name.', { err: true });
          S.settings.pounces.push({ who: n, when: when.value, msg: msg.value.trim(), openIM: openC.checked, repeat: repC.checked });
          saveSettings(); draw(); who.value = ''; msg.value = '';
        } })));
      if (pounceWho) setTimeout(() => msg.focus(), 50);
    }
    // Privacy
    {
      const p = panes.privacy;
      const list = el('div', { class: 'card-list' });
      const draw = () => {
        list.innerHTML = '';
        S.settings.blocked.forEach(n => list.appendChild(el('div', { class: 'card' }, el('span', { class: 'grow', text: n }), el('button', { class: 'btn tiny silver', text: 'Unblock', onclick: () => { toggleBlock(n); draw(); } }))));
        if (!S.settings.blocked.length) list.appendChild(el('div', { class: 'note', text: 'You haven’t blocked anyone.' }));
      };
      draw();
      const n = el('input', { type: 'text', maxlength: 20, placeholder: 'Screen name', style: { flex: 1 } });
      p.append(el('p', { class: 'hint', text: 'Blocked members can’t DM or invite you, and you won’t see their messages in chat rooms. Use Invisible status to hide from everyone.' }),
        el('label', { class: 'check', style: { marginBottom: '10px' } }, el('input', { type: 'checkbox', id: 'receiptsIn', checked: S.settings.prefs.receipts !== false, onchange: e => { S.settings.prefs.receipts = e.target.checked; saveSettings(); for (const w of dmWins.values()) daily.drawSeen(w); } }), 'Show when DMs were read (off: you don’t see it from others either)'),
        list, el('div', { class: 'row' }, n, el('button', { class: 'btn small red', text: 'Block', onclick: () => { const v = n.value.trim(); if (v && !blocked(v)) { toggleBlock(v); n.value = ''; draw(); } } })));
    }
    // General
    {
      const p = panes.general;
      const idleSel = el('select', {}, [5, 10, 15, 30, 60].map(m => el('option', { value: m, text: `${m} minutes` })));
      idleSel.value = S.settings.prefs.idleMinutes;
      idleSel.onchange = () => { S.settings.prefs.idleMinutes = Number(idleSel.value); saveSettings(); };
      p.append(
        el('label', { class: 'check sp-pc', style: { marginBottom: '10px' } }, el('input', { type: 'checkbox', id: 'simpleIn', checked: !!S.settings.prefs.simple, onchange: e => { S.settings.prefs.simple = e.target.checked; daily.simple(); saveSettings(); } }), 'Simple view: just the chat, without scenery, pets and text styles'),
        el('label', { class: 'check', style: { marginBottom: '10px' } }, el('input', { type: 'checkbox', checked: S.settings.prefs.timestamps, onchange: e => { S.settings.prefs.timestamps = e.target.checked; document.body.classList.toggle('nots', !e.target.checked); saveSettings(); } }), 'Show timestamps'),
        el('label', { class: 'check sp-pc', style: { marginBottom: '10px' } }, el('input', { type: 'checkbox', id: 'petsInChatIn', checked: S.settings.prefs.petsInChat !== false, onchange: e => { S.settings.prefs.petsInChat = e.target.checked; drawChatPets(true); saveSettings(); } }), 'Show pets in chat'),
        ...(window.AeroExtrasPC ? [['pocket', 'Bubble Pocket: your pet on a little screen (on this device)'], ['player', 'Media player bar (on this computer)']].filter(([k]) => AeroExtrasPC.has(k)) : []).map(([k, t]) =>
          el('label', { class: 'check', style: { marginBottom: '10px' } }, el('input', { type: 'checkbox', id: k + 'In', checked: AeroExtrasPC.on(k), onchange: e => AeroExtrasPC.set(k, e.target.checked) }), t)),
        el('div', { class: 'row' }, el('span', { text: 'Show me as idle after' }), idleSel),
        el('div', { class: 'row sp-pc', style: { marginTop: '10px' } }, el('span', { text: 'Light or dark' }), (() => {
          const t = el('select', { id: 'themeSel' }, [['auto', 'Auto (dark at night)'], ['light', 'Light'], ['dark', 'Dark']].map(([v, x]) => el('option', { value: v, text: x })));
          t.value = S.settings.prefs.theme || 'auto';
          t.onchange = () => { S.settings.prefs.theme = t.value; if (window.AeroDC) AeroDC.theme(t.value); saveSettings(); };
          return t;
        })()),
        el('p', { class: 'hint sp-pc', text: 'Light, Dark and Auto change how the new layout looks once the admin turns it on. Auto goes dark from 7 PM to 7 AM by your computer’s clock.' }),
        el('h4', { class: 'sp-pc', text: 'Keyboard tips', style: { marginTop: '14px' } }),
        el('p', { class: 'hint', text: 'Enter sends, Shift+Enter makes a new line. Right-click anyone in your lists for more options. Type /help in a room for commands.' }));
    }

    extras.accountPane(panes.account);

    w.append(tabs, body);
    show(tab);
  }
  $('prefsBtn').onclick = () => openPrefs('profile');
  $('addBuddyBtn').onclick = async e => {
    const n = await ask({ title: 'Add a Buddy', label: 'Screen name of your new buddy:', placeholder: 'Screen name' });
    if (!n || !n.trim()) return;
    const r = await api('info', { name: n.trim() });
    if (!r.ok) return;
    addBuddy(r.body.name, S.settings.groups[0]);
    toast(`Added ${r.body.name} to ${S.settings.groups[0].name}. Right-click them to move groups.`);
  };

  // =====================================================================
  //  Pets, Bubbles (points) and My Little Galaxy
  // =====================================================================
  const NS = 'http://www.w3.org/2000/svg';
  const sv = (tag, attrs = {}, ...kids) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) e.setAttribute(k, v);
    for (const k of kids.flat()) if (k) e.append(k.nodeType ? k : String(k));
    return e;
  };
  const PET_COLORS = {
    aqua: ['#d6f4ff', '#5cc6f5', '#1b8fd6'], mint: ['#dcfff1', '#7fe3b8', '#2fa877'], sunset: ['#ffe6d4', '#ffa07a', '#ef5f5a'],
    lilac: ['#f3eaff', '#c3a6ff', '#8a63e6'], gold: ['#fff8d0', '#ffd75e', '#e39b00'],
  };
  const HEAD_TOP = { bubblet: 22, cloudlet: 24, sproutling: 32, starling: 20 };
  const EYE_Y = { bubblet: 58, cloudlet: 60, sproutling: 62, starling: 58 };
  let gid = 0;

  // Adult forms (stage 22b). Per species: scarf half width, right edge of the bag. `back` goes behind the body, `front` over it,
  // `head` only when no shop hat is worn (shades go with it). The pixel look has the same table in pxpet.js.
  const FIT = { bubblet: [35, 99], cloudlet: [35, 103], sproutling: [28, 94], starling: [24, 95] };
  const oP = (d, fill, stroke, w = 1.8, x = {}) => sv('path', { d, fill: fill || 'none', stroke, 'stroke-width': w, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', ...x });
  const oC = (cx, cy, r, fill, stroke, w = 1.5) => sv('circle', { cx, cy, r, fill, stroke, 'stroke-width': w });
  const oStar = (cx, cy, r, fill, stroke, w = 1.4) => sv('polygon', { points: Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .48 : r; return `${(cx + q * Math.cos(a)).toFixed(1)},${(cy + q * Math.sin(a)).toFixed(1)}`; }).join(' '), fill, stroke, 'stroke-width': w, 'stroke-linejoin': 'round' });
  const oBand = (sp, ey, fill, stroke, h = 6) => { const w = FIT[sp][0], y = ey + 17; return oP(`M${50 - w} ${y} Q50 ${y + 11} ${50 + w} ${y} L${50 + w - 2} ${y + h} Q50 ${y + 12 + h} ${52 - w} ${y + h} Z`, fill, stroke, 1.5); };
  const OUTFIT = {
    racer: {
      back: (sp, t, ey) => { const r = FIT[sp][1] - 4, y = ey - 26; return [oP(`M${r} ${ey + 30} L${r} ${y}`, '', '#6b7688', 3), sv('rect', { x: r, y, width: 22, height: 16, fill: '#fff', stroke: '#1d2a44', 'stroke-width': 1.5 }),
        ...[[0, 0], [2, 0], [1, 1], [3, 1], [0, 2], [2, 2]].map(([i, j]) => sv('rect', { x: r + i * 5.5, y: y + j * 5.33, width: 5.5, height: 5.33, fill: '#1d2a44' }))]; },
      front: (sp, t, ey) => [oBand(sp, ey, '#ffffff', '#8a97ab'), oC(50, ey + 27, 8.5, '#ffe14d', '#b98310'), sv('text', { x: 50, y: ey + 31.5, 'font-size': 12, 'font-weight': 800, 'text-anchor': 'middle', fill: '#1d2a44', 'font-family': 'Verdana, sans-serif' }, '7')],
      head: (sp, t) => [oP(`M27 ${t + 12} C25 ${t - 17} 75 ${t - 17} 73 ${t + 12} Q50 ${t + 3} 27 ${t + 12} Z`, '#e8443a', '#8c1f1a'), oP(`M44 ${t - 8.5} Q50 ${t - 10} 56 ${t - 8.5} L55 ${t + 7.4} Q50 ${t + 7} 45 ${t + 7.4} Z`, '#fff', '#fff', .5),
        oP(`M25 ${t + 12} Q50 ${t + 1} 75 ${t + 12} L75 ${t + 15} Q50 ${t + 5} 25 ${t + 15} Z`, '#1d2a44', '#1d2a44', 1), oP(`M33 ${t + 1} Q35 ${t - 6} 40 ${t - 7}`, '', '#fff', 2.5, { opacity: .6 })],
    },
    stargazer: {
      back: (sp, t, ey) => { const r = FIT[sp][1]; return [oP(`M${r - 8} ${ey + 8} L${r - 16} ${ey + 34} M${r - 8} ${ey + 8} L${r} ${ey + 34}`, '', '#6e431c', 3),
        sv('g', { transform: `rotate(-38 ${r - 8} ${ey + 4})` }, sv('rect', { x: r - 26, y: ey - 3, width: 26, height: 13, rx: 2, fill: '#c9913c', stroke: '#6e431c', 'stroke-width': 1.8 }), sv('rect', { x: r - 2, y: ey - 5, width: 13, height: 17, rx: 2, fill: '#ffd75e', stroke: '#6e431c', 'stroke-width': 1.8 }), sv('rect', { x: r + 9, y: ey - 3, width: 3, height: 13, fill: '#bfefff' }))]; },
      front: (sp, t, ey) => [oBand(sp, ey, '#5b46c4', '#2f2280', 8), oC(50, ey + 27, 6, '#ffe89a', '#b98310'), oC(52.5, ey + 25.5, 4.6, '#5b46c4', 'none', 0)],
      head: (sp, t) => [oP(`M31 ${t + 4} Q42 ${t - 10} 47 ${t - 25} Q53 ${t - 31} 64 ${t - 24} Q56 ${t - 22} 57 ${t - 14} Q60 ${t - 4} 69 ${t + 4} Z`, '#4a38b0', '#241a66'), oStar(46, t - 5, 5, '#ffe14d', '#b98310', 1), oStar(58, t - 1, 3, '#fff', '#bcb0ff', .6), oC(52, t - 16, 1.6, '#fff', 'none', 0),
        sv('ellipse', { cx: 50, cy: t + 5, rx: 28, ry: 5.5, fill: '#6d58dc', stroke: '#241a66', 'stroke-width': 1.8 })],
    },
    gamer: {
      front: (sp, t, ey) => { const y = ey + 22; return [oBand(sp, ey, '#39434f', '#171d26', 5), oP(`M33 ${y + 2} Q50 ${y - 3} 67 ${y + 2} Q75 ${y + 15} 67 ${y + 17} Q62 ${y + 17} 59 ${y + 11} L41 ${y + 11} Q38 ${y + 17} 33 ${y + 17} Q25 ${y + 15} 33 ${y + 2} Z`, '#f2f5fa', '#4a5870'),
        oP(`M37 ${y + 3.5} V${y + 9.5} M34 ${y + 6.5} H40`, '', '#39434f', 2.4), oC(60, y + 8, 1.9, '#4cbf3c', 'none', 0), oC(64, y + 5, 1.9, '#ff5f5a', 'none', 0), oC(50, y + 5, 1.7, '#5cc6f5', 'none', 0)]; },
      head: (sp, t) => [oP(`M29 ${t + 8} C28 ${t - 16} 72 ${t - 16} 71 ${t + 8} Q50 ${t} 29 ${t + 8} Z`, '#3fbf6a', '#176b36'), oP(`M50 ${t - 10} V${t + 3.5}`, '', '#176b36', 1.3), oP(`M66 ${t + 1} Q86 ${t - 3} 89 ${t + 7} Q80 ${t + 10} 70 ${t + 8} Z`, '#2c9a50', '#176b36'), oC(50, t - 11, 2.6, '#c9ffd9', '#176b36', 1.2),
        sv('rect', { x: 34, y: t - 4, width: 11, height: 7, rx: 1.5, fill: '#17321f' }), sv('rect', { x: 36, y: t - 2, width: 2, height: 2, fill: '#8ff05c' }), sv('rect', { x: 41, y: t - 2, width: 2, height: 2, fill: '#8ff05c' })],
    },
    popstar: {
      front: (sp, t, ey) => { const r = FIT[sp][1] - 12, w = FIT[sp][0], y = ey + 17; return [oBand(sp, ey, '#ff5fa8', '#a81f63', 8), ...[-.75, -.4, .4, .75].map((k, i) => oC(50 + k * w, y + 9.5 - Math.abs(k) * 6, 1.7, i % 2 ? '#fff' : '#ffe14d', 'none', 0)), oStar(50, ey + 27, 7.5, '#ffe14d', '#b98310'),
        sv('g', { transform: `rotate(18 ${r} ${ey + 18})` }, sv('rect', { x: r - 3, y: ey + 14, width: 6, height: 20, rx: 2.5, fill: '#39434f', stroke: '#171d26', 'stroke-width': 1.5 }), oC(r, ey + 10, 7, '#dfe7f0', '#5b6678'), oP(`M${r - 5} ${ey + 8} H${r + 5} M${r - 5} ${ey + 12} H${r + 5}`, '', '#93a5bd', 1.2))]; },
      head: (sp, t) => [oP(`M30 ${t + 9} Q50 ${t - 7} 70 ${t + 9}`, '', '#a81f63', 6), oP(`M30 ${t + 9} Q50 ${t - 7} 70 ${t + 9}`, '', '#ff8fc4', 3.2), oP(`M41 ${t + 1} L34 ${t - 13} M59 ${t + 1} L66 ${t - 13}`, '', '#a81f63', 2.2), oStar(33, t - 17, 9, '#ffe14d', '#b98310'), oStar(67, t - 17, 9, '#ffe14d', '#b98310')],
    },
    partypet: {
      back: (sp, t, ey) => { const r = FIT[sp][1]; return [oP(`M${r - 14} ${ey + 22} Q${r - 2} ${ey} ${r - 5} ${ey - 20} M${r - 14} ${ey + 22} Q${r + 4} ${ey + 4} ${r + 7} ${ey - 8}`, '', '#8a97ab', 1.4), sv('ellipse', { cx: r - 4, cy: ey - 32, rx: 9, ry: 11, fill: '#ff6f8f', stroke: '#b02a4c', 'stroke-width': 1.5 }), sv('ellipse', { cx: r + 8, cy: ey - 17, rx: 8, ry: 10, fill: '#5cc6f5', stroke: '#1b6fa8', 'stroke-width': 1.5 }), sv('ellipse', { cx: r - 7, cy: ey - 36, rx: 2.4, ry: 3.6, fill: '#fff', opacity: .7 }), sv('ellipse', { cx: r + 5, cy: ey - 21, rx: 2, ry: 3, fill: '#fff', opacity: .7 })]; },
      front: (sp, t, ey) => { const y = ey + 25; return [oP(`M50 ${y} L34 ${y - 8} Q31 ${y} 34 ${y + 8} Z M50 ${y} L66 ${y - 8} Q69 ${y} 66 ${y + 8} Z`, '#9b5cf0', '#4f2390'), ...[[39, -2], [40, 3], [60, -2], [61, 3]].map(([x, d]) => oC(x, y + d, 1.6, '#ffe14d', 'none', 0)), oC(50, y, 4, '#ffe14d', '#b98310')]; },
      head: (sp, t) => [oP(`M36 ${t + 3} L38 ${t - 20} Q50 ${t - 24} 62 ${t - 20} L64 ${t + 3} Z`, '#5cc6f5', '#1b5f94'), oP(`M36.6 ${t - 4} L37.2 ${t - 11} Q50 ${t - 14} 62.8 ${t - 11} L63.4 ${t - 4} Q50 ${t - 7} 36.6 ${t - 4} Z`, '#ff8fb1', '#b02a4c', 1), sv('ellipse', { cx: 50, cy: t + 4, rx: 23, ry: 4.6, fill: '#8adcff', stroke: '#1b5f94', 'stroke-width': 1.8 }), oStar(50, t - 8, 5, '#ffe14d', '#b98310', 1), ...[[40, -25, '#ff8fb1'], [60, -26, '#8ff05c'], [50, -29, '#ffd75e']].map(([x, y, c]) => oC(x, t + y, 1.8, c, 'none', 0))],
    },
    guardian: {
      back: (sp, t, ey) => { const r = FIT[sp][1] - 2, l = 100 - r; return [oP(`M${l + 12} ${ey - 2} Q${l - 8} ${ey + 20} ${l - 4} ${ey + 36} Q50 ${ey + 42} ${r + 4} ${ey + 36} Q${r + 8} ${ey + 20} ${r - 12} ${ey - 2} Z`, '#c7362e', '#751712')]; },
      front: (sp, t, ey) => { const x = FIT[sp][1] - 20, y = ey + 8; return [oBand(sp, ey, '#c9d5e4', '#56657c', 5), oP(`M${x - 12} ${y} Q${x} ${y - 5} ${x + 12} ${y} Q${x + 13} ${y + 18} ${x} ${y + 27} Q${x - 13} ${y + 18} ${x - 12} ${y} Z`, '#3f7fe0', '#1a3a78', 2.2), oP(`M${x - 8} ${y + 3} Q${x} ${y} ${x + 8} ${y + 3} Q${x + 8} ${y + 15} ${x} ${y + 22} Q${x - 8} ${y + 15} ${x - 8} ${y + 3} Z`, '#6fa6f5', '#dbe9ff', 1.2), oStar(x, y + 11, 6, '#ffe14d', '#b98310', 1)]; },
      head: (sp, t) => [oP(`M47 ${t - 12} Q44 ${t - 30} 64 ${t - 28} Q60 ${t - 23} 66 ${t - 18} Q57 ${t - 18} 53 ${t - 11} Z`, '#e8443a', '#8c1f1a', 1.5), oP(`M28 ${t + 11} C27 ${t - 18} 73 ${t - 18} 72 ${t + 11} Q50 ${t + 2} 28 ${t + 11} Z`, '#d3dde9', '#56657c'), oP(`M28 ${t + 11} Q50 ${t + 2} 72 ${t + 11} L72 ${t + 14.5} Q50 ${t + 6} 28 ${t + 14.5} Z`, '#ffd75e', '#b98310', 1.2), oP(`M50 ${t - 11} V${t + 5}`, '', '#93a5bd', 2.5), oP(`M34 ${t + 1} Q36 ${t - 6} 41 ${t - 8}`, '', '#fff', 2.6, { opacity: .8 })],
    },
    chef: {
      back: (sp, t, ey) => { const r = FIT[sp][1]; return [sv('g', { transform: `rotate(24 ${r - 10} ${ey + 20})` }, sv('rect', { x: r - 12, y: ey - 4, width: 5, height: 34, rx: 2.5, fill: '#b8743a', stroke: '#6e431c', 'stroke-width': 1.5 }), sv('rect', { x: r - 18, y: ey - 24, width: 17, height: 22, rx: 3, fill: '#c9d5e4', stroke: '#56657c', 'stroke-width': 1.8 }), oP(`M${r - 13.5} ${ey - 19} V${ey - 8} M${r - 9.5} ${ey - 19} V${ey - 8} M${r - 5.5} ${ey - 19} V${ey - 8}`, '', '#56657c', 1.8))]; },
      front: (sp, t, ey) => { const y = ey + 18; return [oP(`M36 ${y + 2} Q50 ${y + 8} 64 ${y + 2} L66 ${y + 15} Q50 ${y + 21} 34 ${y + 15} Z`, '#ffffff', '#93a5bd', 1.6), oP(`M44 ${y + 10} Q50 ${y + 12} 56 ${y + 10} L55 ${y + 15} Q50 ${y + 17} 45 ${y + 15} Z`, '#ffd9d4', '#e8443a', 1.2), oBand(sp, ey, '#e8443a', '#8c1f1a', 4)]; },
      head: (sp, t) => [oP(`M35 ${t - 6} Q22 ${t - 8} 27 ${t - 19} Q32 ${t - 27} 41 ${t - 23} Q50 ${t - 33} 59 ${t - 23} Q68 ${t - 27} 73 ${t - 19} Q78 ${t - 8} 65 ${t - 6} Z`, '#ffffff', '#93a5bd'), oP(`M35 ${t - 9} L34 ${t + 5} Q50 ${t + 10} 66 ${t + 5} L65 ${t - 9} Q50 ${t - 5} 35 ${t - 9} Z`, '#f3f7fc', '#93a5bd'), oP(`M43 ${t - 20} Q44 ${t - 14} 43 ${t - 9} M57 ${t - 20} Q56 ${t - 14} 57 ${t - 9}`, '', '#c9d5e4', 1.8)],
    },
    explorer: {
      back: (sp, t, ey) => { const r = FIT[sp][1], y = ey - 8; return [
        sv('rect', { x: r - 34, y, width: 34, height: 36, rx: 8, fill: '#a8703a', stroke: '#6e431c', 'stroke-width': 2 }),
        sv('rect', { x: r - 30, y: y + 18, width: 27, height: 14, rx: 4, fill: '#c48a4e', stroke: '#6e431c', 'stroke-width': 1.5 }),
        sv('rect', { x: r - 36, y: y - 8, width: 38, height: 11, rx: 5.5, fill: '#6fae6a', stroke: '#3c7040', 'stroke-width': 2 }),
        sv('path', { d: `M${r - 5} ${y - 7} V${y + 2}`, stroke: '#3c7040', 'stroke-width': 2 })]; },
      front: (sp, t, ey) => { const w = FIT[sp][0], y = ey + 17; return [
        sv('path', { d: `M${50 - w} ${y} Q50 ${y + 11} ${50 + w} ${y} L${50 + w - 2} ${y + 6} Q50 ${y + 18} ${52 - w} ${y + 6} Z`, fill: '#e8503f', stroke: '#a52c24', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }),
        sv('path', { d: `M41 ${y + 9} L59 ${y + 9} L50 ${y + 22} Z`, fill: '#f46a55', stroke: '#a52c24', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }),
        sv('circle', { cx: 50, cy: y + 8.5, r: 3.6, fill: '#ffd75e', stroke: '#b98310', 'stroke-width': 1.2 })]; },
      head: (sp, t) => { const y = t + 5; return [
        sv('path', { d: `M31 ${y} C31 ${y - 22} 41 ${y - 21} 50 ${y - 18} C59 ${y - 21} 69 ${y - 22} 69 ${y} Z`, fill: '#e3c68c', stroke: '#94713a', 'stroke-width': 1.8 }),
        sv('path', { d: `M31 ${y - 1} Q50 ${y + 4} 69 ${y - 1} L68 ${y - 8} Q50 ${y - 3} 32 ${y - 8} Z`, fill: '#8a5a2c' }),
        sv('ellipse', { cx: 50, cy: y + 1, rx: 31, ry: 5.5, fill: '#f0d9a6', stroke: '#94713a', 'stroke-width': 1.8 }),
        sv('path', { d: `M38 ${y - 13} Q42 ${y - 17} 46 ${y - 15}`, stroke: '#fff', 'stroke-width': 2.5, 'stroke-linecap': 'round', fill: 'none', opacity: .6 })]; },
    },
  };

  function eggSVG(pet, size = 76) {
    const pal = PET_COLORS[pet.color] || PET_COLORS.aqua;
    const id = 'eg' + (++gid);
    const s = sv('svg', { viewBox: '0 0 100 100', width: size * .8, height: size * .8, style: 'overflow:visible;display:block' });
    s.append(
      sv('defs', {}, sv('radialGradient', { id, cx: '.38', cy: '.32', r: '.8' }, sv('stop', { offset: '0', 'stop-color': '#fff' }), sv('stop', { offset: '.55', 'stop-color': pal[0] }), sv('stop', { offset: '1', 'stop-color': pal[1] }))),
      sv('ellipse', { cx: 50, cy: 94, rx: 24, ry: 4, fill: 'rgba(0,40,90,.18)' }),
      sv('path', { d: 'M50 12 C70 12 80 48 80 64 C80 82 67 93 50 93 C33 93 20 82 20 64 C20 48 30 12 50 12 Z', fill: `url(#${id})`, stroke: pal[2], 'stroke-width': 1.5 }),
      sv('circle', { cx: 40, cy: 52, r: 5, fill: pal[2], opacity: .5 }), sv('circle', { cx: 62, cy: 66, r: 6.5, fill: pal[2], opacity: .45 }), sv('circle', { cx: 52, cy: 32, r: 3.5, fill: pal[2], opacity: .5 }),
      sv('ellipse', { cx: 40, cy: 30, rx: 7, ry: 11, fill: '#fff', opacity: .55, transform: 'rotate(-20 40 30)' }));
    return s;
  }

  const PXON = () => document.documentElement.classList.contains('px') && !!window.AeroPxPet;
  function petSVG(pet, size = 76) {
    if (PXON()) return AeroPxPet.draw(pet, size, PET_COLORS[pet.color] || PET_COLORS.aqua);
    if (pet.mood === 'egg') return eggSVG(pet, size);
    const sp = HEAD_TOP[pet.species] !== undefined ? pet.species : 'bubblet';
    const pal = PET_COLORS[pet.color] || PET_COLORS.aqua;
    const lvl = Math.max(1, Math.min(5, pet.level || 1));
    const id = 'pg' + (++gid);
    const px = Math.round(size * (0.8 + lvl * 0.05));
    const s = sv('svg', { viewBox: '-12 -16 124 124', width: px, height: px, style: 'overflow:visible;display:block' });
    s.appendChild(sv('defs', {},
      sv('linearGradient', { id, x1: 0, y1: 12, x2: 0, y2: 96, gradientUnits: 'userSpaceOnUse' },
        sv('stop', { offset: '0', 'stop-color': pal[0] }), sv('stop', { offset: '.45', 'stop-color': pal[1] }), sv('stop', { offset: '1', 'stop-color': pal[2] })),
      sv('radialGradient', { id: id + 'a' }, sv('stop', { offset: '0', 'stop-color': pal[1], 'stop-opacity': '.55' }), sv('stop', { offset: '1', 'stop-color': pal[1], 'stop-opacity': '0' }))));
    const fill = `url(#${id})`;
    if (lvl >= 2) s.appendChild(sv('circle', { cx: 50, cy: 58, r: 40 + lvl * 4, fill: `url(#${id}a)` }));
    if (lvl >= 5) ['#ff8fb1', '#ffd75e', '#8ff05c', '#5cc6f5', '#c3a6ff'].forEach((c, i) => s.appendChild(sv('circle', { cx: 50, cy: 58, r: 50 + i * 2.2, fill: 'none', stroke: c, 'stroke-width': 2, opacity: .35 })));
    s.appendChild(sv('ellipse', { cx: 50, cy: 96, rx: 30, ry: 5, fill: 'rgba(0,40,90,.18)' })); // shadow

    const fit = OUTFIT[pet.form];
    if (fit && fit.back) s.append(...fit.back(sp, HEAD_TOP[sp], EYE_Y[sp]));

    // body
    if (sp === 'bubblet') s.appendChild(sv('path', { d: 'M50 22 C74 22 88 44 88 66 C88 86 72 94 50 94 C28 94 12 86 12 66 C12 44 26 22 50 22 Z', fill }));
    if (sp === 'cloudlet') {
      const g = sv('g', { fill });
      [[28, 66, 20], [50, 48, 26], [73, 62, 20], [50, 72, 24], [34, 78, 16], [66, 78, 16]].forEach(([cx, cy, r]) => g.appendChild(sv('circle', { cx, cy, r })));
      s.appendChild(g);
    }
    if (sp === 'sproutling') {
      s.appendChild(sv('path', { d: 'M50 34 C50 26 51 22 50 14', stroke: '#3f9c2a', 'stroke-width': 3.5, fill: 'none', 'stroke-linecap': 'round' }));
      s.appendChild(sv('ellipse', { cx: 40, cy: 15, rx: 11, ry: 5.5, fill: '#7fdc52', transform: 'rotate(-28 40 15)' }));
      s.appendChild(sv('ellipse', { cx: 61, cy: 12, rx: 11, ry: 5.5, fill: '#5fc23a', transform: 'rotate(24 61 12)' }));
      s.appendChild(sv('circle', { cx: 50, cy: 64, r: 31, fill }));
    }
    if (sp === 'starling') {
      const pts = [];
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 21 : 40; pts.push(`${(50 + r * Math.cos(a)).toFixed(1)},${(60 + r * Math.sin(a)).toFixed(1)}`); }
      s.appendChild(sv('polygon', { points: pts.join(' '), fill, stroke: fill, 'stroke-width': 11, 'stroke-linejoin': 'round' }));
    }
    // gloss + face
    const top = HEAD_TOP[sp], ey = EYE_Y[sp];
    s.appendChild(sv('ellipse', { cx: 38, cy: top + 16, rx: 13, ry: 7, fill: '#fff', opacity: .6, transform: `rotate(-20 38 ${top + 16})` }));
    // face changes with the pet's mood (sleep, sick, sad, naughty…); no mood = happy
    const md = pet.mood || 'happy', ink = { stroke: '#10304f', 'stroke-width': 2.4, fill: 'none', 'stroke-linecap': 'round' };
    if (md === 'sleep' || md === 'gone') s.append(
      sv('path', { d: `M35 ${ey} Q40 ${ey + 4} 45 ${ey}`, ...ink }), sv('path', { d: `M55 ${ey} Q60 ${ey + 4} 65 ${ey}`, ...ink }));
    else if (md === 'sick') s.append(
      sv('path', { d: `M36 ${ey - 4} L44 ${ey + 4} M44 ${ey - 4} L36 ${ey + 4}`, ...ink }), sv('path', { d: `M56 ${ey - 4} L64 ${ey + 4} M64 ${ey - 4} L56 ${ey + 4}`, ...ink }));
    else s.appendChild(sv('g', { class: 'pet-eyes' },
      sv('ellipse', { cx: 40, cy: ey, rx: 4.6, ry: md === 'sad' ? 4.6 : 5.8, fill: '#10304f' }), sv('ellipse', { cx: 60, cy: ey, rx: 4.6, ry: md === 'sad' ? 4.6 : 5.8, fill: '#10304f' }),
      sv('circle', { cx: 41.6, cy: ey - 2, r: 1.7, fill: '#fff' }), sv('circle', { cx: 61.6, cy: ey - 2, r: 1.7, fill: '#fff' })));
    if (md === 'sad') s.append(sv('path', { d: `M33 ${ey - 9} L44 ${ey - 6}`, ...ink, 'stroke-width': 1.8 }), sv('path', { d: `M67 ${ey - 9} L56 ${ey - 6}`, ...ink, 'stroke-width': 1.8 }));
    if (md === 'naughty') s.append(sv('path', { d: `M34 ${ey - 6} L45 ${ey - 9}`, ...ink, 'stroke-width': 1.8 }), sv('path', { d: `M66 ${ey - 6} L55 ${ey - 9}`, ...ink, 'stroke-width': 1.8 }));
    if (md !== 'sick') {
      s.appendChild(sv('ellipse', { cx: 31, cy: ey + 8, rx: 5, ry: 3, fill: '#ff8fb1', opacity: .55 }));
      s.appendChild(sv('ellipse', { cx: 69, cy: ey + 8, rx: 5, ry: 3, fill: '#ff8fb1', opacity: .55 }));
    }
    const mouth = {
      happy: `M45 ${ey + 9} Q50 ${ey + 14} 55 ${ey + 9}`, ok: `M46 ${ey + 11} L54 ${ey + 11}`,
      sad: `M45 ${ey + 13} Q50 ${ey + 8} 55 ${ey + 13}`, sick: `M44 ${ey + 12} Q47 ${ey + 9} 50 ${ey + 12} Q53 ${ey + 15} 56 ${ey + 12}`,
      naughty: `M44 ${ey + 10} Q51 ${ey + 14} 57 ${ey + 8}`, sleep: `M48 ${ey + 11} Q50 ${ey + 13} 52 ${ey + 11}`, gone: `M46 ${ey + 11} Q50 ${ey + 13} 54 ${ey + 11}`,
    }[md] || `M45 ${ey + 9} Q50 ${ey + 14} 55 ${ey + 9}`;
    s.appendChild(sv('path', { d: mouth, ...ink, 'stroke-width': 2.2 }));

    // accessories
    const t = top;
    if (fit && fit.front) s.append(...fit.front(sp, t, ey));
    if (fit && fit.head && (!pet.hat || pet.hat === 'shades')) s.append(...fit.head(sp, t, ey));
    const emo = (txt, x, y, fs) => sv('text', { x, y, 'font-size': fs, 'text-anchor': 'middle', 'dominant-baseline': 'middle' }, txt);
    if (pet.hat === 'party') s.append(
      sv('polygon', { points: `50,${t - 26} 37,${t + 4} 63,${t + 4}`, fill: '#ff8fb1', stroke: '#fff', 'stroke-width': 1.5 }),
      sv('path', { d: `M43 ${t - 6} L57 ${t - 10} M40 ${t + 1} L60 ${t - 3}`, stroke: '#ffe066', 'stroke-width': 2.5 }),
      sv('circle', { cx: 50, cy: t - 27, r: 4.5, fill: '#ffe066' }));
    if (pet.hat === 'bow') s.appendChild(emo('🎀', 68, t + 4, 22));
    if (pet.hat === 'flowers') s.appendChild(emo('🌸🌼🌸', 50, t + 2, 12));
    if (pet.hat === 'crown') s.appendChild(emo('👑', 50, t - 4, 22));
    if (pet.hat === 'halo') s.appendChild(sv('ellipse', { cx: 50, cy: t - 11, rx: 17, ry: 5, fill: 'none', stroke: '#ffd75e', 'stroke-width': 4, opacity: .95 }));
    if (pet.hat === 'acorn') s.append(oP(`M50 ${t - 12} Q49 ${t - 19} 54 ${t - 22}`, '', '#6e431c', 4), oP(`M27 ${t + 9} C25 ${t - 17} 75 ${t - 17} 73 ${t + 9} Q50 ${t + 16} 27 ${t + 9} Z`, '#a8703a', '#5a3414'),
      ...[[36, 2], [45, 5], [55, 5], [64, 2], [41, -4], [50, -3], [59, -4]].map(([x, y]) => oP(`M${x - 4} ${t + y} Q${x} ${t + y + 5} ${x + 4} ${t + y}`, '', '#6e431c', 1.6)));
    if (pet.hat === 'starfish') s.append(sv('g', { transform: sp === 'starling' ? 'translate(-5 9)' : '' }, oStar(67, t + 8, 13, '#ff9a5c', '#b5501c', 2), ...[[67, 8], [67, 1], [73, 6], [61, 6], [70, 14], [64, 14]].map(([x, y]) => oC(x, t + y, 1.3, '#ffe0c2', 'none', 0))));
    if (pet.hat === 'shades') s.append(
      sv('rect', { x: 31, y: ey - 7, width: 17, height: 11, rx: 4, fill: '#173a5e', opacity: .92 }),
      sv('rect', { x: 52, y: ey - 7, width: 17, height: 11, rx: 4, fill: '#173a5e', opacity: .92 }),
      sv('path', { d: `M48 ${ey - 3} L52 ${ey - 3}`, stroke: '#173a5e', 'stroke-width': 2 }),
      sv('path', { d: `M34 ${ey - 5} L39 ${ey - 5}`, stroke: '#fff', 'stroke-width': 1.5, opacity: .7 }));
    if (pet.hat === 'headphones') s.append(
      sv('path', { d: `M20 ${ey - 2} C20 ${t - 10} 80 ${t - 10} 80 ${ey - 2}`, stroke: '#4a5a6e', 'stroke-width': 5, fill: 'none', 'stroke-linecap': 'round' }),
      sv('rect', { x: 13, y: ey - 10, width: 11, height: 18, rx: 5, fill: '#ff6f61' }), sv('rect', { x: 76, y: ey - 10, width: 11, height: 18, rx: 5, fill: '#ff6f61' }));
    // sparkles for higher levels
    if (lvl >= 3) {
      const spots = [[8, 30], [92, 40], [16, 86], [88, 84], [50, -6], [2, 60]].slice(0, lvl === 3 ? 3 : 6);
      spots.forEach(([x, y], i) => { const e = emo('✦', x, y, 10 + (i % 2) * 4); e.setAttribute('fill', '#fff7b0'); e.setAttribute('class', 'pet-spark'); e.style.animationDelay = (i * .4) + 's'; s.appendChild(e); });
    }
    return s;
  }

  const HOME_BG = { sky: ['sky', 'day'], aquarium: ['sea', 'day'], meadow: ['sky', 'day'], starry: ['sky', 'starry'] };
  function habitatInto(box, pet, petSize = 72, decor = true) {
    box.className = (box.classList.contains('habitat') ? 'habitat ' : '') + 'home-' + (pet.home || 'sky');
    box.innerHTML = '';
    const bg = PXON() ? null : HOME_BG[pet.home || 'sky'];
    if (PXON()) box.appendChild(el('div', { class: 'hab-bg pxhab', style: { backgroundImage: `url(/art/px-hab-${HOME_BG[pet.home] ? pet.home : 'sky'}.png)` } }));
    if (bg && window.AeroArt) box.appendChild(el('div', { class: 'hab-bg' }, AeroArt.backdrop(bg[0], bg[1], { width: '100%', height: '100%' })));
    if (bg && window.AeroArt && pet.home === 'meadow') box.append(el('div', { class: 'hab-hill' }), el('div', { class: 'hab-hill b' }));
    if (decor && pet.home === 'aquarium') for (let i = 0; i < 6; i++) { const s = 4 + Math.random() * 7; box.appendChild(el('span', { class: 'mini-bubble', style: { left: Math.random() * 95 + '%', width: s + 'px', height: s + 'px', animationDuration: 5 + Math.random() * 6 + 's', animationDelay: -Math.random() * 8 + 's' } })); }
    if (decor && pet.home === 'starry') for (let i = 0; i < 14; i++) box.appendChild(el('span', { class: 'mini-star', style: { left: Math.random() * 100 + '%', top: Math.random() * 60 + '%', animationDelay: -Math.random() * 3 + 's' } }));
    if (pet.home === 'sky' && !PXON()) box.appendChild(el('span', { style: { position: 'absolute', left: '62%', top: '14%', width: '46px', height: '14px', borderRadius: '50%', background: 'rgba(255,255,255,.85)', filter: 'blur(2px)' } }));
    const care = pet.care;
    const look = care ? { ...pet, mood: care.stage === 'egg' ? 'egg' : care.mood } : pet;
    const anim = el('div', { class: 'pet-anim' + (care ? ' ' + (care.stage === 'egg' ? 'egg' : care.mood) : '') }, petSVG(look, petSize));
    if (pet.form && look.mood !== 'egg') anim.classList.add('f-' + pet.form);
    if (care && care.trip) anim.style.visibility = 'hidden';
    box.append(el('div', { class: 'pet-stage' }, anim), el('div', { class: 'gloss' }));
    if (care) {
      if (care.asleep && !care.lights) box.appendChild(el('div', { class: 'hab-dark' }));
      for (let i = 0; i < (care.poops || 0); i++) box.appendChild(PXON() ? el('span', { class: 'hab-poop', style: { left: (8 + i * 18) + 'px' } }, AeroPxPet.poop(18)) : el('span', { class: 'hab-poop', text: '💩', style: { left: (8 + i * 18) + 'px' } }));
      if (care.asleep) ['z', 'Z', 'z'].forEach((z, i) => box.appendChild(el('span', { class: 'hab-zzz', text: z, style: { left: '58%', top: (22 - i * 6) + '%', fontSize: (10 + i * 3) + 'px', animationDelay: i * .7 + 's' } })));
      if (care.sick && !care.dead) box.appendChild(el('span', { class: 'hab-icon', text: '🤒', style: { left: '30%', top: '12%' } }));
      if (care.mood === 'naughty') box.appendChild(el('span', { class: 'hab-icon', text: '💢', style: { left: '62%', top: '10%' } }));
      if (care.alerts && care.alerts.length) box.appendChild(el('span', { class: 'hab-alert', text: '!' }));
      if (care.daycare) box.appendChild(el('div', { class: 'hab-sign', text: '🏨 At Daycare' }));
      else if (care.dead) box.appendChild(el('div', { class: 'hab-sign', text: '🌟 Floated off to the stars' }));
      else if (care.trip) box.appendChild(el('div', { class: 'hab-sign', text: '🎒 On an adventure' }));
      else if (care.stage === 'egg') box.appendChild(el('div', { class: 'hab-sign', text: '🥚 Hatching soon…' }));
    }
    return anim;
  }

  const pts = n => `🫧 ${n}`;
  const withCare = e => ({ ...e.pet, care: e.care });
  function hearts(box, ev) {
    const r = box.getBoundingClientRect();
    for (let i = 0; i < 3; i++) {
      const h = el('span', { class: 'heart', text: ['💖', '💗', '✨'][i], style: { left: (ev.clientX - r.left - 8) + 'px', top: (ev.clientY - r.top - 10) + 'px', animationDelay: i * .12 + 's', zIndex: 5 } });
      h.style.setProperty('--dx', (i - 1) * 18 + 'px');
      box.appendChild(h);
      setTimeout(() => h.remove(), 1500);
    }
  }
  function meterBar(v) { return el('span', { class: 'bar' }, el('i', { class: v < 25 ? 'low' : v < 50 ? 'mid' : '', style: { width: Math.max(0, Math.min(100, v)) + '%' } })); }
  const CARE_METERS = [['food', '🍙', 'Food'], ['fun', '🎈', 'Fun'], ['energy', '⚡', 'Energy'], ['health', '❤️', 'Health']];
  const CARE_METERS22 = CARE_METERS.slice(0, 3); // nothing lowers health any more
  function drawPet() {
    const e = S.me && S.me.eco; if (!e) return;
    habitatInto($('habitat'), withCare(e), 72);
    $('habitat').onclick = openPet;
    if (window.AeroPocket) AeroPocket.sync(e); // what you do in the My Pet window shows on Bubble Pocket at once
    const c = e.care;
    $('petMeters').innerHTML = '';
    $('petMeters').style.gridTemplateColumns = c && c.v ? 'repeat(3, 1fr)' : '';
    if (c && !c.dead && c.stage !== 'egg') for (const [k, ic, lb] of c.v ? CARE_METERS22 : CARE_METERS) $('petMeters').appendChild(el('span', { class: 'pm', title: `${lb}: ${c[k]}%` }, ic, meterBar(c[k])));
    $('petName').textContent = '';
    $('petName').append(e.pet.name + ' ', el('span', { class: 'lvl', title: c && c.pers ? c.pers.name : '', text: c ? c.stageName : '★'.repeat(e.pet.level) }));
    $('points').textContent = pts(e.points);
    if (wins.has('care')) drawCare();
  }

  // ---------- pet care window ----------
  const ALERT_TEXT = { sick: 'is sick 🤒 (give medicine)', hungry: 'is hungry', bored: 'is bored', poop: 'needs cleaning up', naughty: 'is misbehaving (scold it!)', lights: 'is asleep with the lights on', tired: 'is very tired' };
  const fmtAge = ms => { const h = Math.floor(ms / 3600000), d = Math.floor(h / 24); return d ? `${d}d ${h % 24}h` : h ? `${h}h ${Math.floor(ms / 60000) % 60}m` : `${Math.max(0, Math.floor(ms / 60000))}m`; };
  const CAUSE = { illness: 'an illness nobody treated', hunger: 'hunger', neglect: 'loneliness' };
  let careMsg = '', careGame = null, careView = '', careTrip = null, careFound = null, careShown = null, careBook = null; // careShown (stage 35): what the pet showed you // careView (stage 23): '' | 'trip' | 'book' | 'grow'
  async function careAct(action, arg) {
    const r = await api('care', { action, arg }, { quiet: true });
    const b = r.body || {};
    if (b.eco) S.me.eco = b.eco;
    careMsg = b.error || b.msg || '';
    if (b.story) careFound = { story: b.story, find: b.find }; else if (action !== 'pat') careFound = null;
    if (r.ok && b.shown) careShown = b.shown; else if (action !== 'pat') careShown = null;
    if (r.ok && b.book) careBook = b;
    if (r.ok && (action === 'trip' || action === 'grow')) careView = '';
    if (action === 'play' && r.ok) careGame = b.done ? null : b;
    if (action === 'game') careGame = r.ok && !b.done && b.game ? game24(b) : null;
    if (r.ok && !S.settings.prefs.muted && !document.hidden) tone(b.win === false || b.won === false || b.right === false ? [392, 330] : [880, 1175], { gap: .07, dur: .12, vol: .06 });
    drawPet();
    if (!wins.has('care')) { if (careMsg) toast(careMsg, { err: !r.ok }); return b; }
    const a = wins.get('care').querySelector('.pet-anim');
    if (a && b.anim) { a.classList.add(b.anim === 'happy' ? 'happy' : b.anim === 'eat' ? 'eat' : 'x'); }
    if (a && r.ok && S.petCat) propAnim(a.closest('.habitat'), action === 'toy' ? b.toy || arg : arg, action === 'toy' ? 'toy' : action === 'meal' || action === 'snack' ? 'food' : '');
    if (a && b.look) { a.classList.add('look-' + b.look); }
    return b;
  }
  function propAnim(box, key, kind) { /* ChrisChat stage 36: show the toy or food moving next to the pet */
    if (!box || !kind || !key) return;
    const item = kind === 'toy' ? (S.petCat.toys || {})[key] : (S.petCat.foods || {})[key];
    if (!item || !item.icon) return;
    box.querySelectorAll('.hab-prop').forEach(x => x.remove());
    const cls = kind === 'food' ? 'food' : ['yoyo', 'kite', 'ball', 'plush'].includes(key) ? key : 'ball';
    const p = el('span', { class: 'hab-prop emo-ok ' + cls, text: item.icon });
    box.appendChild(p);
    setTimeout(() => p.remove(), 3400);
  }
  // ---------- the pet's card since stage 22: no chores, a menu, toys, and what you found out ----------
  const STAT = { speed: ['💨', 'Speed'], brains: ['🧠', 'Brains'], charm: ['💫', 'Charm'], strength: ['💪', 'Strength'] };
  const fmtLeft = ms => { const m = Math.max(1, Math.round(ms / 60000)), h = Math.floor(m / 60); return h ? `${h}h ${m % 60}m` : `${m} min`; };
  async function openBook() { careFound = null; const r = await api('care', { action: 'book' }, { quiet: true }); if (r.ok) { careBook = r.body; careView = 'book'; careMsg = ''; drawCare(); } }
  async function petPal(what, name) {
    const r = await api('petpal', { do: what, name }, { quiet: true }), b = r.body || {};
    if (b.eco) S.me.eco = b.eco;
    const text = b.error || b.msg || '';
    if (wins.has('care') && b.eco) { careMsg = text; drawPet(); } else if (text) toast(text, { err: !r.ok });
  }
  const careBack = () => el('button', { class: 'btn small', style: { width: '100%', marginTop: '8px' }, text: '◀ Back', onclick: () => { careView = ''; careMsg = ''; drawCare(); } });
  function drawTripPlan(body, c, name) {
    const T = careTrip = careTrip || { to: 'beach', h: 4, pal: '' }, places = S.petCat.places;
    const opt = (on, icon, label, tip, go, off) => el('button', { class: 'btn small care-thing' + (on ? ' on' : ''), title: tip || '', disabled: !!off, 'aria-pressed': on ? 'true' : 'false', onclick: () => { go(); drawCare(); } }, icon ? el('span', { class: 'ic emo-ok', text: icon }) : null, label);
    const where = el('div', { class: 'care-pick' }), long = el('div', { class: 'care-pick h' }), who = el('div', { class: 'care-pick h' });
    for (const [k, p] of Object.entries(places)) where.appendChild(opt(T.to === k, p.icon, p.name.replace(/^The (.)/, (_, x) => x.toUpperCase()), '', () => { T.to = k; }));
    for (const h of S.petCat.hours) long.appendChild(opt(T.h === h, '', `${h} hour${h > 1 ? 's' : ''}`, h === 1 ? 'Mostly common stickers.' : h === 4 ? 'A better chance of something rare.' : 'The best chance of something rare, or even a hat.', () => { T.h = h; }));
    if (T.pal && !c.along.some(p => p.owner === T.pal && !p.why)) T.pal = '';
    who.appendChild(opt(!T.pal, '', 'Alone', '', () => { T.pal = ''; }));
    for (const p of c.along) who.appendChild(opt(T.pal === p.owner, '', p.pet, p.why || `${p.owner}’s pet. It finds something of its own.`, () => { T.pal = p.owner; }, p.why));
    body.append(el('div', { class: 'care-sec', text: `Where should ${name} go?` }), where, el('div', { class: 'care-sec', text: 'For how long?' }), long,
      el('div', { class: 'care-sec', text: 'Who comes along?' }), who,
      c.along.length ? '' : el('div', { style: { fontSize: '11px', color: '#3d6584' }, text: 'Want company? Click a friend’s pet in the chat and ask. They say yes once.' }),
      el('button', { class: 'btn green', style: { width: '100%', marginTop: '8px' }, text: `🎒 Send ${name} off`, onclick: () => careAct('trip', { to: T.to, h: T.h, pal: T.pal }) }), careBack());
  }
  function drawBook(body, c) {
    const B = careBook, missing = B.book.filter(x => !x.have).length, pick = B.crumbs >= B.need && missing;
    body.append(el('div', { class: 'care-sec', text: `Sticker book: ${B.book.length - missing} of ${B.book.length}` }),
      el('div', { style: { fontSize: '12px' }, text: missing ? pick ? `You have ${B.crumbs} crumbs. Click a missing sticker to take it for ${B.need}!` : `Doubles turn into crumbs: ${B.crumbs} of ${B.need}. Then you can pick one that’s missing.` : 'It’s full! Every single one.' }));
    for (const [k, p] of Object.entries(B.places)) {
      const row = el('div', { class: 'book-row' });
      for (const x of B.book.filter(x => x.place === k)) row.appendChild(el('button', { type: 'button', class: `book-st emo-ok r${x.rare}${x.have ? '' : ' no'}${!x.have && pick ? ' can' : ''}`, title: x.have ? `${x.name} (${B.rares[x.rare].toLowerCase()})` : `Not found yet (${B.rares[x.rare].toLowerCase()})`, 'aria-label': x.have ? x.name : 'Not found yet', onclick: () => { if (!x.have && pick) careAct('pick', x.key); } }, el('span', { text: x.icon })));
      body.append(el('div', { class: 'care-sec', text: p.name }), row);
    }
  }
  // the parts of the card that came with stage 23; returns true when they fill the whole card
  function drawCare23(body, e, c, name, msg) {
    const note = (text, ...btns) => body.appendChild(el('div', { class: 'care-new' }, el('span', { text }), ...btns)), B = (t, go, green) => el('button', { class: 'btn tiny' + (green ? ' green' : ''), text: t, onclick: go });
    if (careView === 'book' && careBook) { drawBook(body, c); msg(); body.appendChild(careBack()); return true; }
    if (careView === 'trip' && !c.trip && !c.back) { drawTripPlan(body, c, name); msg(); return true; }
    if (careView === 'grow' && c.canGrow) {
      body.append(el('div', { class: 'care-story', text: `${name} would grow into: ${c.likely}. It depends on what it ate most, and on what you two did most. It keeps that form for good, and no form is better than another.` }),
        el('button', { class: 'btn green', style: { width: '100%' }, text: `🌱 Yes, become a ${c.likely}`, onclick: () => careAct('grow') }), careBack());
      msg(); return true;
    }
    if (c.grew) note(`🌱 ${name} is all grown up! Its form: ${c.stageName}.`, B('Aww!', () => careAct('surprise'), true));
    for (const a of c.eggAsks || []) note(`🥚 ${a.owner}’s ${a.pet} and ${name} could have an egg together. You each get one, and ${name} stays.`, B('Yes', () => petEgg('yes', a.owner), true), B('No', () => petEgg('no', a.owner)));
    for (const a of c.asks) note(`🎒 May ${name} travel with ${a.pet}? ${a.owner} is asking. If you say yes, ${a.owner} can take ${name} on adventures of up to ${Math.max(...((S.petCat && S.petCat.hours) || [8]))} hours any time, without asking again (you can stop it here later).`, B('Yes', () => petPal('yes', a.owner), true), B('No', () => petPal('no', a.owner)));
    if (careFound) {
      const f = careFound.find;
      body.appendChild(el('div', { class: 'care-story' }, careFound.story.map(x => el('div', { text: x })), el('div', { class: 'big emo-ok', text: f.icon }), el('b', { text: f.name }), el('div', { text: f.rare + (f.fresh ? '' : ' · you have it already: +1 crumb') })));
    }
    if (careShown) body.appendChild(el('div', { class: 'care-story care-shown' }, el('div', { text: `👀 ${name} shows you:` }), el('div', { class: 'big emo-ok', text: careShown.icon }), el('b', { text: careShown.name }), ...(careShown.says ? [el('div', { text: careShown.says })] : []), el('div', {}, B('Nice!', () => { careShown = null; drawCare(); }, true)))); // stage 35
    if (c.back) note(`🎒 ${name} is back from ${c.back.replace(/^The/, 'the')} and brought something.`, B('Unpack', () => careAct('unpack'), true));
    if (c.trip) {
      body.append(el('div', { class: 'care-story' }, el('div', { class: 'big emo-ok', text: S.petCat.places[c.trip.place].icon }), el('div', { text: `${c.trip.by ? `${c.trip.by} took ${name} along. ` : ''}${name} is visiting ${c.trip.name === 'Space' ? 'space' : c.trip.name.replace(/^The /, 'the ')}${c.trip.pal ? ` with ${c.trip.pal}` : ''}.` }), el('b', { text: `Back in ${fmtLeft(c.trip.until - serverNow())}` }), el('div', { text: 'It comes home by itself and waits for you.' }), c.trip.by ? el('div', { class: 'care-took', style: { fontSize: '11px', color: '#3d6584', marginTop: '4px' } }, `You said ${c.trip.by} may take ${name} on adventures without asking. `, el('button', { class: 'btn tiny', text: 'Stop letting them', title: `${c.trip.by} can’t take ${name} along any more. This trip still finishes; use “Call it home” to end it now.`, onclick: () => petPal('stop', c.trip.by) })) : null),
        el('div', { class: 'care-two' }, el('button', { class: 'btn small', text: '📖 Sticker book', onclick: openBook }), el('button', { class: 'btn small', text: '🏠 Call it home', title: 'It comes back now, without a find. No hard feelings.', onclick: () => careAct('recall') })));
      msg(); drawFacts23(body, c, name); return true;
    }
    return false;
  }
  function drawStats(body, c) {
    const box = el('div', { class: 'care-stats', title: `Each food raises one. ${c.statsLeft ? `Up to ${c.statsLeft} more today.` : 'Enough for today, more tomorrow.'}` });
    for (const [k, [ic, lb]] of Object.entries(STAT)) box.appendChild(el('div', {}, el('b', { text: String(c.stats[k]) }), `${ic} ${lb}`));
    body.appendChild(box);
  }
  function drawFacts23(body, c, name) {
    const fact = (k, ...v) => el('div', {}, el('b', { text: k + ' ' }), ...v), n = c.fl.n, tricks = ['/me dances', n >= 3 ? '/me spins' : '', n >= 5 ? '/me flips' : '', n >= 8 ? '/me moonwalks' : '', c.trick ? `/me shows off (${name} ${c.trick})` : ''].filter(Boolean);
    body.appendChild(el('div', { class: 'care-card' },
      fact('Friendship:', `level ${n}, ${c.bond} day${c.bond === 1 ? '' : 's'} together. Level ${n + 1} in ${c.fl.left} more${c.fl.unlock ? `: ${c.fl.unlock}` : ''}.`),
      fact('Tricks in the chat:', tricks.join(', ')),
      c.v >= 24 ? fact('Games and races:', c.gamesLeft ? `up to ${c.gamesLeft} more Bubbles today. Type /race in a room to race other pets.` : 'no more Bubbles today, but games are still fun. Type /race in a room to race.') : null,
      c.stage !== 'adult' ? fact('Growing toward:', c.likely || 'anything! Food decides.') : null,
      fact('Pet friends:', c.pals.map(p => `${p.pet} (${p.owner}${p.tier === 'best' ? ', best friends' : ''})`).join(', ') || 'none yet. Pets that spend time in the same room become friends.'),
      c.along.length ? fact('Travels with:', ...c.along.flatMap(p => [`${p.pet} `, el('button', { class: 'btn tiny', text: 'Stop', title: `${name} and ${p.pet} no longer travel together.`, onclick: () => petPal('stop', p.owner) }), ' '])) : null));
  }
  function drawCare22(body, e, c, name) {
    const cat = S.petCat || { foods: {}, toys: {} }, garden = () => {
      if (!c.memorial.length) return;
      const v24 = c.v >= 24, m = el('div', { class: 'memorial' }, el('div', { style: { fontWeight: 700 }, text: v24 ? '🌟 Your other pets, resting in the Star Garden' : '🌟 Star Garden: pets resting among the stars' }));
      for (const p of c.memorial) m.appendChild(el('div', { class: 'care-star' }, el('span', { text: p.egg ? `🥚 ${p.name} · an egg from ${p.from.join(' and ')}` : `${p.name} · ${p.ageDays} days old${p.form ? ' · ' + p.form : ''}${p.from ? ` · from ${p.from.join(' and ')}` : ''}` }),
        el('button', { class: 'btn tiny', text: v24 && !c.dead ? 'Switch' : 'Bring back', title: c.dead ? `${p.name} comes home.` : `${p.name} comes home and ${name} rests here. Nothing is lost, and you can swap again.`, onclick: () => careAct('return', p.at) })));
      body.appendChild(m);
    };
    const msg = () => body.appendChild(el('div', { class: 'care-msg', text: careMsg }));
    if (c.dead) {
      body.append(
        el('div', { style: { margin: '6px 0' }, text: `${name} floated off to the stars a while ago. Pets don’t do that any more, so ${name} can come home now.` }),
        el('button', { class: 'btn green', style: { width: '100%', marginBottom: '6px' }, text: `🌟 Bring ${name} back`, onclick: () => careAct('return', 'me') }),
        el('button', { class: 'btn small', style: { width: '100%' }, text: '🥚 Hatch a new egg instead', title: `${name} stays safe in the Star Garden.`, onclick: () => careAct('hatch') }));
      msg(); return garden();
    }
    if (c.stage === 'egg') {
      body.appendChild(el('div', { style: { margin: '6px 0' }, text: `The egg is warming up. It hatches in about ${Math.max(1, Math.ceil(c.hatchIn / 60000))} minute(s)!` }));
      msg(); return garden();
    }
    if (c.surprise) body.appendChild(el('div', { class: 'care-new' }, el('span', { text: `🎁 Surprise! ${name} has a personality: ${c.pers.name}. It also has secret favorites. Try things to find them!` }), el('button', { class: 'btn tiny green', text: 'Aww!', onclick: () => careAct('surprise') })));
    if (c.show) body.appendChild(el('div', { class: 'care-new' }, el('span', { text: `👀 ${name} found something to show you.` }), el('button', { class: 'btn tiny green', text: 'Look', onclick: () => careAct('look') })));
    if (c.v >= 23 && drawCare23(body, e, c, name, msg)) return;
    const bars = el('div', { class: 'care-bars three' });
    for (const [k, ic, lb] of CARE_METERS22) bars.appendChild(el('div', { class: 'care-bar', title: `${c[k]}%` }, el('span', { class: 'lb', text: `${ic} ${lb}` }), meterBar(c[k])));
    body.append(bars, el('div', { class: 'care-status ok', text: c.sick ? `${name} feels a bit off. Medicine helps, and it passes by itself in a day.` : c.waited ? `${name} missed you. Anything you do will cheer it up!` : c.napUntil ? `${name} is taking a nap. It wakes in ${fmtLeft(c.napUntil - serverNow())}, or wake it any time.` : c.asleep ? `${name} is sleeping. You can wake it any time.` : c.mood === 'happy' ? `${name} is doing great!` : `${name} is fine, and happy to see you.` }));
    if (careGame && careGame.kind) { body.appendChild(gameEl24(name)); return msg(); }
    if (careGame) {
      body.appendChild(el('div', { class: 'care-game' },
        el('div', { class: 'q', text: `Round ${Math.min(careGame.round + 1, careGame.rounds)} of ${careGame.rounds}: which way will ${name} look?` }),
        el('button', { class: 'btn', text: '◀ Left', onclick: () => careAct('play', 'l') }),
        el('button', { class: 'btn', text: 'Right ▶', onclick: () => careAct('play', 'r') }),
        el('div', { class: 'dots', text: '★'.repeat(careGame.wins) + '☆'.repeat(careGame.round - careGame.wins) })));
      return msg();
    }
    if (c.v >= 23) {
      body.appendChild(el('div', { class: 'care-two', style: { marginBottom: '6px' } },
        el('button', { class: 'btn small green', text: '🎒 Adventure', disabled: !!c.back, title: c.back ? 'Unpack first.' : 'Send it out for 1, 4 or 8 hours. It comes back with a story and a find.', onclick: () => { careFound = null; careMsg = ''; careView = 'trip'; drawCare(); } }),
        el('button', { class: 'btn small', text: `📖 Sticker book ${c.stickers[0]}/${c.stickers[1]}`, onclick: openBook })));
      drawStats(body, c);
      if (c.canGrow) body.appendChild(el('button', { class: 'btn small', style: { width: '100%', marginBottom: '6px' }, text: '🌱 Grow into a new form', disabled: !c.likely, title: c.likely ? 'Once, and only if you want to.' : `Feed ${name} a bit first, so it knows what it wants to be.`, onclick: () => { careMsg = ''; careView = 'grow'; drawCare(); } }));
    }
    const MARK = { fav: ['💖', 'A favorite!'], hate: ['✖', 'Hates it.'], ok: ['✓', 'Likes it fine.'] };
    const thing = (icon, label, mark, tip, go, off) => el('button', { class: 'btn small care-thing', title: tip, disabled: !!off, onclick: go }, el('span', { class: 'ic emo-ok', text: icon }), label, mark ? el('span', { class: 'mk emo-ok', text: mark }) : null);
    const foods = el('div', { class: 'care-things' });
    for (const [k, f] of Object.entries(cat.foods)) {
      const m = MARK[c.known.foods[k]], sweet = f.kind === 'snack', full = !sweet && c.food >= 95, none = sweet && !c.snacksLeft;
      foods.appendChild(thing(f.icon, f.name, m && m[0], `${m ? m[1] : 'Not tried yet.'} ${full ? 'Too full for a meal right now.' : none ? 'Enough sweets for today.' : sweet ? `Mostly Fun. ${c.snacksLeft} left today.` : 'Mostly Food.'}${c.v >= 23 ? ` Raises ${STAT[f.stat][1]}.` : ''}`, () => careAct(f.kind, k), full || none));
    }
    const toys = el('div', { class: 'care-things' });
    for (const [k, t] of Object.entries(cat.toys)) if (!t.find || (c.toys || []).includes(k)) toys.appendChild(thing(t.icon, t.name, c.known.toy === k ? '💖' : c.known.toys.includes(k) ? '✓' : '', c.known.toy === k ? 'Its favorite toy!' : 'Adds Fun.', () => careAct('toy', k)));
    const B = (txt, act, tip) => el('button', { class: 'btn small', text: txt, title: tip, onclick: () => careAct(act) });
    body.append(foods, toys, el('div', { class: 'care-btns' },
      ...(c.v >= 24 ? [
        el('button', { class: 'btn small', text: '🫧 Catch the bubbles', disabled: !!c.sick, title: c.sick ? `${name} needs some rest first.` : 'Click the falling bubbles. Catch 14 to win Fun and Bubbles.', onclick: () => { careMsg = ''; careAct('game', { start: 'bubbles' }); } }),
        el('button', { class: 'btn small', text: '🎨 Copy the pattern', disabled: !!c.sick, title: c.sick ? `${name} needs some rest first.` : 'Watch the colors, then press them in the same order. Get to 6 to win.', onclick: () => { careMsg = ''; careAct('game', { start: 'pattern' }); } })]
      : [el('button', { class: 'btn small', text: '🎮 Guessing game', title: 'Guess which way your pet looks. Win 3 of 5 for Fun and Bubbles.', onclick: () => { careGame = { round: 0, wins: 0, rounds: c.playRounds || 5 }; careMsg = ''; drawCare(); } })]),
      c.poops ? B('🧽 Clean', 'clean', 'Adds Fun. It also tidies itself after a few hours.') : null,
      c.sick ? B('💊 Medicine', 'medicine', 'One dose is enough.') : null,
      c.asleep ? B('☀️ Wake up', 'wake', 'It doesn’t mind.') : c.napBelow && c.energy < c.napBelow ? B('💤 Nap', 'nap', `A ${c.napMins}-minute nap. It rests twice as fast as at night, and only food or play wakes it early.`) : null));
    msg();
    const favs = Object.keys(c.known.foods).filter(k => c.known.foods[k] === 'fav').map(k => cat.foods[k].name), hate = Object.keys(c.known.foods).find(k => c.known.foods[k] === 'hate');
    const fact = (k, v) => el('div', {}, el('b', { text: k + ' ' }), v);
    const ago = t => { const a = fmtAge(Math.max(0, serverNow() - t)); return a === '0m' ? 'just now' : a + ' ago'; };
    body.appendChild(el('div', { class: 'care-card' },
      fact('Personality:', `${c.pers.name}. ${c.pers.text}`),
      fact('Favorite foods:', `${favs.join(' and ') || 'still a secret'}${favs.length === 1 ? ' and one more to find' : ''}`),
      fact('Hates:', hate ? cat.foods[hate].name : 'still a secret'),
      fact('Favorite toy:', c.known.toy ? cat.toys[c.known.toy].name : 'still a secret'),
      c.bestFriend ? fact('Favorite person:', c.bestFriend) : null,
      fact('Days together:', String(c.bond)),
      c.visits.length ? el('div', {}, el('b', { text: 'Visitors: ' }), c.visits.map(v => `${v.who} ${v.did === 'pat' ? 'gave a pat' : v.did === 'gift' ? `brought a sticker: ${v.sticker}` : `threw ${{ berries: 'berries', cookie: 'a cookie', icecream: 'ice cream', popcorn: 'popcorn' }[v.food] || 'a snack'}`} (${ago(v.at)})`).join(', ')) : null));
    if (c.v >= 23) drawFacts23(body, c, name);
    garden();
  }
  // Bubble Pocket took My Pet's place: its buttons lead there. The My Pet window is behind Bubble Pocket's More button, and opens directly
  // for what only it can show (a find, the tour), or when Bubble Pocket is switched off.
  const openPet = () => { if (!(window.AeroPocket && AeroPocket.show())) openCare(); };
  window.AeroPetMore = () => { if (S.me && S.me.eco) openCare(); };
  function openCare() {
    makeWindow('care', { title: 'My Pet', width: 420, height: S.me.eco.care.v ? 640 : 500, onClose: () => { careGame = null; } });
    careMsg = ''; careView = ''; careFound = null; careShown = null;
    drawCare();
    api('care', { action: 'view' }, { quiet: true }).then(r => { if (r.ok && r.body.eco) { S.me.eco = r.body.eco; drawPet(); } });
  }
  function drawCare() {
    const w = wins.get('care'); if (!w || !S.me.eco) return;
    const e = S.me.eco, c = e.care, name = e.pet.name;
    const scroll = w.querySelector('.body')?.scrollTop || 0; // trying foods further down shouldn't jump back to the top
    w.querySelector('.body')?.remove();
    const hab = el('div', { class: 'habitat', style: { height: '150px' }, title: 'Pat your pet' });
    habitatInto(hab, withCare(e), 92);
    hab.onclick = ev => { if (!c.dead && !c.trip && (c.v || !c.asleep) && c.stage !== 'egg' && !c.daycare) { hearts(hab, ev); careAct('pat'); } };
    const body = el('div', { class: 'body' }, hab);
    const nm = el('span', { class: 'nm', title: 'Rename', text: name });
    nm.onclick = () => $('petName').click();
    body.appendChild(el('div', { class: 'care-top' }, nm, el('span', { class: 'sub', text: `${c.stageName} · ${fmtAge(c.ageMs)} old · generation ${c.gen}` })));
    if (c.v) { drawCare22(body, e, c, name); w.appendChild(body); body.scrollTop = scroll; return; }

    if (c.dead) {
      body.append(
        el('div', { style: { margin: '6px 0' }, text: `${name} floated off to the stars after ${fmtAge(c.ageMs)}, from ${CAUSE[c.dead.cause] || 'neglect'}. Pets need food, fun, cleaning and medicine to stay healthy.` }),
        el('button', { class: 'btn green', style: { width: '100%' }, text: '🥚 Hatch a new egg', onclick: () => careAct('hatch') }));
    } else if (c.daycare) {
      body.append(
        el('div', { style: { margin: '6px 0' }, text: `${name} is being looked after at Daycare. Needs and growing up are paused. It costs ${c.daycareFee} Bubbles per day, paid when you pick it up.` }),
        el('button', { class: 'btn green', style: { width: '100%' }, text: '🏠 Pick up from Daycare', onclick: () => careAct('daycare') }));
    } else if (c.stage === 'egg') {
      body.appendChild(el('div', { style: { margin: '6px 0' }, text: `The egg is warming up. It hatches in about ${Math.max(1, Math.ceil(c.hatchIn / 60000))} minute(s)!` }));
    } else {
      const bars = el('div', { class: 'care-bars' });
      for (const [k, ic, lb] of CARE_METERS) bars.appendChild(el('div', { class: 'care-bar', title: `${c[k]}%` }, el('span', { class: 'lb', text: `${ic} ${lb}` }), meterBar(c[k])));
      body.appendChild(bars);
      body.appendChild(el('div', { class: 'care-facts' },
        el('span', { text: `⚖ Weight ${c.weight}` }), el('span', { text: `🎓 Discipline ${c.disc}%` }), el('span', { text: `📝 Care mistakes ${c.mistakes}` })));
      const st = c.alerts.map(a => ALERT_TEXT[a]).filter(Boolean);
      body.appendChild(el('div', { class: 'care-status' + (st.length ? '' : ' ok'), text: st.length ? `${name} ${st.join(', ')}.` : c.asleep ? `${name} is sleeping peacefully.` : `${name} is doing great!` }));
      if (careGame) {
        const g = el('div', { class: 'care-game' },
          el('div', { class: 'q', text: `Round ${Math.min(careGame.round + 1, careGame.rounds)} of ${careGame.rounds}: which way will ${name} look?` }),
          el('button', { class: 'btn', text: '◀ Left', onclick: () => careAct('play', 'l') }),
          el('button', { class: 'btn', text: 'Right ▶', onclick: () => careAct('play', 'r') }),
          el('div', { class: 'dots', text: '★'.repeat(careGame.wins) + '☆'.repeat(careGame.round - careGame.wins) }));
        body.appendChild(g);
      } else {
        const B = (txt, act, tip, dis) => el('button', { class: 'btn small', text: txt, title: tip, disabled: !!dis, onclick: () => careAct(act) });
        const sleeping = c.asleep;
        body.appendChild(el('div', { class: 'care-btns' },
          B('🍙 Meal', 'meal', 'Fills Food. Adds a little weight.', sleeping),
          B('🍬 Snack', 'snack', 'Lots of Fun, but too many sweets cause a tummy ache.', sleeping),
          el('button', { class: 'btn small', text: '🎮 Play', title: 'Guess which way your pet looks. Win 3 of 5 for Fun and Bubbles.', disabled: sleeping, onclick: () => { careGame = { round: 0, wins: 0, rounds: c.playRounds || 5 }; careMsg = ''; drawCare(); } }),
          B('🧽 Clean', 'clean', 'Clean up poop. Mess makes pets sick.'),
          B('💊 Medicine', 'medicine', 'Cures sickness (may need two doses).'),
          B(c.lights ? '💡 Lights off' : '💡 Lights on', 'lights', 'Turn the lights off when your pet sleeps.'),
          B('✋ Scold', 'scold', 'Only when it misbehaves! Builds discipline.', sleeping),
          B('☀️ Wake up', 'wake', 'Wake a napping pet (daytime only).', !sleeping),
          B('🏨 Daycare', 'daycare', `Pauses everything while you're away. ${c.daycareFee} Bubbles a day.`)));
      }
    }
    body.appendChild(el('div', { class: 'care-msg', text: careMsg }));
    if (c.memorial && c.memorial.length) {
      const m = el('div', { class: 'memorial' }, el('div', { style: { fontWeight: 700 }, text: '🌟 Star Garden: pets who came before' }));
      for (const p of c.memorial) m.appendChild(el('div', { text: `${p.name} (gen ${p.gen}) · ${p.ageDays} days${p.form ? ' · ' + p.form : ''}` }));
      body.appendChild(m);
    }
    w.appendChild(body);
  }
  // keep the bars moving while signed on
  setInterval(() => { if (S.me && S.me.eco && wins.has('care') && !careGame) api('care', { action: 'view' }, { quiet: true }).then(r => { if (r.ok && r.body.eco) { S.me.eco = r.body.eco; drawPet(); } }); }, 60000);
  $('petName').onclick = async () => {
    const n = await ask({ title: 'Name Your Pet', label: 'What should your pet be called?', value: S.me.eco.pet.name });
    if (n && n.trim()) { const r = await api('petname', { name: n.trim() }); if (r.ok) setEco(r.body.eco); }
  };
  function setEco(eco) {
    const before = S.me.eco && S.me.eco.care ? S.me.eco.care.alerts : [], noteAt = S.me.eco && S.me.eco.care && S.me.eco.care.notice ? S.me.eco.care.notice.at : 0;
    S.me.eco = eco;
    drawPet();
    if (eco.care && eco.care.v) { // stage 22: one friendly note a day, picked by the server
      const n = eco.care.notice;
      if (n && n.at > noteAt) { toast(`${eco.pet.name} ${n.text}. Click to see.`, { icon: '🐣', ms: 8000, onclick: openCare }); /* stage 35: the note opens My Pet */ if (document.hidden && window.aero) window.aero.notify('alert', eco.pet.name, `${eco.pet.name} ${n.text}.`); }
    }
    const fresh = eco.care && !eco.care.v ? eco.care.alerts.filter(a => !before.includes(a) && ALERT_TEXT[a]) : [];
    if (fresh.length && before !== undefined && S.petSeen) {
      const text = `${eco.pet.name} ${fresh.map(a => ALERT_TEXT[a]).join(', ')}.`;
      toast(text, { icon: '🐣' });
      if (document.hidden && window.aero) window.aero.notify('alert', 'Your pet needs you', text);
    }
    if (eco.care && eco.care.dead && !eco.care.v && !(S.lastDead) && S.petSeen) toast(`${eco.pet.name} has floated off to the stars…`, { err: true });
    S.lastDead = !!(eco.care && eco.care.dead);
    S.petSeen = true;
    if (wins.has('shop')) drawShop();
    if ($('galaxy').classList.contains('on') && S.galaxyOwner === S.me.name) showGalaxy(S.me.name, eco.galaxy);
  }

  // ---------- pets in the chat (stage 22): a strip above the message box, one pet per person in the room ----------
  const chatPets = new Map(), petTalk = new Map(); // owner (lower) -> { box, act, sig, ... }, owner -> when they last said something
  const PETS_SHOWN = 8;
  const ROOM_PET_HOME = 'Lobby'; // the room pet (stage 23) lives here
  function drawChatPets(fresh) {
    const strip = $('petStrip'), me = S.me ? lower(S.me.name) : '';
    let list = S.settings && S.settings.prefs.petsInChat === false ? [] : (S.peopleList || []).filter(p => p.pet && !blocked(p.name));
    const room = S.room === ROOM_PET_HOME && S.roomPet && !(S.settings && S.settings.prefs.petsInChat === false) ? S.roomPet : null, most = PETS_SHOWN - (room ? 1 : 0);
    if (list.length > most) { // a full room: the people who talked last, and always your own
      const at = p => (lower(p.name) === me ? Infinity : petTalk.get(lower(p.name)) || 0);
      list = [...list].sort((a, b) => at(b) - at(a)).slice(0, most).filter(at).sort((a, b) => a.name.localeCompare(b.name));
    }
    for (const p of [...list]) { // best friends sit together
      const at = list.indexOf(p), b = p.pet.best && list.findIndex(x => x.name === p.pet.best);
      if (p.pet.best && b > at + 1) list.splice(at + 1, 0, ...list.splice(b, 1));
    }
    strip.style.display = list.length || room ? '' : 'none';
    const keep = new Set(list.map(p => lower(p.name)));
    if (room) keep.add('#room');
    for (const [k, c] of chatPets) if (!keep.has(k)) { c.box.remove(); chatPets.delete(k); }
    for (const p of list) {
      const k = lower(p.name), pet = p.pet, idle = stateOf(p) === 'away' || stateOf(p) === 'idle';
      const out = pet.mood === 'trip', nap = !out && pet.mood !== 'egg' && (idle || pet.mood === 'sleep'), mood = nap ? 'sleep' : pet.mood;
      let c = chatPets.get(k);
      if (!c) {
        const act = el('div', { class: 'cp-act' }), box = el('button', { type: 'button', class: 'cp' }, act, el('span', { class: 'cp-nm', text: k === me ? 'You' : p.name }));
        chatPets.set(k, c = { box, act, sig: '' });
        if (!fresh) petMove(k, 'run', 900);
      }
      c.p = p;
      const sig = JSON.stringify([pet, mood]);
      if (c.sig !== sig) {
        c.sig = sig;
        if (out) c.act.replaceChildren(el('div', { class: 'cp-gone emo-ok', text: '🎒' }));
        else c.act.replaceChildren(el('div', { class: 'pet-anim ' + (mood === 'egg' ? 'egg' : mood) + (pet.form ? ' f-' + pet.form : '') }, petSVG({ ...pet, mood }, 46)), nap ? el('span', { class: 'cp-z', text: 'z' }) : '');
      }
      c.box.title = `${pet.name}, ${k === me ? 'your' : p.name + '’s'} pet${pet.pers ? ' · ' + pet.pers : ''}${nap ? ' · napping' : ''}${out ? ' · on an adventure' : ''}`;
      c.box.onclick = e => petClick(k, e);
      strip.appendChild(c.box);
    }
    if (room) { // the Lobby's own pet sits at the end
      let c = chatPets.get('#room');
      if (!c) {
        const act = el('div', { class: 'cp-act' }), box = el('button', { type: 'button', class: 'cp room-pet' }, act, el('span', { class: 'cp-nm', text: room.name }));
        chatPets.set('#room', c = { box, act, sig: '' });
      }
      const sig = JSON.stringify([room.mood, room.sick]);
      if (c.sig !== sig) { c.sig = sig; c.act.replaceChildren(el('div', { class: 'pet-anim ' + (room.sick ? 'sick' : room.mood === 'happy' ? 'happy' : 'sad') }, petSVG({ species: room.species, color: room.color, mood: room.sick ? 'sick' : room.mood === 'happy' ? 'happy' : 'sad', level: 3, name: room.name }, 46))); }
      c.box.title = `${room.name}, the Lobby’s pet. Anyone can feed it and play with it.${room.sick ? ' It feels sick.' : ''}`;
      c.box.onclick = () => openRoomPet();
      strip.appendChild(c.box);
    }
  }
  function petMove(name, move, ms = 1300) { // run, hop, dance, cheer, hide: a class on the pet for a moment
    const c = chatPets.get(lower(name)); if (!c) return;
    clearTimeout(c.mt);
    c.act.className = 'cp-act'; void c.act.offsetWidth; c.act.classList.add('cp-' + move);
    c.mt = setTimeout(() => { c.act.className = 'cp-act'; }, ms);
  }
  function petSays(name, text, ms = 4500) {
    const c = chatPets.get(lower(name)); if (!c) return;
    clearTimeout(c.st); if (c.bub) c.bub.remove();
    const strip = $('petStrip').getBoundingClientRect(), b = c.box.getBoundingClientRect(), right = b.left + b.width / 2 > strip.left + strip.width / 2;
    c.bub = el('span', { class: 'cp-say emo-ok' + (right ? ' r' : ''), text });
    c.box.appendChild(c.bub);
    c.st = setTimeout(() => { c.bub.remove(); c.bub = null; }, ms);
  }
  function petClick(k, e) {
    const c = chatPets.get(k); if (!c) return;
    if (k === lower(S.me.name)) return openPet();
    const { name, pet } = c.p, act = what => async () => {
      const r = await api('petdo', { to: name, do: what }, { quiet: true });
      if (!r.ok) toast((r.body && r.body.error) || 'That didn’t work.', { err: true });
    };
    const out = pet.mood === 'trip', mine = S.me.eco.care, friend = mine && mine.v >= 23 && S.friends && (S.friends.friends || []).some(f => lower(f.name || f) === k) && !(mine.along || []).some(a => lower(a.owner) === k);
    menu([...(out ? [] : [{ icon: '💖', label: `Pat ${pet.name}`, click: act('pat') }, { icon: '🍪', label: `Throw ${pet.name} a snack`, click: act('snack') }]), ...(friend ? [{ icon: '🎒', label: `Ask ${pet.name} along on adventures`, click: () => petPal('ask', name) }] : []), ...(!out && mine && mine.v >= 24 && (mine.pals || []).some(p => lower(p.owner) === k && p.tier === 'best') ? [{ icon: '🥚', label: `Ask for an egg with ${pet.name}`, click: () => petEgg('ask', name) }] : []), { icon: '👤', label: `About ${name}`, click: () => openInfo(name) }], e.clientX, e.clientY);
  }
  // ---------- stage 23: the two mini-games (the server keeps the score) ----------
  const PAT_COLORS = ['#ff6b6b', '#4da3ff', '#5cd67a', '#ffd23f'], BUB_FALL = 3200;
  function game24(b) {
    if (b.game === 'pattern' && careGame && careGame.kind === 'pattern') { Object.assign(careGame, { seq: b.seq, input: [], busy: false }); patShow(careGame); return careGame; }
    const G = b.game === 'bubbles' ? { kind: 'bubbles', list: b.bubbles, win: b.win, caught: new Set(), t0: performance.now() } : { kind: 'pattern', seq: b.seq, win: b.win, input: [] };
    if (G.kind === 'pattern') setTimeout(() => patShow(G), 400);
    return G;
  }
  function gameEl24(name) {
    const G = careGame;
    if (G.el) return G.el;
    const quit = el('button', { class: 'btn tiny', text: 'Stop', onclick: () => careAct('game', { quit: true }) });
    if (G.kind === 'bubbles') {
      const field = el('div', { class: 'bub-field' }), count = el('div', { class: 'bub-count' });
      const show = () => { count.textContent = `Caught ${G.caught.size} · catch ${G.win} to win`; };
      G.bubs = G.list.map(x => { const b = el('button', { type: 'button', class: 'bub', 'aria-label': 'Bubble', style: { left: x.x + '%', top: '-40px' } }); b.onpointerdown = ev => { ev.preventDefault(); if (G.caught.has(x.id)) return; G.caught.add(x.id); b.classList.add('pop'); show(); if (!S.settings.prefs.muted && !document.hidden) tone([1046 + G.caught.size * 20], { dur: .05, vol: .04 }); }; field.appendChild(b); return { x, b }; });
      const end = Math.max(...G.list.map(x => x.d)) + BUB_FALL + 300;
      const step = () => {
        if (careGame !== G) return;
        const now = performance.now() - G.t0, h = field.clientHeight || 230;
        for (const { x, b } of G.bubs) { const f = (now - x.d) / BUB_FALL; b.style.top = (f < 0 ? -40 : f > 1 ? h + 40 : -36 + f * (h + 36)) + 'px'; }
        if (now < end) return requestAnimationFrame(step);
        careAct('game', { caught: [...G.caught] });
      };
      requestAnimationFrame(step); show();
      G.el = el('div', { class: 'care-game' }, el('div', { class: 'q', text: `Catch the bubbles with ${name}!` }), field, count, quit);
    } else {
      G.pads = PAT_COLORS.map((col, i) => el('button', { type: 'button', class: 'pat-pad', 'aria-label': ['Red', 'Blue', 'Green', 'Yellow'][i], style: { background: col }, onclick: () => patPress(G, i) }));
      G.q = el('div', { class: 'q', text: 'Watch the colors…' });
      G.el = el('div', { class: 'care-game' }, G.q, el('div', { class: 'pat-pads' }, ...G.pads), quit);
    }
    return G.el;
  }
  function patLight(G, i, ms) { const p = G.pads && G.pads[i]; if (!p) return; p.classList.add('lit'); if (!S.settings.prefs.muted && !document.hidden) tone([[523, 659, 784, 1046][i]], { dur: .15, vol: .05 }); setTimeout(() => p.classList.remove('lit'), ms); }
  function patShow(G) {
    if (!G.pads) return setTimeout(() => careGame === G && patShow(G), 200);
    G.busy = true; G.input = []; G.q.textContent = `Watch the colors… (${G.seq.length} to remember)`; G.pads.forEach(p => { p.disabled = true; });
    G.seq.forEach((c, n) => setTimeout(() => careGame === G && patLight(G, c, 450), 500 + n * 650));
    setTimeout(() => { if (careGame !== G) return; G.busy = false; G.pads.forEach(p => { p.disabled = false; }); G.q.textContent = `Your turn: ${G.seq.length} colors. Get to ${G.win} to win.`; }, 500 + G.seq.length * 650);
  }
  function patPress(G, i) {
    if (G.busy || careGame !== G) return;
    patLight(G, i, 200); G.input.push(i);
    const n = G.input.length - 1;
    if (G.input[n] !== G.seq[n] || G.input.length === G.seq.length) { G.busy = true; careAct('game', { pattern: G.input }); }
  }
  async function petEgg(what, name) {
    const r = await api('petegg', { do: what, name }, { quiet: true }), b = r.body || {};
    if (b.eco) S.me.eco = b.eco;
    const text = b.error || b.msg || '';
    if (wins.has('care') && b.eco) { careMsg = text; drawPet(); } else if (b.eco) { drawPet(); if (text) toast(text, { err: !r.ok }); } else if (text) toast(text, { err: !r.ok });
  }
  // ---------- stage 23: pet races in the chat. The server sends the result, and the page only shows it running. ----------
  let raceT = null;
  function onRace(d) {
    if (d.room !== S.room) return;
    const bar = $('raceBar'), see = list => (list || []).filter(r => !blocked(r.name));
    clearTimeout(raceT); clearInterval(bar.tick);
    bar.style.display = '';
    const top = (text, ...more) => el('div', { class: 'rb-top' }, el('b', { text }), ...more);
    if (d.phase === 'off') { bar.replaceChildren(top(d.text)); raceT = setTimeout(() => { bar.style.display = 'none'; }, 6000); return; }
    if (d.phase === 'open') {
      const racers = see(d.racers), mine = racers.some(r => lower(r.name) === lower(S.me.name)), left = el('span');
      const cheer = r => el('button', { class: 'btn tiny', text: `📣 ${r.pet ? r.pet.name : r.name}${r.cheers ? ' ×' + r.cheers : ''}`, title: `Cheer for ${r.name}’s pet (once per race)`, onclick: () => api('say', { text: '/cheer ' + r.name }) });
      const tick = () => { left.textContent = `${Math.max(0, Math.ceil((d.until - serverNow()) / 1000))}s`; };
      tick(); bar.tick = setInterval(tick, 1000);
      bar.replaceChildren(top(`🏁 A pet race is starting! ${racers.length} at the start line.`, left, mine ? '' : el('button', { class: 'btn tiny green', text: 'Join', onclick: () => api('say', { text: '/race' }) })),
        el('div', { class: 'rb-top' }, ...racers.filter(r => lower(r.name) !== lower(S.me.name)).map(cheer), racers.length ? '' : el('span', { text: 'Type /race to join.' })));
      if (d.joined && !blocked(d.joined)) petMove(d.joined, 'hop', 900);
      if (d.cheer && !blocked(d.cheer.by)) petMove(d.cheer.for, 'cheer', 1200);
      return;
    }
    if (d.phase === 'run') {
      const racers = see(d.racers), lanes = racers.map(r => {
        const pet = el('div', { class: 'rb-pet', style: { transitionDuration: r.ms + 'ms' } }, r.pet ? petSVG({ ...r.pet, mood: 'happy' }, 26) : el('span', { class: 'emo-ok', text: '🐾' }), el('span', { class: 'rb-nm', text: `${r.pet ? r.pet.name : ''} (${r.name})${r.cheers ? ' 📣' : ''}` }));
        return el('div', { class: 'rb-lane' + (r.name === d.winner ? ' rb-first' : '') }, pet);
      });
      bar.replaceChildren(top('🏁 They’re off!'), ...lanes);
      void bar.offsetWidth;
      for (const l of lanes) l.firstChild.style.left = `calc(100% - ${l.firstChild.offsetWidth + 22}px)`;
      return;
    }
    if (d.phase === 'done') {
      const win = blocked(d.winner) ? 'Someone' : `${d.pet || 'A pet'} (${d.winner})`;
      const place = d.order.findIndex(n => lower(n) === lower(S.me.name));
      bar.querySelector('.rb-top b') ? bar.querySelector('.rb-top b').textContent = `🏆 ${win} wins!${d.prize ? ` +${d.prize} Bubbles 🫧` : ''}${place > 0 ? ` Your pet came ${['', '2nd', '3rd', '4th', '5th', '6th'][place]}.` : ''}` : bar.replaceChildren(top(`🏆 ${win} wins!`));
      if (!blocked(d.winner)) petMove(d.winner, 'cheer', 2500);
      raceT = setTimeout(() => { bar.style.display = 'none'; }, 9000);
    }
  }
  // ---------- stage 23: the Lobby's pet ----------
  function onRoomPet(d) {
    S.roomPet = d;
    drawChatPets();
    if (S.room !== ROOM_PET_HOME) return;
    if (d.say) { petMove('#room', 'hop', 600); petSays('#room', d.say, 6000); }
    if (d.did && !blocked(d.did.by)) { petMove('#room', d.did.what === 'feed' ? 'eat' : 'hop', 1200); if (d.did.cured) petSays('#room', `I feel better! Thank you all 💜`, 6000); }
    if (wins.has('roompet')) drawRoomPet();
  }
  async function roomPetDo(what) {
    const r = await api('roompet', { do: what }, { quiet: true }), b = r.body || {};
    if (b.room) S.roomPet = { ...b.room };
    if (what !== 'view' || b.error) roomMsg = b.error || b.msg || ''; // a late answer to opening it doesn't wipe what feeding said
    drawChatPets(); drawRoomPet();
  }
  let roomMsg = '';
  function openRoomPet() { makeWindow('roompet', { title: S.roomPet ? S.roomPet.name : 'The room pet', width: 360, height: 560 }); roomMsg = ''; drawRoomPet(); roomPetDo('view'); }
  function drawRoomPet() {
    const w = wins.get('roompet'), R = S.roomPet; if (!w || !R) return;
    w.querySelector('.body')?.remove();
    const hab = el('div', { class: 'habitat', style: { height: '120px' } });
    hab.appendChild(el('div', { class: 'pet-anim ' + (R.sick ? 'sick' : R.mood === 'happy' ? 'happy' : 'sad') }, petSVG({ species: R.species, color: R.color, mood: R.sick ? 'sick' : R.mood === 'happy' ? 'happy' : 'sad', level: 3, name: R.name }, 84)));
    const bars = el('div', { class: 'care-bars' });
    for (const [k, lb] of [['food', '🍎 Food'], ['fun', '🎾 Fun']]) bars.appendChild(el('div', { class: 'care-bar', title: R[k] + '%' }, el('span', { class: 'lb', text: lb }), meterBar(R[k])));
    const feel = R.sick ? `${R.name} feels sick. It gets better when ${R.need === 1 ? 'someone helps' : `${R.need} people help`} (${R.cure.length} so far), or by itself after a long nap.` : R.mood === 'hungry' ? `${R.name} is hungry.` : R.mood === 'bored' ? `${R.name} is bored. Play with it!` : `${R.name} is happy. Everyone looks after it together.`;
    const btn = (t, what, done, tip) => el('button', { class: 'btn small' + (done ? '' : ' green'), text: t, disabled: done, title: tip, onclick: () => roomPetDo(what) });
    const book = R.book || [];
    const body = el('div', { class: 'body' }, hab, el('div', { class: 'care-top' }, el('span', { class: 'nm', text: R.name }), el('span', { class: 'sub', text: 'The Lobby’s pet' })), bars,
      el('div', { class: 'care-status ok', text: feel }),
      el('div', { class: 'care-two' }, btn(R.fed ? '🍎 You fed it today' : '🍎 Feed', 'feed', R.fed, 'Once a day each.'), btn(R.played ? '🎾 You played today' : '🎾 Play', 'play', R.played, 'Once a day each.')),
      R.sick ? el('div', { class: 'care-two', style: { marginTop: '6px' } }, btn(R.cured ? '💊 You helped' : `💊 Help it feel better (${R.cure.length}/${R.need})`, 'cure', R.cured, 'Everyone who helps counts.')) : '',
      el('div', { class: 'care-msg', text: roomMsg }),
      el('div', { class: 'care-card' }, el('div', {}, el('b', { text: 'Helped most this week: ' }), R.top.length ? R.top.map(h => `${h.name} (${h.n})`).join(', ') : 'nobody yet. Be the first!'),
        el('div', {}, el('b', { text: 'This week: ' }), `${R.meals} meal${R.meals === 1 ? '' : 's'} and ${R.plays} game${R.plays === 1 ? '' : 's'}`)),
      el('div', { class: 'care-sec', text: '📒 Scrapbook' }),
      el('div', { class: 'scrap' }, el('b', { text: 'This week' }), ...(R.page.length ? R.page.slice(-6).map(x => el('div', { text: x.text })) : [el('div', { text: 'Nothing yet this week.' })])),
      ...book.map(pg => el('div', { class: 'scrap' }, el('b', { text: `Week of ${pg.week}` }), el('div', { text: `${pg.meals} meals, ${pg.plays} games. Helped most: ${pg.top.map(h => h.name).join(', ') || 'nobody'}.` }), ...pg.page.slice(-3).map(x => el('div', { text: x.text })))));
    w.appendChild(body);
  }
  function onPet(d) {
    if (d.room !== S.room || blocked(d.name) || (d.by && blocked(d.by))) return;
    if (d.do === 'look') { const p = (S.peopleList || []).find(x => x.name === d.name); if (p) { p.pet = d.pet; drawChatPets(); } return; }
    if (d.do === 'say') { petMove(d.name, 'hop', 600); return petSays(d.name, d.line, 6000); }
    if (d.do === 'greet') return void setTimeout(() => { petMove(d.name, 'cheer', 1800); petSays(d.name, d.line); }, 1000);
    if (d.do === 'gift') { petMove(d.by, 'run', 900); petMove(d.name, 'cheer', 1800); return petSays(d.name, `${d.pet} brought me a present: ${d.icon}`, 6000); }
    if (d.do === 'pat') { petMove(d.name, 'cheer', 1200); return petSays(d.name, `💖 ${d.by}`, 3000); }
    if (d.do === 'snack') { const f = S.petCat && S.petCat.foods[d.food]; petMove(d.name, d.taste === 'hate' ? 'hide' : 'eat', 1600); petSays(d.name, `${f ? f.icon : '🍪'} from ${d.by}: ${{ fav: 'my favorite!', hate: 'yuck!', ok: 'yum!' }[d.taste]}`, 4500); }
  }
  // tricks: friendship unlocks three, and every adult form has one of its own
  const TRICKS = { explorer: ['run', ['🧭', '🗺️'], 'This way!'], racer: ['lap', ['💨', '🏁'], 'Zoom!'], stargazer: ['proud', ['🌠', '⭐'], 'Look, up there!'], gamer: ['hop', ['🎮', '✨'], 'Combo!'], popstar: ['dance', ['🎵', '🎶'], 'La la LAAA!'], partypet: ['cheer', ['🎉', '🎊'], 'Party!'], guardian: ['proud', ['🛡️', '✨'], 'I’ve got you!'], chef: ['cheer', ['🥞', '🍳'], 'Order up!'] };
  function petTrick(k, text) {
    const c = chatPets.get(k), pet = c && c.p.pet; if (!pet || pet.mood === 'trip' || pet.mood === 'egg') return false;
    const has = (re, lvl) => re.test(text) && pet.fl >= lvl;
    if (has(/^spin(s|ning)?\b/i, 3)) petMove(k, 'spin', 2100);
    else if (has(/^flip(s|ping)?\b/i, 5)) petMove(k, 'flip', 1800);
    else if (has(/^moonwalk(s|ing)?\b/i, 8)) petMove(k, 'moonwalk', 3400);
    else if (/^show(s|ing)? off\b/i.test(text) && TRICKS[pet.form]) {
      const [move, bits, say] = TRICKS[pet.form];
      petMove(k, move, 2200); petSays(k, say, 2600);
      for (let i = 0; i < 6; i++) { const b = el('span', { class: 'cp-bit emo-ok', text: bits[i % bits.length], style: { animationDelay: i * .12 + 's' } }); b.style.setProperty('--dx', (i - 2.5) * 16 + 'px'); b.style.setProperty('--dy', -14 - (i % 3) * 8 + 'px'); c.box.appendChild(b); setTimeout(() => b.remove(), 2600); }
    } else return false;
    return true;
  }
  // what people write makes their pet move; only live messages, never the history
  function petHears(m) {
    const k = m.from && lower(m.from); if (!k || (m.sys && m.sys !== 'roll')) return;
    petTalk.set(k, m.ts || Date.now());
    if ((S.peopleList || []).length > PETS_SHOWN && !chatPets.has(k)) drawChatPets();
    if (m.sys === 'roll') {
      const r = /rolled (\d+) (\d+)-sided \w+: ([\d ]+)$/.exec(m.text || ''); if (!r) return;
      const n = +r[1], sides = +r[2], luck = (r[3].trim().split(' ').reduce((a, b) => a + +b, 0) - n) / (n * (sides - 1));
      if (luck >= .7) { petMove(k, 'cheer', 2000); petSays(k, 'Woo! 🎲', 2500); } else if (luck <= .3) { petMove(k, 'hide', 2400); petSays(k, 'Eek!', 2200); }
    } else if (m.me && petTrick(k, m.text || '')) return;
    else if (m.me && /^danc(e|es|ing)\b/i.test(m.text || '')) petMove(k, 'dance', 3600);
  }

  // daily sign-on bonus
  async function claimDaily() {
    if (!S.me) return;
    const r = await api('daily', {}, { quiet: true });
    if (!r.ok) return;
    setEco(r.body.eco);
    if (!r.body.awarded) return;
    if (S.settings.prefs.simple) return toast(`+${r.body.amount} Bubbles for signing on today.`, { icon: '🫧' });
    sfx('welcome');
    const { el: w } = makeWindow('daily', { title: 'Daily Sign-On Bonus', width: 300, height: 290, x: innerWidth / 2 - 150, y: innerHeight / 2 - 160 });
    const hab = el('div', { class: 'habitat', style: { height: '110px', cursor: 'default' } });
    w.append(el('div', { class: 'body', style: { textAlign: 'center' } },
      hab,
      el('div', { style: { fontSize: '22px', fontWeight: 700, color: '#0a6fb5', marginTop: '8px' }, text: `+${r.body.amount} Bubbles 🫧` }),
      el('div', { style: { fontSize: '13px', color: '#3d6584' }, text: r.body.streak > 1 ? `🔥 ${r.body.streak}-day streak! Come back tomorrow for more.` : 'Sign on every day to build a streak and earn more!' })),
      el('div', { class: 'foot' }, el('button', { class: 'btn small', text: '🛍 Pet Shop', onclick: () => { w.close(); openShop('pet'); } }), el('button', { class: 'btn small green', text: 'Yay!', onclick: () => w.close() })));
    const anim = habitatInto(hab, r.body.eco.pet, 70);
    setTimeout(() => anim.classList.add('happy'), 300);
  }
  setInterval(claimDaily, 30 * 60000); // catches midnight for people who stay signed on

  // ---------- galaxy ----------
  const GX_NEBULA = {
    aqua: ['#4fd1ff', '#7ef0c8', '#6f8bff'],
    aurora: ['#5ef0b0', '#b27bff', '#3fd6e8'],
    sunset: ['#ff9f80', '#ff6fb5', '#ffd36e'],
  };
  const PLANET_BG = {
    bubble: 'radial-gradient(circle at 35% 30%, rgba(255,255,255,.95) 0 10%, rgba(190,240,255,.4) 32%, rgba(120,210,255,.28) 62%, rgba(255,255,255,.75) 100%)',
    meadow: 'radial-gradient(circle at 70% 66%, #3e9f2a 0 16%, transparent 17%), radial-gradient(circle at 28% 70%, #2f8fd6 0 13%, transparent 14%), radial-gradient(circle at 35% 30%, #d4ffad, #5cc23a 60%, #2f7d14)',
    ocean: 'radial-gradient(ellipse 30% 10% at 62% 58%, rgba(255,255,255,.55), transparent 70%), radial-gradient(ellipse 26% 8% at 38% 74%, rgba(255,255,255,.45), transparent 70%), radial-gradient(circle at 35% 30%, #a8ecff, #1f8fe0 60%, #0b4f9e)',
    candy: 'repeating-linear-gradient(45deg, rgba(255,255,255,.35) 0 5px, transparent 5px 11px), radial-gradient(circle at 35% 30%, #ffe0f0, #ff79b5 60%, #d0337e)',
    ice: 'radial-gradient(circle at 66% 62%, rgba(255,255,255,.9) 0 6%, transparent 7%), radial-gradient(circle at 35% 30%, #ffffff, #c9f1ff 55%, #74c2ec)',
    ringed: 'radial-gradient(circle at 35% 30%, #f2e8ff, #b897ff 60%, #6d48d6)',
  };
  const PX_GPL = { meadow: 'lush', ocean: 'ocean', candy: 'candy', ice: 'ice', ringed: 'ringed' };
  function planetEl(key, size = 44) {
    if (PXON()) {
      const p = el('div', { class: 'gplanet bicon pxgp', style: { width: size + 'px', height: size + 'px', overflow: 'visible' } });
      p.appendChild(el('img', { class: 'px-spr', alt: '', src: key === 'bubble' ? '/art/px-bubble-9.png' : `/art/px-pl-${PX_GPL[key] || 'ocean'}.png`, style: { width: size + 'px', height: size + 'px', display: 'block' } }));
      if (key === 'ringed') p.append(...AeroPixel.ring(size));
      return p;
    }
    const p = el('div', { class: 'gplanet bicon', style: { width: size + 'px', height: size + 'px', borderRadius: '50%', background: PLANET_BG[key] || PLANET_BG.ocean, boxShadow: '0 4px 14px rgba(0,0,0,.35), inset -4px -6px 10px rgba(0,0,0,.18), inset 0 0 0 1px rgba(255,255,255,.5)', overflow: 'visible' } });
    const face = sv('svg', { viewBox: '0 0 40 40', width: size, height: size, style: 'position:absolute;inset:0;overflow:visible' },
      sv('circle', { cx: 15, cy: 20, r: 1.9, fill: '#10304f' }), sv('circle', { cx: 25, cy: 20, r: 1.9, fill: '#10304f' }),
      sv('ellipse', { cx: 11, cy: 24, rx: 2.4, ry: 1.4, fill: '#ff8fb1', opacity: .6 }), sv('ellipse', { cx: 29, cy: 24, rx: 2.4, ry: 1.4, fill: '#ff8fb1', opacity: .6 }),
      sv('path', { d: 'M17.5 24 Q20 26.5 22.5 24', stroke: '#10304f', 'stroke-width': 1.3, fill: 'none', 'stroke-linecap': 'round' }));
    p.appendChild(face);
    if (key === 'ringed') p.appendChild(el('div', { style: { position: 'absolute', left: '50%', top: '50%', width: size * 1.75 + 'px', height: size * .5 + 'px', borderRadius: '50%', border: `${Math.max(2, size / 14)}px solid rgba(255,230,170,.85)`, transform: 'translate(-50%,-50%) rotate(-16deg)', boxShadow: '0 0 8px rgba(255,230,170,.5)', pointerEvents: 'none' } }));
    return p;
  }
  function sunBody(size, open) {
    if (PXON()) return el('img', { class: 'bicon sunb px-spr', alt: '', src: open ? '/art/px-sun-open.png' : '/art/px-sun.png', style: { width: size * 1.4 + 'px', height: size * 1.4 + 'px', margin: -size * .2 + 'px', display: 'block' } });
    const b = el('div', { class: 'bicon sunb', style: { width: size + 'px', height: size + 'px', borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%, #fffbe0 0 12%, #ffe07a 40%, #ffab2e 80%, #f08a00)', boxShadow: '0 0 30px rgba(255,210,100,.8), inset -5px -7px 12px rgba(200,90,0,.3)' } });
    b.appendChild(sv('svg', { viewBox: '0 0 40 40', width: size, height: size, style: 'position:absolute;inset:0' },
      open ? [sv('circle', { cx: 15, cy: 19, r: 2, fill: '#7a3b00' }), sv('circle', { cx: 25, cy: 19, r: 2, fill: '#7a3b00' })]
        : [sv('path', { d: 'M12.5 19.5 Q15 17 17.5 19.5', stroke: '#7a3b00', 'stroke-width': 1.5, fill: 'none', 'stroke-linecap': 'round' }), sv('path', { d: 'M22.5 19.5 Q25 17 27.5 19.5', stroke: '#7a3b00', 'stroke-width': 1.5, fill: 'none', 'stroke-linecap': 'round' })],
      sv('ellipse', { cx: 11, cy: 24, rx: 2.6, ry: 1.5, fill: '#ff7a59', opacity: .55 }), sv('ellipse', { cx: 29, cy: 24, rx: 2.6, ry: 1.5, fill: '#ff7a59', opacity: .55 }),
      sv('path', { d: 'M17 24 Q20 27 23 24', stroke: '#7a3b00', 'stroke-width': 1.4, fill: 'none', 'stroke-linecap': 'round' })));
    return b;
  }
  function sunEl(kind, scale = 1) {
    const w = el('div', { class: 'sun-wrap' });
    if (kind === 'twin') {
      const s = 54 * scale;
      w.appendChild(el('div', { class: 'sun-glow', style: { width: s * 4 + 'px', height: s * 4 + 'px' } }));
      const t = el('div', { class: 'twin' });
      for (const dx of [-0.62, 0.62]) t.appendChild(el('div', { style: { position: 'absolute', left: dx * s - s / 2 + 'px', top: -s / 2 + 'px' } }, sunBody(s, dx > 0)));
      w.appendChild(t);
    } else {
      const s = (kind === 'bright' ? 92 : 68) * scale;
      w.appendChild(el('div', { class: 'sun-glow', style: { width: s * 2.6 + 'px', height: s * 2.6 + 'px' } }));
      if (kind === 'bright') w.appendChild(el('div', { class: 'sun-rays', style: { width: s * 2.3 + 'px', height: s * 2.3 + 'px' } }));
      const b = sunBody(s, kind === 'bright');
      b.style.position = 'absolute'; b.style.left = -s / 2 + 'px'; b.style.top = -s / 2 + 'px';
      w.appendChild(b);
    }
    return w;
  }

  function setGalaxyOff(off) { // My Galaxy shelved: hide the ways in; the galaxy itself stays saved on the server
    S.galaxyOff = !!off;
    document.body.classList.toggle('no-galaxy', S.galaxyOff);
    if (S.galaxyOff && S.galaxyOwner && !$('galaxy').classList.contains('civ')) closeGalaxy();
    if (wins.has('shop')) drawShop();
  }
  function showGalaxy(owner, g) {
    if (S.galaxyOff) return toast('My Galaxy is shelved for now. Your galaxy is saved for when it comes back.');
    const own = S.me && owner === S.me.name;
    S.galaxyOwner = owner;
    const root = $('galaxy');
    root.className = 'on gx-' + (GX_NEBULA[g.theme] ? g.theme : 'aqua');
    root.innerHTML = '';
    const neb = GX_NEBULA[g.theme] || GX_NEBULA.aqua;
    if (PXON()) root.classList.add('pxbg', 'pxbg-space');
    else [[18, 30, 420], [78, 62, 480], [52, 18, 340]].forEach(([x, y, s], i) => root.appendChild(el('div', { class: 'nebula', style: { left: `calc(${x}% - ${s / 2}px)`, top: `calc(${y}% - ${s / 2}px)`, width: s + 'px', height: s + 'px', background: neb[i] } })));
    const nStars = 80 + (g.decos.includes('stardust') ? 120 : 0);
    for (let i = 0; i < nStars; i++) {
      const s = Math.random() < .85 ? 1.5 + Math.random() * 1.5 : 3 + Math.random() * 2;
      root.appendChild(el('div', { class: 'gstar', style: { left: Math.random() * 100 + '%', top: Math.random() * 100 + '%', width: s + 'px', height: s + 'px', animationDuration: 2 + Math.random() * 4 + 's', animationDelay: -Math.random() * 5 + 's' } }));
    }
    if (g.decos.includes('stardust')) for (let i = 0; i < 18; i++) root.appendChild(el('div', { class: 'gx-deco pet-spark', text: '✦', style: { left: Math.random() * 100 + '%', top: Math.random() * 100 + '%', color: '#fff6c0', fontSize: 8 + Math.random() * 10 + 'px', animationDelay: -Math.random() * 3 + 's' } }));

    // orbits
    const slots = 1 + g.orbits;
    const r0 = 135;
    const rMax = Math.max(r0 + 40, Math.min(innerWidth / 2 - 70, (innerHeight * 0.4) / 0.42));
    const step = slots > 1 ? (rMax - r0) / (slots - 1) : 0;
    const center = el('div', { class: 'gx-center' });
    const plane = el('div', { class: 'gx-plane' });
    for (let i = 0; i < slots; i++) {
      const r = r0 + i * step;
      plane.appendChild(el('div', { class: 'ring' + (i < g.planets.length ? ' used' : ''), style: { width: r * 2 + 'px', height: r * 2 + 'px' } }));
    }
    g.planets.forEach((key, i) => {
      const r = r0 + i * step, dur = 28 + i * 14 + 's', delay = -(i * 7.3 + 3) + 's';
      const holder = el('div', { class: 'holder', style: { left: r + 'px', top: '0px', animationDuration: dur, animationDelay: delay } },
        el('div', { class: 'up', title: S.shop[`planet:${key}`]?.name || '' }, planetEl(key, 40 + (i % 3) * 6)));
      plane.appendChild(el('div', { class: 'orbit', style: { animationDuration: dur, animationDelay: delay } }, holder));
    });
    const addOrbiter = (emoji, r, dur, size, delay = 0) => {
      const holder = el('div', { class: 'holder', style: { left: r + 'px', animationDuration: dur + 's', animationDelay: delay + 's' } }, el('div', { class: 'up', style: { fontSize: size + 'px' } }, emoji));
      plane.appendChild(el('div', { class: 'orbit', style: { animationDuration: dur + 's', animationDelay: delay + 's' } }, holder));
    };
    const gxImg = (k, w) => el('img', { class: 'px-spr', alt: '', src: `/art/px-gx-${k}.png`, style: { width: w + 'px', display: 'block' } });
    if (g.decos.includes('rocket')) addOrbiter(PXON() ? gxImg('rocket', 22) : '🚀', rMax + 46, 16, 26, -4);
    if (g.decos.includes('satellite')) addOrbiter(PXON() ? gxImg('satellite', 36) : '🛰️', rMax + 24, 36, 22, -20);
    center.append(plane, sunEl(g.sun));
    if (!g.planets.length) center.appendChild(el('div', { class: 'empty-note', style: { top: '92px' }, text: own ? 'Your galaxy is waiting for planets! Open the Galaxy Shop ✨' : 'No planets yet.' }));
    root.appendChild(center);
    const PXG = PXON();
    if (g.decos.includes('ufo')) root.appendChild(PXG ? el('div', { class: 'gx-deco float-y', style: { right: '9%', top: '20%' } }, el('img', { class: 'px-spr', alt: '', src: '/art/px-ms-blob.png', style: { width: '96px' } })) : el('div', { class: 'gx-deco float-y', text: '🛸', style: { right: '9%', top: '20%', fontSize: '40px' } }));
    if (g.decos.includes('whale')) root.appendChild(el('div', { class: 'gx-deco whale', style: { left: '0', top: '16%' } }, PXG ? el('div', { class: 'float-y' }, gxImg('whale', 120)) : el('div', { class: 'float-y', text: '🐋', style: { fontSize: '56px' } })));
    if (g.decos.includes('comet')) root.appendChild(PXG ? el('div', { class: 'gx-deco comet', style: { left: '0', top: '0' } }, gxImg('comet', 80)) : el('div', { class: 'gx-deco comet', text: '☄️', style: { left: '0', top: '0', fontSize: '34px' } }));

    // bar + hint
    const bar = el('div', { class: 'gx-bar' }, el('span', { class: 'title', text: own ? '🪐 My Little Galaxy' : `🪐 ${owner}’s Galaxy` }));
    if (own) bar.append(el('span', { class: 'points', text: pts(S.me.eco.points) }), el('button', { class: 'btn small galaxy', text: '🛍 Galaxy Shop', onclick: () => openShop('galaxy') }));
    if (own && civ) bar.append(el('button', { class: 'btn small galaxy', text: '🗺 Star Map', onclick: () => civ.openMap() }), el('button', { class: 'btn small galaxy', text: '🏡 Colony', onclick: () => civ.openColony() }));
    bar.appendChild(el('button', { class: 'btn small silver', text: '✕ Back to Chat', onclick: closeGalaxy }));
    root.append(bar, el('div', { class: 'gx-hint', text: own ? `Galaxy level ${g.orbits} · ${g.planets.length}/${slots} orbits filled · Earn Bubbles by signing on every day` : `Visiting ${owner}’s little galaxy ✨` }));
    S.galaxyData = g;
  }
  function closeGalaxy() { $('galaxy').className = ''; $('galaxy').innerHTML = ''; S.galaxyOwner = null; }
  $('galaxyBtn').onclick = $('galaxyBtn2').onclick = () => showGalaxy(S.me.name, S.me.eco.galaxy);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('galaxy').classList.contains('on') && !openPop && !document.querySelector('.float:not(.dm-main)')) closeGalaxy(); });
  let gxResize = null;
  addEventListener('resize', () => { clearTimeout(gxResize); gxResize = setTimeout(() => { if (S.galaxyOwner) showGalaxy(S.galaxyOwner, S.galaxyData); }, 250); });

  // ---------- shop ----------
  const SHOP_TABS = {
    pet: [['species', '🐣 Pets'], ['color', '🎨 Colors'], ['hat', '🎀 Accessories'], ['home', '🏡 Homes'], ['owned', '🎒 My Stuff']],
    galaxy: [['planet', '🪐 Planets'], ['sun', '☀️ Suns'], ['deco', '🚀 Decorations'], ['theme', '🌌 Themes'], ['orbits', '⭕ Upgrades'], ['owned', '🎒 My Stuff']],
  };
  const DECO_EMOJI = { stardust: '✨', rocket: '🚀', satellite: '🛰️', comet: '☄️', ufo: '🛸', whale: '🐋' };
  let shopState = { section: 'pet', tab: 'species' };
  function decoArt(key) {
    if (window.AeroArt && key === 'rocket') return AeroArt.ship('explorer', 'coral', 62);
    if (window.AeroArt && key === 'ufo') return AeroArt.alienShip('blob', 62);
    return DECO_EMOJI[key] || '✨';
  }
  function openShop(section, tab) {
    shopState = { section, tab: tab || SHOP_TABS[section][0][0] };
    makeWindow('shop', { title: section === 'pet' ? '🛍 Pet Shop' : '🛍 Galaxy Shop', width: 620, height: 560 }).el.dataset.zone = 'shop';
    drawShop();
  }
  function drawShop() {
    const w = wins.get('shop'); if (!w) return;
    if (S.galaxyOff && shopState.section === 'galaxy') shopState = { section: 'pet', tab: SHOP_TABS.pet[0][0] }; // My Galaxy is shelved
    const { section, tab } = shopState;
    w.setTitle(section === 'pet' ? '🛍 Pet Shop' : '🛍 Galaxy Shop');
    [...w.children].slice(1).forEach(c => c.remove());
    const e = S.me.eco;
    const head = el('div', { class: 'shop-head' },
      el('span', { class: 'shop-sign', text: section === 'pet' ? 'Bubble Boutique' : 'Starlight Market' }),
      el('span', { class: 'points', text: pts(e.points) }),
      el('span', { style: { flex: 1, color: '#3d6584', fontSize: '12px' }, text: e.streak > 1 ? `🔥 ${e.streak}-day streak` : 'Sign on daily to earn Bubbles' }),
      el('button', { class: 'btn tiny gx-shop ' + (section === 'pet' ? 'galaxy' : ''), text: section === 'pet' ? '🪐 Galaxy Shop' : '🐣 Pet Shop', onclick: () => { shopState = { section: section === 'pet' ? 'galaxy' : 'pet', tab: SHOP_TABS[section === 'pet' ? 'galaxy' : 'pet'][0][0] }; drawShop(); } }));
    const tabs = el('div', { class: 'tabs' });
    for (const [k, label] of SHOP_TABS[section]) tabs.appendChild(el('button', { class: 'tab' + (k === tab ? ' on' : ''), text: label, onclick: () => { shopState.tab = k; drawShop(); } }));
    const grid = el('div', { class: 'shop-grid' });
    if (tab === 'owned') {
      // My Stuff: everything bought, both shops, grouped like the shop tabs (Use / Wear / Show work here too)
      const groups = [...SHOP_TABS.pet, ...SHOP_TABS.galaxy].filter(([k]) => k !== 'owned');
      for (const [cat, label] of groups) {
        const mine = Object.entries(S.shop).filter(([id, it]) => it.cat === cat && !it.levels && e.owned.includes(id));
        if (!mine.length) continue;
        grid.appendChild(el('div', { class: 'aero-h3 inv-h', text: label }));
        for (const [id, it] of mine) grid.appendChild(shopItem(id, it, e));
      }
      if (!grid.children.length) grid.appendChild(el('div', { class: 'inv-empty', text: 'Nothing here yet. Buy something cute with your Bubbles!' }));
    } else for (const [id, it] of Object.entries(S.shop).filter(([id, it]) => it.cat === tab && (!it.find || e.owned.includes(id)))) grid.appendChild(shopItem(id, it, e));
    w.append(head, tabs, el('div', { class: 'body' }, grid));
  }
  function shopItem(id, it, e) {
    const key = id.split(':')[1];
    const owned = e.owned.includes(id);
    const pet = e.pet, g = e.galaxy;
    let prev, equipped = false, label = null, action = null;
    if (it.cat === 'species') { prev = petSVG({ ...pet, species: key, hat: '', level: 1 }, 54); equipped = pet.species === key; }
    else if (it.cat === 'color') { prev = petSVG({ ...pet, color: key, hat: '', level: 1 }, 54); equipped = pet.color === key; }
    else if (it.cat === 'hat') { prev = petSVG({ ...pet, hat: key, level: 1 }, 54); equipped = pet.hat === key; }
    else if (it.cat === 'home') { prev = el('div', { class: 'habitat', style: { width: '110px', height: '62px', cursor: 'default' } }); habitatInto(prev, { ...pet, home: key, level: 1 }, 38, true); equipped = pet.home === key; }
    else if (it.cat === 'grow') { prev = petSVG({ ...pet, level: Math.min(5, pet.level + 1) }, 52); }
    else if (it.cat === 'planet') { prev = planetEl(key, 44); equipped = g.planets.includes(key); }
    else if (it.cat === 'sun') { prev = el('div', { style: { position: 'relative', width: '64px', height: '64px' } }, el('div', { style: { position: 'absolute', left: '32px', top: '32px' } }, sunEl(key, .55))); equipped = g.sun === key; }
    else if (it.cat === 'deco') { prev = el('div', { class: 'deco-art' }, decoArt(key)); equipped = g.decos.includes(key); }
    else if (it.cat === 'theme') { prev = el('div', { class: 'gx-' + key, style: { width: '56px', height: '56px', borderRadius: '50%', boxShadow: '0 2px 10px rgba(0,0,0,.3), inset 0 0 0 2px rgba(255,255,255,.6)' } }); equipped = g.theme === key; }
    else if (it.cat === 'orbits') { prev = el('div', { style: { fontSize: '36px' }, text: '🪐' }); }

    let btn;
    if (it.levels) {
      const cur = it.cat === 'grow' ? pet.level : g.orbits;
      const maxed = cur > it.levels.length;
      const price = maxed ? 0 : it.levels[cur - 1];
      label = it.cat === 'grow' ? `Level ${cur} of ${it.levels.length + 1}` : `${1 + g.orbits} orbits now`;
      btn = el('button', { class: 'btn tiny green', disabled: maxed || e.points < price, text: maxed ? 'Maxed out! ✨' : `Upgrade · 🫧 ${price}`, onclick: () => buy(id) });
    } else if (!owned) {
      btn = el('button', { class: 'btn tiny green', disabled: e.points < it.price, text: `Buy (${it.price})`, onclick: () => buy(id) });
    } else {
      const multi = ['hat', 'planet', 'deco'].includes(it.cat);
      if (multi) action = equipped ? (it.cat === 'hat' ? 'Take off' : 'Put away') : (it.cat === 'hat' ? 'Wear' : 'Show');
      else action = equipped ? 'In use ✓' : 'Use';
      btn = el('button', { class: 'btn tiny ' + (equipped ? 'silver' : ''), disabled: equipped && !multi, text: action, onclick: () => equip(id) });
    }
    return el('div', { class: 'item' + (equipped ? ' eq' : '') + (owned && !it.levels ? ' owned' : '') },
      el('div', { class: 'prev' }, prev), el('div', { class: 'nm', text: it.name }), el('div', { class: 'ds', text: label || it.desc }), btn);
  }
  async function buy(id) {
    const r = await api('buy', { item: id });
    if (!r.ok) return;
    setEco(r.body.eco);
    const it = S.shop[id];
    toast(`${it.levels ? 'Upgraded' : 'Got'} ${it.name}! ✨`);
    if (!S.settings.prefs.muted) tone([784, 988, 1319], { gap: .06, dur: .2, vol: .07 });
    if (it.cat === 'planet' && !r.body.eco.galaxy.planets.includes(id.split(':')[1])) toast('Your orbits are full, so it’s in storage. Buy More Orbits to show it!', { ms: 6000 });
  }
  async function equip(id) {
    const r = await api('equip', { item: id });
    if (r.ok) setEco(r.body.eco);
  }
  $('petShopBtn').onclick = () => openShop('pet');

  // ---------- Star Colonies (screens in civ-ui.js, rules on the server) ----------
  // A third of the page's code: it loads when Star Colonies opens, or when news for this player's colony arrives.
  const loading = new Map();
  function loadScript(src) {
    if (!loading.has(src)) loading.set(src, new Promise((ok, no) => document.head.append(el('script', { src, onload: ok, onerror: () => { loading.delete(src); no(new Error('could not load ' + src)); } }))));
    return loading.get(src);
  }
  let civReal = null;
  const civLoad = () => civReal ? Promise.resolve(civReal) : loadScript('/civ-ui.js').then(() => civReal = civReal || window.AeroCiv({ $, el, sv, api, toast, S, tone, petSVG, serverNow, showGalaxy, closeGalaxy, ask, openCare, openCheckin: () => $('coloniesBtn').click() }));
  const civTry = fn => civLoad().then(fn, () => toast('Star Colonies didn’t load. Check your connection and try again.', { err: true }));
  const CIV_NEWS = d => ['galaxy2', 'log', 'crops', 'wilt'].includes(d.kind) || (d.kind === 'event' && d.event) || (d.kind === 'nest' && d.open); // these show a notice even with the game closed
  const civ = {
    onEvent: d => {
      if (civReal) return civReal.onEvent(d);
      if (document.documentElement.classList.contains('phone')) { // a phone just shows the news; it doesn't fetch the big game for that
        const t = d.kind === 'log' ? d.entry.text : d.kind === 'crops' ? `${d.ready} crop${d.ready === 1 ? ' is' : 's are'} ready to harvest on ${d.name}!` : d.kind === 'wilt' ? `Crops on ${d.name} will wilt soon.` : d.kind === 'event' && d.event ? `Galaxy event: ${d.event.name}!` : '';
        if (t) toast(t, { ms: 6000 });
      } else if (CIV_NEWS(d)) civLoad().then(c => c.onEvent(d), () => {});
    },
    reset: () => { if (civReal) civReal.reset(); },
  };
  for (const k of ['openColony', 'openPeople', 'openMap', 'openHub', 'openHangar']) civ[k] = (...a) => civReal ? civReal[k](...a) : civTry(c => c[k](...a));
  $('coloniesBtn').onpointerenter = () => { if (!document.documentElement.classList.contains('phone')) civLoad().catch(() => {}); }; // a head start
  let checkin = null;
  $('coloniesBtn').onclick = async () => {
    if (!document.documentElement.classList.contains('phone')) return civ.openColony();
    try { await loadScript('/checkin.js'); } catch { return toast('Star Colonies didn’t load. Check your connection and try again.', { err: true }); }
    checkin = checkin || window.AeroCheckin({ el, api, toast, makeWindow, serverNow, openHub: () => civ.openHub('today'), openHangar: () => civ.openHangar(), openDefense: id => civ.openColony(id, 'defense') });
    checkin();
  };

  // ---------- voice calls (voice.js; 1-on-1, peer-to-peer) ----------
  const voice = window.AeroVoice ? window.AeroVoice({ api, el, S, toast, tone, makeWindow, openDM, dmWins, isFriendN, iconEl, lower, onChange: () => { drawVoiceBtn(); for (const w of dmWins.values()) if (isGroupN(w.name)) w.refreshHead(); }, popup: (...a) => daily.popup(...a), titleOf: r => isGroupN(r) ? convTitle(r) : r }) : null;
  const daily = window.AeroDaily({ S, api, el, $, toast, lower, tone, makeWindow, sfx, showPop, closePop, menu, ask, dmWins, groupOf, groupTitle, convTitle, openDM, joinRoom, addLine, roomLine, blocked, fmtSize, saveSettings,
    picSend: (f, where, ups) => sendPic(f, where, ups), voice: () => voice, save: { file: f => saveDmFile(f), view: f => viewPdf(f) } });
  // ---------- voice rooms: the 🎧 titlebar button joins this room's voice chat ----------
  function drawVoiceBtn() {
    const b = $('voiceBtn'); if (!b) return;
    const n = (S.voiceLists[S.room] || []).length, mine = voice && voice.room && voice.room.room === S.room;
    $('voiceN').textContent = n ? ' ' + n : '';
    b.classList.toggle('live', !!mine);
    b.title = mine ? 'You’re in this room’s voice chat' : n ? `Join voice chat (${n} talking)` : 'Join this room’s voice chat';
    b.dataset.hmWord = n ? `Voice (${n})` : 'Voice';
    b.style.display = voice ? '' : 'none';
  }
  $('voiceBtn').onclick = () => { if (voice) voice.joinRoom(S.room); };
  window.aeroVoice = voice; // for tests

  const extras = window.AeroExtras({ $, el, S, api, toast, ask, makeWindow, joinRoom, sfx, adminAct, serverNow });

  // ---------- start ----------
  setMode(false);
  autoSignOn().then(ok => { if (!ok) $(localStorage.aeroName ? 'pwIn' : 'nameIn').focus(); });
})();
