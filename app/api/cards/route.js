/**
 * app/api/cards/route.js
 *
 * Sert le cache local des 14 000+ cartes YGO.
 * GET /api/cards        → JSON complet (depuis RAM, ultra rapide)
 * GET /api/cards?meta=1 → juste les métadonnées (nb cartes, date cache)
 */

import { NextResponse } from 'next/server';
import { getCacheStatus, getCardsFromCache } from '../../../lib/cards-cache.js';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const metaOnly = searchParams.get('meta') === '1';
  const status   = getCacheStatus();

  if (metaOnly) {
    return NextResponse.json(status, {
      headers: { 'Cache-Control':'no-store', 'Access-Control-Allow-Origin':'*' },
    });
  }

  if (!status.ready) {
    return NextResponse.json(
      { error:'Cache en cours de construction, réessaie dans quelques secondes', status },
      { status:503, headers:{ 'Retry-After':'5', 'Access-Control-Allow-Origin':'*' } }
    );
  }

  const cards = getCardsFromCache();

  return new Response(JSON.stringify({ ok:true, data:cards, meta:status }), {
    headers: {
      'Content-Type':              'application/json; charset=utf-8',
      'Cache-Control':             'public, max-age=3600, stale-while-revalidate=86400',
      'Access-Control-Allow-Origin': '*',
      'X-Cards-Count':             String(cards.length),
      'X-Cache-Date':              status.updatedAt ?? '',
    },
  });
}
