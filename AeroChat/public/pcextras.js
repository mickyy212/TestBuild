// PC extras (from ChrisChat): Bubble Pocket and the media player, on by default, each with a switch in Preferences > General.
// Bubble Pocket runs everywhere, phones and tablets too. The media player is for computers only (browser or desktop app): a phone never
// downloads it. The switches are kept on this device.
//   pocketpet.js   Bubble Pocket, the pet on a small LCD in the pet corner
//   playlist.js    the 16 shuffled songs the player skips through
//   mediaplayer.js the player bar along the bottom
// window.AeroExtrasPC: { has(name): can it run on this device, on(name), set(name, on), muted }
(function () {
  const electron = !!window.aero || /Electron\//.test(navigator.userAgent);
  const can = electron || !(matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod|Mobi/.test(navigator.userAgent)); // the same idea of a phone as phone.js
  const FILES = { pocket: ['/pocketpet.js'], player: ['/playlist.js', '/mediaplayer.js'] };
  const saved = { pocket: true, player: true }, loaded = {};
  try { Object.assign(saved, JSON.parse(localStorage.aeroPcExtras || '{}')); } catch { /* private mode, or damaged: both on */ }
  const has = k => k === 'pocket' || can;
  const on = k => has(k) && saved[k] !== false;
  const X = window.AeroExtrasPC = { has, on, muted: false, set(k, v) {
    saved[k] = !!v;
    try { localStorage.aeroPcExtras = JSON.stringify(saved); } catch { /* only until the next reload */ }
    if (on(k) && !loaded[k]) { loaded[k] = true; for (const f of FILES[k]) { const s = document.createElement('script'); s.src = f; s.async = false; document.head.appendChild(s); } }
    dispatchEvent(new Event('aero-pcextras')); // they show or go away at once
  } };
  // written into the page, so they run before app.js signs on: Bubble Pocket listens to the page's own connection
  for (const k of Object.keys(FILES)) if (X.on(k)) { loaded[k] = true; for (const f of FILES[k]) document.write(`<script src="${f}"><\/script>`); }
})();
