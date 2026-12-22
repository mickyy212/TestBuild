// Which addresses belong to the chat, and which app version is newer. Kept apart from main.js so tests can run it without Electron.
const originOf = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.origin : null; } catch { return null; } };
// the exact same origin, not "starts with": https://chat.ts.net.example.com is somebody else's site
const isChat = (url, server) => { const o = originOf(url); return !!o && o === originOf(server); };
const isWeb = url => originOf(url) !== null;
const nums = v => /^\d+(\.\d+){0,3}$/.test(String(v)) ? String(v).split('.').map(Number) : null;
function newer(a, b) { // is version a newer than b?
  const x = nums(a), y = nums(b); if (!x || !y) return false;
  for (let i = 0; i < 4; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}
module.exports = { isChat, isWeb, newer };
