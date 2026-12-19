// scene.js: Stage 4 photo scenes (window.AeroScene). Visual only: no server calls, no saved values.
// Photo backdrops with a slow drift and rising bubbles, the wandering pet, and small effects
// (bubble pops, zaps, floating +numbers) that civ-ui.js uses for the Star Colonies animations.
(function () {
  'use strict';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const IMG = n => '/img/' + n + '.jpg';
  const mk = (tag, cls, style) => { const e = document.createElement(tag); if (cls) e.className = cls; if (style) Object.assign(e.style, style); return e; };

  // A photo backdrop inside `box` (first child). opts: { space, bubbles, abs, pos }
  function photo(box, name, opts = {}) {
    if (!box) return null;
    const old = box.querySelector(':scope > .ph-scene'); if (old) old.remove();
    const sc = mk('div', 'ph-scene' + (opts.space ? ' space' : '') + (opts.abs ? ' abs' : ''));
    sc.setAttribute('aria-hidden', 'true');
    const img = mk('img', 'kb'); img.alt = ''; img.decoding = 'async'; img.src = IMG(name);
    if (opts.pos) img.style.objectPosition = opts.pos;
    sc.appendChild(img);
    if (opts.space) sc.append(mk('div', 'neb'), mk('div', 'stars'), mk('div', 'stars s2'));
    else sc.append(mk('div', 'sheen'), mk('div', 'shade'));
    const n = RM ? 0 : (opts.bubbles == null ? 8 : opts.bubbles);
    for (let i = 0; i < n; i++) {
      const s = 14 + Math.random() * 46;
      sc.appendChild(mk('span', 'ph-bub', { left: Math.random() * 100 + '%', width: s + 'px', height: s + 'px',
        animationDuration: (16 + Math.random() * 18) + 's, ' + (2.5 + Math.random() * 2) + 's', animationDelay: (-Math.random() * 30) + 's, ' + (-Math.random() * 3) + 's' }));
    }
    box.insertBefore(sc, box.firstChild);
    return sc;
  }

  // Effects in a positioned layer, coordinates in that layer's own pixels.
  function pop(layer, x, y, delay = 0) {
    setTimeout(() => { const d = mk('div', 'ph-pop', { left: x + 'px', top: y + 'px' }); layer.appendChild(d); setTimeout(() => d.remove(), 600); }, RM ? 0 : delay);
  }
  function zap(layer, a, b) {
    const z = mk('div', 'ph-zap', { left: a.x + 'px', top: a.y + 'px', width: Math.hypot(b.x - a.x, b.y - a.y) + 'px', transform: `rotate(${Math.atan2(b.y - a.y, b.x - a.x)}rad)` });
    layer.appendChild(z); setTimeout(() => z.remove(), 320);
  }
  // Floating text at a screen point (or above an element).
  function float(text, at, color) {
    let x = at.x, y = at.y;
    if (at.getBoundingClientRect) { const r = at.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top - 6; }
    const d = mk('div', 'ph-float', { left: x + 'px', top: y + 'px' }); d.textContent = text;
    if (color) d.style.color = color;
    document.body.appendChild(d); setTimeout(() => d.remove(), 1450);
  }

  // The pet strolls around its habitat now and then, facing where it walks.
  function petWalk() {
    if (RM || document.hidden) return;
    const st = document.querySelector('#habitat .pet-stage'); if (!st) return;
    const app = document.getElementById('app'); if (app && getComputedStyle(app).display === 'none') return;
    const cur = parseFloat(st.style.left) || 50, next = 24 + Math.random() * 52;
    st.classList.toggle('flip', next < cur);
    st.style.left = next + '%';
  }

  // photo avatars and room photos, picked from the name so each one keeps its picture
  const hash = t => { let h = 7; for (const ch of String(t || '').toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  const AVS = ['a58', 'a43', 'a21', 'a59', 'a84', 'a19', 'a27', 'a87', 'a105', 'a44', 'a6', 'a12', 'a57', 'a5'];
  const ROOMS = { lobby: 'a53', gaming: 'a79', music: 'a108', 'sky lounge': 'a5' };
  const ROOM_SET = ['a53', 'a96', 'a99', 'a61', 'a15', 'a36', 'a76', 'a12', 'a6', 'a19'];
  const avatar = name => IMG(AVS[hash(name) % AVS.length]);
  const roomPhoto = name => { const k = String(name || '').toLowerCase().replace(/ \d+$/, ''); return IMG(ROOMS[k] || ROOM_SET[hash(k) % ROOM_SET.length]); };

  // sign-on: a wide glass card with Joey's diorama photo on the left, fish bubbles floating outside
  function signOn() {
    const win = document.querySelector('#signon .win'), body = win && win.querySelector('.signon-body');
    if (!body || win.classList.contains('ph-wide')) return;
    win.classList.add('ph-wide');
    const wrap = mk('div', 'ph-so'), pic = mk('div', 'ph-so-pic');
    const im = mk('img'); im.src = IMG('insta'); im.alt = 'A handmade Frutiger Aero diorama'; pic.appendChild(im);
    const cap = mk('span', 'cap'); cap.textContent = 'Made by Auroa'; pic.appendChild(cap);
    body.parentNode.insertBefore(wrap, body); wrap.append(pic, body);
    const tag = body.querySelector('.signon-tag'); if (tag) tag.textContent = 'Sign in with your screen name to see who’s online.';
    const so = document.getElementById('signon');
    [['a59', 'l', '46% 70%'], ['a58', 'r', '72% 24%']].forEach(([n, side, pos]) => {
      const b = mk('div', 'ph-fishbub ' + side), i = mk('img'); i.src = IMG(n); i.alt = ''; i.style.objectPosition = pos; b.appendChild(i); so.appendChild(b);
    });
    for (const [l, t, d] of [[82, 20, 0], [94, 46, -1.2], [6, 70, -.6]]) { const k = mk('span', 'ph-spark', { left: l + '%', top: t + '%', animationDelay: d + 's' }); so.appendChild(k); }
  }
  // chat: a photo banner under the room title that shows the topic, and two sparkles on the glass
  function roomBanner() {
    const title = document.getElementById('roomTitle'), topic = document.getElementById('roomTopic');
    const bar = title && title.closest('.titlebar'); if (!bar) return;
    const ban = mk('div', 'ph-banner'), im = mk('img'), tx = mk('div', 'tx');
    im.alt = ''; ban.append(im, mk('div', 'fade'), tx); bar.after(ban);
    const sync = () => { im.src = roomPhoto(title.textContent); const t = (topic.textContent || '').replace(/^— /, ''); tx.textContent = t ? 'Topic: ' + t : 'Welcome to ' + title.textContent + '!'; };
    sync(); new MutationObserver(sync).observe(title, { childList: true, characterData: true, subtree: true });
    new MutationObserver(sync).observe(topic, { childList: true, characterData: true, subtree: true });
    const app = document.getElementById('app');
    for (const [l, t, d] of [[18.4, 0, 0], [77.8, 33, -1.2]]) app.appendChild(mk('span', 'ph-spark', { left: l + '%', top: t + '%', animationDelay: d + 's' }));
  }

  function init() {
    signOn(); roomBanner();
    const sky = document.getElementById('sky');
    if (sky) { photo(sky, 'a15', { bubbles: 9, pos: '50% 60%' }); sky.classList.add('ph'); document.body.classList.add('ph'); }
    const so = document.getElementById('signonScene');
    if (so) { photo(so, 'a61', { bubbles: 10 }); so.classList.add('ph'); }
    setInterval(petWalk, 4200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  window.AeroScene = { RM, IMG, photo, pop, zap, float, avatar, roomPhoto };
})();
