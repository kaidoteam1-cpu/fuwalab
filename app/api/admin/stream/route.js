/**
 * app/api/admin/stream/route.js
 * Actions longues avec progression en Server-Sent Events.
 * Protégé par header x-admin-password.
 *
 * Actions :
 *   sync_images        — télécharge les images manquantes
 *   update_banlist     — met à jour les banlists TCG/OCG/MD
 *   update_cards_full  — re-fetch toute la base YGOPRODeck
 */

import fs    from 'fs'
import path  from 'path'
import https from 'https'

const ADMIN_PASSWORD = 'fuwalab_admin_2026'
const CARDS_DIR      = path.join(process.cwd(), 'public', 'assets', 'img', 'cards')
const SMALL_DIR      = path.join(process.cwd(), 'public', 'assets', 'img', 'cards_small')
const CROPPED_DIR    = path.join(process.cwd(), 'public', 'assets', 'img', 'cards_cropped')
const CACHE_API_DIR  = path.join(process.cwd(), 'cache', 'api')
const API_BASE       = 'https://db.ygoprodeck.com/api/v7/cardinfo.php'
const CONCURRENCY    = 4
const BATCH_SIZE     = 50
const DELAY_MS       = 120

export async function GET(request) {
  if (request.headers.get('x-admin-password') !== ADMIN_PASSWORD) {
    return new Response('Non autorisé', { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const action = searchParams.get('action') || ''

  const encoder = new TextEncoder()
  const stream  = new ReadableStream({
    async start(controller) {
      const send = msg => controller.enqueue(encoder.encode(`data: ${msg}\n\n`))
      try {
        switch (action) {
          case 'sync_images':        await syncImages(send);       break
          case 'update_banlist':     await updateBanlist(send);    break
          case 'update_cards_full':  await updateCardsFull(send);  break
          default: send('❌ Action inconnue : ' + action)
        }
      } catch(e) {
        send('❌ Erreur fatale : ' + e.message)
      }
      controller.close()
    }
  })

  return new Response(stream, {
    headers: {
      'Content-Type':  'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection':    'keep-alive',
    }
  })
}

// ── Sync images ───────────────────────────────────────────────────────────────

async function syncImages(send) {
  ;[CARDS_DIR, SMALL_DIR, CROPPED_DIR].forEach(d => fs.mkdirSync(d, { recursive: true }))

  const existingIds = new Set(
    fs.readdirSync(CARDS_DIR).filter(f => f.endsWith('.jpg'))
      .map(f => parseInt(f.replace('.jpg',''))).filter(n => !isNaN(n))
  )
  send(`✓ ${existingIds.size} images déjà présentes`)
  send(`🔍 Récupération des cartes depuis YGOPRODeck…`)

  const allCards = await fetchAllCards(send)
  send(`✓ ${allCards.length} cartes récupérées`)

  const missing = []
  for (const card of allCards) {
    for (const img of (card.card_images || [])) {
      if (!existingIds.has(img.id)) missing.push(img)
    }
  }
  send(`📦 Images manquantes : ${missing.length}`)
  if (missing.length === 0) { send(`✅ Terminé — tout est à jour !`); return }

  send(`⬇ Téléchargement en cours…`)
  let done = 0, errors = 0
  const start = Date.now()

  for (let i = 0; i < missing.length; i += BATCH_SIZE) {
    const batch = missing.slice(i, i + BATCH_SIZE)
    const tasks = batch.flatMap(img => [
      img.image_url         && (() => downloadFile(img.image_url,         path.join(CARDS_DIR,   `${img.id}.jpg`))),
      img.image_url_small   && (() => downloadFile(img.image_url_small,   path.join(SMALL_DIR,   `${img.id}.jpg`))),
      img.image_url_cropped && (() => downloadFile(img.image_url_cropped, path.join(CROPPED_DIR, `${img.id}.jpg`))),
    ].filter(Boolean))

    const results = await pool(tasks, CONCURRENCY)
    done   += results.filter(r => r === 'downloaded').length
    errors += results.filter(r => typeof r === 'string' && r.startsWith('error')).length

    const pct = Math.round(((i + batch.length) / missing.length) * 100)
    send(`  [${pct}%] ${Math.min(i+batch.length, missing.length)}/${missing.length} — ${done} téléchargées, ${errors} erreurs`)
  }

  const elapsed = ((Date.now() - start) / 1000).toFixed(1)
  send(`✅ Terminé en ${elapsed}s — ${done} images téléchargées${errors > 0 ? `, ${errors} erreurs` : ''}`)
  if (errors > 0) send(`⚠ Relancez la sync pour retry les erreurs`)
}

// ── Update banlists ───────────────────────────────────────────────────────────

async function updateBanlist(send) {
  send(`🔍 Récupération des banlists TCG / OCG / Master Duel…`)

  const formats = [
    { key: 'tcg',        param: 'TCG' },
    { key: 'ocg',        param: 'OCG' },
    { key: 'masterduel', param: 'Master Duel' },
  ]

  for (const { key, param } of formats) {
    send(`  Récupération ${key.toUpperCase()}…`)
    try {
      const url  = `${API_BASE}?banlist=${param}&num=500&offset=0`
      const data = await fetchJSON(url)
      const cards = data.data || []
      send(`  ✓ ${cards.length} cartes avec statut banlist ${key.toUpperCase()}`)
      // Sauvegarder dans le cache pour que le client recharge
      const cacheFile = path.join(CACHE_API_DIR, `banlist_${key}.json`)
      fs.mkdirSync(CACHE_API_DIR, { recursive: true })
      fs.writeFileSync(cacheFile, JSON.stringify({ updated: Date.now(), data: cards }))
    } catch(e) {
      send(`  ⚠ Erreur ${key} : ${e.message}`)
    }
  }

  send(`✅ Banlists mises à jour — les clients verront les changements au prochain chargement`)
}

// ── Update cartes complètes ───────────────────────────────────────────────────

async function updateCardsFull(send) {
  send(`🔍 Récupération complète de la base YGOPRODeck…`)
  send(`⚠ Cette opération peut prendre 3-5 minutes`)

  const allCards = await fetchAllCards(send)
  send(`✓ ${allCards.length} cartes récupérées`)

  // Sauvegarder la base complète dans le cache
  const cacheFile = path.join(CACHE_API_DIR, 'cards_full.json')
  fs.mkdirSync(CACHE_API_DIR, { recursive: true })
  send(`💾 Sauvegarde de la base en cache…`)
  fs.writeFileSync(cacheFile, JSON.stringify({
    updated: Date.now(),
    count:   allCards.length,
    data:    allCards,
  }))

  const sizeMb = (fs.statSync(cacheFile).size / 1e6).toFixed(1)
  send(`✅ Base mise à jour — ${allCards.length} cartes, ${sizeMb} Mo`)
  send(`ℹ Les clients rechargeront la base au prochain démarrage`)
}

// ── Helpers ───────────────────────────────────────────────────────────────────

async function fetchAllCards(send) {
  let allCards = [], offset = 0
  while (true) {
    const url = `${API_BASE}?misc=yes&num=500&offset=${offset}`
    try {
      const data  = await fetchJSON(url)
      const batch = data.data || []
      allCards    = allCards.concat(batch)
      if (send) send(`  Batch offset=${offset} — ${batch.length} cartes`)
      if (batch.length < 500) break
      offset += 500
      await sleep(DELAY_MS)
    } catch(e) {
      if (send) send(`  ⚠ Erreur offset=${offset} : ${e.message}`)
      break
    }
  }
  return allCards
}

function fetchJSON(url) {
  return new Promise((resolve, reject) => {
    let raw = ''
    https.get(url, { headers: { 'User-Agent': 'YGO-Admin/1.0' } }, res => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        fetchJSON(res.headers.location).then(resolve).catch(reject); return
      }
      if (res.statusCode !== 200) { reject(new Error(`HTTP ${res.statusCode}`)); return }
      res.setEncoding('utf8')
      res.on('data',  chunk => raw += chunk)
      res.on('end',   () => { try { resolve(JSON.parse(raw)) } catch(e) { reject(e) } })
    }).on('error', reject)
  })
}

function downloadFile(url, dest) {
  return new Promise(resolve => {
    if (fs.existsSync(dest)) { resolve('exists'); return }
    const tmp  = dest + '.tmp'
    try { fs.mkdirSync(path.dirname(dest), { recursive: true }) } catch (_) {}
    const file = fs.createWriteStream(tmp)
    https.get(url, { headers: { 'User-Agent': 'YGO-Admin/1.0' } }, res => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        file.close(); fs.unlink(tmp, () => {})
        downloadFile(res.headers.location, dest).then(resolve); return
      }
      if (res.statusCode !== 200) {
        file.close(); fs.unlink(tmp, () => {}); resolve(`error: HTTP ${res.statusCode}`); return
      }
      res.pipe(file)
      file.on('finish', () => file.close(() => {
        try { fs.renameSync(tmp, dest); resolve('downloaded') }
        catch(_) {
          try { fs.copyFileSync(tmp, dest); fs.unlinkSync(tmp); resolve('downloaded') }
          catch(e) { resolve(`error: ${e.message}`) }
        }
      }))
    }).on('error', err => { file.close(); fs.unlink(tmp, () => {}); resolve(`error: ${err.message}`) })
  })
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)) }

async function pool(tasks, concurrency) {
  const results = new Array(tasks.length)
  let i = 0
  async function next() {
    while (i < tasks.length) {
      const idx = i++
      try { results[idx] = await tasks[idx]() } catch(e) { results[idx] = `error: ${e.message}` }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, next))
  return results
}
