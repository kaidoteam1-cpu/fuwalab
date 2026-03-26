/**
 * app/api/api/route.js — Routes principales
 * Réécrit pour MySQL (async/await partout, plus de db().transaction() SQLite)
 */

import { NextResponse } from 'next/server';
import { db_row, db_all, db_run } from '../../../lib/db.js';
import { Cooccurrence } from '../../../lib/cooccurrence.js';
import { getSession } from '../../../lib/session.js';
import crypto from 'crypto';

export async function GET(request) {
  return _handle(request);
}

export async function POST(request) {
  return _handle(request);
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}

async function _handle(request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action') || '';

  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
  };

  try {
    switch (action) {
      case 'submit_deck': return await _submitDeck(request, headers);
      case 'lift':        return await _getLift(searchParams, headers);
      case 'stats':       return await _getStats(headers);
      case 'me':          return await _getMe(request, headers);
      case 'top_cards':   return await _getTopCards(headers);
      default:
        return NextResponse.json({ ok: false, error: `Action inconnue : ${action}` }, { status: 400, headers });
    }
  } catch (e) {
    console.error('[API]', e);
    return NextResponse.json({ ok: false, error: 'Erreur serveur' }, { status: 500, headers });
  }
}

/* ══════════════════════════════════════════════
   SOUMETTRE UN DECK
══════════════════════════════════════════════ */
async function _submitDeck(request, headers) {
  let body;
  try { body = await request.json(); }
  catch { return NextResponse.json({ ok: false, error: 'Corps JSON invalide' }, { status: 400, headers }); }

  const session = await getSession();
  const userId  = await _userId(request, session);

  // Rate limiting
  const recentSubmits = await db_row(
    `SELECT COUNT(*) AS c FROM decks WHERE user_id = ? AND submitted_at > (UNIX_TIMESTAMP() - 3600)`,
    [userId]
  );
  if (Number(recentSubmits?.c ?? 0) >= 100) {
    return NextResponse.json({ ok: false, error: 'Trop de soumissions' }, { status: 429, headers });
  }

  // Cap 20 decks par user
  const deckCount = await db_row(`SELECT COUNT(*) AS c FROM decks WHERE user_id = ?`, [userId]);
  const name      = (body.name ?? 'Deck sans nom').trim();
  const existingDeck = await db_row(`SELECT id, share_code FROM decks WHERE user_id = ? AND name = ?`, [userId, name]);

  if (Number(deckCount?.c ?? 0) >= 20 && !existingDeck) {
    const oldest = await db_row(`SELECT id FROM decks WHERE user_id = ? ORDER BY submitted_at ASC LIMIT 1`, [userId]);
    if (oldest) {
      await db_run(`DELETE FROM deck_cards WHERE deck_id = ?`, [oldest.id]);
      await db_run(`DELETE FROM decks WHERE id = ?`, [oldest.id]);
    }
  }

  const format = (body.format ?? '').trim();
  const main   = body.main  ?? [];
  const extra  = body.extra ?? [];
  const side   = body.side  ?? [];

  if (main.length < 40 || main.length > 60) {
    return NextResponse.json({ ok: false, error: `Main deck invalide (${main.length} cartes, attendu 40-60)` }, { status: 422, headers });
  }
  if (extra.length > 15 || side.length > 15) {
    return NextResponse.json({ ok: false, error: 'Extra/Side deck invalide (max 15)' }, { status: 422, headers });
  }

  const allIds = [...main, ...extra, ...side];
  for (const id of allIds) {
    if (!Number.isInteger(id) && !/^\d+$/.test(String(id))) {
      return NextResponse.json({ ok: false, error: `ID de carte invalide : ${id}` }, { status: 422, headers });
    }
  }

  // Générer un share_code unique
  async function uniqueCode() {
    let code, tries = 0;
    do {
      code = crypto.randomBytes(6).toString('base64url').slice(0, 8);
      tries++;
      if (tries > 50) throw new Error('Impossible de générer un code unique');
      const exists = await db_row(`SELECT 1 FROM decks WHERE share_code = ?`, [code]);
      if (!exists) break;
    } while (true);
    return code;
  }

  const shareCode = existingDeck?.share_code ?? await uniqueCode();
  const cardCount = main.length + extra.length + side.length;

  // Upsert du deck
  await db_run(`
    INSERT INTO decks (user_id, name, format, card_count, share_code, submitted_at)
    VALUES (?, ?, ?, ?, ?, UNIX_TIMESTAMP())
    ON DUPLICATE KEY UPDATE
      format       = VALUES(format),
      card_count   = VALUES(card_count),
      submitted_at = UNIX_TIMESTAMP()
  `, [userId, name, format, cardCount, shareCode]);

  const deck   = await db_row(`SELECT id, share_code FROM decks WHERE user_id = ? AND name = ?`, [userId, name]);
  const deckId = deck.id;

  // Remplacer les cartes
  await db_run(`DELETE FROM deck_cards WHERE deck_id = ?`, [deckId]);
  await _insertCards(deckId, main,  'main');
  await _insertCards(deckId, extra, 'extra');
  await _insertCards(deckId, side,  'side');

  // Invalider cache lift
  await _invalidateLiftCache([...new Set(main)]);

  const appUrl   = process.env.NEXT_PUBLIC_URL ?? 'http://localhost:3000';
  const shareUrl = `${appUrl}/builder/${deck.share_code}`;

  return NextResponse.json({
    ok:         true,
    deck_id:    deckId,
    share_code: deck.share_code,
    share_url:  shareUrl,
    message:    'Deck sauvegardé !',
  }, { headers });
}

async function _insertCards(deckId, cardIds, section) {
  if (!cardIds.length) return;

  const counts = {};
  for (const id of cardIds) counts[id] = (counts[id] ?? 0) + 1;

  const values = [];
  const params = [];
  for (const [cardId, copies] of Object.entries(counts)) {
    values.push('(?, ?, ?, ?)');
    params.push(deckId, Number(cardId), section, Math.min(copies, 3));
  }

  await db_run(
    `INSERT INTO deck_cards (deck_id, card_id, section, copies) VALUES ${values.join(', ')}`,
    params
  );
}

/* ══════════════════════════════════════════════
   LIFT SCORE
══════════════════════════════════════════════ */
async function _getLift(searchParams, headers) {
  const cardId  = parseInt(searchParams.get('card_id') ?? '0', 10);
  const section = searchParams.get('section') ?? 'main';
  const limit   = Math.min(parseInt(searchParams.get('limit') ?? '24', 10), 50);

  if (!cardId) {
    return NextResponse.json({ ok: false, error: 'card_id manquant' }, { status: 400, headers });
  }

  const results    = await Cooccurrence.getLift(cardId, section, limit);
  const totalDecks = await Cooccurrence.totalDecks();

  return NextResponse.json({ ok: true, card_id: cardId, results, total_decks: totalDecks }, { headers });
}

/* ══════════════════════════════════════════════
   STATS
══════════════════════════════════════════════ */
async function _getStats(headers) {
  const [totalDecks, totalUsers, totalCards] = await Promise.all([
    Cooccurrence.totalDecks(),
    db_row(`SELECT COUNT(*) AS c FROM users`),
    db_row(`SELECT COUNT(DISTINCT card_id) AS c FROM deck_cards WHERE section = 'main'`),
  ]);

  return NextResponse.json({
    ok:          true,
    total_decks: totalDecks,
    total_users: Number(totalUsers?.c ?? 0),
    total_cards: Number(totalCards?.c ?? 0),
  }, { headers });
}

/* ══════════════════════════════════════════════
   PROFIL UTILISATEUR
══════════════════════════════════════════════ */
async function _getMe(request, headers) {
  const session = await getSession();
  if (!session.user_id) return NextResponse.json({ logged: false }, { headers });
  const user = await db_row(`SELECT id, name, avatar, plan FROM users WHERE id = ?`, [session.user_id]);
  return NextResponse.json(user ? { ...user, logged: true } : { logged: false }, { headers });
}

/* ══════════════════════════════════════════════
   TOP CARTES (debug)
══════════════════════════════════════════════ */
async function _getTopCards(headers) {
  const rows = await db_all(`
    SELECT card_id, COUNT(DISTINCT deck_id) AS nb_decks
    FROM deck_cards WHERE section = 'main'
    GROUP BY card_id ORDER BY nb_decks DESC LIMIT 20
  `);
  return NextResponse.json({ ok: true, top_cards: rows }, { headers });
}

/* ══════════════════════════════════════════════
   HELPERS
══════════════════════════════════════════════ */
async function _userId(request, session) {
  if (session.user_id) return Number(session.user_id);

  const cookieHeader = request.headers.get('cookie') ?? '';
  let fp = cookieHeader.match(/ygo_fp=([^;]+)/)?.[1];
  if (!fp) fp = crypto.randomUUID().replace(/-/g, '');

  await db_run(`
    INSERT IGNORE INTO users (provider, provider_id, name, plan)
    VALUES ('anonymous', ?, 'Joueur Anonyme', 'free')
  `, [fp]);

  const user = await db_row(`SELECT id FROM users WHERE provider = 'anonymous' AND provider_id = ?`, [fp]);
  return Number(user.id);
}

async function _invalidateLiftCache(cardIds) {
  if (!cardIds.length) return;
  const ph = cardIds.map(() => '?').join(',');
  await db_run(
    `DELETE FROM cooc_cache WHERE card_a IN (${ph}) OR card_b IN (${ph})`,
    [...cardIds, ...cardIds]
  );
}
