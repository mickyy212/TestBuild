// The phone app. Puts .phone on <html> on a phone or tablet (never a PC browser window, however narrow),
// adds the tab bar (Chat, Rooms, Friends), keeps the classic layout there (the admin's new desktop layout needs a wide screen),
// registers the service worker so the browser offers to install the chat as an app, and shows how to install it.
(function () {
  const html = document.documentElement;
  const $ = id => document.getElementById(id);
  const electron = !!window.aero || /Electron\//.test(navigator.userAgent);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const phoneQ = matchMedia('(max-width: 760px), (pointer: coarse) and (max-width: 1100px)');
  // a phone or tablet only: a narrow window on a PC keeps the desktop layout
  const handheld = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod|Mobi/.test(navigator.userAgent);
  const isPhone = () => !electron && handheld && phoneQ.matches;

  // the service worker: lets Android, iPhone and desktop browsers install the chat (not inside the desktop app)
  if (!electron && 'serviceWorker' in navigator && window.isSecureContext) {
    addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  }

  // the admin's new desktop layout stays off on phones
  if (window.AeroDC) { const set = AeroDC.set; AeroDC.set = v => set(!!v && !isPhone()); }

  function setTab(t) {
    html.dataset.tab = t;
    for (const b of document.querySelectorAll('#phoneTabs button')) b.classList.toggle('on', b.dataset.tab === t);
    if (t === 'chat') { dot('chat', 0); const log = $('log'); if (log) requestAnimationFrame(() => { log.scrollTop = log.scrollHeight; }); }
  }
  function dot(t, n) {
    const d = document.querySelector(`#phoneTabs button[data-tab="${t}"] .dot`);
    if (!d) return;
    d.textContent = n > 99 ? '99+' : n ? String(n) : '';
    d.classList.toggle('on', n > 0);
  }

  function build() {
    const app = $('app');
    if (!app || $('phoneTabs')) return;
    const nav = document.createElement('nav');
    nav.id = 'phoneTabs';
    nav.setAttribute('aria-label', 'Sections');
    for (const [tab, ic, label] of [['rooms', 'px-i-r-lobby', 'Rooms & Pet'], ['chat', 'px-i-chat', 'Chat'], ['friends', 'px-i-heart', 'Friends']]) {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.tab = tab;
      b.innerHTML = `<img class="ic" alt="" src="/art/${ic}.png"><span class="lb"></span><span class="dot"></span>`; // pictures: the pixel look hides unknown emoji
      b.querySelector('.lb').textContent = label;
      b.onclick = () => setTab(tab);
      nav.appendChild(b);
    }
    app.after(nav);
    const mi = $('msgIn'); if (mi) mi.placeholder = 'Message… (/help for commands)';
    setTab('chat');
    // picking a room goes to the chat
    $('rooms').addEventListener('click', e => { if (e.target.closest('li')) setTimeout(() => setTab('chat'), 50); });
    // a dot on Chat for new room messages while you look elsewhere, on Friends for unread DMs
    let seen = 0;
    new MutationObserver(ms => {
      if (html.dataset.tab === 'chat') return;
      for (const m of ms) for (const n of m.addedNodes) if (n.classList && n.classList.contains('line') && !n.classList.contains('sys') && !n.classList.contains('mine')) seen++;
      dot('chat', seen);
    }).observe($('log'), { childList: true });
    nav.querySelector('[data-tab="chat"]').addEventListener('click', () => { seen = 0; });
    const countDMs = () => dot('friends', [...document.querySelectorAll('#buddies .dm-unread')].reduce((n, x) => n + (Number(x.textContent) || 0), 0));
    new MutationObserver(countDMs).observe($('buddies'), { childList: true, subtree: true, characterData: true });
  }

  // iPhones have no long-press menu event: hold a room, a person or a message to get the menu a right-click gives on a computer
  if (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    let t = null, at = null, held = false;
    const stop = () => { clearTimeout(t); t = null; };
    document.addEventListener('touchstart', e => {
      held = false; stop();
      const n = html.classList.contains('phone') && e.touches.length === 1 && e.target.closest('#rooms li, #buddies li, #people li');
      if (!n) return;
      at = e.touches[0];
      t = setTimeout(() => { held = true; n.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: at.clientX, clientY: at.clientY })); }, 550);
    }, { passive: true });
    document.addEventListener('touchmove', e => { const p = e.touches[0]; if (at && Math.hypot(p.clientX - at.clientX, p.clientY - at.clientY) > 10) stop(); }, { passive: true });
    document.addEventListener('touchend', e => { stop(); if (held) { held = false; e.preventDefault(); } }, { passive: false }); // no tap after the menu
    document.addEventListener('touchcancel', stop);
  }

  // how to install: Android/desktop Chrome offer it (beforeinstallprompt); iPhone Safari needs Share > Add to Home Screen
  let prompt = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; hint(); });
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function hint() {
    if (standalone || electron || !isPhone() || $('phoneInstall') || localStorage.getItem('phoneInstallSeen')) return;
    if (!prompt && !ios) return;
    const box = document.createElement('div');
    box.id = 'phoneInstall';
    box.innerHTML = '<img src="/art/app-192.png" alt=""><span class="grow"></span><button type="button" title="Not now">✕</button>';
    const text = box.querySelector('.grow');
    if (prompt) {
      text.innerHTML = '<b>Get the app</b><br>Install the chat on your home screen. ';
      const go = document.createElement('button');
      go.type = 'button'; go.className = 'btn small green'; go.textContent = 'Install';
      go.style.cssText = 'font-size:14px;min-height:34px;margin-top:4px;color:#fff';
      go.onclick = async () => { prompt.prompt(); await prompt.userChoice.catch(() => {}); prompt = null; done(); };
      text.appendChild(go);
    } else {
      text.innerHTML = '<b>Get the app</b><br>Tap <b>Share</b> in Safari, then <b>Add to Home Screen</b>.';
    }
    const done = () => { box.remove(); localStorage.setItem('phoneInstallSeen', '1'); };
    box.querySelector('button[title="Not now"]').onclick = done;
    document.body.appendChild(box);
  }

  // the height the phone really shows: the visible area, without the status bar, navigation bar or keyboard
  let tallest = 0;
  function fit() {
    if (!html.classList.contains('phone')) return;
    const vv = window.visualViewport, h = Math.round(vv ? vv.height : innerHeight);
    html.style.setProperty('--appH', h + 'px');
    tallest = Math.max(tallest, h);
    const kb = h < tallest * 0.75, was = html.classList.contains('kb');
    html.classList.toggle('kb', kb); // the keyboard is up: hide the tab bar and the extra rows so the messages have room
    if (vv && vv.offsetTop) scrollTo(0, 0);
    html.style.setProperty('--appTop', (vv ? Math.round(vv.offsetTop) : 0) + 'px'); // an iPhone slides the page up under the keyboard: the chat follows the part you can see
    if (kb !== was || kb) newest(kb && !was);
    if (kb && !was) showField();
  }
  // The message list gets shorter when the keyboard opens, which would leave the newest messages below its edge. Opening the keyboard
  // always shows the newest ones; after that a list only stays at the end if it was there (so you can scroll up while you type).
  const atEnd = new WeakMap();
  const lists = () => document.querySelectorAll('#log, .win.float .imlog');
  document.addEventListener('scroll', e => { const n = e.target; if (n.classList && (n.id === 'log' || n.classList.contains('imlog'))) atEnd.set(n, n.scrollHeight - n.scrollTop - n.clientHeight < 60); }, true);
  function newest(all) {
    const go = [...lists()].filter(n => all || atEnd.get(n) !== false), down = () => go.forEach(n => { n.scrollTop = n.scrollHeight; });
    down(); requestAnimationFrame(down); // once more when the new height is laid out
  }
  // Star Colonies: the amount you type stays in view, in the middle of what is left above the keyboard
  const field = n => n && n.matches && n.matches('#galaxy input:not([type=checkbox]):not([type=radio]), #galaxy textarea');
  function showField() {
    const n = document.activeElement; if (!field(n)) return;
    requestAnimationFrame(() => {
      let box = n.parentElement; while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
      if (!box) return;
      const r = n.getBoundingClientRect(), b = box.getBoundingClientRect(); box.scrollTop += (r.top + r.bottom - b.top - b.bottom) / 2;
    });
  }
  const typing = n => n && n.matches && n.matches('input, textarea') && n.closest('.composer, .win.float form');
  document.addEventListener('focusin', e => { // iPhones can report the new size late, or not at all
    if (!html.classList.contains('phone')) return;
    if (field(e.target)) { for (const ms of [100, 350, 700]) setTimeout(() => { fit(); if (ms !== 700) showField(); }, ms); return; }
    if (!typing(e.target)) return;
    for (const ms of [100, 350, 700]) setTimeout(() => { fit(); if (ms === 350) newest(true); }, ms);
  });
  document.addEventListener('focusout', () => { if (html.classList.contains('phone')) setTimeout(fit, 150); });
  addEventListener('resize', fit);
  addEventListener('orientationchange', () => { tallest = 0; setTimeout(fit, 300); });
  if (window.visualViewport) { visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', fit); }

  function apply() {
    const on = isPhone();
    html.classList.toggle('phone', on);
    if (on) { build(); fit(); if (window.AeroDC && AeroDC.on) AeroDC.set(false); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply); else apply();
  phoneQ.addEventListener('change', apply);
  // show the install hint once the chat is open (not over the sign-on screen)
  const waitApp = setInterval(() => { const a = $('app'); if (a && a.classList.contains('on')) { clearInterval(waitApp); setTimeout(hint, 1500); } }, 1000);
})();
