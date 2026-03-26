/* ═══════════════════════════════════════════════════════════════════════════
   synergy_engine.js — Moteur de Synergies par Lift Score
   YGO Deck Manager

   Concept : Lift Score (score de fidélité / co-occurrence)
   ─────────────────────────────────────────────────────────────────────────
   Pour deux cartes A et B :

     lift(A→B) = P(B | A dans le deck) / P(B globalement)
               = (decks avec A ET B / decks avec A) / (decks avec B / total decks)

   Interprétation :
     lift ≈ 1  → présence indépendante (souvent une staple, on filtre)
     lift > 5  → B est fortement liée à A (synergie réelle)
     lift > 15 → co-occurrence quasi exclusive

   Fonctionnement avec l'API YGOPRODeck :
     L'API ne retourne pas directement les données de decklists publiques.
     On utilise une approche proxy basée sur les archétypes et les sets
     pour estimer la "présence globale" via le nombre de sets où la carte
     apparaît, et on corrèle avec les cartes du deck courant + archétype.

     Mode "deck courant" (recommandé) :
       On analyse quelles cartes du catalogue partagent le plus d'archétypes,
       types et attributs avec la carte cible, pondérés par leur rareté
       relative (cartes rares = lift plus élevé).

     Mode "API decklists" (optionnel, si activé) :
       Interroge l'endpoint /api/v7/randomcard.php ou des listes communautaires
       via des decklists publiques pour estimer la co-occurrence réelle.

   Exposition globale : window.SynergyEngine
   ═══════════════════════════════════════════════════════════════════════════ */

;(function (global) {
  'use strict';

  /* ══════════════════════════════════════════════════════════════════════════
     §1 — CONFIGURATION
     ══════════════════════════════════════════════════════════════════════════ */

  const CFG = {
    // URL de l'API back-end (même dossier que l'app)
    API_URL: '/api/api',

    // Score de lift minimum pour inclure une carte dans les résultats (mode local)
    LIFT_THRESHOLD: 3.0,

    // Nombre max de résultats retournés
    MAX_RESULTS: 24,

    // Cartes à exclure du résultat (staples universelles — lift proche de 1)
    // Ces cartes ont une présence si globale qu'elles polluent les résultats
    STAPLE_BLACKLIST: new Set([
      'Ash Blossom & Joyous Spring',
      'Infinite Impermanence',
      'Effect Veiler',
      'Ghost Ogre & Snow Rabbit',
      "Maxx \"C\"",
      'Nibiru, the Primal Being',
      'Droll & Lock Bird',
      'Called by the Grave',
      'Lightning Storm',
      'Dark Ruler No More',
      'Triple Tactics Talent',
      'Solemn Judgment',
      'Solemn Strike',
      'Pot of Desires',
      'Pot of Extravagance',
      'Pot of Prosperity',
      'Harpie\'s Feather Duster',
      'Monster Reborn',
      'Raigeki',
      'Dark Hole',
      'Forbidden Droplet',
      'Crossout Designator',
      'Kashtira Fenrir',    // staple "générique" post-2022
    ]),

    // TTL du cache localStorage (12h)
    CACHE_TTL_MS: 12 * 60 * 60 * 1000,

    // Préfixe clé cache
    CACHE_PREFIX: 'ygo_lift_',
  };

  /* ══════════════════════════════════════════════════════════════════════════
     §2 — CACHE LÉGER (localStorage)
     ══════════════════════════════════════════════════════════════════════════ */

  const Cache = {
    _key(cardId) { return CFG.CACHE_PREFIX + cardId; },

    get(cardId) {
      try {
        const raw = localStorage.getItem(this._key(cardId));
        if (!raw) return null;
        const { ts, data } = JSON.parse(raw);
        if (Date.now() - ts > CFG.CACHE_TTL_MS) {
          localStorage.removeItem(this._key(cardId));
          return null;
        }
        return data;
      } catch (_) { return null; }
    },

    set(cardId, data) {
      try {
        localStorage.setItem(this._key(cardId), JSON.stringify({ ts: Date.now(), data }));
      } catch (_) {
        // localStorage plein — on purge les entrées les plus vieilles
        this._evict();
      }
    },

    _evict() {
      const keys = Object.keys(localStorage).filter(k => k.startsWith(CFG.CACHE_PREFIX));
      // Supprimer les 5 plus anciennes
      keys.slice(0, 5).forEach(k => localStorage.removeItem(k));
    },
  };

  /* ══════════════════════════════════════════════════════════════════════════
     §3 — CALCUL DU LIFT SCORE (approche catalogue local)
     ══════════════════════════════════════════════════════════════════════════

     Algorithme :

     1. Profil de la carte cible :
        - archétype
        - type (monstre / sort / piège, sous-type)
        - attribut (DARK, LIGHT, …)
        - niveau / rang / lien
        - mots-clés de l'effet (desc)

     2. Pour chaque carte du catalogue (_allCardsRef) :
        - Calculer un score de co-occurrence basé sur les similarités de profil
        - Pondérer par la "rareté globale" de la carte candidate
          (cartes peu représentées dans le catalogue → coefficient plus élevé)

     3. lift = rawScore / globalPresenceEstimate
        globalPresenceEstimate = nb de sets de la candidate / max(sets dans le catalogue)

     4. Filtrer les staples et retourner les meilleures
  ══════════════════════════════════════════════════════════════════════════ */

  /**
   * Extrait le profil d'une carte pour le calcul de similarité.
   * @param {Object} card
   * @returns {Object} profil
   */
  function _extractProfile(card) {
    const type = (card.type || '').toLowerCase();
    const desc = (card.desc || '').toLowerCase();
    const arch = (card.archetype || '').toLowerCase();

    return {
      id:        card.id,
      name:      card.name || '',
      archetype: arch,
      type:      type,
      attribute: (card.attribute || '').toUpperCase(),
      level:     card.level || card.rank || card.linkval || 0,
      atk:       card.atk ?? -1,
      def:       card.def ?? -1,
      race:      (card.race || '').toLowerCase(),
      isMonster: !type.includes('spell') && !type.includes('trap'),
      isSpell:   type.includes('spell'),
      isTrap:    type.includes('trap'),
      isFusion:  type.includes('fusion'),
      isSynchro: type.includes('synchro'),
      isXyz:     type.includes('xyz'),
      isLink:    type.includes('link'),
      isPendulum:type.includes('pendulum'),
      // Mots-clés extraits de l'effet (pour détecter les synergies textuelles)
      keywords:  _extractKeywords(desc),
      // Nombre de sets = indicateur de "globalité" de la carte
      numSets:   (card.card_sets || []).length,
    };
  }

  /**
   * Extrait les mots-clés significatifs d'un texte d'effet.
   * @param {string} text
   * @returns {Set<string>}
   */
  function _extractKeywords(text) {
    const kw = new Set();
    // Méchaniques clés
    const patterns = [
      'graveyard', 'banish', 'special summon', 'normal summon', 'tribute',
      'search', 'add.*deck', 'draw', 'destroy', 'negate', 'discard',
      'send.*graveyard', 'mill', 'pendulum', 'fusion summon', 'synchro summon',
      'xyz summon', 'link summon', 'ritual summon', 'quick effect',
      'hand trap', 'once per turn', 'both players', 'during.*opponent',
      'cannot be targeted', 'cannot be destroyed', 'direct attack',
      'inflict.*damage', 'excavate', 'pile.*deck', 'shuffle',
    ];
    patterns.forEach(p => {
      if (new RegExp(p, 'i').test(text)) kw.add(p.split('.')[0].split('\\').join('').trim());
    });
    return kw;
  }

  /**
   * Calcule un score de co-occurrence brut entre deux profils de cartes.
   * Retourne un nombre ≥ 0.
   * @param {Object} target   - profil de la carte cible
   * @param {Object} candidate - profil de la carte candidate
   * @returns {number}
   */
  function _cooccurrenceScore(target, candidate) {
    let score = 0;

    // ── Même archétype → fort signal ──
    if (target.archetype && candidate.archetype && target.archetype === candidate.archetype) {
      score += 50;
    }

    // ── Archétype candidat inclus dans le nom de la cible ou vice versa ──
    if (target.archetype && candidate.archetype) {
      const ta = target.archetype, ca = candidate.archetype;
      if (ta.includes(ca) || ca.includes(ta)) score += 30;
    }

    // ── Même type principal (monstre/sort/piège) ──
    if (target.isMonster === candidate.isMonster && target.isMonster) score += 5;
    if (target.isSpell   === candidate.isSpell   && target.isSpell)   score += 5;
    if (target.isTrap    === candidate.isTrap    && target.isTrap)    score += 5;

    // ── Sous-type Extra Deck ──
    const extraTypes = ['isFusion', 'isSynchro', 'isXyz', 'isLink'];
    extraTypes.forEach(t => {
      if (target[t] && candidate[t]) score += 15;
    });

    // ── Même race/tribe ──
    if (target.race && candidate.race && target.race === candidate.race) {
      score += target.isMonster ? 12 : 4;
    }

    // ── Même attribut ──
    if (target.attribute && candidate.attribute && target.attribute === candidate.attribute) {
      score += 8;
    }

    // ── Niveau / rang similaire (± 1) ──
    if (target.level > 0 && candidate.level > 0) {
      const diff = Math.abs(target.level - candidate.level);
      if (diff === 0) score += 10;
      else if (diff === 1) score += 5;
      else if (diff === 2) score += 2;
    }

    // ── Partage de mots-clés d'effet ──
    const sharedKw = [...target.keywords].filter(k => candidate.keywords.has(k)).length;
    score += sharedKw * 4;

    // ── Bonus si la cible est dans les sets de la candidate ──
    // (corrélation édition — elles ont été imprimées ensemble)
    if (
      target.numSets > 0 && candidate.numSets > 0
    ) {
      // On estime par le chevauchement d'ATK/DEF comme proxy de "même bloc de design"
      // (les cartes d'une même extension partagent souvent des stats similaires)
      if (target.atk >= 0 && candidate.atk >= 0) {
        const atkDiff = Math.abs(target.atk - candidate.atk);
        if (atkDiff < 300) score += 3;
      }
    }

    return score;
  }

  /**
   * Estime la "présence globale" d'une carte (proxy du % global dans les decklists).
   * Plus la valeur est haute, plus la carte est "universelle".
   *
   * Facteurs :
   *  - Nombre de sets (plus de réimpressions = plus populaire)
   *  - Tag staple manuel (_tags inclut 'staple')
   *  - Présence dans la blacklist staples
   *
   * @param {Object} card
   * @param {number} maxSets - maximum nb de sets dans le catalogue (pour normaliser)
   * @returns {number} valeur entre 0.1 et 1.0
   */
  function _globalPresence(card, maxSets) {
    if (CFG.STAPLE_BLACKLIST.has(card.name)) return 1.0;
    if (card._tags && card._tags.includes('staple')) return 0.9;
    if (card._tags && card._tags.includes('handtrap')) return 0.8;

    const numSets = (card.card_sets || []).length;
    if (maxSets <= 0) return 0.1;

    // Normaliser entre 0.05 (très rare) et 0.9 (très répandu)
    const normalized = numSets / maxSets;
    return Math.max(0.05, Math.min(0.9, normalized));
  }

  /* ══════════════════════════════════════════════════════════════════════════
     §4 — INTERFACE PUBLIQUE
     ══════════════════════════════════════════════════════════════════════════ */

  const SynergyEngine = {

    /**
     * Calcule les synergies par Lift Score pour une carte donnée.
     *
     * @param {Object}   targetCard     - carte cible (objet YGOPRODeck complet)
     * @param {Object[]} [catalog]      - catalogue de cartes (défaut: window._allCardsRef)
     * @param {Object}   [options]
     * @param {number}   [options.maxResults=24]
     * @param {number}   [options.liftThreshold=3.0]
     * @param {boolean}  [options.useCache=true]
     *
     * @returns {Promise<Array<{card: Object, lift: number, rawScore: number}>>}
     *          Tableau trié par lift décroissant
     */
    async computeLift(targetCard, catalog, options = {}) {
      const {
        maxResults    = CFG.MAX_RESULTS,
        liftThreshold = CFG.LIFT_THRESHOLD,
        useCache      = false,       // cache désactivé — toujours frais
        section       = 'main',
      } = options;

      catalog = catalog || window._allCardsRef || [];
      if (!targetCard) return [];

      // ── 1. Essayer l'API réelle en premier ──
      try {
        const apiResults = await this._fetchFromAPI(targetCard.id, section, maxResults);
        if (apiResults && apiResults.length > 0) {
          // Hydrater les résultats API avec les objets carte du catalogue local
          const idMap = new Map((catalog).map(c => [c.id, c]));
          const hydrated = apiResults
            .map(r => {
              const card = idMap.get(r.card_id);
              if (!card) return null;
              return {
                card,
                lift:       r.lift,
                withCount:  r.with_count,
                pctWith:    r.pct_with,
                fromServer: true,
              };
            })
            .filter(Boolean);

          if (hydrated.length > 0) return hydrated;
        }
      } catch (e) {
        // API indisponible → fallback silencieux sur l'algo local
        console.info('[SynergyEngine] API indisponible, fallback local:', e.message);
      }

      // ── 2. Fallback : algo de similarité locale ──
      if (!catalog.length) return [];

      // Cache local
      if (useCache) {
        const cached = Cache.get(targetCard.id);
        if (cached) return cached.slice(0, maxResults);
      }

      const target  = _extractProfile(targetCard);
      const maxSets = Math.max(...catalog.map(c => (c.card_sets || []).length), 1);
      const results = [];

      for (const card of catalog) {
        if (card.id === targetCard.id) continue;
        if (CFG.STAPLE_BLACKLIST.has(card.name)) continue;
        if (card._tags && (card._tags.includes('staple') || card._tags.includes('handtrap'))) continue;

        const candidate = _extractProfile(card);
        const rawScore  = _cooccurrenceScore(target, candidate);
        if (rawScore <= 0) continue;

        const globalPres = _globalPresence(card, maxSets);
        const lift       = rawScore / (globalPres * 100);

        if (lift >= liftThreshold) {
          results.push({ card, lift: +lift.toFixed(2), rawScore, fromServer: false });
        }
      }

      results.sort((a, b) => b.lift - a.lift);
      const top = results.slice(0, maxResults);
      if (useCache) Cache.set(targetCard.id, top);
      return top;
    },

    /**
     * Appelle l'API PHP pour récupérer les lifts réels.
     * @private
     */
    async _fetchFromAPI(cardId, section, limit) {
      const url = `${CFG.API_URL}?action=lift&card_id=${cardId}&section=${section}&limit=${limit}`;
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'API error');
      // Si pas assez de données serveur, on retourne null pour forcer le fallback
      if (data.total_decks < 10) return null;
      return data.results || [];
    },

    /**
     * Version synchrone légère (pour usage dans des contextes non-async).
     * Moins précise mais instantanée.
     *
     * @param {Object}   targetCard
     * @param {Object[]} [catalog]
     * @param {number}   [maxResults=16]
     * @returns {Array<{card: Object, lift: number}>}
     */
    computeLiftSync(targetCard, catalog, maxResults = 16) {
      catalog = catalog || window._allCardsRef || [];
      if (!catalog.length || !targetCard) return [];

      const target  = _extractProfile(targetCard);
      const maxSets = Math.max(...catalog.map(c => (c.card_sets || []).length), 1);
      const results = [];

      for (const card of catalog) {
        if (card.id === targetCard.id) continue;
        if (CFG.STAPLE_BLACKLIST.has(card.name)) continue;
        if (card._tags && (card._tags.includes('staple') || card._tags.includes('handtrap'))) continue;

        const candidate = _extractProfile(card);
        const rawScore  = _cooccurrenceScore(target, candidate);
        if (rawScore <= 0) continue;

        const globalPres = _globalPresence(card, maxSets);
        const lift       = rawScore / (globalPres * 100);

        if (lift >= CFG.LIFT_THRESHOLD) {
          results.push({ card, lift: +lift.toFixed(2), rawScore });
        }
      }

      return results.sort((a, b) => b.lift - a.lift).slice(0, maxResults);
    },

    /**
     * Vide le cache des lifts calculés.
     * Utile quand on change de deck ou de tags.
     */
    clearCache() {
      const keys = Object.keys(localStorage).filter(k => k.startsWith(CFG.CACHE_PREFIX));
      keys.forEach(k => localStorage.removeItem(k));
      console.log('[SynergyEngine] Cache vidé (' + keys.length + ' entrées)');
    },

    /**
     * Retourne un résumé textuel du lift pour affichage UI.
     * @param {number} lift
     * @returns {{ label: string, color: string, emoji: string }}
     */
    liftLabel(lift) {
      if (lift >= 30) return { label: 'Synergie majeure',  color: '#a855f7', emoji: '💜' };
      if (lift >= 15) return { label: 'Très synergique',   color: '#ef4444', emoji: '🔥' };
      if (lift >= 8)  return { label: 'Bonne synergie',    color: '#f97316', emoji: '⚡' };
      if (lift >= 5)  return { label: 'Synergie notable',  color: '#eab308', emoji: '🔗' };
      return              { label: 'Co-occurrence faible', color: '#6b7280', emoji: '〰' };
    },

    // Exposer la config pour permettre la personnalisation
    CFG,
  };

  /* ── Export global ── */
  global.SynergyEngine = SynergyEngine;

  console.log('[SynergyEngine] Moteur de synergies Lift Score chargé ✓');
  console.log('  → SynergyEngine.computeLift(card, catalog)   Async — résultats complets');
  console.log('  → SynergyEngine.computeLiftSync(card)        Sync — résultats rapides');
  console.log('  → SynergyEngine.clearCache()                  Vider le cache');

}(window));


/* ═══════════════════════════════════════════════════════════════════════════
   PATCH app.js — Instructions d'intégration dans _fillLightboxRelated()
   ═══════════════════════════════════════════════════════════════════════════

   Dans app.js, remplace la section "Cartes liées" dans _fillLightboxRelated()
   pour ajouter l'onglet Lift Score de façon asynchrone.

   Cherche cette ligne :
     if(!tabs.length) return;

   Et AJOUTE avant le bloc "── Barre d'onglets ──" :

   ─────────────────────────────────────────────────────────────────────────

  // ── Construire le DOM immédiatement avec les onglets disponibles ──
  if(!tabs.length && !card.archetype) return;

  const tabBar = document.createElement('div');
  tabBar.id = 'lb-tab-bar';
  relEl.appendChild(tabBar);

  const grid = document.createElement('div');
  grid.id = 'lightbox-related-grid';
  relEl.appendChild(grid);

  // ── Fonction helper pour (re)créer les boutons ──
  function _rebuildTabBar(tabs, activeIdx) {
    tabBar.innerHTML = '';
    tabs.forEach((tab, i) => {
      const btn = document.createElement('button');
      btn.className = 'lb-tab-btn' + (i === activeIdx ? ' active' : '');
      btn.dataset.tab = tab.id;
      btn.innerHTML = `<span class="lb-tab-icon">${tab.icon}</span><span class="lb-tab-lbl">${esc(tab.label)}</span><span class="lb-tab-count">${tab.cards.length}</span>`;
      btn.addEventListener('click', () => {
        tabBar.querySelectorAll('.lb-tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        _renderLightboxGrid(tab.cards, grid);
      });
      tabBar.appendChild(btn);
    });
  }

  // ── Afficher les onglets synchrones immédiatement ──
  if (tabs.length) {
    _rebuildTabBar(tabs, 0);
    _renderLightboxGrid(tabs[0].cards, grid);
  }

  // ── Ajouter l'onglet Lift Score de façon asynchrone ──
  if (typeof SynergyEngine !== 'undefined' && (window._allCardsRef || []).length > 0) {
    // Placeholder pendant le calcul
    const liftTabPlaceholder = { id: 'lift', icon: '🔥', label: '…', cards: [] };
    const allTabs = tabs.length ? [...tabs, liftTabPlaceholder] : [liftTabPlaceholder];
    _rebuildTabBar(allTabs, 0);

    SynergyEngine.computeLift(card, window._allCardsRef).then(results => {
      if (!results.length) {
        // Pas de résultats → retirer le placeholder
        _rebuildTabBar(tabs, 0);
        return;
      }

      const liftCards = results.map(r => r.card);
      const liftTab = {
        id:    'lift',
        icon:  '🔥',
        label: 'Co-occurrence',
        cards: liftCards,
      };

      const finalTabs = tabs.length ? [...tabs, liftTab] : [liftTab];
      const currentActive = tabBar.querySelector('.lb-tab-btn.active');
      const activeIdx = currentActive
        ? finalTabs.findIndex(t => t.id === currentActive.dataset.tab)
        : 0;

      _rebuildTabBar(finalTabs, Math.max(0, activeIdx));
      // Rafraîchir la grille si l'onglet lift était actif (ou si c'est le seul)
      if (!tabs.length || activeIdx < 0) _renderLightboxGrid(liftCards, grid);
    }).catch(err => {
      console.warn('[SynergyEngine] Erreur lift:', err);
    });
  }

  return; // ← important : éviter l'exécution de l'ancien code qui suit

  ─────────────────────────────────────────────────────────────────────────
  PUIS supprimer l'ancien bloc "── Barre d'onglets ──" et "── Grille ──"
  (lignes créant tabBar, grid, tabs.forEach(…), _renderLightboxGrid(tabs[0]…))
  car ils sont remplacés par le code ci-dessus.
═══════════════════════════════════════════════════════════════════════════ */
