/**
 * lib/db.js — MySQL via mysql2/promise
 * 100% JavaScript pur, aucune compilation native, compatible o2switch
 * Auto-initialisation : pas besoin d'appeler dbInit() manuellement
 */

import mysql from 'mysql2/promise';

let _pool = null;
let _initPromise = null;

export async function dbInit() {
  if (_pool) return _pool;
  if (_initPromise) return _initPromise;

  _initPromise = (async () => {
    _pool = mysql.createPool({
      host:               process.env.MYSQL_HOST     ?? 'localhost',
      user:               process.env.MYSQL_USER,
      password:           process.env.MYSQL_PASSWORD,
      database:           process.env.MYSQL_DATABASE,
      waitForConnections: true,
      connectionLimit:    15,       // o2switch autorise ~25 connexions simultanées
      queueLimit:         50,       // file d'attente si toutes les connexions sont occupées
      timezone:           '+00:00',
      supportBigNumbers:  true,
      bigNumberStrings:   false,
      typeCast:           true,
      // Keep-alive : évite les déconnexions MySQL après inactivité sur o2switch
      enableKeepAlive:    true,
      keepAliveInitialDelay: 10000, // 10s avant le premier ping
    });

    await _migrate();
    return _pool;
  })();

  return _initPromise;
}

async function _getPool() {
  if (_pool) return _pool;
  return dbInit();
}

export function db() {
  if (!_pool) throw new Error('DB non initialisée — appelez await dbInit() au démarrage');
  return _pool;
}

async function _migrate() {
  const conn = await _pool.getConnection();
  try {
    await conn.query(`
      CREATE TABLE IF NOT EXISTS users (
        id            INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
        provider      VARCHAR(32)  NOT NULL,
        provider_id   VARCHAR(255) NOT NULL,
        name          TEXT         NOT NULL,
        avatar        TEXT,
        email         TEXT,
        plan          VARCHAR(32)  NOT NULL DEFAULT 'free',
        custom_name   VARCHAR(64),
        custom_avatar TEXT,
        created_at    INT          NOT NULL DEFAULT (UNIX_TIMESTAMP()),
        UNIQUE KEY uq_provider (provider, provider_id(191))
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS decks (
        id           INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
        user_id      INT          NOT NULL,
        name         VARCHAR(255) NOT NULL DEFAULT 'Deck sans nom',
        format       VARCHAR(64)  NOT NULL DEFAULT '',
        card_count   INT          NOT NULL DEFAULT 0,
        share_code   VARCHAR(16),
        submitted_at INT          NOT NULL DEFAULT (UNIX_TIMESTAMP()),
        UNIQUE KEY uq_user_name (user_id, name),
        CONSTRAINT fk_decks_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS deck_cards (
        deck_id  INT         NOT NULL,
        card_id  INT         NOT NULL,
        section  VARCHAR(16) NOT NULL DEFAULT 'main',
        copies   INT         NOT NULL DEFAULT 1,
        CONSTRAINT fk_dc_deck FOREIGN KEY (deck_id) REFERENCES decks(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS cooc_cache (
        card_a      INT  NOT NULL,
        card_b      INT  NOT NULL,
        lift        REAL NOT NULL DEFAULT 0,
        deck_count  INT  NOT NULL DEFAULT 0,
        updated_at  INT  NOT NULL DEFAULT (UNIX_TIMESTAMP()),
        PRIMARY KEY (card_a, card_b)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // ── Nouvelles colonnes sur decks (migration additive) ──
    // ── Colonne position sur deck_cards (préserve l'ordre du builder) ──
    try {
      await conn.query(`ALTER TABLE deck_cards ADD COLUMN position INT NOT NULL DEFAULT 0`);
      await conn.query(`CREATE INDEX idx_dc_position ON deck_cards(deck_id, section, position)`);
    } catch { /* colonne/index existe déjà */ }

    const alterDecks = [
      `ALTER TABLE decks ADD COLUMN is_public     TINYINT  NOT NULL DEFAULT 0`,
      `ALTER TABLE decks ADD COLUMN tags_snapshot MEDIUMTEXT`,
      `ALTER TABLE decks ADD COLUMN description   VARCHAR(500)`,
      `ALTER TABLE decks ADD COLUMN archetype     VARCHAR(128)`,
      `ALTER TABLE decks ADD COLUMN cover_url     TEXT`,
      `ALTER TABLE decks ADD COLUMN vote_score    INT NOT NULL DEFAULT 0`,
      `ALTER TABLE decks ADD COLUMN week_seed     INT NOT NULL DEFAULT 0`,
    ];
    for (const sql of alterDecks) {
      try { await conn.query(sql); } catch { /* colonne existe déjà */ }
    }

    // ── Table votes ──
    await conn.query(`
      CREATE TABLE IF NOT EXISTS deck_votes (
        id         INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        deck_id    INT NOT NULL,
        user_id    INT NOT NULL,
        created_at INT NOT NULL DEFAULT (UNIX_TIMESTAMP()),
        UNIQUE KEY uq_vote (deck_id, user_id),
        CONSTRAINT fk_vote_deck FOREIGN KEY (deck_id) REFERENCES decks(id) ON DELETE CASCADE,
        CONSTRAINT fk_vote_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    const indexes = [
      `CREATE INDEX idx_deck_cards_deck ON deck_cards(deck_id)`,
      `CREATE INDEX idx_deck_cards_card ON deck_cards(card_id, section)`,
      `CREATE INDEX idx_decks_user      ON decks(user_id)`,
      `CREATE INDEX idx_decks_public    ON decks(is_public, vote_score)`,
      `CREATE INDEX idx_decks_week      ON decks(week_seed, vote_score)`,
      `CREATE INDEX idx_cooc_a          ON cooc_cache(card_a)`,
      `CREATE INDEX idx_users_provider  ON users(provider, provider_id(191))`,
      `CREATE INDEX idx_votes_deck      ON deck_votes(deck_id)`,
      `CREATE INDEX idx_votes_user      ON deck_votes(user_id)`,
    ];
    for (const sql of indexes) {
      try { await conn.query(sql); } catch { /* index existe déjà */ }
    }
  } finally {
    conn.release();
  }
}

/* ─── HELPERS — auto-init incluse ─── */

/** Remplace les undefined par null pour éviter l'erreur MySQL2 */
function _sanitize(params) {
  return params.map(v => v === undefined ? null : v);
}

export async function db_row(sql, params = []) {
  const pool = await _getPool();
  const [rows] = await pool.execute(sql, _sanitize(params));
  return rows[0] ?? null;
}

export async function db_all(sql, params = []) {
  const pool = await _getPool();
  const [rows] = await pool.execute(sql, _sanitize(params));
  return rows;
}

export async function db_run(sql, params = []) {
  const pool = await _getPool();
  const [result] = await pool.execute(sql, _sanitize(params));
  return result;
}

/** Comme db_all mais utilise query() au lieu de execute() —
 *  nécessaire pour les requêtes complexes avec GROUP BY + LEFT JOIN + LIMIT
 *  que MySQL2 prepared statements ne supporte pas bien. */
export async function db_query(sql, params = []) {
  const pool = await _getPool();
  const [rows] = await pool.query(sql, _sanitize(params));
  return rows;
}

