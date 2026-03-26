/**
 * app/api/cards/refresh/route.js
 * GET /api/cards/refresh  → force un refresh immédiat du cache cartes
 * Protégé par ADMIN_SECRET pour éviter les abus.
 */
import { NextResponse } from 'next/server';
import { refreshCardsCache, getCacheStatus } from '../../../../lib/cards-cache.js';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const secret = searchParams.get('secret') ?? '';
  const adminSecret = process.env.ADMIN_SECRET ?? '';

  // En dev sans secret configuré, on autorise quand même
  if (adminSecret && secret !== adminSecret) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  }

  try {
    const count = await refreshCardsCache();
    return NextResponse.json({ ok: true, count, status: getCacheStatus() });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}
