/**
 * migration/add_profile_fields.js
 *
 * Exécuter UNE SEULE FOIS :
 *   node migration/add_profile_fields.js
 */

const Database = require('better-sqlite3');
const path     = require('path');

const DB_PATH = path.join(process.cwd(), 'data', 'ygo_decks.db');
const db      = new Database(DB_PATH);

const cols = [
  { name: 'custom_name',   sql: 'ALTER TABLE users ADD COLUMN custom_name TEXT' },
  { name: 'custom_avatar', sql: 'ALTER TABLE users ADD COLUMN custom_avatar TEXT' },
];

for (const col of cols) {
  try {
    db.exec(col.sql);
    console.log(`✓ Colonne ${col.name} ajoutée`);
  } catch (e) {
    if (e.message.includes('duplicate column')) {
      console.log(`ℹ  Colonne ${col.name} déjà présente`);
    } else {
      throw e;
    }
  }
}

console.log('✅ Migration terminée !');
db.close();
