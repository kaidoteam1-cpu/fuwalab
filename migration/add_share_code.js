/**
 * migration/add_share_code.js
 *
 * Exécuter UNE SEULE FOIS depuis la racine du projet :
 *   node migration/add_share_code.js
 *
 * Ajoute la colonne share_code sur la table decks
 * et génère des codes pour les decks existants.
 */

const Database = require('better-sqlite3');
const path     = require('path');
const crypto   = require('crypto');

const DB_PATH = path.join(process.cwd(), 'data', 'ygo_decks.db');
const db      = new Database(DB_PATH);

// ── 1. Ajout de la colonne (ignoré si elle existe déjà) ──
try {
  db.exec(`ALTER TABLE decks ADD COLUMN share_code TEXT`);
  console.log('✓ Colonne share_code ajoutée');
} catch (e) {
  if (e.message.includes('duplicate column')) {
    console.log('ℹ  Colonne share_code déjà présente, on continue');
  } else {
    throw e;
  }
}

// ── 2. Index unique ──
db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_decks_share_code ON decks(share_code)`);
console.log('✓ Index unique créé');

// ── 3. Génération des codes pour les decks existants sans code ──
function genCode() {
  // 8 caractères alphanumériques — ex: aB3xZ9kQ
  return crypto.randomBytes(6).toString('base64url').slice(0, 8);
}

const decks = db.prepare(`SELECT id FROM decks WHERE share_code IS NULL`).all();
const update = db.prepare(`UPDATE decks SET share_code = ? WHERE id = ?`);

const migrate = db.transaction(() => {
  for (const deck of decks) {
    let code;
    let tries = 0;
    do {
      code = genCode();
      tries++;
      if (tries > 100) throw new Error('Impossible de générer un code unique (collision)');
    } while (db.prepare(`SELECT 1 FROM decks WHERE share_code = ?`).get(code));
    update.run(code, deck.id);
  }
});

migrate();
console.log(`✓ ${decks.length} deck(s) migré(s) avec un share_code`);
console.log('✅ Migration terminée !');

db.close();
