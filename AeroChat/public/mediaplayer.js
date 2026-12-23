// From ChrisChat, loaded by pcextras.js: a media player bar along the bottom of the chat, in the style of the classic XP-era players'
// control strip, as if it were the player tucked into a small mode. It replaces the little music disc and the
// ♪ On/Off button, and drives the same background music (the page's own YouTube player and the playlist mod).
// An original look: an aero bubble orb, no other product's logo. The layout gets a bottom row for it, and the
// window-manager mod treats it as a panel (move, resize, minimize, close).
(() => {
  if (window.__ccPlayer) return;
  window.__ccPlayer = true;
  const H = 70;
  const css = document.createElement('style');
  css.textContent = `
  html.cc-bar #app.on { grid-template-rows: minmax(0, 1fr) ${H}px; }
  html.cc-bar #app.on > .col { grid-row: 1; }
  html.cc-bar .ph-music { display: none !important; } /* the old music disc: this bar replaces it */
  #ccPlayer { grid-column: 1 / -1; grid-row: 2; position: relative; display: flex; align-items: stretch; height: ${H}px; min-width: 0; box-sizing: border-box;
    border-radius: 12px; overflow: hidden; user-select: none; font: 11px Tahoma, Verdana, sans-serif;
    background: linear-gradient(#fbfdff, #e2ebf5 40%, #c9d7e8 52%, #dde7f2 80%, #aebfd6); border: 1px solid #7f9dc4;
    box-shadow: 0 2px 10px #0a3d6a55, inset 0 1px 0 #fff; }
  #ccPlayer .cc-dragbar { width: 74px; flex: none; position: relative; cursor: move;
    background: radial-gradient(120% 130% at 0% 50%, #e8f0fb 0 55%, transparent 56%), linear-gradient(90deg, #c4d4ea, #dbe6f3); border-right: 1px solid #9fb6d6; }
  #ccPlayer .cc-orb { position: absolute; left: 16px; top: 50%; width: 38px; height: 38px; margin-top: -19px; border-radius: 50%; pointer-events: none;
    background: radial-gradient(circle at 35% 28%, #fff 0 12%, #9fe0ff 30%, #2b9be0 62%, #0d5fa8 100%); box-shadow: 0 2px 5px #0a3d6a88, inset 0 -3px 6px #063f7a88; }
  #ccPlayer .mp-main { flex: 1; min-width: 0; display: flex; flex-direction: column; padding: 3px 8px 4px 8px; gap: 2px; }
  #ccPlayer .mp-lcd { display: flex; flex: none; gap: 10px; align-items: center; height: 15px; padding: 0 8px; border-radius: 3px; background: #000; color: #8cff3a;
    font: 11px/15px Tahoma, Verdana, sans-serif; box-shadow: inset 0 1px 2px #000; overflow: hidden; }
  #ccPlayer .mp-lcd .mp-st { flex: none; }
  #ccPlayer .mp-lcd .mp-ti { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #c8ffa8; }
  #ccPlayer .mp-lcd .mp-tm { flex: none; }
  #ccPlayer .mp-seekrow, #ccPlayer .mp-ctl { display: flex; align-items: center; gap: 4px; }
  #ccPlayer .mp-seekrow { height: 14px; }
  #ccPlayer .mp-ctl { flex: 1; gap: 5px; }
  #ccPlayer button { all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; color: #1d4f91;
    font: bold 10px Tahoma, Verdana, sans-serif; border-radius: 50%; width: 24px; height: 24px; border: 1px solid #8ea8c9;
    background: linear-gradient(#ffffff, #dfe8f3 50%, #c6d5e8 51%, #eef3f9); box-shadow: 0 1px 2px #0a3d6a44, inset 0 1px 0 #fff; }
  #ccPlayer button:hover { filter: brightness(1.06) saturate(1.3); }
  #ccPlayer button:active { background: linear-gradient(#c6d5e8, #eef3f9); }
  #ccPlayer button.mp-big { width: 28px; height: 28px; font-size: 12px; border-width: 2px; border-color: #7f9dc4; }
  #ccPlayer .mp-seekrow button { width: 22px; height: 12px; border-radius: 6px; font-size: 7px; }
  #ccPlayer .mp-pill { display: inline-flex; border: 1px solid #8ea8c9; border-radius: 13px; overflow: hidden; box-shadow: 0 1px 2px #0a3d6a44; }
  #ccPlayer .mp-pill button { border: 0; border-radius: 0; box-shadow: none; width: 26px; }
  #ccPlayer .mp-pill button + button { border-left: 1px solid #a9bdd8; }
  #ccPlayer input[type=range] { -webkit-appearance: none; appearance: none; background: transparent; height: 14px; margin: 0; cursor: pointer; }
  #ccPlayer input[type=range]::-webkit-slider-runnable-track { height: 4px; border-radius: 2px; background: linear-gradient(#8aa6cc, #c8d6ea); box-shadow: inset 0 1px 1px #0004; }
  #ccPlayer input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 11px; height: 14px; margin-top: -5px; border-radius: 3px; border: 1px solid #2c7a22;
    background: linear-gradient(90deg, #d9ffc9, #67d34a 45%, #2f9a1f); box-shadow: 0 1px 2px #0006; }
  #ccPlayer .mp-seek { flex: 1; min-width: 40px; }
  #ccPlayer .mp-vol { width: 90px; }
  #ccPlayer .mp-vol::-webkit-slider-runnable-track { background: linear-gradient(90deg, #67d34a var(--v, 40%), #c8d6ea var(--v, 40%)); }
  #ccPlayer .mp-sp { flex: 1; }
  #ccPlayer button.on { color: #fff; background: linear-gradient(#7fd0ff, #2b8fdc); border-color: #1d6fb8; }
  #ccPlayer .cc-tbslot .cc-tb button { width: 19px; height: 19px; border-radius: 3px; color: #fff; border: 1px solid #fff; font: bold 11px/16px Tahoma, Verdana, sans-serif;
    background: linear-gradient(#5d9cf5, #2662d8); box-shadow: inset 0 0 2px #fff8; }
  #ccPlayer .cc-tbslot .cc-tb button.x { background: linear-gradient(#e98b6c, #c8401f); }
  @media (max-width: 1100px) { html.cc-bar #app.on { grid-template-rows: minmax(0, 1fr) ${H}px; } }`;
  document.head.appendChild(css);

  const bar = document.createElement('div');
  bar.id = 'ccPlayer';
  bar.className = 'emo-ok';
  bar.innerHTML = `
    <div class="cc-dragbar" title="Media Player: drag here to move it"><span class="cc-orb"></span></div>
    <div class="mp-main">
      <div class="mp-lcd"><span class="mp-st">Stopped</span><span class="mp-ti">Aero vibes</span><span class="mp-tm">00:00</span></div>
      <div class="mp-seekrow"><button class="mp-rw" title="Back 10 seconds">◀◀</button><input type="range" class="mp-seek" min="0" max="1000" value="0" title="Seek"><button class="mp-ff" title="Forward 10 seconds">▶▶</button></div>
      <div class="mp-ctl">
        <button class="mp-pp mp-big" title="Play">▶</button><button class="mp-stop" title="Stop">■</button>
        <span class="mp-pill"><button class="mp-prev" title="Previous song">⏮</button><button class="mp-next" title="Next song">⏭</button></span>
        <button class="mp-mute" title="Mute">🔊</button><input type="range" class="mp-vol" min="0" max="100" value="40" title="Volume">
        <span class="mp-sp"></span>
        <button class="mp-shuf" title="Shuffle the playlist">⤮</button><span class="cc-tbslot"></span>
      </div>
    </div>`;
  const $ = s => bar.querySelector(s);
  const M = () => window.AeroMusic, P = () => window.__ccMusic && window.__ccMusic.player;
  const ok = p => p && typeof p.getPlayerState === 'function';
  const old = s => document.querySelector('.ph-music ' + s); // the page's own (hidden) music controls keep the saved settings
  const fmt = t => { t = Math.max(0, Math.floor(t || 0)); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(s).padStart(2, '0'); };
  const playing = () => { const s = M() && M().state(); return !!(s && s.playing); };

  $('.mp-pp').onclick = () => { if (!M()) return; playing() ? M().pause() : M().play(); paint(); };
  $('.mp-stop').onclick = () => { if (!M()) return; M().pause(); const p = P(); if (ok(p)) p.seekTo(0, true); paint(); };
  $('.mp-prev').onclick = () => { const p = P(); if (ok(p)) p.previousVideo(); else if (M()) M().play(); };
  $('.mp-next').onclick = () => { const p = P(); if (ok(p)) p.nextVideo(); else if (M()) M().play(); };
  $('.mp-rw').onclick = () => { const p = P(); if (ok(p)) p.seekTo(Math.max(0, p.getCurrentTime() - 10), true); };
  $('.mp-ff').onclick = () => { const p = P(); if (ok(p)) p.seekTo(Math.min(p.getDuration() - 1, p.getCurrentTime() + 10), true); };
  let seeking = false;
  $('.mp-seek').addEventListener('input', () => { seeking = true; });
  $('.mp-seek').addEventListener('change', () => { const p = P(); if (ok(p) && p.getDuration()) p.seekTo($('.mp-seek').value / 1000 * p.getDuration(), true); seeking = false; });
  $('.mp-vol').addEventListener('input', () => {
    const v = $('.mp-vol'), o = old('.mvol');
    if (o) { o.value = v.value; o.dispatchEvent(new Event('input')); } // the page saves the volume
    bar.style.setProperty('--v', v.value + '%');
  });
  $('.mp-mute').onclick = () => { const o = [...document.querySelectorAll('.ph-music .mbtn')].find(b => /^(Mute|Unmute)$/.test(b.title)); if (o) o.click(); paint(); };
  $('.mp-shuf').onclick = () => { const p = P(); if (!ok(p)) return M() && M().play(); p.setShuffle(true); p.nextVideo(); $('.mp-shuf').classList.add('on'); setTimeout(() => $('.mp-shuf').classList.remove('on'), 1200); };

  function paint() {
    const s = M() && M().state(), p = P(), on = !!(s && s.playing);
    $('.mp-pp').textContent = on ? '❚❚' : '▶'; $('.mp-pp').title = on ? 'Pause' : 'Play';
    const muted = !!(s && (s.muted || s.vol == 0));
    $('.mp-mute').textContent = muted ? '🔇' : '🔊'; $('.mp-mute').classList.toggle('off', !!muted); $('.mp-mute').title = s && s.muted ? 'Unmute' : 'Mute';
    if (s && document.activeElement !== $('.mp-vol')) { $('.mp-vol').value = s.vol; bar.style.setProperty('--v', s.vol + '%'); }
    const st = s && s.failed ? 'Error' : on ? 'Playing' : ok(p) && p.getPlayerState() === 3 ? 'Buffering' : ok(p) && p.getPlayerState() === 2 ? 'Paused' : 'Stopped';
    $('.mp-st').textContent = st;
    const title = s && s.failed ? s.failed : ok(p) && p.getVideoData ? (p.getVideoData() || {}).title : '';
    $('.mp-ti').textContent = title || 'Aero vibes'; $('.mp-ti').title = title || '';
    if (ok(p) && p.getDuration) {
      const t = p.getCurrentTime() || 0, d = p.getDuration() || 0;
      $('.mp-tm').textContent = fmt(t) + (d ? ' / ' + fmt(d) : '');
      if (!seeking && d) $('.mp-seek').value = Math.round(t / d * 1000);
    } else $('.mp-tm').textContent = '00:00';
  }

  // into the chat screen's grid, below the three columns
  // (cc-bar on the page: the bar is showing. Without it, on the sign-on screen, in Star Colonies and when switched off, the small music disc is back)
  function live() {
    const A = document.getElementById('app'); if (!A) return;
    const use = !window.AeroExtrasPC || AeroExtrasPC.on('player');
    if (use && bar.parentNode !== A) A.appendChild(bar);
    if (!use && bar.isConnected) bar.remove();
    const show = use && A.classList.contains('on') && !document.querySelector('#galaxy.on');
    document.documentElement.classList.toggle('cc-bar', show);
    if (show) paint();
  }
  setInterval(live, 500);
  addEventListener('aero-pcextras', live);
})();
