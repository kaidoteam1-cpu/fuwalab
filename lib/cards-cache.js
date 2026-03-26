/**
 * lib/cards-cache.js
 *
 * Cache serveur des cartes YGOProdeck.
 * - Les cartes sont stockées EN MÉMOIRE (Map) + sur disque (JSON) pour survie aux redémarrages.
 * - Le refresh télécharge 4 endpoints en parallèle, enrichit les données,
 *   puis écrit le fichier cache et met à jour la Map en mémoire.
 * - Un auto-refresh toutes les 24h est lancé depuis server.js.
 *
 * Endpoints consommés :
 *   1. cardinfo.php?misc=yes          → données principales + misc_info (md_rarity, genesys_points)
 *   2. cardinfo.php?language=fr       → noms + descriptions FR
 *   3. cardinfo.php?banlist=tcg       → statuts banlist TCG
 *   4. cardinfo.php?banlist=ocg       → statuts banlist OCG
 */

import fs   from 'fs';
import path from 'path';

const CACHE_FILE    = path.join(process.cwd(), 'cache', 'cards.json');
const META_FILE     = path.join(process.cwd(), 'cache', 'cards.meta.json');
const API_BASE      = 'https://db.ygoprodeck.com/api/v7/cardinfo.php';
const REFRESH_MS    = 24 * 60 * 60 * 1000; // 24h
const RETRY_DELAY   = 30 * 1000;            // 30s si échec au démarrage
const USER_AGENT    = 'Fuwalab/1.0 (yugioh deck builder; contact@fuwalab.fr)';

// ── État en mémoire ──
let _cards      = [];        // tableau des cartes enrichies
let _ready      = false;     // true dès qu'un cache valide est disponible
let _refreshing = false;     // verrou anti-doublon
let _meta       = null;      // { count, updatedAt, source }

// ── Chargement immédiat du cache disque au démarrage du module ──
// Permet de servir les cartes dès la première requête sans attendre initCardsCache()
;(function _bootLoad() {
  try {
    if (fs.existsSync(CACHE_FILE) && fs.existsSync(META_FILE)) {
      const meta  = JSON.parse(fs.readFileSync(META_FILE, 'utf8'));
      const cards = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
      if (Array.isArray(cards) && cards.length) {
        _cards = cards;
        _meta  = meta;
        _ready = true;
        console.log(`[cards-cache] Boot: ${cards.length} cartes chargées depuis le disque`);
      }
    }
  } catch (e) {
    // Pas de cache disque — normal au premier démarrage
  }
})();

// ─────────────────────────────────────────────
//  API publique
// ─────────────────────────────────────────────

/** Retourne les cartes en mémoire (tableau, peut être vide si pas encore prêt) */
export function getCardsFromCache() {
  return _cards;
}

/** Retourne les métadonnées du cache */
export function getCacheStatus() {
  return {
    ready:     _ready,
    count:     _cards.length,
    updatedAt: _meta?.updatedAt ?? null,
    source:    _meta?.source    ?? null,
    refreshing: _refreshing,
  };
}

/**
 * Initialise le cache au démarrage :
 * 1. Tente de charger le fichier disque existant (démarrage instantané)
 * 2. Lance un refresh si le fichier est absent ou trop vieux (>24h)
 */
export async function initCardsCache() {
  _ensureCacheDir();

  // Essayer le fichier disque d'abord
  const loaded = _loadFromDisk();
  if (loaded) {
    console.log(`[cards-cache] Cache disque chargé : ${_cards.length} cartes (${_meta.updatedAt})`);
    // Si le cache a plus de 24h, refresh en arrière-plan sans bloquer
    const age = Date.now() - new Date(_meta.updatedAt).getTime();
    if (age > REFRESH_MS) {
      console.log('[cards-cache] Cache périmé — refresh en arrière-plan…');
      refreshCardsCache().catch(e => console.error('[cards-cache] Refresh bg échoué :', e.message));
    }
  } else {
    // Premier démarrage — téléchargement obligatoire
    console.log('[cards-cache] Aucun cache disque — téléchargement initial…');
    try {
      await refreshCardsCache();
    } catch (e) {
      console.error('[cards-cache] Échec téléchargement initial :', e.message);
      console.log(`[cards-cache] Nouvelle tentative dans ${RETRY_DELAY/1000}s…`);
      setTimeout(() => {
        refreshCardsCache().catch(err => console.error('[cards-cache] Retry échoué :', err.message));
      }, RETRY_DELAY);
    }
  }

  // Auto-refresh toutes les 24h
  setInterval(() => {
    console.log('[cards-cache] Auto-refresh 24h…');
    refreshCardsCache().catch(e => console.error('[cards-cache] Auto-refresh échoué :', e.message));
  }, REFRESH_MS);
}

/**
 * Télécharge les cartes depuis YGOProdeck, enrichit les données,
 * met à jour la mémoire et le disque.
 * Retourne le nombre de cartes chargées.
 */
export async function refreshCardsCache() {
  if (_refreshing) {
    console.log('[cards-cache] Refresh déjà en cours, ignoré');
    return _cards.length;
  }
  _refreshing = true;
  console.log('[cards-cache] Début du refresh YGOProdeck…');

  try {
    // ── 4 endpoints en parallèle ──
    const [mainD, frD, tcgD, ocgD] = await Promise.all([
      _fetchApi('?misc=yes'),
      _fetchApi('?language=fr'),
      _fetchApi('?banlist=tcg'),
      _fetchApi('?banlist=ocg'),
    ]);

    let cards = mainD.data || [];
    if (!cards.length) throw new Error('API principale a retourné 0 cartes');

    // ── Nettoyage HTML entities ──
    cards.forEach(c => {
      if (c.name) c.name = _unesc(c.name);
      if (c.desc) c.desc = _unesc(c.desc);
    });

    // ── md_rarity + genesys_points depuis misc_info ──
    cards.forEach(card => {
      const misc = card.misc_info?.[0];
      if (!misc) return;
      if (misc.md_rarity)      card.md_rarity      = misc.md_rarity;
      if (misc.genesys_points) card.genesys_points = misc.genesys_points;
      // Nettoyer misc_info pour alléger le JSON (économise ~30% de taille)
      delete card.misc_info;
    });

    // ── Noms + descriptions FR ──
    const frMap = new Map((frD.data || []).map(c => [c.id, c]));
    cards.forEach(c => {
      const fr = frMap.get(c.id);
      if (fr) {
        if (fr.name) c._frName = _unesc(fr.name);
        if (fr.desc) c._frDesc = _unesc(fr.desc);
      }
    });

    // ── Banlists TCG + OCG ──
    const idMap   = new Map(cards.map(c => [c.id, c]));
    const nameMap = new Map(cards.map(c => [(c.name || '').toLowerCase(), c]));
    const applyBan = data => {
      (data || []).forEach(bc => {
        const card = idMap.get(bc.id) || nameMap.get((bc.name || '').toLowerCase());
        if (card && bc.banlist_info) {
          card.banlist_info = Object.assign(card.banlist_info || {}, bc.banlist_info);
        }
      });
    };
    applyBan(tcgD.data);
    applyBan(ocgD.data);

    // ── Mise à jour mémoire ──
    _cards = cards;
    _ready = true;
    _meta  = {
      count:     cards.length,
      updatedAt: new Date().toISOString(),
      source:    'ygoprodeck',
    };

    // ── Écriture disque ──
    _saveToDisk();

    console.log(`[cards-cache] Refresh terminé : ${cards.length} cartes`);
    return cards.length;

  } finally {
    _refreshing = false;
  }
}

// ─────────────────────────────────────────────
//  Helpers internes
// ─────────────────────────────────────────────

function _ensureCacheDir() {
  const dir = path.dirname(CACHE_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function _loadFromDisk() {
  try {
    if (!fs.existsSync(CACHE_FILE) || !fs.existsSync(META_FILE)) return false;
    const meta  = JSON.parse(fs.readFileSync(META_FILE, 'utf8'));
    const cards = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
    if (!Array.isArray(cards) || !cards.length) return false;
    _cards = cards;
    _meta  = meta;
    _ready = true;
    return true;
  } catch (e) {
    console.warn('[cards-cache] Lecture disque échouée :', e.message);
    return false;
  }
}

function _saveToDisk() {
  try {
    _ensureCacheDir();
    fs.writeFileSync(CACHE_FILE, JSON.stringify(_cards));
    fs.writeFileSync(META_FILE,  JSON.stringify(_meta));
  } catch (e) {
    console.error('[cards-cache] Écriture disque échouée :', e.message);
  }
}

async function _fetchApi(params) {
  const url = API_BASE + params;
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
    signal:  AbortSignal.timeout(60000), // 60s max
  });
  if (!res.ok) throw new Error(`YGOProdeck ${params} → HTTP ${res.status}`);
  return res.json();
}

function _unesc(str) {
  return str
    .replace(/&amp;/g,  '&')
    .replace(/&lt;/g,   '<')
    .replace(/&gt;/g,   '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#039;/g, "'");
}
