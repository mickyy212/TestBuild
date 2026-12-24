// Hand-made Aero layer (AERO_TOOLKIT/START_HERE.md §3). Look only: no ids, events or data change.
// Off with ?classic or localStorage.aeroClassic = '1'.
(function () {
  let off = /[?&]classic\b/.test(location.search);
  try { off = off || localStorage.aeroClassic === '1'; } catch (e) {}
  if (off) return;
  document.documentElement.classList.add('hm');

  // Rule 5: no emoji in chrome. Emoji are wrapped in a hidden span, so textContent (which the tests
  // and the tutorial use) stays the same. Icon-only buttons get a short word from their title instead.
  const CHROME = 'button, .btn, .tab, .tb-btn, .titlebar, .gx-bar .title, .group-h, .pane-title';
  const SKIP = '.emoji-pop, .bicon, .emo-ok, #log, .imlog, .item .prev, .fmt, .habitat, .cv-pl, .icon-grid, .ph-music, .hm-emo, .cv-scene:not(.cv-sw), .cv-ground, .cvp, .cv-pt-art';
  const EMO = /(✎|\p{Extended_Pictographic}|\p{Regional_Indicator})(️|‍\p{Extended_Pictographic}|\p{Emoji_Modifier})*\s?/gu;
  const WORD = { addBuddyBtn: 'Add', galaxyBtn2: 'Galaxy', dirBtn: 'People', prefsBtn: 'Options', lockBtn: 'Private', muteBtn: 'Sound', pinBtn: 'Pins', searchBtn: 'Search', newGroupBtn: 'New group' };
  const short = b => b.dataset.hmWord || WORD[b.id] || (b.title || b.getAttribute('aria-label') || '').split(/[:(,&]/)[0].trim().split(' ').slice(0, 2).join(' ');

  function scrub(el) {
    if (el.closest(SKIP)) return;
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const hits = [];
    let n;
    while ((n = tw.nextNode())) { EMO.lastIndex = 0; if (EMO.test(n.data) && !n.parentElement.closest(SKIP)) hits.push(n); }
    for (const t of hits) {
      const frag = document.createDocumentFragment();
      let last = 0;
      t.data.replace(EMO, (m, _a, _b, i) => {
        if (i > last) frag.appendChild(document.createTextNode(t.data.slice(last, i)));
        const s = document.createElement('span'); s.className = 'hm-emo'; s.setAttribute('aria-hidden', 'true'); s.textContent = m;
        frag.appendChild(s); last = i + m.length; return m;
      });
      if (last < t.data.length) frag.appendChild(document.createTextNode(t.data.slice(last)));
      t.replaceWith(frag);
    }
    if (el.matches('button, .btn, .tb-btn') && el.querySelector('.hm-emo')) {
      const words = [...el.childNodes].filter(c => !(c.classList && c.classList.contains('hm-emo'))).map(c => c.textContent).join('').trim();
      if (!words) { const w = short(el); if (w) { el.dataset.hmLabel = w; el.classList.add('hm-word'); } }
    }
  }

  // Rule 5b: emoji used as icons inside game panels and notices (not the planet/colony scenes, not chat).
  const CONTENT = '.cv-sw.lock, .cv-side .body, .cv-card .body, .ph-scard, .cv-legend, .gx-hint, #toasts .toast, .float[data-zone] .tabs, .cv-side .tabs';
  function words(el) {
    // resource chips: "🥕 3000" -> "Food 3000", the word comes from the chip's own tooltip
    if (el.classList.contains('cv-chip') && !el.dataset.hmLabel) {
      const m = (el.title || '').match(/^\S+\s+([^:]+):/); if (m) { el.dataset.hmLabel = m[1].trim(); el.classList.add('hm-pre'); }
    }
    // a badge that was only an emoji becomes a plain notification dot
    if (el.classList.contains('badge') && !el.classList.contains('hm-dot') && el.querySelector('.hm-emo') && !el.textContent.replace(/\p{Extended_Pictographic}|\ufe0f|\s/gu, '')) el.classList.add('hm-dot');
  }

  // About AeroChat: credits live here (a link under the sign-on, like Messenger's sign-in footer).
  function about() {
    if (document.querySelector('.hm-dlg-back')) return;
    const back = document.createElement('div'); back.className = 'hm-dlg-back';
    back.innerHTML = '<div class="hm-dlg" role="dialog" aria-label="About AeroChat"><div class="hm-dt"><span>About AeroChat</span><button class="hm-x" aria-label="Close">✕</button></div>' +
      '<div class="hm-db"><h3>AeroChat</h3><p>A chat for friends, with pets and Star Colonies.</p>' +
      '<p>Wallpaper: <a href="https://commons.wikimedia.org/wiki/File:Soap_bubbles_in_the_sky.jpg" target="_blank" rel="noopener">Soap bubbles in the sky</a> by Basile Morin, ' +
      '<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>, via Wikimedia Commons.</p>' +
      '<p>Other photos: Asadal stock, used under licence. Diorama photo: Auroa.</p><button class="hm-ok">OK</button><div style="clear:both"></div></div></div>';
    const close = () => back.remove();
    back.addEventListener('click', e => { if (e.target === back || e.target.closest('.hm-x, .hm-ok')) close(); });
    addEventListener('keydown', function k(e) { if (e.key === 'Escape') { close(); removeEventListener('keydown', k); } });
    document.body.appendChild(back);
    back.querySelector('.hm-ok').focus();
  }
  function footer() {
    const win = document.querySelector('#signon .win');
    if (!win || win.querySelector('.hm-foot')) return;
    const f = document.createElement('div'); f.className = 'hm-foot';
    const b = document.createElement('button'); b.type = 'button'; b.textContent = 'About AeroChat'; b.className = 'hm-about'; b.onclick = about;
    f.appendChild(b); win.appendChild(f);
  }

  // Rule 4: one glossy primary per screen.
  const PRIMARY = '.genter, #signonBtn';
  let queued = false;
  function pass() {
    queued = false;
    document.querySelectorAll(CHROME).forEach(scrub);
    document.querySelectorAll(CONTENT).forEach(scrub);
    document.querySelectorAll('.cv-res .cv-chip').forEach(c => { scrub(c); words(c); });
    document.querySelectorAll('.gx-bar .badge').forEach(words);
    document.querySelectorAll(PRIMARY).forEach(b => b.classList.add('hm-primary'));
    footer();
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(pass); } };
  function start() {
    pass();
    new MutationObserver(queue).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
