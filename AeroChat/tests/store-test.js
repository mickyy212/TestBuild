// Stage 39: safe saving (store.js): damaged files, failed saves, copies; and the server on top of it. Port 8865.
process.env.PORT = '8865'; delete process.env.AEROCHAT_TEST_SIGNUP;
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const DATA = path.join(__dirname, 'testdata-store');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const store = require('../store.js'), logs = []; store.hooks.log = m => logs.push(m);
let failN = 0; const check = (n, c, x = '') => { if (!c) failN++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  ' + x)); };
const wait = ms => new Promise(r => setTimeout(r, ms)), F = n => path.join(DATA, n), J = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const until = async (fn, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { if (fn()) return true; await wait(30); } return false; };
(async () => {
  const a = F('a.json');
  check('no file: a first run', store.read(a) === null);
  store.write(a, { n: 1 }); store.write(a, { n: 2 }); store.write(a, { n: 3 });
  check('the last of many quick saves is on disk', await until(() => fs.existsSync(a) && J(a).n === 3));
  store.write(a, { n: 4 }); await until(() => J(a).n === 4);
  check('the file before it is kept as .bak', J(a + '.bak').n === 3 || J(a + '.bak').n === 1, fs.readFileSync(a + '.bak', 'utf8'));
  const bak = J(a + '.bak').n;
  fs.writeFileSync(a, '{"n":4'); // cut off
  check('damaged: the good copy is used', store.read(a).n === bak);
  check('damaged: the file is repaired on disk, the damaged one kept', J(a).n === bak && fs.readdirSync(DATA).some(f => f.startsWith('a.json.damaged-')));
  check('damaged: it is in the log', logs.some(l => /a\.json is damaged/.test(l)));
  fs.writeFileSync(a, ''); check('an empty file counts as damaged', store.read(a).n === bak);
  fs.unlinkSync(a); check('a missing file with a copy comes back', store.read(a).n === bak);
  fs.writeFileSync(F('b.json'), 'xx'); let err = ''; try { store.read(F('b.json')); } catch (e) { err = e.message; }
  check('damaged and no copy: refuses, file untouched', /damaged and there is no good copy/.test(err) && fs.readFileSync(F('b.json'), 'utf8') === 'xx');
  fs.unlinkSync(F('b.json'));
  // a disk that fails for a while
  const real = fs.promises.open, told = []; store.hooks.problem = (f, e) => told.push(!!e);
  fs.promises.open = async () => { throw Object.assign(new Error('ENOSPC: no space left'), { code: 'ENOSPC' }); };
  store.write(a, { n: 50 }); await wait(200);
  check('failed save: logged and known', logs.some(l => /Could not save a\.json/.test(l)) && store.failing().length === 1);
  store.write(a, { n: 51 }); await wait(100); fs.promises.open = real;
  check('failed save: works by itself later, with the newest data', await until(() => J(a).n === 51, 8000));
  check('the admin is told both times', told[0] === true && told.at(-1) === false && !store.failing().length);
  store.write(a, { n: 60 }); store.writeSync(a, { n: 61 }); await wait(400);
  check('shutdown save wins over one still under way', J(a).n === 61);

  // the server: damaged accounts must never look like a new chat
  const run = () => spawnSync(process.execPath, ['-e', `require(${JSON.stringify(path.join(__dirname, '..', 'server.js'))}).start({ dataDir: ${JSON.stringify(DATA)}, log() {} }).then(() => { console.log('STARTED ' + require(${JSON.stringify(path.join(__dirname, '..', 'server.js'))})._accounts.size); process.exit(0); }, e => { console.log('REFUSED ' + e.message); process.exit(3); })`], { encoding: 'utf8', timeout: 20000 });
  for (const n of ['accounts.json', 'world.json']) {
    fs.writeFileSync(F(n), '[{"name":"au');
    const r = run();
    check(`server refuses to start on a damaged ${n}`, r.status !== 0 && !/STARTED/.test(r.stdout) && fs.readFileSync(F(n), 'utf8') === '[{"name":"au', r.stdout + r.stderr.slice(0, 300));
    fs.unlinkSync(F(n));
  }
  fs.writeFileSync(F('accounts.json'), '[{"na'); fs.writeFileSync(F('accounts.json.bak'), JSON.stringify([{ name: 'auroa', salt: 'x', hash: 'y' }]));
  const r = run(); check('server starts from the good copy, accounts intact', /STARTED 1/.test(r.stdout), r.stdout + r.stderr.slice(0, 300));
  console.log(failN ? failN + ' FAILED' : 'ALL PASS'); process.exit(failN ? 1 : 0);
})();
