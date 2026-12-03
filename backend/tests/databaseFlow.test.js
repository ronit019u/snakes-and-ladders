const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');

async function launch(directory, uri, database) {
  const admin = { username: 'database-test-admin', password: randomUUID() };
  const child = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'),
    env: {
      ...process.env,
      PORT: '0',
      SNAKEBYTE_DB_FILE: path.join(directory, 'db.json'),
      MONGODB_URI: uri,
      MONGODB_DB: database,
      ADMIN_USERNAME: admin.username,
      ADMIN_PASSWORD: admin.password
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  const exited = once(child, 'exit');
  let output = '';
  let errors = '';
  child.stderr.on('data', data => { errors += data; });
  const address = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`Test server did not start: ${errors}`));
    }, 15000);
    child.once('error', error => { clearTimeout(timer); reject(error); });
    child.once('exit', code => {
      clearTimeout(timer);
      reject(new Error(`Test server exited (${code}): ${errors}`));
    });
    child.stdout.on('data', data => {
      output += data;
      const match = output.match(/localhost:(\d+) \(storage: ([^)]+)\)/);
      if (!match) return;
      clearTimeout(timer);
      resolve({ url: `http://127.0.0.1:${match[1]}`, storage: match[2] });
    });
  });
  return {
    ...address,
    admin,
    async close() {
      child.kill();
      await exited;
    }
  };
}

async function request(app, route, body, cookie) {
  const options = { headers: cookie ? { Cookie: cookie } : {} };
  if (body instanceof FormData) {
    options.method = 'POST';
    options.body = body;
  } else if (body !== undefined) {
    options.method = 'POST';
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  const response = await fetch(app.url + route, options);
  assert.equal(response.status, 200);
  return { data: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
}

async function exercise(t, uri) {
  const directory = await fs.mkdtemp(path.join(tmpdir(), 'snakebyte-db-test-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const database = `snakebyte_test_${randomUUID().replace(/-/g, '')}`;
  let app = await launch(directory, uri, database);
  t.after(() => app.close());
  assert.equal(app.storage, uri ? 'MongoDB' : 'local JSON');

  const created = await request(app, '/api/game/create', { username: 'Owner' });
  assert.equal(created.data.code, 0);
  const { sessionId } = created.data.data;
  const joined = await Promise.all(Array.from({ length: 24 }, (_, i) => (
    request(app, '/api/game/join', { sessionId, username: `Player ${i + 1}` })
  )));
  joined.forEach(response => assert.equal(response.data.code, 0));
  const beforeRestart = await request(app, `/api/game/state/${sessionId}`);
  assert.equal(beforeRestart.data.data.activePlayers.length, 25);

  const firstAdmin = await request(app, '/api/admin/login', app.admin);
  assert.equal(firstAdmin.data.code, 0);
  assert.ok(firstAdmin.cookie);
  const upload = label => {
    const form = new FormData();
    form.append('mode', 'append');
    form.append('file', new Blob([
      `question,A,B,C,D,correct,difficulty\n${label},yes,no,maybe,unknown,A,Easy\n`
    ], { type: 'text/csv' }), 'questions.csv');
    return form;
  };
  const firstUpload = await request(app, '/api/admin/questions/upload', upload('Before restart'), firstAdmin.cookie);
  assert.equal(firstUpload.data.code, 0);
  const preset = await request(app, '/api/admin/presets', {
    presetId: 'persist-test', presets: { displayName: 'Persistence Test' }
  }, firstAdmin.cookie);
  assert.equal(preset.data.code, 0);

  await app.close();
  app = await launch(directory, uri, database);
  const afterRestart = await request(app, `/api/game/state/${sessionId}`);
  assert.deepEqual(afterRestart.data, beforeRestart.data);
  const secondAdmin = await request(app, '/api/admin/login', app.admin);
  assert.equal(secondAdmin.data.code, 0);
  const secondUpload = await request(app, '/api/admin/questions/upload', upload('After restart'), secondAdmin.cookie);
  assert.equal(secondUpload.data.code, 0);
  assert.equal(secondUpload.data.data.totalQuestions, firstUpload.data.data.totalQuestions + 1);
  const presets = await request(app, '/api/admin/presets', undefined, secondAdmin.cookie);
  assert.ok(presets.data.data.presets.some(p => p.presetId === 'persist-test'));
}

test('local mode persists a room with 25 players across a restart', t => exercise(t, ''));

const testUri = process.env.SNAKEBYTE_TEST_MONGODB_URI;
test('MongoDB mode persists a room with 25 players across a restart', {
  skip: !testUri
}, t => exercise(t, testUri));
