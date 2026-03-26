/**
 * app/api/profile/route.js
 * Réécrit pour MySQL (async/await partout)
 *
 * POST /api/profile?action=update   → met à jour custom_name et/ou custom_avatar
 * GET  /api/profile?action=search&q=NOM → recherche de cartes pour l'avatar
 */

import { NextResponse } from 'next/server';
import { db_row, db_run } from '../../../lib/db.js';
import { getSession } from '../../../lib/session.js';

const HEADERS = { 'Content-Type': 'application/json' };

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action') ?? '';

  if (action === 'search') {
    return _searchCards(searchParams.get('q') ?? '');
  }

  return NextResponse.json({ ok: false, error: 'Action inconnue' }, { status: 400, headers: HEADERS });
}

export async function POST(request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action') ?? '';

  if (action === 'update') {
    return _updateProfile(request);
  }

  return NextResponse.json({ ok: false, error: 'Action inconnue' }, { status: 400, headers: HEADERS });
}

/* ══════════════════════════════════════════════
   METTRE À JOUR LE PROFIL
══════════════════════════════════════════════ */
async function _updateProfile(request) {
  const session = await getSession();
  if (!session.user_id) {
    return NextResponse.json({ ok: false, error: 'Non connecté' }, { status: 401, headers: HEADERS });
  }

  let body;
  try { body = await request.json(); }
  catch { return NextResponse.json({ ok: false, error: 'JSON invalide' }, { status: 400, headers: HEADERS }); }

  const userId = Number(session.user_id);

  // Validation pseudo
  const customName = (body.custom_name ?? '').trim();
  if (customName.length < 2 || customName.length > 24) {
    return NextResponse.json({ ok: false, error: 'Le pseudo doit faire entre 2 et 24 caractères' }, { status: 422, headers: HEADERS });
  }
  if (!/^[\p{L}\p{N}_\- .]+$/u.test(customName)) {
    return NextResponse.json({ ok: false, error: 'Pseudo invalide (lettres, chiffres, tirets et espaces uniquement)' }, { status: 422, headers: HEADERS });
  }

  // Validation avatar
  const customAvatar = (body.custom_avatar ?? '').trim();
  if (customAvatar && !/^\d+$/.test(customAvatar)) {
    return NextResponse.json({ ok: false, error: 'Avatar invalide' }, { status: 422, headers: HEADERS });
  }

  const avatarUrl = customAvatar ? `/assets/img/cards_cropped/${customAvatar}.jpg` : null;

  await db_run(
    `UPDATE users SET custom_name = ?, custom_avatar = ? WHERE id = ?`,
    [customName, avatarUrl, userId]
  );

  const user = await db_row(
    `SELECT id, name, avatar, custom_name, custom_avatar, plan FROM users WHERE id = ?`,
    [userId]
  );

  return NextResponse.json({
    ok:             true,
    display_name:   user.custom_name   || user.name,
    display_avatar: user.custom_avatar || user.avatar,
  }, { headers: HEADERS });
}

/* ══════════════════════════════════════════════
   RECHERCHE DE CARTES (pour le sélecteur d'avatar)
══════════════════════════════════════════════ */
async function _searchCards(q) {
  if (!q || q.length < 2) {
    return NextResponse.json({ ok: false, error: 'Recherche trop courte' }, { status: 400, headers: HEADERS });
  }

  try {
    const apiUrl = `https://db.ygoprodeck.com/api/v7/cardinfo.php?fname=${encodeURIComponent(q)}&num=24&offset=0`;
    const res    = await fetch(apiUrl, {
      headers: { 'User-Agent': 'Fuwalab/1.0' },
      signal:  AbortSignal.timeout(8000),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data  = await res.json();
    const cards = (data.data ?? []).map(c => ({
      id:   c.id,
      name: c.name,
      img:  `/assets/img/cards_cropped/${c.card_images?.[0]?.id ?? c.id}.jpg`,
    }));

    return NextResponse.json({ ok: true, cards }, { headers: HEADERS });
  } catch {
    return NextResponse.json({ ok: false, error: "Impossible de joindre l'API" }, { status: 502, headers: HEADERS });
  }
}
