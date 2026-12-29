// Test server on port 8804 with a fresh copy of the latest live backup.
// Usage: node tools/testserver.js   (data in aero-chat\testdata-8804, thrown away each start)
const fs = require('fs'), path = require('path'), os = require('os');
process.env.PORT = process.env.PORT || '8804';
const SRC = path.join(os.homedir(), 'AeroChat-Backups', 'latest');
const DATA = path.join(__dirname, '..', 'testdata-8804');
fs.rmSync(DATA, { recursive: true, force: true });
fs.cpSync(SRC, DATA, { recursive: true, filter: s => !s.includes('sharedwrecks') });
require('../server.js').start({ dataDir: DATA });
console.log('Test server: http://127.0.0.1:' + process.env.PORT + '  (copy of ' + SRC + ')');
