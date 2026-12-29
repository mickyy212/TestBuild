// One command for the test suite. Runs each test on its own (they use fixed ports and throwaway data), with a time limit,
// and prints one line per test plus a summary. Exit code 1 if anything failed.
//   node tests/run.js            -> node tests + the Star Colonies screen tests (the usual check after a change)
//   node tests/run.js node       -> node tests only (fast, ~1 min)
//   node tests/run.js ui         -> every Electron screen test
//   node tests/run.js visit pres -> only tests whose name contains one of these words
// Logs: tests/.runlogs/<name>.log (not committed).
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const ELECTRON = path.join(ROOT, 'desktop', 'node_modules', 'electron', 'dist', 'electron.exe');
const LOGS = path.join(__dirname, '.runlogs');
fs.mkdirSync(LOGS, { recursive: true });

const NODE = ['server-test', 'dm-test', 'admin-test', 'economy-test', 'civ-test', 'civ34-test', 'civ56-test', 'civ-money-test', 'civ-pres-test', 'civ-visit-test', 'civ-contract-test', 'civ-tour-test', 'msg-test', 'mention-test', 'chat345-test', 'roles-test', 'requests-test'];
const UI_CIV = ['ui-civ-test', 'ui-civtut-test', 'ui-civ34-test', 'ui-civ56-test', 'ui-pres-test', 'ui-hidepanel-test', 'ui-pixel5-test', 'ui-visit-test', 'ui-logi-test', 'ui-tour-test'];
const UI_OTHER = ['ui-chat-test', 'ui-dm-test', 'ui-pdf-test', 'ui-handmade-test', 'ui-pixel2-test', 'ui-pixel3-test', 'ui-msg-test', 'ui-mention-test', 'ui-chat345-test', 'ui-voiceroom-test'];

const args = process.argv.slice(2);
let list;
if (!args.length) list = [...NODE, ...UI_CIV];
else if (args[0] === 'node') list = NODE;
else if (args[0] === 'ui') list = [...UI_CIV, ...UI_OTHER];
else if (args[0] === 'all') list = [...NODE, ...UI_CIV, ...UI_OTHER];
else list = [...NODE, ...UI_CIV, ...UI_OTHER].filter(n => args.some(a => n.includes(a)));

let bad = 0;
const t0 = Date.now();
for (const name of list) {
  const file = path.join(__dirname, name + '.js');
  if (!fs.existsSync(file)) { console.log(`SKIP ${name} (missing)`); continue; }
  const ui = name.startsWith('ui-');
  const t = Date.now();
  const r = spawnSync(ui ? ELECTRON : process.execPath, [file], {
    cwd: ROOT, encoding: 'utf8', timeout: ui ? 180000 : 120000,
    env: { ...process.env, AEROCHAT_TEST_SIGNUP: '1', ELECTRON_ENABLE_LOGGING: '' },
  });
  const out = (r.stdout || '') + (r.stderr || '');
  fs.writeFileSync(path.join(LOGS, name + '.log'), out);
  const fails = out.split('\n').filter(l => /^FAIL|STEPERR|CRASH/.test(l));
  const timedOut = r.error && r.error.code === 'ETIMEDOUT';
  const ok = r.status === 0 && !fails.length && !timedOut;
  if (!ok) bad++;
  const last = out.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('[')).pop() || '';
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(20)} ${((Date.now() - t) / 1000).toFixed(0).padStart(3)}s  ${timedOut ? 'TIMED OUT' : last.slice(0, 70)}`);
  for (const f of fails.slice(0, 5)) console.log('       ' + f.slice(0, 160));
}
console.log(`\n${list.length - bad}/${list.length} test files passed in ${((Date.now() - t0) / 1000).toFixed(0)}s${bad ? ' (logs in tests/.runlogs)' : ''}`);
process.exit(bad ? 1 : 0);
