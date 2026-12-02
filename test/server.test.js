const assert = require('node:assert/strict');
const Database = require('better-sqlite3');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { after, before, test } = require('node:test');

const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'arena-gg-test-'));
const databasePath = path.join(temporaryDirectory, 'arena.db');
const legacyDatabase = new Database(databasePath);
legacyDatabase.exec(`
  CREATE TABLE events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT UNIQUE NOT NULL,
    game TEXT NOT NULL,
    title TEXT NOT NULL,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    prize TEXT NOT NULL,
    format TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Aberto',
    description TEXT NOT NULL,
    requirements TEXT NOT NULL,
    rules TEXT NOT NULL,
    schedule TEXT NOT NULL
  )
`);
legacyDatabase.close();
process.env.ARENA_DB_PATH = databasePath;
const previousDatabaseUrl = process.env.DATABASE_URL;
const previousAdminUser = process.env.ARENA_ADMIN_USER;
const previousAdminPassword = process.env.ARENA_ADMIN_PASSWORD;
const previousNodeEnv = process.env.NODE_ENV;
delete process.env.DATABASE_URL;
process.env.ARENA_ADMIN_USER = 'test-admin';
process.env.ARENA_ADMIN_PASSWORD = 'test-password';
const adminHeaders = {
  Authorization: `Basic ${Buffer.from('test-admin:test-password').toString('base64')}`
};

const { app, db } = require('../server');
let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  db.close();
  fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  delete process.env.ARENA_DB_PATH;
  if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = previousDatabaseUrl;
  if (previousAdminUser === undefined) delete process.env.ARENA_ADMIN_USER;
  else process.env.ARENA_ADMIN_USER = previousAdminUser;
  if (previousAdminPassword === undefined) delete process.env.ARENA_ADMIN_PASSWORD;
  else process.env.ARENA_ADMIN_PASSWORD = previousAdminPassword;
  if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = previousNodeEnv;
});

test('persists registrations, messages, and teams and validates their API inputs', async () => {
  const health = await fetch(`${baseUrl}/health`);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: 'ok' });

  const privateDashboard = await fetch(`${baseUrl}/dashboard.html`);
  assert.equal(privateDashboard.status, 401);
  const dashboard = await fetch(`${baseUrl}/dashboard.html`, { headers: adminHeaders });
  assert.equal(dashboard.status, 200);
  assert.match(dashboard.headers.get('cache-control'), /no-store/);

  const privateRegistrations = await fetch(`${baseUrl}/api/admin/registrations`);
  assert.equal(privateRegistrations.status, 401);

  try {
    process.env.NODE_ENV = 'production';
    delete process.env.ARENA_ADMIN_USER;
    delete process.env.ARENA_ADMIN_PASSWORD;
    const missingAdminConfig = await fetch(`${baseUrl}/dashboard.html`);
    assert.equal(missingAdminConfig.status, 503);
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    process.env.ARENA_ADMIN_USER = 'test-admin';
    process.env.ARENA_ADMIN_PASSWORD = 'test-password';
  }

  const sourceCode = await fetch(`${baseUrl}/server.js`);
  assert.equal(sourceCode.status, 404);
  const packageManifest = await fetch(`${baseUrl}/package.json`);
  assert.equal(packageManifest.status, 404);

  const eventsResponse = await fetch(`${baseUrl}/api/events`);
  assert.equal(eventsResponse.status, 200);
  const events = await eventsResponse.json();
  assert.equal(events.length, 4);
  assert.ok(Array.isArray(events[0].requirements));
  assert.equal(events.find(event => event.slug === 'fortnite').min_players, 1);
  assert.equal(events.find(event => event.slug === 'valorant').min_players, 5);

  const missingFields = await fetch(`${baseUrl}/api/registrations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Equipe' })
  });
  assert.equal(missingFields.status, 400);

  const emptyBody = await fetch(`${baseUrl}/api/registrations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  });
  assert.equal(emptyBody.status, 400);

  const invalidRoster = await fetch(`${baseUrl}/api/registrations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      event: 'valorant', name: 'Pessoa', email: 'pessoa@example.com',
      team: 'Equipe', discord: 'pessoa', players: '1'
    })
  });
  assert.equal(invalidRoster.status, 400);

  const registration = await fetch(`${baseUrl}/api/registrations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      event: 'valorant',
      name: 'Capitão da Equipe',
      email: 'CAPITAO@EXAMPLE.COM',
      team: 'Equipe Teste',
      discord: 'capitao',
      players: '5',
      notes: 'Inscrição de teste'
    })
  });
  assert.equal(registration.status, 201);

  const registrationStats = await (await fetch(`${baseUrl}/api/stats`)).json();
  assert.equal(registrationStats.registrations, 1);
  assert.equal(registrationStats.players, 5);

  const registrations = await (await fetch(`${baseUrl}/api/admin/registrations`, { headers: adminHeaders })).json();
  assert.equal(registrations.length, 1);
  assert.equal(registrations[0].email, 'capitao@example.com');
  assert.equal(registrations[0].event_title, 'Campeonato Valorant Masters');

  const invalidTeam = await fetch(`${baseUrl}/api/teams`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'A', game: 'Minecraft', country: 'Brasil' })
  });
  assert.equal(invalidTeam.status, 400);

  const createdTeamResponse = await fetch(`${baseUrl}/api/teams`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: '  Aurora   Gaming ', game: 'Valorant', country: 'Brasil' })
  });
  assert.equal(createdTeamResponse.status, 201);
  const createdTeam = (await createdTeamResponse.json()).team;
  assert.equal(createdTeam.name, 'Aurora Gaming');
  assert.equal(createdTeam.initials, 'AG');
  assert.equal(createdTeam.rank, 7);

  const duplicateTeam = await fetch(`${baseUrl}/api/teams`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'aurora gaming', game: 'Valorant', country: 'Brasil' })
  });
  assert.equal(duplicateTeam.status, 409);

  const teamList = await (await fetch(`${baseUrl}/api/teams`)).json();
  assert.equal(teamList.length, 7);
  assert.equal(teamList.at(-1).name, 'Aurora Gaming');

  const invalidEvent = await fetch(`${baseUrl}/api/registrations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      event: 'nao-existe', name: 'Pessoa', email: 'pessoa@example.com',
      team: 'Equipe', discord: 'pessoa', players: '5'
    })
  });
  assert.equal(invalidEvent.status, 404);

  db.prepare("UPDATE events SET status = 'Encerrado' WHERE slug = 'lol'").run();
  const closedEvent = await fetch(`${baseUrl}/api/registrations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      event: 'lol', name: 'Pessoa', email: 'pessoa@example.com',
      team: 'Equipe', discord: 'pessoa', players: '5'
    })
  });
  assert.equal(closedEvent.status, 409);

  const message = await fetch(`${baseUrl}/api/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Pessoa',
      email: 'PESSOA@EXAMPLE.COM',
      subject: 'Dúvida',
      message: 'Como participar?'
    })
  });
  assert.equal(message.status, 201);

  const messages = await (await fetch(`${baseUrl}/api/admin/messages`, { headers: adminHeaders })).json();
  assert.equal(messages.length, 1);
  assert.equal(messages[0].email, 'pessoa@example.com');

  const persistedData = execFileSync(process.execPath, ['-e', `
    const db = require('./db');
    console.log(JSON.stringify({
      registrations: db.prepare('SELECT COUNT(*) AS count FROM registrations').get().count,
      messages: db.prepare('SELECT COUNT(*) AS count FROM messages').get().count,
      teams: db.prepare("SELECT COUNT(*) AS count FROM teams WHERE name = 'Aurora Gaming'").get().count
    }));
    db.close();
  `], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, ARENA_DB_PATH: databasePath },
    encoding: 'utf8'
  });
  assert.deepEqual(JSON.parse(persistedData), { registrations: 1, messages: 1, teams: 1 });

  const invalidJson = await fetch(`${baseUrl}/api/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{'
  });
  assert.equal(invalidJson.status, 400);

  const invalidPage = await fetch(`${baseUrl}/api/admin/messages?limit=501`, { headers: adminHeaders });
  assert.equal(invalidPage.status, 400);

  const hiddenDatabase = await fetch(`${baseUrl}/data/arena.db`);
  assert.equal(hiddenDatabase.status, 404);
});
