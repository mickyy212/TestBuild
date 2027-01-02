// One command for the test suite. Every test has throwaway data and a time limit. Tests run side by side, except two that use the same port.
// Prints one line per test plus a summary. Exit code 1 if anything failed.
//   node tests/run.js            -> node tests + the Star Colonies screen tests (the usual check after a change)
//   node tests/run.js quick      -> the rules that matter most for Star Colonies, under half a minute (while building)
//   node tests/run.js node       -> node tests only
//   node tests/run.js ui         -> every Electron screen test
//   node tests/run.js all        -> everything (once, before a push)
//   node tests/run.js visit pres -> only tests whose name contains one of these words
// -j1 runs them one at a time (-j4: four at once). A test that fails in company runs once more on its own; a pass then says "2nd try":
// fine once, but a test that keeps doing it needs fixing.
// -s2/6 runs only the second of six parts (GitHub gives each part its own machine).
// AEROCHAT_LIGHT_STAGE=7 in front of it runs at that stage of the ultralight update instead of the one in civ.js. Tests that a stage can't
// change (chat, and the ones that set their own stage) are then left out, unless you name them.
// Logs: tests/.runlogs/<name>.log (not committed).
const { spawn, spawnSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..');
// a worktree has no node_modules of its own: use the ones of the PC's main folder (or AEROCHAT_ELECTRON)
const ELECTRON = [process.env.AEROCHAT_ELECTRON, ...[ROOT, 'C:/Users/Fekre/aero-chat'].map(d => path.join(d, 'desktop', 'node_modules', 'electron', 'dist', 'electron.exe'))].find(f => f && fs.existsSync(f)) || 'electron';
const LOGS = path.join(__dirname, '.runlogs');
fs.mkdirSync(LOGS, { recursive: true });

const NODE = ['night-test', 'daily-test', 'archive-test', 'update-test', 'civ-together-test', 'devices-test', 'store-test', 'account-test', 'together39-test', 'push-test', 'pic-test', 'civ-shares-test', 'civ-holders-test', 'civ-grow-test', 'civ-ceo-test', 'civ-back-test', 'civ-late-test', 'civ-stakes-test', 'civ-hunger-test', 'civ-buyany-test', 'civ-move-test', 'civ-citizens-test', 'civ-orders-test', 'civ-exp-test', 'civ-climb-test', 'civ-research25-test', 'civ-pace-test', 'civ-choices-test', 'civ-live-test', 'civ-deals-test', 'server-test', 'dm-test', 'admin-test', 'economy-test', 'pet-sim-test', 'pet-chat-test', 'pet-trip-test', 'pet-together-test', 'pet-nap-test', 'civ-test', 'civ34-test', 'civ56-test', 'civ-money-test', 'civ-pres-test', 'civ-visit-test', 'civ-contract-test', 'civ-tour-test', 'civ-light-test', 'civ-stage-test', 'civ-war-test', 'civ-galaxy2-test', 'civ-balance-test', 'civ-month-test', 'civ-elite-test', 'civ-role-test', 'civ-ark-test', 'civ-patrol-test', 'civ-market-test', 'civ-exchange-test', 'civ-know-test', 'civ-safety-test', 'msg-test', 'mention-test', 'chat345-test', 'roles-test', 'requests-test', 'gxrefund-test', 'layout-test', 'static-cache-test'];
const UI_CIV = ['ui-shares-test', 'ui-holders-test', 'ui-orders-test', 'ui-exp-test', 'ui-pace-test', 'ui-choices-test', 'ui-live-test', 'ui-civ-test', 'ui-civtut-test', 'ui-civ34-test', 'ui-civ56-test', 'ui-pres-test', 'ui-hidepanel-test', 'ui-pixel5-test', 'ui-visit-test', 'ui-logi-test', 'ui-tour-test', 'ui-light-test', 'ui-stage-test', 'ui-war-test', 'ui-galaxy2-test', 'ui-month-test', 'ui-elite-test', 'ui-role-test', 'ui-ark-test', 'ui-market-test', 'ui-exchange-test', 'ui-know-test', 'ui-safety-test'];
const UI_OTHER = ['ui-night-test', 'ui-night-civ-test', 'ui-simple-test', 'ui-dmtouch-test', 'ui-daily-test', 'ui-together-test', 'ui-pixelart-test', 'ui-pcextras-test', 'ui-dmcall-test', 'ui-voiceroom-test', 'ui-devices-test', 'ui-mini-test', 'ui-stage39-test', 'ui-layout-test', 'ui-chat-test', 'ui-dm-test', 'ui-pic-test', 'ui-phone-test', 'ui-pdf-test', 'ui-handmade-test', 'ui-pet-care-test', 'ui-pet-trip-test', 'ui-pet-together-test', 'ui-pixel2-test', 'ui-pixel3-test', 'ui-msg-test', 'ui-mention-test', 'ui-chat345-test', 'ui-voiceroom-test'];
const QUICK = ['civ-shares-test', 'civ-holders-test', 'civ-grow-test', 'civ-ceo-test', 'civ-back-test', 'civ-late-test', 'civ-stakes-test', 'civ-hunger-test', 'civ-buyany-test', 'civ-move-test', 'civ-citizens-test', 'civ-orders-test', 'civ-exp-test', 'civ-climb-test', 'civ-research25-test', 'civ-pace-test', 'civ-choices-test', 'civ-live-test', 'civ-deals-test', 'civ-safety-test', 'civ-know-test', 'civ-month-test', 'civ-elite-test', 'civ-role-test', 'civ-ark-test', 'civ-patrol-test', 'civ-market-test', 'civ-exchange-test', 'civ-balance-test', 'civ-war-test', 'civ-galaxy2-test', 'civ-stage-test', 'civ-light-test', 'civ-test', 'civ34-test', 'civ56-test', 'civ-money-test', 'civ-contract-test', 'static-cache-test'];
const ANY_STAGE = ['night-test', 'ui-night-test', 'ui-night-civ-test', 'ui-simple-test', 'ui-dmtouch-test', 'daily-test', 'ui-daily-test', 'ui-pixelart-test', 'ui-pcextras-test', 'devices-test', 'ui-devices-test', 'ui-mini-test', 'store-test', 'account-test', 'together39-test', 'ui-stage39-test', 'push-test', 'civ-orders-test', 'ui-orders-test', 'civ-exp-test', 'ui-exp-test', 'ui-pace-test', 'civ-pace-test', 'civ-choices-test', 'ui-choices-test', 'civ-month-test', 'civ-elite-test', 'civ-role-test', 'civ-ark-test', 'civ-patrol-test', 'civ-market-test', 'civ-exchange-test', 'ui-month-test', 'ui-elite-test', 'ui-role-test', 'ui-ark-test', 'ui-market-test', 'ui-exchange-test', 'civ-balance-test', 'civ-war-test', 'ui-war-test', 'civ-galaxy2-test', 'ui-galaxy2-test', 'server-test', 'dm-test', 'admin-test', 'civ-light-test', 'civ-stage-test', 'ui-light-test', 'ui-stage-test', 'ui-chat-test', 'ui-dm-test', 'ui-pic-test', 'ui-phone-test', 'ui-pdf-test', 'pet-sim-test', 'pet-chat-test', 'ui-pet-care-test']; // same result at every stage
const SLOW = ['ui-light-test', 'ui-civtut-test', 'ui-stage-test', 'ui-visit-test']; // started first, so nothing long is left at the end

const args = process.argv.slice(2).filter(a => !/^-(j\d+|s\d+\/\d+)$/.test(a));
const j = process.argv.map(a => /^-j(\d+)$/.exec(a)).find(Boolean);
const JOBS = j ? Math.max(1, +j[1]) : Math.max(2, Math.min(4, os.cpus().length - 1));
const GROUPS = { quick: QUICK, node: NODE, ui: [...UI_CIV, ...UI_OTHER], all: [...NODE, ...UI_CIV, ...UI_OTHER] };
let list = !args.length ? [...NODE, ...UI_CIV] : GROUPS[args[0]] || GROUPS.all.filter(n => args.some(a => n.includes(a)));
if (process.env.AEROCHAT_LIGHT_STAGE && (!args.length || GROUPS[args[0]])) list = list.filter(n => !ANY_STAGE.includes(n));
const part = process.argv.map(a => /^-s(\d+)\/(\d+)$/.exec(a)).find(Boolean); // the slow ones first, so every part gets its share
if (part) list = [...list].sort((a, b) => SLOW.includes(b) - SLOW.includes(a)).filter((_, i) => i % +part[2] === +part[1] - 1);
if (!list.length) { console.log('No test matches: ' + args.join(' ')); process.exit(1); }

const fileOf = name => path.join(__dirname, name + '.js');
const portOf = name => (/PORT\s*=\s*'(\d+)'/.exec(fs.readFileSync(fileOf(name), 'utf8')) || [])[1];
const stop = p => { // the whole family: Electron starts helpers of its own
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(p.pid), '/T', '/F']);
  else { try { process.kill(-p.pid, 'SIGKILL'); } catch {} }
};
function run(name) {
  return new Promise(done => {
    const ui = name.startsWith('ui-'), t = Date.now(); let out = '', timedOut = false;
    const p = spawn(ui ? ELECTRON : process.execPath, [...(ui ? ['--force-prefers-no-reduced-motion'] : []), fileOf(name)], { cwd: ROOT, detached: process.platform !== 'win32', windowsHide: true, env: { ...process.env, AEROCHAT_TEST_SIGNUP: '1', ELECTRON_ENABLE_LOGGING: '' } });
    const timer = setTimeout(() => { timedOut = true; stop(p); }, ui ? 240000 : 120000);
    p.stdout.setEncoding('utf8').on('data', d => { out += d; }); p.stderr.setEncoding('utf8').on('data', d => { out += d; });
    let over = false;
    const end = code => {
      if (over) return; over = true; clearTimeout(timer);
      fs.writeFileSync(path.join(LOGS, name + '.log'), out);
      const fails = out.split('\n').filter(l => /^FAIL|STEPERR|CRASH/.test(l));
      const last = out.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('[')).pop() || '';
      done({ name, ok: code === 0 && !fails.length && !timedOut, fails, last: timedOut ? 'TIMED OUT' : last.slice(0, 70), secs: (Date.now() - t) / 1000 });
    };
    p.on('error', e => { out += 'CRASH ' + e.message; end(1); });
    p.on('close', end);
  });
}
// (the flag: people and pets stand still where Windows has animations off, as on GitHub's machines)
const show = (r, note = '') => {
  console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.name.padEnd(20)} ${r.secs.toFixed(0).padStart(3)}s  ${r.last}${note}`);
  if (!r.ok) for (const f of r.fails.slice(0, 5)) console.log('       ' + f.slice(0, 160));
};

(async () => {
  const t0 = Date.now(), again = [], busy = new Set(); let bad = 0;
  const todo = list.filter(n => fs.existsSync(fileOf(n)) || console.log(`SKIP ${n} (missing)`)).map(name => ({ name, port: portOf(name) }));
  const total = todo.length;
  todo.sort((a, b) => SLOW.includes(b.name) - SLOW.includes(a.name));
  await Promise.all(Array.from({ length: JOBS }, async () => {
    while (todo.length) {
      const i = todo.findIndex(x => !x.port || !busy.has(x.port));
      if (i < 0) { await new Promise(r => setTimeout(r, 100)); continue; }
      const [x] = todo.splice(i, 1);
      if (x.port) busy.add(x.port);
      const r = await run(x.name);
      if (x.port) busy.delete(x.port);
      if (r.ok || JOBS === 1) { show(r); if (!r.ok) bad++; } else again.push(r);
    }
  }));
  for (const first of again) {
    const r = await run(first.name);
    show(r, r.ok ? `  (2nd try; first: ${(first.fails[0] || first.last).slice(0, 90)})` : '');
    if (!r.ok) bad++;
  }
  console.log(`\n${total - bad}/${total} test files passed in ${((Date.now() - t0) / 1000).toFixed(0)}s${bad ? ' (logs in tests/.runlogs)' : ''}`);
  process.exit(bad ? 1 : 0);
})();
