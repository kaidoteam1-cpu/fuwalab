/**
 * search.js — Logique de recherche, filtres et pagination
 * YGO Deck Manager
 *
 * Dépendances globales attendues :
 *   window._allCardsRef, window._activeFmt, window._fmtIds,
 *   window._lang, window._vmode, window._slideDir,
 *   getPrice(card), tc(type), isX(card),
 *   _applyGoatBanlist(cards), _applyEdisonBanlist(cards),
 *   preview(card), pick(card, elL, elG), openTagMenu(card, e),
 *   hideTooltip(), status(msg, type),
 *   A.add(sec, card), A.changePage(dir), A.renderPage(page),
 *   _loadCustomStaples(),
 *   CARD_RATIO (constante rapport h/w d'une carte)
 */

/* ═══════════════════════════════════════════════════════════════
   1. ÉTAT INTERNE
═══════════════════════════════════════════════════════════════ */

const Search = (() => {

  let _gridPageSize = 25; // recalculé dynamiquement par initAdaptiveGrid

  let _allCards   = [];  // toutes les cartes brutes (chargées au démarrage)
  let _filtered   = [];  // résultat après filtres + texte
  let _curPage    = 0;
  let _lastPage   = -1;
  let _firstCardIndex = 0; // index absolu de la 1ère carte affichée — synchronise les vues
  let _loadingAll = false;

  // Référence exposée pour les staples / autres modules
  window._allCardsRef = _allCards;


  /* ═══════════════════════════════════════════════════════════════
     2. UTILITAIRES FILTRES (délégués aux globaux de app.js)
  ═══════════════════════════════════════════════════════════════ */

  // chipsVals et getFilters sont définis globalement dans app.js
  // On les utilise directement (pas de copie locale)

  /** Applique le filtre structurel (hors texte libre) sur un tableau de cartes */
  function applyFilters(cards) {
    const f = getFilters();
    return cards.filter(card => {
      const t = (card.type  || '').toLowerCase();
      const r = (card.race  || '').toLowerCase();

      // ── Genesys : exclure Link Monsters et Pendulum Monsters ──
      if (window._activeFmt === 'genesys') {
        if (t.includes('link')) return false;
        if (t.includes('pendulum')) return false;
      }

      // ── Catégorie (multi-sélection) ──
      if (f.cat.length) {
        const ok = f.cat.some(v =>
          v === 'monster' ? t.includes('monster') && t !== 'token' :
          v === 'spell'   ? t.includes('spell')   :
          v === 'trap'    ? t.includes('trap')     :
          v === 'token'   ? t === 'token'          : false
        );
        if (!ok) return false;
      }

      // ── Type de monstre (multi) ──
      if (f.mtype.length) {
        const mtOk = f.mtype.some(v => {
          const vl = v.toLowerCase();
          if (vl === 'normal monster')    return t.includes('normal')   && t.includes('monster') && !t.includes('effect') && !t.includes('pendulum');
          if (vl === 'effect monster')    return t.includes('effect')   && t.includes('monster');
          if (vl === 'ritual monster')    return t.includes('ritual')   && t.includes('monster');
          if (vl === 'fusion monster')    return t.includes('fusion');
          if (vl === 'synchro monster')   return t.includes('synchro');
          if (vl === 'xyz monster')       return t.includes('xyz');
          if (vl === 'link monster')      return t.includes('link');
          if (vl === 'pendulum')          return t.includes('pendulum');
          if (vl === 'toon monster')      return t.includes('toon');
          if (vl === 'spirit monster')    return t.includes('spirit');
          if (vl === 'union monster')     return t.includes('union');
          if (vl === 'gemini monster')    return t.includes('gemini');
          if (vl === 'tuner monster')     return t.includes('tuner')  && !t.includes('synchro');
          if (vl === 'non-tuner monster') return t.includes('monster') && !t.includes('tuner') && !t.includes('token');
          if (vl === 'flip monster')      return t.includes('flip');
          return t.includes(vl);
        });
        if (!mtOk) return false;
      }

      // ── Sous-type Magie (multi) ──
      if (f.stype.length) {
        const stOk = f.stype.some(v => { const vl = v.toLowerCase(); return r === vl || t.includes(vl); });
        if (!stOk) return false;
      }

      // ── Sous-type Piège (multi) ──
      if (f.ttype.length) {
        const ttOk = f.ttype.some(v => { const vl = v.toLowerCase(); return r === vl || t.includes(vl); });
        if (!ttOk) return false;
      }

      // ── Attribut ──
      if (f.attr.length   && !f.attr.includes((card.attribute || '').toUpperCase())) return false;
      // ── Race ──
      if (f.race.length   && !f.race.some(v => r === v.toLowerCase()))              return false;
      // ── Niveau / Rang / Link ──
      if (f.level.length) {
        const t = (card.type||'').toLowerCase();
        const isXyz = t.includes('xyz');
        // XYZ sans rang : rank est strictement null ou undefined dans l'API
        const isRanklessXyz = isXyz && card.rank == null && card.level == null;
        // Valeur normale du niveau/rang
        const cardLvl = card.level != null ? String(card.level)
                      : card.rank  != null ? String(card.rank)
                      : card.linkval != null ? String(card.linkval)
                      : null;
        if (isRanklessXyz && f.level.includes('0')) {
          // XYZ sans rang → match si le filtre contient '0'
        } else if (cardLvl === null || !f.level.includes(cardLvl)) {
          return false;
        }
      }
      if (f.linkVal.length && !f.linkVal.includes(String(card.linkval || '')))       return false;
      if (f.scale.length  && !f.scale.includes(String(card.scale || '')))            return false;

      // ── Extension ──
      if (f.set) {
        const sets = (card.card_sets || []).map(s => (s.set_name || '').toLowerCase());
        if (!sets.includes(f.set)) return false;
      }

      // ── ATK / DEF ──
      if (f.atkMin !== null && (card.atk == null || card.atk < f.atkMin)) return false;
      if (f.atkMax !== null && (card.atk == null || card.atk > f.atkMax)) return false;
      if (f.defMin !== null && (card.def == null || card.def < f.defMin)) return false;
      if (f.defMax !== null && (card.def == null || card.def > f.defMax)) return false;

      // ── Banlists ──
      if (f.banTcg    && (card.banlist_info || {}).ban_tcg  !== f.banTcg)    return false;
      if (f.banOcg    && (card.banlist_info || {}).ban_ocg  !== f.banOcg)    return false;
      if (f.banGoat   && (card._banGoat   || '') !== f.banGoat)              return false;
      if (f.banMd     && (card._banMd || '') !== f.banMd)         return false;
      if (f.mdRarity && f.mdRarity.length) {
        const _mdNorm = {'N':'Common','R':'Rare','SR':'Super Rare','UR':'Ultra Rare'};
        const cardR = card.md_rarity || '';
        const match = f.mdRarity.some(v => (v === cardR) || (_mdNorm[v] === cardR));
        if (!match) return false;
      }
      if (f.banMd     && (card._banMd || '') !== f.banMd)         return false;
      if (f.mdRarity && f.mdRarity.length) {
        const _mdNorm = {'N':'Common','R':'Rare','SR':'Super Rare','UR':'Ultra Rare'};
        const cardR = card.md_rarity || '';
        const match = f.mdRarity.some(v => (v === cardR) || (_mdNorm[v] === cardR));
        if (!match) return false;
      }
      if (f.banEdison && (card._banEdison || '') !== f.banEdison)            return false;

      // ── Master Duel rarity filter ──
      if (f.mdRarity && f.mdRarity.length) {
        const _mdNorm = {'N':'Common','R':'Rare','SR':'Super Rare','UR':'Ultra Rare'};
        const cardR = card.md_rarity || '';
        const match = f.mdRarity.some(v => (v === cardR) || (_mdNorm[v] === cardR));
        if (!match) return false;
      }

      // ── Genesys DP min/max ──
      if ((f.dpMin !== null || f.dpMax !== null)) {
        const dp = card.genesys_points ?? (typeof GenesysDP !== 'undefined' ? GenesysDP.getDP(card) : 0);
        if (f.dpMin !== null && dp < f.dpMin) return false;
        if (f.dpMax !== null && dp > f.dpMax) return false;
      }

      // ── Format légal ──
      if (f.format) {
        const ids = window._fmtIds && window._fmtIds[f.format];
        if (ids && ids.size > 0 && !ids.has(card.id)) {
          // TCG/OCG : inclure quand même les cartes avec une date de sortie connue
          // (annoncées mais pas encore sorties)
          if (f.format === 'tcg' || f.format === 'ocg') {
            const misc = card.misc_info?.[0] || {};
            const hasDate = f.format === 'ocg'
              ? (misc.ocg_date || misc.tcg_date)
              : (misc.tcg_date || misc.ocg_date);
            if (!hasDate) return false;
            // A une date → carte annoncée, on la garde
          } else {
            return false;
          }
        }
        // Si pas encore chargé → on laisse passer (chargement en cours)
      }

      // ── Tags ──
      if (f.tags && f.tags.length) {
        if (!card._tags || !f.tags.some(tag => card._tags.includes(tag))) return false;
      }

      // ── Prix ──
      if (f.priceMin !== null && getPrice(card) < f.priceMin) return false;
      if (f.priceMax !== null && getPrice(card) > f.priceMax) return false;

      return true;
    });
  }


  /* ═══════════════════════════════════════════════════════════════
     3. TRI
  ═══════════════════════════════════════════════════════════════ */

  /** Retourne le timestamp de sortie d'une carte selon le format actif */
  function _cardDate(c) {
    const fmt = window._activeFmt || 'tcg';
    const misc = c.misc_info?.[0] || {};
    // OCG → ocg_date en priorité, TCG → tcg_date, sinon l'autre
    const d = fmt === 'ocg'
      ? (misc.ocg_date || misc.tcg_date)
      : (misc.tcg_date || misc.ocg_date);
    if (d) return new Date(d).getTime();
    // Fallback sur les dates de sets
    const dates = (c.card_sets || [])
      .map(s => s.set_release_date ? new Date(s.set_release_date).getTime() : 0)
      .filter(v => v > 0);
    return dates.length ? Math.min(...dates) : 0;
  }

  /** Trie `_filtered` en place selon le critère de l'UI */
  function _sortFiltered() {
    const sb = getFilters().sortBy || 'name';
    switch (sb) {
      case 'price-asc':   _filtered.sort((a, b) => getPrice(a) - getPrice(b)); break;
      case 'price-desc':  _filtered.sort((a, b) => getPrice(b) - getPrice(a)); break;
      case 'atk-asc':     _filtered.sort((a, b) => (a.atk || 0) - (b.atk || 0)); break;
      case 'atk-desc':    _filtered.sort((a, b) => (b.atk || 0) - (a.atk || 0)); break;
      case 'def-asc':     _filtered.sort((a, b) => (a.def || 0) - (b.def || 0)); break;
      case 'def-desc':    _filtered.sort((a, b) => (b.def || 0) - (a.def || 0)); break;
      case 'name-asc':    _filtered.sort((a, b) => (a._frName || a.name || '').localeCompare(b._frName || b.name || '')); break;
      case 'name-desc':   _filtered.sort((a, b) => (b._frName || b.name || '').localeCompare(a._frName || a.name || '')); break;
      case 'level-desc':
        _filtered = _filtered.filter(c => { const t = (c.type || '').toLowerCase(); return t.includes('monster') && !t.includes('token'); });
        _filtered.sort((a, b) => (b.level || b.rank || b.linkval || 0) - (a.level || a.rank || a.linkval || 0));
        break;
      case 'level-asc':
        _filtered = _filtered.filter(c => { const t = (c.type || '').toLowerCase(); return t.includes('monster') && !t.includes('token'); });
        _filtered.sort((a, b) => (a.level || a.rank || a.linkval || 0) - (b.level || b.rank || b.linkval || 0));
        break;
      case 'date-desc':   _filtered.sort((a, b) => _cardDate(b) - _cardDate(a)); break;
      case 'date-asc':    _filtered.sort((a, b) => _cardDate(a) - _cardDate(b)); break;
      case 'dp-asc':  _filtered.sort((a,b)=>(a.genesys_points??0)-(b.genesys_points??0)); break;
      case 'dp-desc': _filtered.sort((a,b)=>(b.genesys_points??0)-(a.genesys_points??0)); break;
    }
  }


  /* ═══════════════════════════════════════════════════════════════
     4. RECHERCHE PRINCIPALE (locale + fallback API)
  ═══════════════════════════════════════════════════════════════ */

  // Proxy local — évite le hotlinking direct vers ygoprodeck
  const _PROXY   = '/api/proxy?url=';
  const _API_RAW = 'https://db.ygoprodeck.com/api/v7/cardinfo.php';
  // Helper : construit l'URL proxifiée correctement
  const API_BASE = { toString() { return _API_RAW; } }; // garde compat toString
  function _proxyUrl(base, params) {
    const full = params ? base + (params.startsWith('?') ? params : '?' + params) : base;
    return _PROXY + encodeURIComponent(full);
  }

  /** Appel API générique */
  async function _apiq(params) {
    try {
      const r = await fetch(_proxyUrl(_API_RAW, '?' + new URLSearchParams(params)));
      if (!r.ok) return [];
      const d = await r.json();
      const cards = d.data || [];
      // Décoder les entités HTML dans les noms (l'API YGOProDeck encode & → &amp;)
      cards.forEach(c => {
        if (c.name)  c.name  = unescHtml(c.name);
        if (c.desc)  c.desc  = unescHtml(c.desc);
      });
      return cards;
    } catch {
      return [];
    }
  }

  /**
   * Recherche via l'API YGOProDeck (fallback quand les cartes ne sont pas encore chargées).
   * Supporte les modes : auto, archetype, en, fr
   */
  async function _searchAPI(q, smode) {
    let cards = [], meth = '';

    if (smode === 'archetype') {
      cards = await _apiq({ archetype: q });
      // Enrichissement FR en parallèle
      try {
        const [frArch, frFname] = await Promise.all([
          _apiq({ archetype: q, language: 'fr' }),
          _apiq({ fname: q,     language: 'fr' }),
        ]);
        const frMap = new Map();
        [...frArch, ...frFname].forEach(c => frMap.set(c.id, c));
        cards = cards.map(c => {
          const fr = frMap.get(c.id);
          return fr ? { ...c, _frName: fr.name, _frDesc: fr.desc } : c;
        });
      } catch (_) {}
      meth = 'archétype';

    } else if (smode === 'en') {
      cards = await _apiq({ fname: q });
      meth  = 'anglais';

    } else if (smode === 'fr') {
      cards = await _apiq({ fname: q, language: 'fr' });
      if (!cards.length) { cards = await _apiq({ fname: q }); meth = 'anglais (fallback)'; }
      else meth = 'français';

    } else {
      // AUTO : archétype → nom exact EN → fname EN+FR fusionnés
      cards = await _apiq({ archetype: q });
      if (cards.length) {
        meth = 'archétype';
      } else {
        cards = await _apiq({ name: q });
        if (cards.length) {
          meth = 'nom exact';
        } else {
          const [en, fr] = await Promise.all([
            _apiq({ fname: q }),
            _apiq({ fname: q, language: 'fr' }),
          ]);
          const map = new Map();
          en.forEach(c => map.set(c.id, c));
          fr.forEach(c => {
            if (map.has(c.id)) {
              map.set(c.id, { ...map.get(c.id), _frName: c.name, _frDesc: c.desc });
            } else {
              map.set(c.id, c);
            }
          });
          cards = [...map.values()];
          meth  = `anglais+français (${en.length}+${fr.length} fusionnés)`;
        }
      }
    }

    return { cards, meth };
  }

  /**
   * Point d'entrée principal pour la recherche.
   * Utilise la base locale si elle est chargée, sinon l'API.
   */
  async function search(smode = 'auto') {
    const q = document.getElementById('sin').value.trim();

    // Recherche locale instantanée si les cartes sont en mémoire
    if (_allCards.length > 0) {
      applyAndRender(true);
      return;
    }

    // Fallback API
    if (!q) return;
    status('⏳ Recherche en cours…');
    document.getElementById('res-g').innerHTML = '';
    document.getElementById('res').innerHTML   = '';
    document.getElementById('phc').textContent = '…';

    try {
      const { cards, meth } = await _searchAPI(q, smode);
      window._lastCards = cards;
      window._lastMeth  = meth;
      const filtered = applyFilters(cards);
      _renderPageCards(filtered);
      document.getElementById('phc').textContent = filtered.length;
      status('✓ ' + filtered.length + ' résultat(s) — ' + meth);
    } catch (_) {
      status('❌ Erreur réseau', 'err');
    }
  }


  /* ═══════════════════════════════════════════════════════════════
     5. CHARGEMENT INITIAL DE TOUTES LES CARTES
  ═══════════════════════════════════════════════════════════════ */

  const CARDS_CACHE_TTL = 24 * 60 * 60 * 1000; // 24h
  const IDB_NAME    = 'ygo-cache';
  const IDB_VERSION = 1;
  const IDB_STORE   = 'cards';

  function _openIDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = e => {
        e.target.result.createObjectStore(IDB_STORE, { keyPath: 'key' });
      };
      req.onsuccess = e => resolve(e.target.result);
      req.onerror   = () => reject(req.error);
    });
  }

  async function _loadCardsFromCache() {
    try {
      const db  = await _openIDB();
      const tx  = db.transaction(IDB_STORE, 'readonly');
      const rec = await new Promise((res, rej) => {
        const r = tx.objectStore(IDB_STORE).get('allCards');
        r.onsuccess = () => res(r.result);
        r.onerror   = () => rej(r.error);
      });
      db.close();
      if (!rec) return null;
      if (Date.now() - rec.ts > CARDS_CACHE_TTL) return null;
      return rec.data;
    } catch(e) {
      console.warn('[CACHE] IndexedDB lecture échouée :', e);
      return null;
    }
  }

  async function _saveCardsToCache(cards) {
    try {
      const db = await _openIDB();
      const tx = db.transaction(IDB_STORE, 'readwrite');
      await new Promise((res, rej) => {
        const r = tx.objectStore(IDB_STORE).put({ key: 'allCards', data: cards, ts: Date.now() });
        r.onsuccess = () => res();
        r.onerror   = () => rej(r.error);
      });
      db.close();
    } catch(e) {
      console.warn('[CACHE] IndexedDB écriture échouée :', e);
    }
  }


  /* ═══════════════════════════════════════════════════════════════
     PRÉCHARGEMENT IMAGES EN ARRIÈRE-PLAN
     Lance silencieusement le cache de toutes les images
     sans bloquer l'UI, avec throttle pour ne pas surcharger
  ═══════════════════════════════════════════════════════════════ */
  let _preloadAbort = null;

  async function _preloadAllImages(cards) {
    // Ne précharger que si le SW est actif (cache dispo)
    if (!('caches' in window)) return;
    const cacheExists = await caches.has('ygo-images-v1');
    // On vérifie combien d'images sont déjà en cache
    let alreadyCached = 0;
    if (cacheExists) {
      const cache = await caches.open('ygo-images-v1');
      alreadyCached = (await cache.keys()).length;
    }
    // Si toutes les images sont déjà là, rien à faire
    if (alreadyCached >= cards.length) return;

    console.log('[PRELOAD] Démarrage préchargement images (' + (cards.length - alreadyCached) + ' restantes)');

    _preloadAbort = new AbortController();
    const signal = _preloadAbort.signal;
    let count = 0;

    for (const card of cards) {
      if (signal.aborted) break;
      const url = card.card_images?.[0]?.image_url_small;
      if (!url) continue;

      // Fetch via proxy — le SW va intercepter et mettre en cache
      try {
        await fetch('/api/proxy?url=' + encodeURIComponent(url), { signal, priority: 'low' });
      } catch { break; } // AbortError ou réseau KO → on arrête

      count++;
      // Throttle : 50ms entre chaque image pour ne pas saturer
      // + pause de 2s toutes les 100 images
      if (count % 100 === 0) {
        await new Promise(r => setTimeout(r, 2000));
      } else {
        await new Promise(r => setTimeout(r, 50));
      }
    }
  }

  /* Injecte md_rarity depuis le cache window._mdRarity sur les cartes */
  function _injectMdRarity(cards){
    const map = window._mdRarity;
    if(!map) return;
    cards.forEach(c => { if(map[c.id]) c.md_rarity = map[c.id]; });
  }



  async function loadAllCards() {
    if (_loadingAll) return;
    _loadingAll = true;

    const loader = document.getElementById('res-g-loader');
    if (loader) loader.classList.add('visible');

    // ── 1. Cache IndexedDB local (instantané, TTL 24h) ──
    const cached = await _loadCardsFromCache();
    if (cached) {
      status('⚡ Cartes chargées depuis le cache local', 'ok');
      _allCards           = cached;
      window._allCardsRef = _allCards;
      window._mdRarity    = {};
      _allCards.forEach(c => { if (c.md_rarity) window._mdRarity[c.id] = c.md_rarity; });
      window.dispatchEvent(new CustomEvent('ygo:cards-ready', { detail: { count: _allCards.length } }));
      _applyGoatBanlist(_allCards);
      _applyEdisonBanlist(_allCards);
      _applyMdBanlist(_allCards);
      _loadCustomStaples();
      buildSetSelect();
      applyAndRender();
      if (loader) loader.classList.remove('visible');
      _loadingAll = false;
      return;
    }

    // ── 2. Cache serveur /api/cards (1 seule requête, données enrichies côté serveur) ──
    status('⏳ Chargement des cartes…');
    try {
      // Retry automatique si le serveur répond 503 (cache en cours de construction)
      let res, attempts = 0;
      while (attempts < 10) {
        res = await fetch('/api/cards');
        if (res.status !== 503) break;
        attempts++;
        status('⏳ Cache serveur en cours de construction… (' + attempts + '/10)');
        await new Promise(r => setTimeout(r, 3000)); // attendre 3s entre chaque essai
      }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const json = await res.json();

      _allCards           = json.data || [];
      window._allCardsRef = _allCards;
      if (!_allCards.length) throw new Error('0 cartes reçues du serveur');

      // Reconstruire _mdRarity en mémoire depuis les données déjà enrichies
      window._mdRarity = {};
      _allCards.forEach(c => { if (c.md_rarity) window._mdRarity[c.id] = c.md_rarity; });

      window.dispatchEvent(new CustomEvent('ygo:cards-ready', { detail: { count: _allCards.length } }));

      // Banlists rétro (calculées localement, pas dans l'API)
      _applyGoatBanlist(_allCards);
      _applyEdisonBanlist(_allCards);
      _applyMdBanlist(_allCards);

      // Sauvegarder en IndexedDB pour les prochaines visites
      await _saveCardsToCache(_allCards);

      _loadCustomStaples();
      status('✓ ' + _allCards.length + ' cartes chargées', 'ok');
      buildSetSelect();
      applyAndRender();

    } catch (e) {
      console.error('[loadAllCards]', e);
      // Fallback : essayer directement YGOProdeck si le serveur est KO
      try {
        status('⚠ Serveur indisponible, chargement direct…');
        const r    = await fetch(_proxyUrl(_API_RAW, '?misc=yes'));
        const data = await r.json();
        _allCards           = data.data || [];
        window._allCardsRef = _allCards;
        _allCards.forEach(c => { if (c.name) c.name = unescHtml(c.name); if (c.desc) c.desc = unescHtml(c.desc); });
        window._mdRarity = {};
        _allCards.forEach(c => { const m = c.misc_info?.[0]; if (m?.md_rarity) { c.md_rarity = m.md_rarity; window._mdRarity[c.id] = m.md_rarity; } });
        window.dispatchEvent(new CustomEvent('ygo:cards-ready', { detail: { count: _allCards.length } }));
        _applyGoatBanlist(_allCards); _applyEdisonBanlist(_allCards); _applyMdBanlist(_allCards);
        _loadCustomStaples(); buildSetSelect(); applyAndRender();
        status('✓ ' + _allCards.length + ' cartes chargées (fallback)', 'ok');
      } catch (e2) {
        console.error('[loadAllCards fallback]', e2);
        status('❌ Erreur chargement des cartes', 'err');
      }
    }

    if (loader) loader.classList.remove('visible');
    _loadingAll = false;
  }

  /** Peuple le <select> des extensions à partir de _allCards */
  function buildSetSelect() {
    const sel = document.getElementById('f-set');
    if (!sel) return;
    const sets = new Set();
    _allCards.forEach(card => (card.card_sets || []).forEach(s => { if (s.set_name) sets.add(s.set_name); }));
    const sorted = [...sets].sort((a, b) => a.localeCompare(b));
    while (sel.options.length > 1) sel.remove(1);
    sorted.forEach(name => {
      const opt = document.createElement('option');
      opt.value = name; opt.textContent = name;
      sel.appendChild(opt);
    });
  }


  /* ═══════════════════════════════════════════════════════════════
     6. APPLIQUER FILTRES + RENDU PAGINÉ
  ═══════════════════════════════════════════════════════════════ */

  /**
   * Recalcule `_filtered` (filtres + texte libre + tri) puis affiche la page demandée.
   * @param {boolean} resetPage  Revenir à la page 0 (true par défaut)
   */
  function applyAndRender(resetPage = true) {
    if (resetPage) {
      _curPage = 0;
      _firstCardIndex = 0;
    } else {
      // Recalculer la page correcte depuis l'index absolu mémorisé
      // pour que la 1ère carte reste la même après un changement de vue
      const ps = _pageSize();
      _curPage = Math.floor(_firstCardIndex / ps);
    }

    const q = document.getElementById('sin').value.trim().toLowerCase();

    // 1. Filtres structurels
    _filtered = applyFilters(_allCards);

    // 2. Texte libre (nom FR / EN, archétype, description)
    // + recherche translittérée FR→EN mot par mot
    if (q) {
      const _tWords = _translateQuery(q); // mots traduits en anglais
      _filtered = _filtered.filter(card => {
        const name   = (card._frName || card.name || '').toLowerCase();
        const enName = (card.name    || '').toLowerCase();
        const arch   = (card.archetype || '').toLowerCase();
        const frDesc = (card._frDesc || '').toLowerCase();
        const enDesc = (card.desc    || '').toLowerCase();
        // Recherche exacte (chaîne complète)
        if (name.includes(q) || enName.includes(q) || arch.includes(q)
            || frDesc.includes(q) || enDesc.includes(q)) return true;
        // Recherche mot par mot traduit — chaque mot doit être présent dans enName ou arch
        if (_tWords.length > 0) {
          const allInEn   = _tWords.every(w => enName.includes(w));
          const allInArch = _tWords.every(w => arch.includes(w));
          const allInDesc = _tWords.every(w => enDesc.includes(w));
          if (allInEn || allInArch || allInDesc) return true;
        }
        return false;
      });
    }

    // 3. Tri
    _sortFiltered();

    renderPage(_curPage);
  }

  /** Taille de page selon le mode de vue courant */
  function _pageSize() {
    const mode = window._vmode || 'grid';
    if (mode === 'grid') return _gridPageSize;
    return _calcListPageSize(mode);
  }

  /**
   * Calcule combien de cartes tiennent EXACTEMENT dans le panneau,
   * en mesurant la hauteur réelle d'un item dans le DOM si possible.
   */
  function _calcListPageSize(mode) {
    const panel = document.getElementById('panel-results');
    if (!panel) return 10;
    const pagination = document.getElementById('sh-pagination');
    const pagH   = pagination ? pagination.offsetHeight : 48;
    const availH = panel.clientHeight - pagH;
    if (availH <= 0) return 10;

    // Mesurer un item réel si présent, sinon estimation selon zoom
    const selector = mode === 'list' ? '.ri' : '.rm-card';
    const sample   = document.querySelector(selector);
    let itemH;
    if (sample) {
      itemH = sample.getBoundingClientRect().height;
    } else {
      // Estimation selon le zoom courant
      const zoomState = window._zoomState && window._zoomState[mode];
      if (zoomState) {
        const imgW = zoomState.steps[zoomState.idx];
        itemH = mode === 'list' ? imgW * 1.44 + 16 : imgW * 1.44 + 4;
      } else {
        itemH = mode === 'list' ? 62 : 36;
      }
    }
    return Math.max(1, Math.floor(availH / itemH));
  }

  /** Affiche la page `page` de `_filtered` */
  function renderPage(page) {
    const dir = page > _lastPage ? 1 : page < _lastPage ? -1 : 0;
    _lastPage = page;
    _curPage  = page;

    const PS       = _pageSize();
    const start    = page * PS;
    _firstCardIndex = start; // mémoriser l'index absolu
    const pageCards = _filtered.slice(start, start + PS);
    const totalPages = Math.max(1, Math.ceil(_filtered.length / PS));

    // Vider et afficher uniquement le bon container
    const _rv = window._vmode || 'grid';
    const _rg = document.getElementById('res-g');
    const _rl = document.getElementById('res');
    const _rm = document.getElementById('res-m');
    if (_rg) { _rg.innerHTML = ''; _rg.style.display = _rv==='grid'    ? 'grid' : 'none'; _rg.style.flex = _rv==='grid' ? '1' : ''; }
    if (_rl) { _rl.innerHTML = ''; _rl.style.display = _rv==='list'    ? 'flex' : 'none'; _rl.style.flex = _rv==='list' ? '1' : ''; }
    if (_rm) { _rm.innerHTML = ''; _rm.style.display = _rv==='minimal' ? 'flex' : 'none'; _rm.style.flex = _rv==='minimal' ? '1' : ''; }

    window._slideDir = dir;
    _renderPageCards(pageCards);

    // Compteur
    const from = _filtered.length ? start + 1 : 0;
    const to   = Math.min(start + PS, _filtered.length);
    document.getElementById('phc').textContent = from + '-' + to + ' / ' + _filtered.length;
    status(_filtered.length + ' carte(s) trouvée(s)');

    updatePagination(page, totalPages);

    // Scroll haut dans chaque conteneur
    ['res-g', 'res', 'res-m'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.scrollTop = 0;
    });

    // Les containers scrollent naturellement (flex:1 + overflow-y:auto)
  }

  /** Retire les items qui débordent du panneau après rendu réel */
  function _trimOverflow(mode, page) {
    const panel    = document.getElementById('panel-results');
    const pagination = document.getElementById('sh-pagination');
    if (!panel) return;
    const pagH   = pagination ? pagination.offsetHeight : 48;
    const availH = panel.clientHeight - pagH;
    const selector  = mode === 'list' ? '.ri' : '.rm-card';
    const container = mode === 'list'
      ? document.getElementById('res')
      : document.getElementById('res-m');
    if (!container) return;

    const items = Array.from(container.querySelectorAll(selector));
    if (!items.length) return;

    // Mesurer la hauteur réelle de chaque item et supprimer ceux qui dépassent
    let usedH = 0;
    let kept  = 0;
    for (const item of items) {
      const h = item.getBoundingClientRect().height;
      if (usedH + h > availH + 1) {
        item.remove();
      } else {
        usedH += h;
        kept++;
      }
    }

    // Mettre à jour la pagination si on a retiré des items
    if (kept < items.length) {
      // Mémoriser la vraie taille pour les prochains calculs
      if (items[0]) {
        const key = mode === 'list' ? 'list' : 'minimal';
        window._measuredItemH = window._measuredItemH || {};
        window._measuredItemH[key] = items[0].getBoundingClientRect().height;
      }
      const PS = kept || 1;
      const totalPages = Math.max(1, Math.ceil(_filtered.length / PS));
      updatePagination(page, totalPages);
    }
  }



  function _mdRarityBadgeHtml(card){
    const mdR = card.md_rarity || window._mdRarity?.[card.id] || '';
    if(!mdR) return '';
    const _mdMap = {'Normal':'N','Common':'N','Rare':'R','Super Rare':'SR','Ultra Rare':'UR'};
    const key = _mdMap[mdR] || mdR;
    return `<img src="/assets/img/MD/${key}.png" title="${mdR}" style="width:18px;height:18px;object-fit:contain;flex-shrink:0" onerror="this.style.display='none'">`;
  }

  function _genesysDpBadgeHtml(card){
    const dp = card.genesys_points ?? (typeof GenesysDP !== 'undefined' ? GenesysDP.getDP(card) : 0);
    if(!dp) return '';
    return `<span style="background:#7c3aed;color:#fff;font-size:8px;font-weight:800;padding:1px 5px;border-radius:8px;flex-shrink:0">${dp}</span>`;
  }
  /* ═══════════════════════════════════════════════════════════════
     7. RENDU DES CARTES (grille / liste / minimal)
  ═══════════════════════════════════════════════════════════════ */

  /** Crée le badge de banlist en DOM */
  function _makeBanBadge(banVal, label) {
    if (!banVal) return null;
    const cls = (banVal === 'Forbidden' || banVal === 'Banned') ? 'banned'
              : banVal === 'Limited'      ? 'limited'
              : banVal === 'Semi-Limited' ? 'semi' : '';
    if (!cls) return null;
    const b = document.createElement('div');
    b.className = 'dc-ban-badge ' + cls;
    b.textContent = (banVal === 'Forbidden' || banVal === 'Banned') ? '✕' : banVal === 'Limited' ? '1' : '2';
    b.title = label + ': ' + banVal;
    return b;
  }

  /** Crée les badges de tag pour une carte */
  function _tagBadgesHtml(card, small = true) {
    if (!card._tags || !card._tags.length) return '';
    const sz  = small ? '12px' : '14px';
    const pad = small ? '1px 3px' : '1px 4px';
    const labels = window.TAG_LABELS || {};
    return card._tags.map(t => {
      const lbl = (labels[t] || t).replace(/^[^\s]+\s/, '');
      return `<span title="${lbl}" style="background:rgba(0,0,0,.75);display:inline-flex;align-items:center;padding:${pad};border-radius:2px;border-left:2px solid ${(window.TAG_COLORS_HEX||{})[t]||'#666'}"><img src="/assets/img/tags/${t}.png" style="width:${sz};height:${sz};object-fit:contain;display:block;background:transparent" onerror="this.style.display='none'"></span>`;
    }).join('');
  }

  /** Ajoute les animations de slide sur un élément */
  function _addSlideAnim(el, ci, delay) {
    if (window._slideDir === 0) return;
    const cls = window._slideDir > 0 ? 'slide-r' : 'slide-l';
    el.classList.add(cls);
    el.style.animationDelay = (ci * delay) + 'ms';
    el.addEventListener('animationend', () => { el.classList.remove(cls); el.style.animationDelay = ''; }, { once: true });
  }

  /**
   * Rend les cartes dans les trois conteneurs (grille, liste, minimal).
   * @param {Array} cards  Tableau de cartes à afficher
   */
  function _renderPageCards(cards) {
    const resG = document.getElementById('res-g');
    const resL = document.getElementById('res');
    const resM = document.getElementById('res-m');
    const lang = window._lang || 'fr';

    const fmt = window._activeFmt;

    // Dépiler les arts alternatifs : chaque art UNIQUE devient une entrée séparée
    // Déduplication par URL pour ignorer les réimpressions avec le même artwork
    const entries = [];
    cards.forEach(c => {
      const imgs = c.card_images || [];
      if(imgs.length <= 1){
        entries.push({ c, artIdx: 0, artNum: 0 });
      } else {
        const seenUrls = new Set();
        let artNum = 0;
        imgs.forEach((img, idx) => {
          const urlKey = (img.image_url || '').replace(/[^0-9]/g, '').slice(-8);
          if(!seenUrls.has(urlKey)){
            seenUrls.add(urlKey);
            entries.push({ c, artIdx: idx, artNum: artNum++ });
          }
        });
      }
    });

    entries.forEach(({ c, artIdx, artNum }, ci) => {
      const col  = tc(c.type);
      const name = lang === 'en' ? c.name : (c._frName || c.name);
      const artSuffix = artNum > 0 ? ` (Art ${artNum + 1})` : '';
      const img  = imgProxy(c.card_images?.[artIdx]?.image_url_small || c.card_images?.[0]?.image_url_small || '');

      // ── Résoudre valeur de banlist selon format actif ──
      const bi      = c.banlist_info || {};
      const banVal  = fmt === 'goat'       ? c._banGoat
                    : fmt === 'edison'     ? c._banEdison
                    : fmt === 'genesys'    ? null
                    : fmt === 'masterduel' ? (c._banMd || null)
                    : (bi.ban_tcg || c._banGoat);
      const banLbl  = fmt === 'goat'       ? 'Goat'
                    : fmt === 'edison'     ? 'Edison'
                    : fmt === 'masterduel' ? 'MD' : 'TCG';

      // Variante de carte avec l'art sélectionné en [0] — le reste du code utilise [0] partout
      const cardVariant = artIdx === 0 ? c : Object.assign(Object.create(Object.getPrototypeOf(c)), c, {
        card_images: [c.card_images[artIdx], ...c.card_images.filter((_, i) => i !== artIdx)]
      });
      const displayName = artNum > 0 ? `${name} (Art ${artNum + 1})` : name;

      /* ── VUE GRILLE ── */
      const elWrap = document.createElement('div');
      elWrap.className = 'rg-wrap';
      const el = document.createElement('div');
      el.className = 'rg';
      el.dataset.cardid = c.id;
      el.dataset.tt     = '1';
      el.title          = displayName;
      const _deckForCount = typeof A !== 'undefined' && A.getDeck ? A.getDeck() : null;
      const _copies = _deckForCount ? [...(_deckForCount.main||[]),...(_deckForCount.extra||[]),...(_deckForCount.side||[])].filter(dc=>dc.id===c.id).length : 0;
      el.innerHTML = `<img src="${img}" alt="${displayName.replace(/"/g, '')}" onerror="this.src=''" style="border-bottom:3px solid ${col};box-sizing:border-box"><div class="rg-footer" style="background:${col}18;border-top:3px solid ${col}"><div class="rg-name">${displayName}</div><div class="rg-type" style="color:${col}">${c.type || ''}</div></div>${artNum > 0 ? '<div style="position:absolute;top:3px;left:3px;background:var(--blue);color:#fff;font-size:8px;font-weight:800;padding:1px 5px;border-radius:8px;z-index:3;pointer-events:none">Art ' + (artNum+1) + '</div>' : ''}${_copies > 0 ? `<div class="rg-deck-counter" style="position:absolute;bottom:0;left:0;right:0;text-align:center;font-size:10px;font-weight:900;color:#fff;background:rgba(0,0,0,.65);padding:2px 0;pointer-events:none;z-index:4;letter-spacing:.5px">${_copies}/3</div>` : ''}`;
      elWrap.appendChild(el);

      el.addEventListener('mouseenter', () => window.preview && window.preview(cardVariant));
      el.addEventListener('click',      () => window.pick && window.pick(cardVariant, null, el));
      el.addEventListener('dblclick',   e => { e.stopPropagation(); window.A && window.A.add(isX(c) ? 'extra' : 'main', cardVariant); });
      el.addEventListener('contextmenu',e => { e.preventDefault(); if(window._tagMode){ window.openTagMenu && openTagMenu(c, e); } else { window.A && window.A.add(isX(c)?'extra':'main', cardVariant); } });
      // draggable sur elWrap — el.draggable=false pour bloquer le drag natif Chrome sur <img>
      el.draggable = false;
      elWrap.draggable = true;
      elWrap.addEventListener('dragstart', ev => {
        ev.dataTransfer.effectAllowed = 'copy';
        ev.dataTransfer.setData('text/plain', String(c.id));
        window._dragSearchCard = cardVariant;
        window._isDraggingInternal = true;
        el.style.opacity = '.5';
      });
      elWrap.addEventListener('dragend', () => {
        el.style.opacity = '';
        window._dragSearchCard = null;
        window._isDraggingInternal = false;
        window.hideTooltip && hideTooltip();
      });
      _addSlideAnim(elWrap, ci, 12);

      // Badge banlist / Genesys DP / MD rarity
      el.style.position = 'relative';
      if (fmt === 'genesys') {
        const dp = c.genesys_points ?? (typeof GenesysDP !== 'undefined' ? GenesysDP.getDP(c) : 0);
        if (dp) {
          const b = document.createElement('div');
          b.style.cssText = 'position:absolute;top:2px;right:2px;background:#7c3aed;color:#fff;font-size:8px;font-weight:800;padding:2px 5px;border-radius:10px;z-index:3;pointer-events:none;line-height:1.2';
          b.textContent = dp;
          b.title = 'Genesys: ' + dp + ' DP';
          el.appendChild(b);
        }
      } else {
        // Badge banlist normal (TCG/OCG/Goat/Edison)
        if (fmt !== 'masterduel') {
          const badge = _makeBanBadge(banVal, banLbl);
          if (badge) { badge.style.cssText = 'position:absolute;top:2px;right:2px;z-index:3'; el.appendChild(badge); }
        }
        // Badge rareté MD (PNG) sur le wrapper
        if (fmt === 'masterduel') {
          const mdR = c.md_rarity || window._mdRarity?.[c.id] || '';
          if (mdR) {
            const mdBadge = document.createElement('img');
            const _mdMap = {'Normal':'N','Common':'N','Rare':'R','Super Rare':'SR','Ultra Rare':'UR'};
            mdBadge.src = '/assets/img/MD/' + (_mdMap[mdR] || mdR) + '.png';
            mdBadge.title = mdR;
            mdBadge.className = 'rg-md-badge';
            mdBadge.onerror = function(){ this.style.display='none'; };
            elWrap.appendChild(mdBadge);
          }
          // Badge ban MD depuis l'API (haut gauche)
          const banMdBadge = _makeBanBadge(c._banMd || null, 'MD');
          if (banMdBadge) { banMdBadge.style.cssText = 'position:absolute;top:2px;left:2px;z-index:3'; el.appendChild(banMdBadge); }
        }
      }

      // Badges tags
      if (c._tags && c._tags.length) {
        const tb = document.createElement('div');
        tb.className = 'rg-tag-badges';
        tb.innerHTML = _tagBadgesHtml(c, true);
        el.appendChild(tb);
      }

      resG.appendChild(elWrap);

      /* ── VUE LISTE ── */
      const px     = getPrice(c);
      const pxStr  = px > 0 ? `<span style="color:var(--green);font-size:9px;font-weight:700;margin-left:auto">${px.toFixed(2)}€</span>` : '';
      const li = document.createElement('div');
      li.className    = 'ri';
      li.dataset.cardid = c.id;
      li.dataset.tt   = '1';
      li.innerHTML    =
        `<img class="ri-img" src="${img}" alt="" onerror="this.style.display='none'">` +
        `<div style="flex:1;min-width:0">` +
          `<div class="ri-name" style="display:flex;align-items:center;gap:4px;flex-wrap:wrap">${esc(name)}${!window._hideTagIcons && c._tags && c._tags.length ? c._tags.map(t=>{const lbl=((window.TAG_LABELS||{})[t]||'').replace(/^[^\s]+\s/,'');return '<span title="'+lbl+'" style="background:rgba(0,0,0,.75);display:inline-flex;align-items:center;padding:2px 3px;border-radius:2px;border-left:2px solid '+((window.TAG_COLORS_HEX||{})[t]||'#666')+'"><img src="/assets/img/tags/'+t+'.png" style="width:14px;height:14px;object-fit:contain;display:block;background:transparent" onerror="this.style.display=\'none\'"></span>';}).join('') : ''}</div>` +
          `<div class="ri-type" style="color:${col};display:flex;align-items:center;gap:4px">` +
            `<span class="dot" style="background:${col}"></span>${c.type || ''}${pxStr}` +
            (fmt==='masterduel' ? _mdRarityBadgeHtml(c) : '') +
            (fmt==='genesys' ? _genesysDpBadgeHtml(c) : '') +
          `</div>` +
        `</div>`;
      li.draggable = true;
      li.addEventListener('dragstart', ev => {
        ev.dataTransfer.effectAllowed = 'copy';
        ev.dataTransfer.setData('text/plain', String(c.id));
        window._dragSearchCard = cardVariant;
        window._isDraggingInternal = true;
        li.classList.add('ri-dragging');
      });
      li.addEventListener('dragend',    () => { li.classList.remove('ri-dragging'); window._dragSearchCard = null; window._isDraggingInternal = false; });
      li.addEventListener('mouseenter', () => window.preview && window.preview(cardVariant));
      li.onclick    = () => window.pick && window.pick(cardVariant, li, null);
      li.ondblclick = e => { e.stopPropagation(); window.A && window.A.add(isX(c) ? 'extra' : 'main', cardVariant); };
      li.addEventListener('contextmenu',e => { e.preventDefault(); if(window._tagMode){ window.openTagMenu && openTagMenu(c, e); } else { window.A && window.A.add(isX(c)?'extra':'main', cardVariant); } });
      _addSlideAnim(li, ci, 8);
      resL.appendChild(li);

      /* ── VUE MINIMALE ── */
      const px2 = getPrice(c);
      const mm  = document.createElement('div');
      mm.className    = 'rm-card';
      mm.dataset.cardid = c.id;
      mm.dataset.tt   = '1';
      mm.innerHTML    =
        `<img class="rm-img" src="${img}" alt="" onerror="this.style.opacity=.2">` +
        `<div class="rm-bar" style="background:${col}"></div>` +
        `<div class="rm-body">` +
          `<div class="rm-name">${esc(name)}</div>` +
          `<div class="rm-sub">${c.type || ''}</div>` +
        `</div>` +
        (px2 > 0 ? `<div class="rm-price">${px2.toFixed(2)}€</div>` : '') +
        (fmt==='masterduel' ? `<div style="position:absolute;top:2px;right:2px;z-index:4">${_mdRarityBadgeHtml(c)}</div>` : '') +
        (fmt==='genesys' ? `<div style="position:absolute;top:2px;right:2px;z-index:4">${_genesysDpBadgeHtml(c)}</div>` : '');
      mm.addEventListener('mouseenter', () => window.preview && window.preview(cardVariant));
      mm.addEventListener('click',      () => window.pick && window.pick(cardVariant, mm, null));
      mm.addEventListener('dblclick',   e => { e.stopPropagation(); window.A && window.A.add(isX(c) ? 'extra' : 'main', cardVariant); });
      mm.addEventListener('contextmenu',e => { e.preventDefault(); if(window._tagMode){ window.openTagMenu && openTagMenu(c, e); } else { window.A && window.A.add(isX(c)?'extra':'main', cardVariant); } });
      mm.draggable = true;
      mm.addEventListener('dragstart', ev => {
        ev.dataTransfer.effectAllowed = 'copy';
        ev.dataTransfer.setData('text/plain', String(c.id));
        window._dragSearchCard = cardVariant;
        window._isDraggingInternal = true;
        mm.style.opacity = '.5';
      });
      mm.addEventListener('dragend', () => { mm.style.opacity = ''; window._dragSearchCard = null; window._isDraggingInternal = false; window.hideTooltip && hideTooltip(); });
      if (c._tags && c._tags.length) {
        const tb = document.createElement('div');
        tb.className = 'rm-tag-badges';
        tb.style.cssText = 'position:absolute;bottom:2px;left:2px;right:2px;display:flex;flex-wrap:wrap;gap:1px;justify-content:center;pointer-events:none';
        tb.innerHTML = _tagBadgesHtml(c, true);
        mm.appendChild(tb);
      }
      resM.appendChild(mm);
    });
  }

  /** Met à jour uniquement les compteurs X/3 sur les cartes de la grille — sans re-render */
  function refreshDeckCounters() {
    const deck = typeof A !== 'undefined' && A.getDeck ? A.getDeck() : null;
    if (!deck) return;
    const countMap = {};
    [...(deck.main||[]), ...(deck.extra||[]), ...(deck.side||[])].forEach(c => {
      countMap[c.id] = (countMap[c.id] || 0) + 1;
    });
    document.querySelectorAll('#res-g .rg').forEach(el => {
      const id = parseInt(el.dataset.cardid);
      if (!id) return;
      let counter = el.querySelector('.rg-deck-counter');
      const copies = countMap[id] || 0;
      if (copies > 0) {
        if (!counter) {
          counter = document.createElement('div');
          counter.className = 'rg-deck-counter';
          counter.style.cssText = 'position:absolute;bottom:0;left:0;right:0;text-align:center;font-size:10px;font-weight:900;color:#fff;background:rgba(0,0,0,.65);padding:2px 0;pointer-events:none;z-index:4;letter-spacing:.5px';
          el.appendChild(counter);
        }
        counter.textContent = copies + '/3';
      } else if (counter) {
        counter.remove();
      }
    });
  }
  window._refreshDeckCounters = refreshDeckCounters;

    /** Rafraîchit les badges de tag sur les cartes déjà rendues (sans re-render complet) */
  function refreshSearchCardBadges(card) {
    const id  = card.id;
    const tags = card._tags || [];
    const html = _tagBadgesHtml(card, true);
    const labels2 = window.TAG_LABELS || {};
    const listHtml = tags.map(t => {
      const lbl = (labels2[t] || t).replace(/^[^\s]+\s/, '');
      return `<span title="${lbl}" style="background:rgba(0,0,0,.75);display:inline-flex;align-items:center;padding:1px 3px;border-radius:2px;border-left:2px solid ${(window.TAG_COLORS_HEX||{})[t]||'#666'}"><img src="/assets/img/tags/${t}.png" style="width:12px;height:12px;object-fit:contain;display:block;background:transparent" onerror="this.style.display='none'"></span>`;
    }).join('');

    document.querySelectorAll(`.rg[data-cardid="${id}"]`).forEach(el => {
      let tb = el.querySelector('.rg-tag-badges');
      if (html)        { if (!tb) { tb = document.createElement('div'); tb.className = 'rg-tag-badges'; el.appendChild(tb); } tb.innerHTML = html; }
      else if (tb)     tb.remove();
    });
    document.querySelectorAll(`.ri[data-cardid="${id}"]`).forEach(el => {
      let tb = el.querySelector('.ri-tag-badges');
      if (listHtml)    { if (!tb) { tb = document.createElement('div'); tb.className = 'ri-tag-badges'; tb.style.cssText = 'display:flex;flex-wrap:wrap;gap:2px;margin-left:6px;align-self:center;flex-shrink:0'; el.appendChild(tb); } tb.innerHTML = listHtml; }
      else if (tb)     tb.remove();
    });
    document.querySelectorAll(`.rm-card[data-cardid="${id}"]`).forEach(el => {
      let tb = el.querySelector('.rm-tag-badges');
      if (html)        { if (!tb) { tb = document.createElement('div'); tb.className = 'rm-tag-badges'; tb.style.cssText = 'position:absolute;bottom:2px;left:2px;right:2px;display:flex;flex-wrap:wrap;gap:1px;justify-content:center;pointer-events:none'; el.appendChild(tb); } tb.innerHTML = html; }
      else if (tb)     tb.remove();
    });
  }


  /* ═══════════════════════════════════════════════════════════════
     8. PAGINATION
  ═══════════════════════════════════════════════════════════════ */

  function updatePagination(cur, total) {
    const pg    = document.getElementById('sh-pagination');
    const info  = document.getElementById('pg-info');
    const prev  = document.getElementById('pg-prev');
    const next  = document.getElementById('pg-next');
    const first = document.getElementById('pg-first');
    const last  = document.getElementById('pg-last');
    if (!pg || !info || !prev || !next) return;

    pg.style.display = total > 1 ? 'flex' : 'none';

    const digits = String(total).length;
    const inputW = Math.max(32, digits * 10 + 16);
    info.innerHTML =
      `<input id="pg-input" type="number" min="1" max="${total}" value="${cur + 1}" ` +
      `style="width:${inputW}px;text-align:center;background:var(--sur2);border:1px solid var(--bor);` +
      `color:var(--tx);border-radius:4px;padding:2px 4px;font-size:11px;font-weight:700;-moz-appearance:textfield"> / ${total}`;

    const inp = document.getElementById('pg-input');
    if (inp) {
      inp.addEventListener('change', () => {
        const v = parseInt(inp.value) - 1;
        if (!isNaN(v) && v >= 0 && v < total) renderPage(v);
        else inp.value = cur + 1;
      });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); });
    }

    prev.disabled  = cur === 0;
    next.disabled  = cur >= total - 1;
    if (first) first.disabled = cur === 0;
    if (last)  last.disabled  = cur >= total - 1;
  }

  function changePage(dir) {
    const total = Math.max(1, Math.ceil(_filtered.length / _pageSize()));
    const newP  = _curPage + dir;
    if (newP < 0 || newP >= total) return;
    renderPage(newP);
  }

  function goFirstPage() { if (_curPage !== 0) renderPage(0); }

  function goLastPage() {
    const last = Math.max(0, Math.ceil(_filtered.length / _pageSize()) - 1);
    if (_curPage !== last) renderPage(last);
  }


  /* ═══════════════════════════════════════════════════════════════
     9. SCROLL → CHANGEMENT DE PAGE (liste / minimal)
  ═══════════════════════════════════════════════════════════════ */

  function initScrollPaging() {
    ['res', 'res-m'].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el._edgeHit = null; // 'top' | 'bottom' | null

      el.addEventListener('scroll', () => {
        if (window._vmode === 'grid') return;
        const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 8;
        const atTop    = el.scrollTop < 4;
        if (!atBottom && !atTop) { el._edgeHit = null; return; }
        if (atBottom) {
          if (el._edgeHit === 'bottom') { el._edgeHit = null; changePage(1); }
          else el._edgeHit = 'bottom';
        } else if (atTop) {
          if (el._edgeHit === 'top') { el._edgeHit = null; changePage(-1); }
          else el._edgeHit = 'top';
        }
      });
    });
  }

  /** Changement de page via molette sur le panneau de résultats */
  let _wheelTimer = null;
  function handleResultWheel(e) {
    e.preventDefault();
    clearTimeout(_wheelTimer);
    _wheelTimer = setTimeout(() => {
      if (e.deltaY > 0) changePage(1);
      else              changePage(-1);
    }, 80);
  }


  /* ═══════════════════════════════════════════════════════════════
     10. GRILLE ADAPTIVE (taille de page calculée automatiquement)
  ═══════════════════════════════════════════════════════════════ */

  let _gridObs    = null;
  let _obsDebounce = null;
  let _obsLocked   = false;

  function initAdaptiveGrid() {
    const grid  = document.getElementById('res-g');
    const panel = document.getElementById('panel-results');
    if (!grid || _gridObs) return;
    _gridObs = new ResizeObserver(() => {
      if (_obsLocked) return;
      clearTimeout(_obsDebounce);
      _obsDebounce = setTimeout(() => {
        if ((window._vmode || 'grid') === 'grid') _updateGridLayout();
        // Liste/minimal scrollent naturellement — pas de re-render depuis l'observer
      }, 80);
    });
    _gridObs.observe(grid);
    if (panel) _gridObs.observe(panel);
  }

  function _updateGridLayout() {
    const grid = document.getElementById('res-g');
    if (!grid || window._vmode !== 'grid') return;

    const W = grid.clientWidth;
    if (!W) { grid.style.gridTemplateColumns = 'repeat(5,1fr)'; return; }

    // Calculer le nombre de colonnes selon la largeur disponible
    const GAP      = 6;
    const MIN_W    = window._zoomGridMinW || 78; // piloté par le zoom (défaut = 100%)
    const MAX_COLS = 12;
    let cols = Math.max(1, Math.min(MAX_COLS, Math.floor((W + GAP) / (MIN_W + GAP))));

    const _newTpl = `repeat(${cols},1fr)`;
    if (grid.style.gridTemplateColumns !== _newTpl) {
      _obsLocked = true;
      grid.style.gridTemplateColumns = _newTpl;
      grid.style.overflow = '';
      grid.dataset.cols = String(cols);
      requestAnimationFrame(() => { _obsLocked = false; });
    }

    // Lignes selon la hauteur réelle disponible
    const H      = grid.clientHeight;
    const cardW  = (W - GAP * (cols - 1)) / cols;
    const cardH  = cardW * (614 / 421);
    const rows   = H > 0 ? Math.max(1, Math.floor((H + GAP) / (cardH + GAP))) : 4;

    const newPageSize = cols * rows;
    if (newPageSize > 0 && newPageSize !== _gridPageSize) {
      _gridPageSize = newPageSize;
      if (_allCards.length > 0 && window._refilter) window._refilter();
    }
  }


  /* ═══════════════════════════════════════════════════════════════
     11. HOOK window._refilter (appelé par les filtres et les tags)
  ═══════════════════════════════════════════════════════════════ */

  window._refilter = function () {
    if (_allCards.length > 0) applyAndRender(true);
    if (typeof renderActivePills === 'function') renderActivePills();
  };

  // Version qui conserve la page courante — utilisée par les tags et badges
  // pour ne pas renvoyer l'utilisateur à la page 1 à chaque tag posé
  window._refilterKeepPage = function () {
    const prevDir = window._slideDir;
    window._slideDir = 0;
    if (_allCards.length > 0) applyAndRender(false);
    window._slideDir = prevDir;
    if (typeof renderActivePills === 'function') renderActivePills();
  };


  /* ═══════════════════════════════════════════════════════════════
     12. INITIALISATION
  ═══════════════════════════════════════════════════════════════ */

  function init() {
    loadAllCards();
    initScrollPaging();
    setTimeout(initAdaptiveGrid, 100);
  }


  /* ── API publique ── */
  /* ── Traduction FR→EN mot par mot pour la recherche ── */
  const _FR_EN = {
    'ange':'angel','dragon':'dragon','guerrier':'warrior','magicien':'magician',
    'sorcier':'sorcerer','demon':'fiend','elfe':'fairy','zombie':'zombie',
    'machine':'machine','bete':'beast','insecte':'insect','dinosaure':'dinosaur',
    'tenebres':'dark','lumiere':'light','eau':'water','feu':'fire',
    'chaos':'chaos','sombre':'dark','noir':'black','blanc':'white',
    'rouge':'red','bleu':'blue','vert':'green','roi':'king','reine':'queen',
    'seigneur':'lord','gardien':'guardian','chevalier':'knight','heros':'hero',
    'ancien':'ancient','sacre':'sacred','legendaire':'legendary',
    'supreme':'supreme','ultime':'ultimate','eternel':'eternal',
    'grand':'great','geant':'giant','monde':'world','ciel':'sky',
    'mer':'sea','nuit':'night','soleil':'sun','lune':'moon','etoile':'star',
    'flamme':'flame','glace':'ice','tempete':'storm','foudre':'lightning',
    'ombre':'shadow','cristal':'crystal','epee':'sword','bouclier':'shield',
    'monstre':'monster','fusion':'fusion','synchro':'synchro','rituel':'ritual',
    'fin':'end','retour':'return','ame':'soul','esprit':'spirit',
    'force':'force','puissance':'power','abime':'abyss','neant':'void',
    'phenix':'phoenix','envoye':'envoy','protecteur':'protector',
    'invocateur':'summoner','yeux':'eyes','ailes':'wings','dieu':'god',
    'celeste':'celestial','infernal':'infernal','vrai':'true','vide':'void',
    'destruction':'destruction','renaissance':'rebirth','reptile':'reptile',
    'serpent':'serpent','tonnerre':'thunder','ancien':'ancient',
  };
  function _normalizeQ(q){return q.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
  function _translateQuery(q){
    const norm=_normalizeQ(q);
    const stop=new Set(['du','de','des','le','la','les','un','une','au','aux','en','et','ou','par','sur','the','of','a']);
    return norm.split(/\s+/).filter(w=>w.length>2&&!stop.has(w)).map(w=>_FR_EN[w]||w);
  }

  return {
    init,
    search,
    applyAndRender,
    renderPage,
    changePage,
    goFirstPage,
    goLastPage,
    refreshSearchCardBadges,
    handleResultWheel,
    updateGridLayout: _updateGridLayout,
    loadAllCards,
  };

})();

// Démarrer après que app.js soit entièrement chargé (defer garantit l'ordre)
Search.init();