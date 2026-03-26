/**
 * lib/cooccurrence.js — Calcul du Lift Score
 * Réécrit pour MySQL (async/await, paramètres ? au lieu de @param)
 */

import { db_row, db_all, db_run } from './db.js';

const MIN_DECKS    = 5;
const MIN_LIFT     = 1.5;
const STAPLE_MAX_P = 0.6;

export class Cooccurrence {

  /**
   * Retourne les meilleures synergies pour une carte.
   */
  static async getLift(cardId, section = 'main', limit = 24) {
    // Cache hit
    const cached = await this._fromCache(cardId, limit);
    if (cached !== null) return cached;

    const totalDecks = await this.totalDecks(section);
    if (totalDecks < MIN_DECKS) return [];

    const totalA = await this._deckCount(cardId, section);
    if (totalA < MIN_DECKS) return [];

    const results = await this._computeForCard(cardId, section, totalDecks, totalA, limit);
    await this._toCache(cardId, results);
    return results;
  }

  static async _computeForCard(cardId, section, totalDecks, totalA, limit) {
    const rows = await db_all(`
      SELECT
        dc_b.card_id                      AS card_b,
        COUNT(DISTINCT dc_b.deck_id)      AS with_count,
        (
          SELECT COUNT(DISTINCT deck_id)
          FROM   deck_cards
          WHERE  card_id = dc_b.card_id AND section = ?
        ) AS total_b
      FROM deck_cards dc_a
      JOIN deck_cards dc_b
        ON  dc_a.deck_id = dc_b.deck_id
        AND dc_b.card_id != ?
        AND dc_b.section  = ?
      WHERE dc_a.card_id = ?
        AND dc_a.section  = ?
      GROUP BY dc_b.card_id
      HAVING with_count >= ?
      ORDER BY with_count DESC
      LIMIT 200
    `, [section, cardId, section, cardId, section, MIN_DECKS]);

    const results = [];

    for (const row of rows) {
      const totalB = Number(row.total_b);
      const withAB = Number(row.with_count);
      if (totalB === 0) continue;

      const pBA = withAB / totalA;
      const pB  = totalB / totalDecks;

      if (pB > STAPLE_MAX_P) continue;

      const lift = pB > 0 ? pBA / pB : 0;
      if (lift < MIN_LIFT) continue;

      results.push({
        card_id:    Number(row.card_b),
        lift:       Math.round(lift * 100) / 100,
        with_count: withAB,
        total_a:    totalA,
        total_b:    totalB,
        pct_with:   Math.round(pBA * 1000) / 10,
      });
    }

    results.sort((a, b) => b.lift - a.lift);
    return results.slice(0, limit);
  }

  static async totalDecks(section = 'main') {
    const row = await db_row(
      `SELECT COUNT(DISTINCT deck_id) AS c FROM deck_cards WHERE section = ?`,
      [section]
    );
    return Number(row?.c ?? 0);
  }

  static async _deckCount(cardId, section) {
    const row = await db_row(
      `SELECT COUNT(DISTINCT deck_id) AS c FROM deck_cards WHERE card_id = ? AND section = ?`,
      [cardId, section]
    );
    return Number(row?.c ?? 0);
  }

  static async _fromCache(cardId, limit) {
    // Cache désactivé — toujours recalculer
    return null;
  }

  static async _toCache(cardA, results) {
    if (!results.length) return;

    // Insertion en batch via une seule requête multi-values
    const values  = [];
    const params  = [];

    for (const r of results) {
      values.push('(?, ?, ?, ?, UNIX_TIMESTAMP())');
      params.push(cardA, r.card_id, r.lift, r.with_count);
    }

    await db_run(`
      INSERT INTO cooc_cache (card_a, card_b, lift, deck_count, updated_at)
      VALUES ${values.join(', ')}
      ON DUPLICATE KEY UPDATE
        lift       = VALUES(lift),
        deck_count = VALUES(deck_count),
        updated_at = VALUES(updated_at)
    `, params);
  }
}
