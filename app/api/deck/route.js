/**
 * app/api/deck/route.js
 * Actions : my_decks, save_deck, load, delete, community, vote, unvote, top_builds
 */

import { NextResponse } from 'next/server';
import { db_row, db_all, db_run, db_query } from '../../../lib/db.js';
import { getSession } from '../../../lib/session.js';
import crypto from 'crypto';

const H = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' };

function _appUrl() {
  return process.env.NEXT_PUBLIC_URL ?? process.env.APP_URL ?? 'https://fuwalab.fr';
}

function _weekSeed() {
  const now   = new Date();
  const start = new Date(now.getFullYear(), 0, 1);
  const week  = Math.ceil(((now - start) / 86400000 + start.getDay() + 1) / 7);
  return Math.floor(week / 2); // quinzaines
}

/* ── ROUTER ── */
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action') ?? '';
  try {
    switch (action) {
      case 'my_decks':   return await _myDecks(request);
      case 'by_card': return await _byCard(searchParams);
      case 'load':       return await _loadByCode(searchParams.get('code') ?? '');
      case 'community':  return await _community(request, searchParams);
      case 'top_builds': return await _topBuilds(request, searchParams);
      default:
        return NextResponse.json({ ok: false, error: 'Action inconnue' }, { status: 400, headers: H });
    }
  } catch (e) {
    console.error('[api/deck GET]', e);
    return NextResponse.json({ ok: false, error: 'Erreur serveur' }, { status: 500, headers: H });
  }
}

export async function POST(request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action') ?? '';
  try {
    switch (action) {
      case 'save_deck': return await _saveDeck(request);
      case 'delete':    return await _deleteDeck(request);
      case 'vote':          return await _vote(request, true);
      case 'unvote':        return await _vote(request, false);
      case 'toggle_public': return await _togglePublic(request);
      default:
        return NextResponse.json({ ok: false, error: 'Action inconnue' }, { status: 400, headers: H });
    }
  } catch (e) {
    console.error('[api/deck POST]', e);
    return NextResponse.json({ ok: false, error: 'Erreur serveur' }, { status: 500, headers: H });
  }
}

/* MES DECKS */
async function _myDecks(request) {
  const session = await getSession();
  if (!session.user_id)
    return NextResponse.json({ ok: false, error: 'Non connecté' }, { status: 401, headers: H });

  const userId = Number(session.user_id);
  const decks  = await db_all(`
    SELECT d.id, d.name, d.format, d.card_count, d.share_code,
           d.submitted_at, d.is_public, d.description, d.archetype,
           d.cover_url, d.vote_score,
           (SELECT COUNT(*) FROM deck_votes dv WHERE dv.deck_id = d.id) AS votes,
           (SELECT dc.card_id FROM deck_cards dc WHERE dc.deck_id = d.id AND dc.section = 'main' LIMIT 1) AS cover_card_id
    FROM decks d
    WHERE d.user_id = ?
    ORDER BY d.submitted_at DESC
    LIMIT 100
  `, [userId]);

  return NextResponse.json({ ok: true, decks }, { headers: H });
}

/* SAUVEGARDER UN DECK */
async function _saveDeck(request) {
  const session = await getSession();
  if (!session.user_id)
    return NextResponse.json({ ok: false, error: 'Non connecté' }, { status: 401, headers: H });

  let body;
  try { body = await request.json(); }
  catch { return NextResponse.json({ ok: false, error: 'JSON invalide' }, { status: 400, headers: H }); }

  const userId    = Number(session.user_id);
  const name      = (body.name        ?? 'Deck sans nom').trim().slice(0, 255);
  const format    = (body.format      ?? '').trim().slice(0, 64);
  const desc      = (body.description ?? '').trim().slice(0, 500);
  const archetype = (body.archetype   ?? '').trim().slice(0, 128);
  const coverUrl  = (body.cover_url   ?? '').trim().slice(0, 512);
  const isPublic  = body.is_public ? 1 : 0;
  const main      = (body.main  ?? []).map(Number).filter(Boolean);
  const extra     = (body.extra ?? []).map(Number).filter(Boolean);
  const side      = (body.side  ?? []).map(Number).filter(Boolean);
  const tagsSnap      = body.tags_snapshot ?? null;
  const inShareCode   = (body.share_code ?? '').trim().slice(0, 16); // share_code envoyé par le builder

  if (!main.length)
    return NextResponse.json({ ok: false, error: 'Deck vide' }, { status: 422, headers: H });

  // Rate limit
  const recent = await db_row(
    `SELECT COUNT(*) AS c FROM decks WHERE user_id = ? AND submitted_at > (UNIX_TIMESTAMP() - 3600)`,
    [userId]
  );
  if (Number(recent?.c ?? 0) >= 60)
    return NextResponse.json({ ok: false, error: 'Trop de sauvegardes' }, { status: 429, headers: H });

  // ── Résolution du deck à mettre à jour ──
  // Priorité 1 : share_code envoyé par le client (l'utilisateur est déjà sur /builder/xxxx)
  //              → on vérifie que ce deck lui appartient
  // Priorité 2 : même user_id + même nom (logique historique)
  // Priorité 3 : nouveau deck → nouveau share_code
  let existingDeck = null;
  if (inShareCode) {
    existingDeck = await db_row(
      `SELECT id, share_code FROM decks WHERE share_code = ? AND user_id = ?`,
      [inShareCode, userId]
    );
  }
  if (!existingDeck) {
    existingDeck = await db_row(
      `SELECT id, share_code FROM decks WHERE user_id = ? AND name = ?`,
      [userId, name]
    );
  }

  let shareCode = existingDeck?.share_code;
  if (!shareCode) {
    let tries = 0;
    do {
      shareCode = crypto.randomBytes(6).toString('base64url').slice(0, 8);
      tries++;
      if (tries > 50) throw new Error('Code unique impossible');
      const taken = await db_row(`SELECT 1 FROM decks WHERE share_code = ?`, [shareCode]);
      if (!taken) break;
    } while (true);
  }

  const cardCount = main.length + extra.length + side.length;
  const weekSeed  = _weekSeed();
  const tagsJson  = tagsSnap ? JSON.stringify(tagsSnap) : null;

  if (existingDeck) {
    // ── UPDATE du deck existant (conserve le share_code et les votes) ──
    // is_public : le client envoie explicitement la valeur depuis le bouton 🔒/🌐
    // body.is_public est un booléen explicite — on l'utilise directement
    await db_run(`
      UPDATE decks SET
        name          = ?,
        format        = ?,
        card_count    = ?,
        submitted_at  = UNIX_TIMESTAMP(),
        is_public     = ?,
        description   = ?,
        archetype     = ?,
        cover_url     = ?,
        week_seed     = ?,
        tags_snapshot = ?
      WHERE id = ?
    `, [name, format, cardCount, isPublic, desc, archetype, coverUrl, weekSeed, tagsJson, existingDeck.id]);
  } else {
    // ── INSERT nouveau deck ──
    await db_run(`
      INSERT INTO decks
        (user_id, name, format, card_count, share_code, submitted_at,
         is_public, description, archetype, cover_url, week_seed, tags_snapshot)
      VALUES (?, ?, ?, ?, ?, UNIX_TIMESTAMP(), ?, ?, ?, ?, ?, ?)
    `, [userId, name, format, cardCount, shareCode, isPublic, desc, archetype, coverUrl, weekSeed, tagsJson]);
  }

  const deck   = await db_row(`SELECT id, share_code FROM decks WHERE share_code = ?`, [shareCode]);
  const deckId = deck.id;

  await db_run(`DELETE FROM deck_cards WHERE deck_id = ?`, [deckId]);
  await _insertCards(deckId, main,  'main');
  await _insertCards(deckId, extra, 'extra');
  await _insertCards(deckId, side,  'side');

  return NextResponse.json({
    ok:         true,
    deck_id:    deckId,
    share_code: deck.share_code,
    share_url:  `${_appUrl()}/builder/${deck.share_code}`,
  }, { headers: H });
}

/* CHARGER PAR CODE */
async function _loadByCode(code) {
  if (!code || code.length < 4)
    return NextResponse.json({ ok: false, error: 'Code invalide' }, { status: 400, headers: H });

  const deck = await db_row(`
    SELECT d.id, d.name, d.format, d.share_code, d.submitted_at,
           d.is_public, d.description, d.archetype, d.cover_url, d.tags_snapshot,
           u.id AS author_id, u.name AS author_name, u.avatar AS author_avatar,
           u.custom_name AS author_custom_name, u.custom_avatar AS author_custom_avatar,
           u.provider AS author_provider,
           (SELECT COUNT(*) FROM deck_votes dv WHERE dv.deck_id = d.id) AS votes
    FROM decks d
    JOIN users u ON d.user_id = u.id
    WHERE d.share_code = ?
  `, [code]);

  if (!deck)
    return NextResponse.json({ ok: false, error: 'Deck introuvable' }, { status: 404, headers: H });

  const cards = await db_all(
    `SELECT card_id, section, copies FROM deck_cards WHERE deck_id = ? ORDER BY section, position, card_id`,
    [deck.id]
  );

  const main = [], extra = [], side = [];
  for (const c of cards) {
    const arr = c.section === 'main' ? main : c.section === 'extra' ? extra : side;
    arr.push(c.card_id); // copies=1 par ligne, l'ordre est garanti par position
  }

  const isAnon = deck.author_provider === 'anonymous';
  return NextResponse.json({
    ok: true,
    deck: {
      id:            deck.id,
      name:          deck.name,
      format:        deck.format,
      share_code:    deck.share_code,
      share_url:     `${_appUrl()}/builder/${deck.share_code}`,
      submitted_at:  deck.submitted_at,
      is_public:     !!deck.is_public,
      description:   deck.description ?? '',
      archetype:     deck.archetype   ?? '',
      cover_url:     deck.cover_url   ?? '',
      votes:         Number(deck.votes ?? 0),
      tags_snapshot: deck.tags_snapshot ? JSON.parse(deck.tags_snapshot) : null,
      author_name:   isAnon ? null : (deck.author_custom_name || deck.author_name),
      author_avatar: isAnon ? null : (deck.author_custom_avatar || deck.author_avatar),
      author_id:     isAnon ? null : deck.author_id,
      main, extra, side,
    },
  }, { headers: H });
}

/* COMMUNAUTÉ */
async function _community(request, searchParams) {
  const session  = await getSession();
  const myUserId = session.user_id ? Number(session.user_id) : null;

  const page   = Math.max(0, parseInt(searchParams.get('page')   ?? '0', 10));
  const limit  = Math.min(24, Math.max(1, parseInt(searchParams.get('limit') ?? '12', 10)));
  const offset = page * limit;
  const sort   = searchParams.get('sort')   ?? 'votes';
  const format = searchParams.get('format') ?? '';
  const q      = (searchParams.get('q')     ?? '').trim().slice(0, 100);
  const arch   = (searchParams.get('arch')  ?? '').trim().slice(0, 128);

  const params = [];
  let where = 'WHERE d.is_public = 1';
  if (format) { where += ' AND d.format = ?';     params.push(format); }
  if (arch)   { where += ' AND d.archetype LIKE ?'; params.push(`%${arch}%`); }
  if (q)      {
    where += ' AND (d.name LIKE ? OR d.archetype LIKE ? OR d.description LIKE ?)';
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }

  const orderMap = {
    votes:  '(SELECT COUNT(*) FROM deck_votes dv2 WHERE dv2.deck_id = d.id) DESC, d.submitted_at DESC',
    recent: 'd.submitted_at DESC',
    name:   'd.name ASC',
  };
  const order = orderMap[sort] ?? orderMap.votes;

  const totalRows = await db_query(`SELECT COUNT(*) AS c FROM decks d ${where}`, params);
  const total = totalRows[0];

  const myVoteJoin  = myUserId ? 'LEFT JOIN deck_votes mv ON mv.deck_id = d.id AND mv.user_id = ?' : '';
  const myVoteCol   = myUserId ? ', MAX(mv.id) AS my_vote' : '';
  const myVoteParam = myUserId ? [myUserId] : [];

  const decks = await db_query(`
    SELECT d.id, d.name, d.format, d.card_count, d.share_code,
           d.submitted_at, d.description, d.archetype, d.cover_url,
           u.id AS author_id,
           COALESCE(u.custom_name, u.name) AS author_name,
           COALESCE(u.custom_avatar, u.avatar) AS author_avatar,
           COUNT(DISTINCT dv.id) AS votes
           ${myVoteCol}
    FROM decks d
    JOIN users u ON d.user_id = u.id
    LEFT JOIN deck_votes dv ON dv.deck_id = d.id
    ${myVoteJoin}
    ${where}
    GROUP BY d.id, d.name, d.format, d.card_count, d.share_code,
             d.submitted_at, d.description, d.archetype, d.cover_url,
             u.id, u.custom_name, u.name, u.custom_avatar, u.avatar
    ORDER BY ${order}
    LIMIT ${limit} OFFSET ${offset}
  `, [...myVoteParam, ...params]);

  // Charger les preview_ids séparément
  const deckIds = decks.map(d => d.id);
  let previewMap = {};
  if (deckIds.length) {
    const ph = deckIds.map(() => '?').join(',');
    const previews = await db_all(
      `SELECT deck_id, card_id FROM deck_cards WHERE deck_id IN (${ph}) AND section = 'main' ORDER BY deck_id, card_id`,
      deckIds
    );
    previews.forEach(r => {
      if (!previewMap[r.deck_id]) previewMap[r.deck_id] = [];
      if (previewMap[r.deck_id].length < 3) previewMap[r.deck_id].push(r.card_id);
    });
  }

  return NextResponse.json({
    ok: true,
    total: Number(total?.c ?? 0),
    page, limit,
    decks: decks.map(d => ({
      ...d,
      votes:       Number(d.votes ?? 0),
      my_vote:     !!d.my_vote,
      preview_ids: previewMap[d.id] || [],
      share_url:   `${_appUrl()}/builder/${d.share_code}`,
    })),
  }, { headers: H });
}

/* TOP BUILDS */
async function _topBuilds(request, searchParams) {
  const session  = await getSession();
  const myUserId = session.user_id ? Number(session.user_id) : null;
  const limit    = Math.min(12, parseInt(searchParams.get('limit') ?? '4', 10));
  const seed     = _weekSeed();

  // Pas de sous-requêtes corrélées — MySQL2 prepared statements incompatible
  // On utilise LEFT JOIN + GROUP BY à la place
  const myVoteJoin  = myUserId ? 'LEFT JOIN deck_votes mv ON mv.deck_id = d.id AND mv.user_id = ?' : '';
  const myVoteCol   = myUserId ? ', MAX(mv.id) AS my_vote' : '';
  const myVoteParam = myUserId ? [myUserId] : [];

  const decks = await db_query(`
    SELECT d.id, d.name, d.format, d.archetype, d.cover_url, d.share_code, d.submitted_at,
           COALESCE(u.custom_name, u.name) AS author_name,
           COALESCE(u.custom_avatar, u.avatar) AS author_avatar,
           COUNT(DISTINCT dv.id) AS votes
           ${myVoteCol}
    FROM decks d
    JOIN users u ON d.user_id = u.id
    LEFT JOIN deck_votes dv ON dv.deck_id = d.id
    ${myVoteJoin}
    WHERE d.is_public = 1 AND d.week_seed >= (? - 1)
    GROUP BY d.id, d.name, d.format, d.archetype, d.cover_url, d.share_code,
             d.submitted_at, u.custom_name, u.name, u.custom_avatar, u.avatar
    ORDER BY votes DESC, d.submitted_at DESC
    LIMIT ?
  `, [...myVoteParam, seed, limit]);

  // Charger les preview_ids séparément (sous-requête corrélée avec LIMIT non supportée en prepared stmt)
  const deckIds = decks.map(d => d.id);
  let previewMap = {};
  if (deckIds.length) {
    const ph = deckIds.map(() => '?').join(',');
    const previews = await db_all(
      `SELECT deck_id, card_id FROM deck_cards WHERE deck_id IN (${ph}) AND section = 'main' ORDER BY deck_id, card_id`,
      deckIds
    );
    previews.forEach(r => {
      if (!previewMap[r.deck_id]) previewMap[r.deck_id] = [];
      if (previewMap[r.deck_id].length < 5) previewMap[r.deck_id].push(r.card_id);
    });
  }

  return NextResponse.json({
    ok: true,
    week_seed: seed,
    decks: decks.map(d => ({
      ...d,
      votes:       Number(d.votes ?? 0),
      my_vote:     !!d.my_vote,
      preview_ids: previewMap[d.id] || [],
      share_url:   `${_appUrl()}/builder/${d.share_code}`,
    })),
  }, { headers: H });
}

/* VOTE */
async function _vote(request, isVote) {
  const session = await getSession();
  if (!session.user_id)
    return NextResponse.json({ ok: false, error: 'Non connecté' }, { status: 401, headers: H });

  let body;
  try { body = await request.json(); }
  catch { return NextResponse.json({ ok: false, error: 'JSON invalide' }, { status: 400, headers: H }); }

  const userId = Number(session.user_id);
  const deckId = parseInt(body.deck_id ?? '0', 10);
  if (!deckId)
    return NextResponse.json({ ok: false, error: 'deck_id manquant' }, { status: 400, headers: H });

  const deck = await db_row(`SELECT id, user_id FROM decks WHERE id = ?`, [deckId]);
  if (!deck)
    return NextResponse.json({ ok: false, error: 'Deck introuvable' }, { status: 404, headers: H });

  if (isVote) {
    await db_run(`INSERT IGNORE INTO deck_votes (deck_id, user_id) VALUES (?, ?)`, [deckId, userId]);
  } else {
    await db_run(`DELETE FROM deck_votes WHERE deck_id = ? AND user_id = ?`, [deckId, userId]);
  }

  await db_run(
    `UPDATE decks SET vote_score = (SELECT COUNT(*) FROM deck_votes WHERE deck_id = ?) WHERE id = ?`,
    [deckId, deckId]
  );

  const cnt = await db_row(`SELECT COUNT(*) AS c FROM deck_votes WHERE deck_id = ?`, [deckId]);
  return NextResponse.json({ ok: true, votes: Number(cnt?.c ?? 0), voted: isVote }, { headers: H });
}

/* SUPPRIMER */
async function _deleteDeck(request) {
  const session = await getSession();
  if (!session.user_id)
    return NextResponse.json({ ok: false, error: 'Non connecté' }, { status: 401, headers: H });

  const { searchParams } = new URL(request.url);
  const deckId = parseInt(searchParams.get('id') ?? '0', 10);
  if (!deckId)
    return NextResponse.json({ ok: false, error: 'id manquant' }, { status: 400, headers: H });

  const userId = Number(session.user_id);
  const deck   = await db_row(`SELECT id FROM decks WHERE id = ? AND user_id = ?`, [deckId, userId]);
  if (!deck)
    return NextResponse.json({ ok: false, error: 'Non autorisé' }, { status: 403, headers: H });

  await db_run(`DELETE FROM deck_cards WHERE deck_id = ?`, [deckId]);
  await db_run(`DELETE FROM deck_votes  WHERE deck_id = ?`, [deckId]);
  await db_run(`DELETE FROM decks       WHERE id = ?`,      [deckId]);

  return NextResponse.json({ ok: true }, { headers: H });
}

/* TOGGLE PUBLIC */
async function _togglePublic(request) {
  const session = await getSession();
  if (!session.user_id)
    return NextResponse.json({ ok: false, error: 'Non connecté' }, { status: 401, headers: H });

  const { searchParams } = new URL(request.url);
  const deckId = parseInt(searchParams.get('id') ?? '0', 10);
  if (!deckId)
    return NextResponse.json({ ok: false, error: 'id manquant' }, { status: 400, headers: H });

  const userId = Number(session.user_id);
  const deck   = await db_row(`SELECT id, is_public FROM decks WHERE id = ? AND user_id = ?`, [deckId, userId]);
  if (!deck)
    return NextResponse.json({ ok: false, error: 'Non autorisé' }, { status: 403, headers: H });

  const newPublic = deck.is_public ? 0 : 1;
  await db_run(`UPDATE decks SET is_public = ? WHERE id = ?`, [newPublic, deckId]);

  return NextResponse.json({ ok: true, is_public: !!newPublic }, { headers: H });
}

async function _byCard(searchParams) {
  const cardId = parseInt(searchParams.get('card_id') ?? '0', 10);
  const limit  = Math.min(12, parseInt(searchParams.get('limit') ?? '6', 10));

  if (!cardId)
    return NextResponse.json({ ok: false, error: 'card_id manquant' }, { status: 400, headers: H });

  const decks = await db_query(`
    SELECT d.id, d.name, d.format, d.share_code, d.submitted_at,
           COALESCE(u.custom_name, u.name) AS author_name,
           COALESCE(u.custom_avatar, u.avatar) AS author_avatar,
           COUNT(DISTINCT dv.id) AS votes
    FROM deck_cards dc
    JOIN decks d ON d.id = dc.deck_id
    JOIN users u ON u.id = d.user_id
    LEFT JOIN deck_votes dv ON dv.deck_id = d.id
    WHERE dc.card_id = ? AND d.is_public = 1
    GROUP BY d.id, d.name, d.format, d.share_code, d.submitted_at,
             u.custom_name, u.name, u.custom_avatar, u.avatar
    ORDER BY votes DESC, d.submitted_at DESC
    LIMIT ?
  `, [cardId, limit]);

  // Preview ids
  const deckIds = decks.map(d => d.id);
  let previewMap = {};
  if (deckIds.length) {
    const ph = deckIds.map(() => '?').join(',');
    const previews = await db_all(
      `SELECT deck_id, card_id FROM deck_cards WHERE deck_id IN (${ph}) AND section = 'main' ORDER BY deck_id, position`,
      deckIds
    );
    previews.forEach(r => {
      if (!previewMap[r.deck_id]) previewMap[r.deck_id] = [];
      if (previewMap[r.deck_id].length < 3) previewMap[r.deck_id].push(r.card_id);
    });
  }

  return NextResponse.json({
    ok: true,
    decks: decks.map(d => ({
      ...d,
      votes:       Number(d.votes ?? 0),
      preview_ids: previewMap[d.id] || [],
      share_url:   `${_appUrl()}/builder/${d.share_code}`,
    })),
  }, { headers: H });
}

/* HELPERS */
async function _insertCards(deckId, cardIds, section) {
  if (!cardIds.length) return;
  // On insère chaque occurrence séparément avec sa position pour préserver l'ordre du builder
  const values = [], params = [];
  cardIds.forEach((id, position) => {
    values.push('(?, ?, ?, ?, ?)');
    params.push(deckId, Number(id), section, 1, position);
  });
  await db_run(
    `INSERT INTO deck_cards (deck_id, card_id, section, copies, position) VALUES ${values.join(', ')}`,
    params
  );
}
