/**
 * app/api/admin/route.js
 * Réécrit pour MySQL (await partout, db().transaction() supprimé)
 */

import { NextResponse } from 'next/server'
import { db_row, db_all, db_run } from '../../../lib/db.js'
import fs   from 'fs'
import path from 'path'
import os   from 'os'

const ADMIN_PASSWORD = 'fuwalab_admin_2026'
const CACHE_API_DIR  = path.join(process.cwd(), 'cache', 'api')
const CARDS_DIR      = path.join(process.cwd(), 'public', 'assets', 'img', 'cards')
const SMALL_DIR      = path.join(process.cwd(), 'public', 'assets', 'img', 'cards_small')
const CROPPED_DIR    = path.join(process.cwd(), 'public', 'assets', 'img', 'cards_cropped')

function auth(request) {
  return request.headers.get('x-admin-password') === ADMIN_PASSWORD
}

export async function GET(request) {
  if (!auth(request)) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const { searchParams } = new URL(request.url)
  const action = searchParams.get('action') || ''
  try {
    switch (action) {
      case 'stats':              return await _stats()
      case 'users':              return await _users()
      case 'cache_stats':        return _cacheStats()
      case 'clear_api_cache':    return _clearApiCache()
      case 'error_logs':         return _errorLogs()
      case 'server_info':        return await _serverInfo()
      default: return NextResponse.json({ error: 'Action inconnue' }, { status: 400 })
    }
  } catch(e) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}

export async function POST(request) {
  if (!auth(request)) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const { searchParams } = new URL(request.url)
  const action = searchParams.get('action') || ''
  const body   = await request.json().catch(() => ({}))
  try {
    switch (action) {
      case 'purge_decks_preview': return await _purgeDecksPreview(body.days || 30)
      case 'purge_decks':         return await _purgeDecks(body.days || 30)
      default: return NextResponse.json({ error: 'Action inconnue' }, { status: 400 })
    }
  } catch(e) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}

// ── Stats communauté ──────────────────────────────────────────────────────────

async function _stats() {
  const [r1, r2, r3, r4] = await Promise.all([
    db_row(`SELECT COUNT(*) as c FROM decks`),
    db_row(`SELECT COUNT(*) as c FROM users`),
    db_row(`SELECT COUNT(DISTINCT card_id) as c FROM deck_cards WHERE section='main'`),
    db_row(`SELECT COUNT(*) as c FROM decks d JOIN users u ON d.user_id=u.id WHERE u.provider='anonymous'`),
  ])
  return NextResponse.json({
    ok: true,
    total_decks: Number(r1?.c ?? 0),
    total_users: Number(r2?.c ?? 0),
    total_cards: Number(r3?.c ?? 0),
    anon_decks:  Number(r4?.c ?? 0),
  })
}

// ── Liste des utilisateurs ────────────────────────────────────────────────────

async function _users() {
  const users = await db_all(`
    SELECT u.id, u.name, u.avatar, u.provider, u.plan,
           COUNT(d.id) as deck_count
    FROM users u
    LEFT JOIN decks d ON d.user_id = u.id
    GROUP BY u.id
    ORDER BY u.id DESC
    LIMIT 500
  `)
  return NextResponse.json({ ok: true, users })
}

// ── Stats cache images ────────────────────────────────────────────────────────

function _cacheStats() {
  const fmt = (bytes) => bytes > 1e9 ? (bytes/1e9).toFixed(1)+' Go' : (bytes/1e6).toFixed(0)+' Mo'
  const dirStats = (dir, name) => {
    try {
      const files = fs.readdirSync(dir).filter(f => f.endsWith('.jpg'))
      const size  = files.reduce((acc, f) => {
        try { return acc + fs.statSync(path.join(dir, f)).size } catch { return acc }
      }, 0)
      return { name, count: files.length, size: fmt(size) }
    } catch { return { name, count: 0, size: '0 Mo' } }
  }
  return NextResponse.json({
    ok: true,
    checked_at: new Date().toLocaleTimeString('fr-FR'),
    folders: [
      dirStats(CARDS_DIR,   'cards (HD)'),
      dirStats(SMALL_DIR,   'cards_small'),
      dirStats(CROPPED_DIR, 'cards_cropped'),
    ]
  })
}

// ── Vider le cache API ────────────────────────────────────────────────────────

function _clearApiCache() {
  try {
    if (!fs.existsSync(CACHE_API_DIR)) return NextResponse.json({ ok: true, deleted: 0 })
    const files = fs.readdirSync(CACHE_API_DIR)
    let deleted = 0
    for (const f of files) {
      try { fs.unlinkSync(path.join(CACHE_API_DIR, f)); deleted++ } catch (_) {}
    }
    return NextResponse.json({ ok: true, deleted })
  } catch(e) {
    return NextResponse.json({ ok: false, error: e.message })
  }
}

// ── Purge decks anonymes ──────────────────────────────────────────────────────

async function _purgeDecksPreview(days) {
  const cutoff = Math.floor(Date.now() / 1000) - days * 86400
  const [r1, r2] = await Promise.all([
    db_row(`
      SELECT COUNT(*) as c FROM decks d
      JOIN users u ON d.user_id = u.id
      WHERE u.provider = 'anonymous' AND d.submitted_at < ?
    `, [cutoff]),
    db_row(`
      SELECT COUNT(*) as c FROM deck_cards dc
      JOIN decks d ON dc.deck_id = d.id
      JOIN users u ON d.user_id = u.id
      WHERE u.provider = 'anonymous' AND d.submitted_at < ?
    `, [cutoff]),
  ])
  return NextResponse.json({
    ok: true,
    deck_count: Number(r1?.c ?? 0),
    card_count: Number(r2?.c ?? 0),
  })
}

async function _purgeDecks(days) {
  const cutoff = Math.floor(Date.now() / 1000) - days * 86400
  const decks = await db_all(`
    SELECT d.id FROM decks d
    JOIN users u ON d.user_id = u.id
    WHERE u.provider = 'anonymous' AND d.submitted_at < ?
  `, [cutoff])

  let deleted = 0
  for (const d of decks) {
    await db_run(`DELETE FROM deck_cards WHERE deck_id = ?`, [d.id])
    await db_run(`DELETE FROM decks WHERE id = ?`, [d.id])
    deleted++
  }

  return NextResponse.json({ ok: true, deleted })
}

// ── Logs d'erreurs ────────────────────────────────────────────────────────────

function _errorLogs() {
  const possibleLogs = [
    path.join(process.cwd(), '.next', 'server', 'logs', 'error.log'),
    path.join(process.cwd(), 'logs', 'error.log'),
    path.join(os.homedir(), 'logs', 'error.log'),
  ]
  for (const logPath of possibleLogs) {
    if (fs.existsSync(logPath)) {
      try {
        const content = fs.readFileSync(logPath, 'utf8')
        const lines   = content.split('\n').filter(Boolean).slice(-100)
        const logs    = lines.map(l => {
          const m = l.match(/^(\S+\s\S+)\s+\[?(\w+)\]?\s+(.+)$/)
          return m ? { time: m[1], level: m[2].toLowerCase(), message: m[3] }
                   : { time: '', level: 'info', message: l }
        })
        return NextResponse.json({ ok: true, logs: logs.reverse(), source: logPath })
      } catch (_) {}
    }
  }
  return NextResponse.json({ ok: true, logs: [], note: 'Aucun fichier de log trouvé.' })
}

// ── Infos serveur ─────────────────────────────────────────────────────────────

async function _serverInfo() {
  const mem  = process.memoryUsage()
  const tot  = os.totalmem()
  const free = os.freemem()

  let disk_free = null
  try {
    const { spawnSync } = await import('child_process')
    const out = spawnSync('df', ['-B1', process.cwd()], { encoding: 'utf8' })
    if (out.stdout) {
      const parts = (out.stdout.trim().split('\n')[1] || '').trim().split(/\s+/)
      disk_free = parts[3] ? parseInt(parts[3]) : null
    }
  } catch (_) {}

  return NextResponse.json({
    ok: true,
    mem_used:     mem.rss,
    mem_total:    tot,
    mem_free:     free,
    uptime:       process.uptime(),
    node_version: process.version,
    disk_free,
    platform:     process.platform,
    cwd:          process.cwd(),
  })
}
