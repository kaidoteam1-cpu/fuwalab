/**
 * app/api/proxy/route.js — Proxy cache pour YGOPRODeck
 * Équivalent de proxy.php
 *
 * GET /api/proxy?url=https://images.ygoprodeck.com/...
 * GET /api/proxy?url=https://db.ygoprodeck.com/...
 *
 * Cache JSON : 24h | Cache images : 30 jours
 * Stockage : ./cache/api/ et ./cache/img/
 */

import { NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';

const CACHE_DIR  = path.join(process.cwd(), 'cache');
const TTL_API    = 60 * 60 * 24;           // 24h
const TTL_IMG    = 60 * 60 * 24 * 30;      // 30 jours
const ALLOWED    = ['db.ygoprodeck.com', 'images.ygoprodeck.com'];

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url') ?? '';

  if (!url) {
    return NextResponse.json({ error: 'url manquante' }, { status: 400 });
  }

  // Validation de l'hôte
  let parsed;
  try { parsed = new URL(url); }
  catch { return NextResponse.json({ error: 'URL invalide' }, { status: 400 }); }

  if (!ALLOWED.includes(parsed.hostname)) {
    return NextResponse.json({ error: 'hôte non autorisé' }, { status: 403 });
  }

  const isImage = parsed.hostname === 'images.ygoprodeck.com';
  const ttl     = isImage ? TTL_IMG : TTL_API;
  const subDir  = isImage ? 'img' : 'api';
  const hash    = crypto.createHash('md5').update(url).digest('hex');

  const cacheFile = path.join(CACHE_DIR, subDir, hash);
  const metaFile  = cacheFile + '.meta';

  // Créer les dossiers cache si besoin
  const cacheSubDir = path.join(CACHE_DIR, subDir);
  if (!fs.existsSync(cacheSubDir)) fs.mkdirSync(cacheSubDir, { recursive: true });

  // ── Cache hit ──
  if (fs.existsSync(cacheFile) && fs.existsSync(metaFile)) {
    try {
      const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
      const age  = Math.floor(Date.now() / 1000) - (meta.cached_at ?? 0);
      if (age < ttl) {
        const data = fs.readFileSync(cacheFile);
        return new Response(data, {
          headers: {
            'Content-Type':   meta.content_type ?? 'application/octet-stream',
            'Content-Length': String(data.length),
            'X-Cache':        'HIT',
            'Access-Control-Allow-Origin': '*',
          },
        });
      }
    } catch { /* cache corrompu → refetch */ }
  }

  // ── Fetch depuis l'origine ──
  let data, contentType;
  try {
    const res   = await fetch(url, {
      headers: { 'User-Agent': 'YGO-DeckManager/1.0 (personal project)' },
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    contentType = res.headers.get('content-type') ?? 'application/octet-stream';

    // Fallback content-type pour les images
    if (isImage && contentType.includes('application/octet-stream')) {
      const ext = path.extname(parsed.pathname).toLowerCase();
      const map = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
      contentType = map[ext] ?? 'image/jpeg';
    }

    const buffer = await res.arrayBuffer();
    data = Buffer.from(buffer);

  } catch (e) {
    // Fallback sur le cache expiré
    if (fs.existsSync(cacheFile) && fs.existsSync(metaFile)) {
      const meta  = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
      const stale = fs.readFileSync(cacheFile);
      return new Response(stale, {
        headers: {
          'Content-Type': meta.content_type ?? 'application/octet-stream',
          'X-Cache': 'STALE',
          'Access-Control-Allow-Origin': '*',
        },
      });
    }
    return NextResponse.json({ error: 'impossible de joindre YGOPRODeck' }, { status: 502 });
  }

  // ── Écrire en cache ──
  try {
    fs.writeFileSync(cacheFile, data);
    fs.writeFileSync(metaFile, JSON.stringify({
      url,
      content_type: contentType,
      cached_at:    Math.floor(Date.now() / 1000),
      size:         data.length,
    }));
  } catch { /* erreur écriture cache — non bloquant */ }

  return new Response(data, {
    headers: {
      'Content-Type':   contentType,
      'Content-Length': String(data.length),
      'X-Cache':        'MISS',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
