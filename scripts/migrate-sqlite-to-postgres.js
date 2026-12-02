const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

const tables = ['events', 'teams', 'matches', 'registrations', 'messages'];
const sqlitePath = process.env.ARENA_SQLITE_PATH
  ? path.resolve(process.env.ARENA_SQLITE_PATH)
  : path.join(__dirname, '..', 'data', 'arena.db');

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error('Defina DATABASE_URL com a conexão segura do banco PostgreSQL de destino.');
  }
  if (!fs.existsSync(sqlitePath)) {
    throw new Error(`O banco SQLite de origem não foi encontrado em ${sqlitePath}.`);
  }

  process.env.ARENA_SKIP_SEED = 'true';
  const target = require('../db');
  const source = new Database(sqlitePath, { readonly: true, fileMustExist: true });

  try {
    await target.ready;
    const sourceEventColumns = new Set(source.pragma('table_info(events)').map(column => column.name));
    const sourceRows = Object.fromEntries(tables.map(table => {
      const availableColumns = new Set(source.pragma(`table_info(${table})`).map(column => column.name));
      const columns = {
        events: ['id', 'slug', 'game', 'title', 'date', 'time', 'prize', 'format', 'status', 'min_players', 'max_players', 'description', 'requirements', 'rules', 'schedule'],
        teams: ['id', 'name', 'game', 'country', 'rank', 'initials'],
        matches: ['id', 'event_id', 'date', 'time', 'team_a', 'team_b', 'stage'],
        registrations: ['id', 'event_id', 'name', 'email', 'team', 'discord', 'players', 'notes', 'created_at'],
        messages: ['id', 'name', 'email', 'subject', 'message', 'created_at']
      }[table].filter(column => availableColumns.has(column));
      if (!columns.includes('id')) throw new Error(`A tabela ${table} não possui a coluna id esperada.`);
      const quotedColumns = columns.map(column => `"${column}"`).join(', ');
      const rows = source.prepare(`SELECT ${quotedColumns} FROM "${table}" ORDER BY id`).all();
      return [table, { columns, rows }];
    }));

    await target.transaction(async client => {
      for (const table of tables) {
        const result = await client.query(`SELECT COUNT(*) AS total FROM "${table}"`);
        if (Number(result.rows[0].total) !== 0) {
          throw new Error(`O banco PostgreSQL de destino não está vazio (tabela ${table}). A migração foi cancelada sem alterar os dados.`);
        }
      }

      for (const table of tables) {
        const { columns, rows } = sourceRows[table];
        const valuesPlaceholder = columns.map((_, index) => `$${index + 1}`).join(', ');
        for (const row of rows) {
          await client.query(
            `INSERT INTO "${table}" (${columns.map(column => `"${column}"`).join(', ')}) VALUES (${valuesPlaceholder})`,
            columns.map(column => row[column])
          );
        }
        await client.query(`
          SELECT setval(
            pg_get_serial_sequence($1, 'id'),
            COALESCE(MAX(id), 1),
            MAX(id) IS NOT NULL
          )
          FROM "${table}"
        `, [table]);
      }

      if (!sourceEventColumns.has('min_players') || !sourceEventColumns.has('max_players')) {
        await client.query(`
          UPDATE events SET min_players = 5, max_players = 7
          WHERE slug IN ('valorant', 'cs2', 'lol')
        `);
        await client.query(`
          UPDATE events SET min_players = 1, max_players = 1
          WHERE slug = 'fortnite'
        `);
      }

      await target.seed(client);
    });

    console.log(`Migração concluída: ${tables.map(table => `${table}=${sourceRows[table].rows.length}`).join(', ')}.`);
  } finally {
    source.close();
    await target.close();
  }
}

main().catch(error => {
  console.error('Não foi possível migrar o banco SQLite:', error.message);
  process.exitCode = 1;
});
