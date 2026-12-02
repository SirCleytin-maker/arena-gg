const express = require('express');
const crypto = require('node:crypto');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '20kb' }));
app.use(express.urlencoded({ extended: true, limit: '20kb' }));
app.use('/data', (req, res) => res.sendStatus(404));
app.use(['/node_modules', '/test', '/scripts'], (req, res) => res.sendStatus(404));
app.use(['/server.js', '/db.js', '/postgres-db.js', '/seed-data.js', '/package.json', '/package-lock.json', '/README.txt', '/render.yaml'], (req, res) => res.sendStatus(404));
app.use(async (req, res, next) => {
  try {
    await db.ready;
    next();
  } catch (error) {
    next(error);
  }
});

function sameCredential(received, expected) {
  const receivedHash = crypto.createHash('sha256').update(received).digest();
  const expectedHash = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(receivedHash, expectedHash);
}

function requireAdmin(req, res, next) {
  const username = process.env.ARENA_ADMIN_USER;
  const password = process.env.ARENA_ADMIN_PASSWORD;
  if (!username || !password) {
    if (process.env.NODE_ENV !== 'production') return next();
    return res.status(503).json({ error: 'A autenticação administrativa não foi configurada.' });
  }

  const authorization = req.get('authorization') || '';
  const match = authorization.match(/^Basic\s+([A-Za-z0-9+/]+={0,2})$/i);
  if (match) {
    const decoded = Buffer.from(match[1], 'base64').toString('utf8');
    const separator = decoded.indexOf(':');
    if (separator > 0) {
      const receivedUsername = decoded.slice(0, separator);
      const receivedPassword = decoded.slice(separator + 1);
      if (sameCredential(receivedUsername, username) && sameCredential(receivedPassword, password)) {
        if (req.originalUrl.split('?')[0] === '/dashboard.html') res.set('Cache-Control', 'no-store');
        return next();
      }
    }
  }

  res.set('WWW-Authenticate', 'Basic realm="ARENA GG Admin", charset="UTF-8"');
  res.set('Cache-Control', 'no-store');
  return res.status(401).json({ error: 'Acesso administrativo não autorizado.' });
}

app.use(['/dashboard.html', '/api/admin'], requireAdmin);
app.use(express.static(__dirname));

const clean = value => typeof value === 'string' ? value.trim() : '';
const validEmail = email => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const within = (value, maxLength) => value.length > 0 && value.length <= maxLength;
const teamGames = new Set(['Valorant', 'CS2', 'League of Legends', 'Fortnite']);
const parseList = event => ({
  ...event,
  requirements: JSON.parse(event.requirements),
  rules: JSON.parse(event.rules),
  schedule: JSON.parse(event.schedule)
});

function pagination(query) {
  const rawLimit = query.limit ?? '100';
  const rawOffset = query.offset ?? '0';
  if (!/^\d+$/.test(rawLimit) || !/^\d+$/.test(rawOffset)) return null;

  const limit = Number(rawLimit);
  const offset = Number(rawOffset);
  if (limit < 1 || limit > 500 || !Number.isSafeInteger(offset)) return null;
  return { limit, offset };
}

app.get('/api/stats', async (req, res) => {
  const stats = await db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM events) AS events,
      (SELECT COUNT(*) FROM teams) AS teams,
      (SELECT COALESCE(SUM(players), 0) FROM registrations) AS players,
      (SELECT COUNT(*) FROM registrations) AS registrations,
      (SELECT COUNT(*) FROM messages) AS messages
  `).get();
  res.json({ ...stats, prize: 'R$ 35K' });
});

app.get('/health', async (req, res) => {
  if (typeof db.query === 'function') await db.query('SELECT 1');
  else db.prepare('SELECT 1').get();
  res.json({ status: 'ok' });
});

app.get('/api/events', async (req, res) => {
  const events = await db.prepare('SELECT * FROM events ORDER BY id').all();
  res.json(events.map(parseList));
});

app.get('/api/events/:slug', async (req, res) => {
  const event = await db.prepare('SELECT * FROM events WHERE slug = ?').get(req.params.slug);
  if (!event) return res.status(404).json({ error: 'Campeonato não encontrado.' });
  res.json(parseList(event));
});

app.get('/api/teams', async (req, res) => {
  res.json(await db.prepare('SELECT * FROM teams ORDER BY rank').all());
});

app.post('/api/teams', async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const name = clean(body.name).replace(/\s+/g, ' ');
  const game = clean(body.game);
  const country = clean(body.country).replace(/\s+/g, ' ') || 'Brasil';

  if (!within(name, 40) || name.length < 2) {
    return res.status(400).json({ error: 'O nome do time deve ter entre 2 e 40 caracteres.' });
  }
  if (!teamGames.has(game)) {
    return res.status(400).json({ error: 'Selecione um jogo disponível na Arena.' });
  }
  if (country.length < 2 || country.length > 60) {
    return res.status(400).json({ error: 'O país deve ter entre 2 e 60 caracteres.' });
  }

  const duplicate = await db.prepare(`
    SELECT id FROM teams WHERE lower(name) = lower(?) AND lower(game) = lower(?)
  `).get(name, game);
  if (duplicate) return res.status(409).json({ error: 'Já existe um time com esse nome neste jogo.' });

  const initials = name.split(/\s+/).length > 1
    ? name.split(/\s+/).slice(0, 2).map(part => [...part][0]).join('').toLocaleUpperCase('pt-BR')
    : [...name].slice(0, 2).join('').toLocaleUpperCase('pt-BR');
  const result = await db.prepare(`
    INSERT INTO teams (name, game, country, rank, initials)
    VALUES (?, ?, ?, (SELECT COALESCE(MAX(rank), 0) + 1 FROM teams), ?)
  `).run(name, game, country, initials);

  const team = await db.prepare('SELECT * FROM teams WHERE id = ?').get(Number(result.lastInsertRowid));
  res.status(201).json({ message: 'Time criado e salvo com sucesso!', team });
});

app.get('/api/matches', async (req, res) => {
  const matches = await db.prepare(`
    SELECT matches.*, events.slug, events.game
    FROM matches
    LEFT JOIN events ON events.id = matches.event_id
    ORDER BY matches.id
  `).all();
  res.json(matches);
});

app.post('/api/registrations', async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const name = clean(body.name);
  const email = clean(body.email).toLowerCase();
  const team = clean(body.team);
  const discord = clean(body.discord);
  const notes = clean(body.notes);
  const eventSlug = clean(body.event);
  const playersValue = clean(String(body.players ?? ''));
  const players = Number(playersValue);

  if (
    !within(name, 100) ||
    !validEmail(email) ||
    !within(team, 100) ||
    !within(discord, 80) ||
    notes.length > 1000 ||
    !/^[1-7]$/.test(playersValue) ||
    !Number.isInteger(players)
  ) {
    return res.status(400).json({ error: 'Confira os campos: nome, e-mail, equipe, Discord e quantidade de jogadores.' });
  }

  const event = await db.prepare(`
    SELECT id, title, status, min_players, max_players
    FROM events WHERE slug = ?
  `).get(eventSlug);
  if (!event) return res.status(404).json({ error: 'Campeonato não encontrado.' });
  if (event.status !== 'Aberto') return res.status(409).json({ error: 'As inscrições para este campeonato estão encerradas.' });
  if (players < event.min_players || players > event.max_players) {
    const roster = event.min_players === event.max_players
      ? `${event.min_players} jogador${event.min_players === 1 ? '' : 'es'}`
      : `${event.min_players} a ${event.max_players} jogadores`;
    return res.status(400).json({
      error: `Este campeonato aceita ${roster}.`
    });
  }

  const result = await db.prepare(`
    INSERT INTO registrations (event_id, name, email, team, discord, players, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(event.id, name, email, team, discord, players, notes);

  res.status(201).json({ message: 'Inscrição registrada com sucesso!', id: Number(result.lastInsertRowid) });
});

app.post('/api/contact', async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const name = clean(body.name);
  const email = clean(body.email).toLowerCase();
  const subject = clean(body.subject);
  const message = clean(body.message);

  if (!within(name, 100) || !validEmail(email) || !within(subject, 120) || !within(message, 3000)) {
    return res.status(400).json({ error: 'Confira seu nome, e-mail, assunto e mensagem (máximo de 3.000 caracteres).' });
  }

  const result = await db.prepare(`
    INSERT INTO messages (name, email, subject, message)
    VALUES (?, ?, ?, ?)
  `).run(name, email, subject, message);

  res.status(201).json({ message: 'Mensagem enviada com sucesso!', id: Number(result.lastInsertRowid) });
});

app.get('/api/admin/registrations', async (req, res) => {
  const page = pagination(req.query);
  if (!page) return res.status(400).json({ error: 'Use limit entre 1 e 500 e offset igual ou maior que zero.' });

  const registrations = await db.prepare(`
    SELECT registrations.*, events.title AS event_title
    FROM registrations
    JOIN events ON events.id = registrations.event_id
    ORDER BY registrations.id DESC
    LIMIT ? OFFSET ?
  `).all(page.limit, page.offset);
  res.set('Cache-Control', 'no-store');
  res.json(registrations);
});

app.get('/api/admin/messages', async (req, res) => {
  const page = pagination(req.query);
  if (!page) return res.status(400).json({ error: 'Use limit entre 1 e 500 e offset igual ou maior que zero.' });

  const messages = await db.prepare('SELECT * FROM messages ORDER BY id DESC LIMIT ? OFFSET ?')
    .all(page.limit, page.offset);
  res.set('Cache-Control', 'no-store');
  res.json(messages);
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'O corpo da requisição não contém um JSON válido.' });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: 'O conteúdo enviado excede o limite permitido.' });
  }

  console.error('Erro ao processar requisição:', error);
  res.status(500).json({ error: 'Não foi possível concluir a operação. Tente novamente.' });
});

if (require.main === module) {
  db.ready.then(() => {
    app.listen(PORT, '0.0.0.0', () => console.log(`ARENA GG rodando em http://0.0.0.0:${PORT}`));
  }).catch(error => {
    console.error('Não foi possível inicializar o banco de dados:', error.message);
    db.close().catch(closeError => {
      console.error('Não foi possível fechar a conexão do banco:', closeError.message);
    }).finally(() => {
      process.exitCode = 1;
    });
  });
}

module.exports = { app, db };
