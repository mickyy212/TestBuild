// menu.js: Stage 5. The "Enter" gate (an animated world menu with parallax photo layers) and the
// background music player (official YouTube IFrame API, the supplied video on loop).
// Visual and sound only: no server calls. Music settings live in this browser (localStorage.aeroMusic).
(function () {
  'use strict';
  const VIDEO = 'v8uJWwhxHqI';
  const AS = () => window.AeroScene;
  const IMG = n => '/img/' + n + '.jpg';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mk = (tag, cls, props = {}) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const [k, v] of Object.entries(props)) { if (k === 'style') Object.assign(e.style, v); else if (k === 'text') e.textContent = v; else if (k.startsWith('on')) e[k] = v; else e.setAttribute(k, v); } return e; };

  // ---------- saved settings ----------
  const load = () => { try { return Object.assign({ on: true, vol: 40, muted: false }, JSON.parse(localStorage.aeroMusic || '{}')); } catch { return { on: true, vol: 40, muted: false }; } };
  const set = load();
  const save = () => { try { localStorage.aeroMusic = JSON.stringify(set); } catch { /* private mode */ } };

  // ---------- music player ----------
  let yt = null, ready = false, failed = '', wantPlay = false;
  const ui = {};
  function loadApi() {
    if (window.YT && window.YT.Player) return makePlayer();
    window.onYouTubeIframeAPIReady = makePlayer;
    const s = mk('script', '', { src: 'https://www.youtube.com/iframe_api', async: '' });
    s.onerror = () => fail('Music needs an internet connection.');
    document.head.appendChild(s);
  }
  function makePlayer() {
    yt = new YT.Player(ui.slot, {
      host: 'https://www.youtube-nocookie.com', videoId: VIDEO, width: 320, height: 180,
      playerVars: { loop: 1, playlist: VIDEO, controls: 0, rel: 0, modestbranding: 1, playsinline: 1, origin: location.origin },
      events: {
        onReady: () => { ready = true; yt.setVolume(set.vol); if (set.muted) yt.mute(); if (wantPlay) yt.playVideo(); paint(); },
        onStateChange: paint,
        onError: e => fail(e.data === 101 || e.data === 150 ? 'This song’s owner doesn’t allow playing it here.' : 'The music couldn’t load.'),
      },
    });
  }
  function fail(msg) { failed = msg; paint(); }
  const playing = () => ready && yt.getPlayerState && yt.getPlayerState() === 1;
  function play() { set.on = true; save(); wantPlay = true; if (!yt && !failed) loadApi(); else if (ready) yt.playVideo(); paint(); }
  function pause() { set.on = false; save(); wantPlay = false; if (ready) yt.pauseVideo(); paint(); }
  function paint() {
    if (!ui.box) return;
    const on = playing() || (wantPlay && !failed);
    ui.pp.textContent = on ? '❚❚' : '▶'; ui.pp.title = on ? 'Pause music' : 'Play music';
    ui.mute.textContent = set.muted || set.vol == 0 ? '🔇' : '🔊'; ui.mute.title = set.muted ? 'Unmute' : 'Mute';
    ui.vol.value = set.vol;
    ui.box.classList.toggle('on', on && !failed);
    ui.label.textContent = failed || (on ? 'Now playing · Aero vibes' : 'Music paused');
    if (ui.gateMusic) ui.gateMusic.textContent = set.on ? '♪ Music: on' : '♪ Music: off';
  }
  function widget() {
    ui.box = mk('div', 'ph-music', { role: 'region', 'aria-label': 'Music player' });
    ui.orb = mk('span', 'disc', { 'aria-hidden': 'true' });
    ui.pp = mk('button', 'mbtn', { onclick: () => (playing() || wantPlay ? pause() : play()) });
    ui.mute = mk('button', 'mbtn', { onclick: () => { set.muted = !set.muted; save(); if (ready) set.muted ? yt.mute() : yt.unMute(); paint(); } });
    ui.vol = mk('input', 'mvol', { type: 'range', min: '0', max: '100', step: '1', 'aria-label': 'Music volume', title: 'Volume' });
    ui.vol.oninput = () => { set.vol = +ui.vol.value; if (set.vol > 0 && set.muted) { set.muted = false; if (ready) yt.unMute(); } save(); if (ready) yt.setVolume(set.vol); paint(); };
    ui.label = mk('span', 'mlbl');
    ui.vid = mk('button', 'mbtn small', { text: '▾', title: 'Show the video', onclick: () => { ui.box.classList.toggle('open'); ui.vid.textContent = ui.box.classList.contains('open') ? '▴' : '▾'; } });
    ui.panel = mk('div', 'mvid'); ui.slot = mk('div'); ui.panel.appendChild(ui.slot);
    ui.box.append(ui.orb, ui.pp, ui.mute, ui.vol, ui.label, ui.vid, ui.panel);
    document.body.appendChild(ui.box);
    // tucks away to just the disc when not in use, so it doesn't cover the windows; hover brings it back
    let tuckT = null;
    const tuckLater = ms => { clearTimeout(tuckT); tuckT = setTimeout(() => { if (!ui.box.matches(':hover, :focus-within, .open')) ui.box.classList.add('tuck'); }, ms); };
    ui.box.addEventListener('mouseenter', () => { clearTimeout(tuckT); ui.box.classList.remove('tuck'); });
    ui.box.addEventListener('mouseleave', () => tuckLater(1500));
    ui.box.addEventListener('focusout', () => tuckLater(1500));
    ui.vid.addEventListener('click', () => { if (!ui.box.classList.contains('open')) tuckLater(1500); });
    tuckLater(4000);
    // in the chat screen it sits in the room titlebar, just left of the 🎧 Voice button, and opens out to the left
    const dock = () => {
      const v = document.getElementById('voiceBtn');
      const r = v && v.offsetParent && v.getBoundingClientRect();
      const on = !!(r && r.width && !document.querySelector('#galaxy.on'));
      ui.box.classList.toggle('docked', on);
      if (on) Object.assign(ui.box.style, { left: 'auto', right: Math.round(innerWidth - r.left + 4) + 'px', top: Math.round(r.top + r.height / 2 - ui.box.offsetHeight / 2) + 'px', bottom: 'auto', transform: 'none' });
      else Object.assign(ui.box.style, { left: '', right: '', top: '', bottom: '', transform: '' });
    };
    dock();
    setInterval(dock, 700);
    addEventListener('resize', dock);
    paint();
  }

  // ---------- the Enter gate: a little world with parallax photo layers ----------
  function gate() {
    const g = mk('div', 'ph-gate', { role: 'dialog', 'aria-label': 'Welcome to AeroChat' });
    const L = (cls, depth, kids) => { const d = mk('div', 'gl ' + cls); d.dataset.depth = depth; (kids || []).forEach(k => d.appendChild(k)); g.appendChild(d); return d; };
    const pic = (n, cls, style) => { const i = mk('img', cls, { src: IMG(n), alt: '', style: style || {} }); return i; };
    L('back', 8, [pic('a61', 'bg')]);
    L('haze', 0);
    const bub = (n, l, t, s, pos) => { const b = mk('div', 'gbub', { style: { left: l + '%', top: t + '%', width: s + 'px', height: s + 'px' } }); b.appendChild(pic(n, '', { objectPosition: pos || '50% 50%' })); return b; };
    L('mid', 22, [bub('a58', 6, 16, 150, '72% 24%'), bub('a59', 80, 58, 170, '46% 70%'), bub('a43', 84, 8, 96), bub('a57', 10, 66, 104)]);
    const soap = []; for (let i = 0; i < (RM ? 0 : 16); i++) { const s = 12 + Math.random() * 44; soap.push(mk('span', 'ph-bub', { style: { left: Math.random() * 100 + '%', width: s + 'px', height: s + 'px', animationDuration: (14 + Math.random() * 14) + 's, ' + (2.5 + Math.random() * 2) + 's', animationDelay: (-Math.random() * 24) + 's, ' + (-Math.random() * 3) + 's' } })); }
    L('front', 40, soap);
    const card = mk('div', 'gcard');
    const globe = mk('div', 'gglobe'); globe.appendChild(pic('a84', '')); if (document.documentElement.classList.contains('px')) globe.firstChild.src = '/art/px-big-logo.png';
    const title = mk('div', 'gtitle'); title.innerHTML = 'Aero<b>Chat</b>';
    const tag = mk('div', 'gtag', { text: 'Chat rooms, buddies, pets and Star Colonies.' });
    const enter = mk('button', 'genter', { text: 'Enter', onclick: () => go() });
    ui.gateMusic = mk('button', 'gmusic', { onclick: () => { set.on = !set.on; save(); paint(); } });
    const hint = mk('div', 'ghint', { text: 'Press Enter to continue' });
    card.append(globe, title, tag, enter, ui.gateMusic, hint);
    g.appendChild(card);
    document.body.appendChild(g);
    paint();
    // parallax: layers follow the pointer at different depths, and drift a little on their own
    let mx = 0, my = 0, t0 = performance.now(), alive = true;
    g.addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });
    const layers = [...g.querySelectorAll('.gl')];
    const frame = t => {
      if (!alive) return;
      const s = (t - t0) / 1000, ax = RM ? 0 : Math.sin(s / 7) * .12, ay = RM ? 0 : Math.cos(s / 9) * .08;
      for (const l of layers) { const d = +l.dataset.depth; l.style.transform = `translate(${-(mx + ax) * d}px, ${-(my + ay) * d}px)`; }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    const key = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
    addEventListener('keydown', key);
    setTimeout(() => enter.focus(), 50);
    function go() {
      if (!alive) return; alive = false;
      removeEventListener('keydown', key);
      g.classList.add('out'); setTimeout(() => g.remove(), RM ? 0 : 700);
      ui.gateMusic = null;
      if (set.on) play();
      const n = document.getElementById('nameIn'); if (n && getComputedStyle(document.getElementById('signon')).display !== 'none') setTimeout(() => n.focus(), 50);
    }
  }

  // ?quiet (used by the UI tests) skips the gate and the music
  const QUIET = new URLSearchParams(location.search).has('quiet');
  function init() { if (QUIET) return; widget(); if (!sessionStorage.aeroEntered) { gate(); sessionStorage.aeroEntered = '1'; } else if (set.on) play(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.AeroMusic = { play, pause, state: () => ({ ...set, playing: playing(), failed }) };
})();
