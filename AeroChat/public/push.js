// Stage 38: push notifications on the phone app (iPhone: Home Screen app on iOS 16.4+, Android: Chrome).
// window.AeroPush: status(), enable() (call from a tap), disable(). Also tells the server when this page is showing,
// so a push only goes out while you are not looking at the chat.
(function () {
  const html = document.documentElement;
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && window.isSecureContext;
  const key64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const sub = async () => { const r = await navigator.serviceWorker.getRegistration(); return r ? r.pushManager.getSubscription() : null; };

  // 'unsupported' | 'install' (iPhone, not on the Home Screen yet) | 'denied' | 'off' | 'on'
  async function status() {
    if (!supported()) return ios && !standalone ? 'install' : 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    return Notification.permission === 'granted' && await sub() ? 'on' : 'off';
  }
  async function enable() { // must run straight from a tap (iPhone asks only then)
    if (!supported()) return status();
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return status();
    const reg = await navigator.serviceWorker.ready;
    const k = await window.aeroApi('push', { act: 'key' }, { quiet: true });
    if (!k.ok) return 'off';
    const s = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key64(k.body.key) });
    const r = await window.aeroApi('push', { act: 'on', sub: s.toJSON() }, { quiet: true });
    return r.ok ? 'on' : 'off';
  }
  async function disable() {
    const s = await sub();
    if (s) { await window.aeroApi('push', { act: 'off', sub: { endpoint: s.endpoint } }, { quiet: true }); await s.unsubscribe().catch(() => {}); }
    return status();
  }
  window.AeroPush = { status, enable, disable, endpoint: async () => { const s = supported() && await sub(); return s ? s.endpoint : ''; } };

  // re-send the subscription at sign-on (a phone can get a new one), tell the server whether this page is showing
  const report = visible => {
    if (!window.aeroSess || !window.aeroSess()) return;
    fetch('/api', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ s: window.aeroSess(), type: 'push', act: 'vis', visible }) }).catch(() => {});
  };
  document.addEventListener('visibilitychange', () => report(!document.hidden));
  setInterval(() => { if (html.classList.contains('phone') && !document.hidden) report(true); }, 30000);
  addEventListener('pagehide', () => report(false));

  // a tap on a notification opens that chat, or Defense for a raid
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.dm && window.aeroOpenDM) window.aeroOpenDM(e.data.dm); if (e.data && e.data.raid && window.aeroOpenRaid) window.aeroOpenRaid(e.data.raid); });
  const raidLink = () => { const id = new URLSearchParams(location.search).get('raid'); if (!id) return; history.replaceState(null, '', location.pathname); if (window.aeroOpenRaid) window.aeroOpenRaid(id); }; // the app was closed: the tap opened it with the planet in the address

  // one friendly nudge, on the phone app only, once the chat is open
  async function nudge() {
    if (!html.classList.contains('phone') || !standalone || document.getElementById('pushBanner') || localStorage.getItem('pushAsked')) return;
    if (await status() !== 'off') return;
    const box = document.createElement('div');
    box.id = 'pushBanner';
    box.innerHTML = '<img src="/art/app-192.png" alt=""><span class="grow"><b>Get notified</b><br>Messages, @mentions, friend requests and raids on your colonies, even when the app is closed. </span><button type="button" title="Not now">✕</button>';
    const go = document.createElement('button');
    go.type = 'button'; go.className = 'btn small green'; go.textContent = 'Turn on';
    go.style.cssText = 'font-size:14px;min-height:34px;margin-top:4px;color:#fff';
    go.onclick = async () => { await enable(); box.remove(); localStorage.setItem('pushAsked', '1'); };
    box.querySelector('.grow').appendChild(go);
    box.querySelector('button[title="Not now"]').onclick = () => { box.remove(); localStorage.setItem('pushAsked', '1'); };
    document.body.appendChild(box);
  }
  const wait = setInterval(() => { const a = document.getElementById('app'); if (a && a.classList.contains('on')) { clearInterval(wait); report(true); raidLink(); setTimeout(nudge, 4000); } }, 1000);
})();
