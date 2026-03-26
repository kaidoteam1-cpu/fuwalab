/* ═══════════════════════════════════════════════════════════════════════════
   engine_proba.js — Moteur de probabilités YGO Deck Manager
   ─────────────────────────────────────────────────────────────────────────
   Modules :
     1. HyperGeo         — Distribution hypergéométrique (simple + multivariée)
     2. AutoTagger       — Analyse textuelle pour suggérer les rôles des cartes
     3. DeckSegmenter    — Segmentation du main deck en groupes fonctionnels
     4. HandSimulator    — Calculs de main d'ouverture & probabilités de scénarios
     5. DeadCopyEngine   — Gestion des HOPT (Hard Once Per Turn) et doublons morts

   Exposition globale : window.ProbaEngine
   ═══════════════════════════════════════════════════════════════════════════ */

;(function (global) {
  'use strict';

  /* ══════════════════════════════════════════════════════════════════════════
     §1 — UTILITAIRES MATHÉMATIQUES
     ══════════════════════════════════════════════════════════════════════════ */

  /**
   * Logarithme du factoriel (évite l'overflow sur de grands entiers).
   * Mémoïsé pour la performance.
   */
  const _logFacCache = [0]; // log(0!) = 0
  function logFac(n) {
    if (n < 0) return -Infinity;
    if (_logFacCache[n] !== undefined) return _logFacCache[n];
    for (let i = _logFacCache.length; i <= n; i++) {
      _logFacCache[i] = _logFacCache[i - 1] + Math.log(i);
    }
    return _logFacCache[n];
  }

  /**
   * log C(n, k) = log(n! / (k! * (n-k)!))
   */
  function logComb(n, k) {
    if (k < 0 || k > n) return -Infinity;
    return logFac(n) - logFac(k) - logFac(n - k);
  }

  /**
   * C(n, k) — combinaison classique (via log pour la précision)
   */
  function comb(n, k) {
    if (k < 0 || k > n) return 0;
    return Math.round(Math.exp(logComb(n, k)));
  }

  /* ══════════════════════════════════════════════════════════════════════════
     §2 — MODULE HYPERGÉOMÉTRIQUE
     ══════════════════════════════════════════════════════════════════════════ */

  /**
   * HyperGeo — calculs hypergéométriques simples et multivariés.
   *
   * Loi hypergéométrique standard :
   *   P(X = k) = C(K, k) * C(N-K, n-k) / C(N, n)
   *   N = taille du deck
   *   K = nb de copies du groupe dans le deck
   *   n = taille de la main (5 ou 6)
   *   k = copies souhaitées en main
   */
  const HyperGeo = {

    /**
     * P(X = k) — probabilité exacte
     * @param {number} N  - Taille totale du deck
     * @param {number} K  - Copies du groupe dans le deck
     * @param {number} n  - Cartes tirées (taille main)
     * @param {number} k  - Copies désirées exactement
     * @returns {number}  probabilité [0, 1]
     */
    exact(N, K, n, k) {
      const logP = logComb(K, k) + logComb(N - K, n - k) - logComb(N, n);
      return Math.exp(logP);
    },

    /**
     * P(X >= k) — au moins k copies
     */
    atLeast(N, K, n, k) {
      let p = 0;
      const maxK = Math.min(K, n);
      for (let i = k; i <= maxK; i++) p += this.exact(N, K, n, i);
      return Math.min(p, 1);
    },

    /**
     * P(X <= k) — au plus k copies
     */
    atMost(N, K, n, k) {
      let p = 0;
      for (let i = 0; i <= k; i++) p += this.exact(N, K, n, i);
      return Math.min(p, 1);
    },

    /**
     * Distribution complète P(X = 0), P(X = 1), …, P(X = min(K, n))
     * @returns {Array<{k: number, p: number, pct: string}>}
     */
    distribution(N, K, n) {
      const result = [];
      const maxK = Math.min(K, n);
      for (let k = 0; k <= maxK; k++) {
        const p = this.exact(N, K, n, k);
        result.push({ k, p, pct: (p * 100).toFixed(2) + '%' });
      }
      return result;
    },

    /**
     * Loi hypergéométrique MULTIVARIÉE.
     *
     * Calcule P(X₁=k₁, X₂=k₂, …, Xm=km) pour m groupes simultanément.
     * Utilise la décomposition récursive : on conditionne groupe par groupe.
     *
     * @param {number}   N       - Taille du deck
     * @param {number}   n       - Taille de la main
     * @param {number[]} Ks      - [K1, K2, …] nb de cartes par groupe
     * @param {number[]} ks      - [k1, k2, …] copies désirées par groupe
     * @returns {number}  probabilité exacte conjointe
     */
    multiExact(N, n, Ks, ks) {
      if (Ks.length !== ks.length) throw new Error('Ks et ks doivent avoir la même longueur');
      const sumK = Ks.reduce((a, b) => a + b, 0);
      const sumk = ks.reduce((a, b) => a + b, 0);
      if (sumk > n) return 0;

      // Formule directe : ∏ C(Ki, ki) / C(N, n)
      // + facteur pour les cartes "neutres" (ni dans aucun groupe)
      const neutral = N - sumK;
      const neutralDrawn = n - sumk;
      if (neutralDrawn < 0) return 0;

      let logNum = logComb(neutral, neutralDrawn);
      for (let i = 0; i < Ks.length; i++) {
        logNum += logComb(Ks[i], ks[i]);
      }
      const logDen = logComb(N, n);
      return Math.exp(logNum - logDen);
    },

    /**
     * Probabilité d'une condition multi-groupes (au moins / exactement par groupe).
     *
     * @param {number}  N    - Taille du deck
     * @param {number}  n    - Taille de la main
     * @param {Array<{
     *   K: number,         // copies dans le deck
     *   mode: 'exact'|'atLeast'|'atMost',
     *   k: number          // copies désirées
     * }>}  groups
     * @returns {number}  probabilité [0, 1]
     *
     * Algorithme : enumération des combinaisons k valides puis sommation.
     * Limité à 6 groupes max pour rester performant (2^n énumérations).
     */
    multiCondition(N, n, groups) {
      if (groups.length === 0) return 1;
      if (groups.length > 8) {
        console.warn('[ProbaEngine] multiCondition: max 8 groupes recommandé');
      }

      // Génère toutes les combinaisons de ki valides pour chaque groupe
      const ranges = groups.map(g => {
        const max = Math.min(g.K, n);
        const arr = [];
        for (let k = 0; k <= max; k++) {
          if (g.mode === 'exact'   && k !== g.k)  continue;
          if (g.mode === 'atLeast' && k < g.k)    continue;
          if (g.mode === 'atMost'  && k > g.k)    continue;
          arr.push(k);
        }
        return arr;
      });

      // Produit cartésien + somme des P(k1, k2, …)
      let total = 0;
      const Ks = groups.map(g => g.K);

      function recurse(idx, picked) {
        if (idx === groups.length) {
          total += HyperGeo.multiExact(N, n, Ks, picked);
          return;
        }
        for (const k of ranges[idx]) {
          picked.push(k);
          recurse(idx + 1, picked);
          picked.pop();
        }
      }
      recurse(0, []);
      return Math.min(total, 1);
    },

    /**
     * Espérance E[X] = n * K / N
     */
    expected(N, K, n) {
      return (n * K) / N;
    },

    /**
     * Variance Var[X] = n * K/N * (N-K)/N * (N-n)/(N-1)
     */
    variance(N, K, n) {
      if (N <= 1) return 0;
      return n * (K / N) * ((N - K) / N) * ((N - n) / (N - 1));
    },
  };


  /* ══════════════════════════════════════════════════════════════════════════
     §3 — AUTO-TAGGER
     Analyse le texte des effets et attribue des scores de rôle.
     ══════════════════════════════════════════════════════════════════════════ */

  /**
   * Signaux textuels pondérés pour chaque rôle.
   * Score > 0 → renforce le rôle ; < 0 → le pénalise.
   * Les patterns sont testés sur le texte EN (card.desc) en lowercase.
   */
  const ROLE_SIGNALS = {
    starter: [
      // Accès au deck → fort signal starter
      { pattern: /add.*from.*deck.*hand/i,           score: 40 },
      { pattern: /search.*deck/i,                    score: 35 },
      { pattern: /add.*from.*your deck/i,            score: 35 },
      { pattern: /special summon.*from.*deck/i,      score: 30 },
      // Auto-Special Summon → moteur d'ouverture
      { pattern: /special summon.*itself/i,          score: 25 },
      { pattern: /you can special summon this card/i,score: 25 },
      { pattern: /special summon.*from.*hand/i,      score: 20 },
      // Field Spell access
      { pattern: /add.*field spell/i,                score: 30 },
      { pattern: /terraforming/i,                    score: 25 },
      // Pendule/Lien — bons starters structurels
      { pattern: /place.*pendulum zone/i,            score: 20 },
      // Accès à l'Extra
      { pattern: /fusion summon/i,                   score: 15 },
      { pattern: /synchro summon/i,                  score: 15 },
      { pattern: /xyz summon/i,                      score: 15 },
      // Pioche PURE (pot-style) — starters faibles car situationnels
      { pattern: /draw.*cards?/i,                    score: 10 },
      { pattern: /draw \d+ cards?/i,                 score: 12 },
      // Pénalités : si la carte ne fait que piocher sans accès deck
      { pattern: /cannot be used.*turn.*special summon/i, score: -15 },
      { pattern: /banish.*top.*deck/i,               score: -5  },
      // Pot d'Extravagance (pioche aveugle, pas un vrai starter)
      { pattern: /banish.*face-down.*extra deck/i,   score: -25 },
    ],
    extender: [
      { pattern: /special summon.*from.*graveyard/i,           score: 35 },
      // "from hand" uniquement si conditionnel (un autre monstre en jeu ou en main)
      // Le pattern générique /special summon.*from.*hand/ est intentionnellement retiré :
      // il chevauche trop le signal starter et sur-tagge les one-card combos.
      { pattern: /special summon.*from.*hand.*if.*you control/i, score: 30 },
      { pattern: /special summon.*from.*hand.*while.*you control/i, score: 30 },
      { pattern: /special summon.*from.*banished/i,            score: 25 },
      { pattern: /if.*normal summon.*special summon/i,         score: 30 },
      { pattern: /special summon.*if.*you control/i,           score: 25 },
      { pattern: /cannot be used as.*synchro material/i,       score: -10 },
      // Extender classique : se SS depuis la main quand une condition est remplie
      { pattern: /while.*in.*your.*hand.*special summon/i,     score: 25 },
      // Pénalité : si la carte est un "once per turn" strict depuis la main seule
      // (souvent un starter, pas un extender)
      { pattern: /you can special summon this card from your hand/i, score: -15 },
    ],
    handtrap: [
      // Activation depuis la main (cœur du handtrap)
      { pattern: /\(quick effect\)/i,                score: 30 },
      { pattern: /you can.*discard.*this card/i,     score: 25 },
      { pattern: /send.*this card.*graveyard.*special summon/i, score: 20 },
      // Effets typiques des handtraps
      { pattern: /negate.*special summon/i,          score: 35 },
      { pattern: /negate.*activation/i,              score: 30 },
      { pattern: /banish.*from.*graveyard/i,         score: 20 },
      { pattern: /cannot special summon/i,           score: 20 },
      { pattern: /shuffle.*extra deck/i,             score: 25 },
      // Ash Blossom style
      { pattern: /discard.*negate.*effect/i,         score: 40 },
      { pattern: /negate.*add.*from deck/i,          score: 40 },
      // Maxx "C"
      { pattern: /each time.*special summon/i,       score: 25 },
      // Ghost Ogre
      { pattern: /destroy.*card.*on.*field/i,        score: 15 },
      // Pénalité : si activation uniquement sur le field
      { pattern: /must be on.*field.*activate/i,     score: -15 },
    ],
    brick: [
      // Conditions d'invocation lourdes
      { pattern: /cannot be.*special summon/i,       score: 30 },
      { pattern: /cannot be.*normal summon/i,        score: 25 },
      { pattern: /requires? \d+ tributes?/i,         score: 20 },
      // Haute étoile sans support
      { pattern: /level [789]/i,                     score: 10 },
      { pattern: /level 1[0-2]/i,                    score: 20 },
      // Conditions très restrictives
      { pattern: /can only be.*summoned by/i,        score: 25 },
      { pattern: /only.*this card name.*once per turn/i, score: 5 },
      // Pénalité si la carte se SS elle-même (pas une brique)
      { pattern: /special summon.*itself/i,          score: -25 },
      { pattern: /you can special summon this card/i,score: -30 },
      { pattern: /add.*from.*deck/i,                 score: -20 },
    ],
    staple: [
      // Cartes à effet générique puissant
      { pattern: /negate.*and destroy/i,             score: 30 },
      { pattern: /negate.*spell.*trap.*effect/i,     score: 25 },
      { pattern: /can be used in any deck/i,         score: 20 },
      // Staples généraux connus
      { pattern: /monster reborn/i,                  score: 40 },
      { pattern: /dark hole/i,                       score: 40 },
      { pattern: /raigeki/i,                         score: 40 },
      { pattern: /harpie.*feather duster/i,          score: 40 },
      { pattern: /solemn judgment/i,                 score: 35 },
      { pattern: /called by the grave/i,             score: 35 },
      { pattern: /infinite impermanence/i,           score: 35 },
      { pattern: /evenly matched/i,                  score: 30 },
    ],
  };

  /**
   * Seuils de classification (score minimum pour attribuer un tag).
   * On n'attribue qu'un tag si le score dépasse le seuil ET que c'est le
   * score dominant OU s'il dépasse le seuil de confiance.
   */
  const TAG_THRESHOLDS = {
    starter:  30,
    extender: 25,
    handtrap: 30,
    brick:    20,
    staple:   25,
  };

  /** Tags manuels prioritaires (overrides l'auto-tagger) */
  const MANUAL_TAG_OVERRIDES = new Map([
    // Format : 'Nom exact de la carte EN' => ['tag1', 'tag2']
    ['Pot of Desires',           ['staple']],
    ['Pot of Extravagance',      ['staple']],
    ['Pot of Prosperity',        ['staple']],
    ['Terraforming',             ['starter']],
    ['Called by the Grave',      ['handtrap']],
    ['Infinite Impermanence',    ['handtrap']],
    ['Ash Blossom & Joyous Spring', ['handtrap']],
    ['Effect Veiler',            ['handtrap']],
    ['Ghost Ogre & Snow Rabbit', ['handtrap']],
    ['Nibiru, the Primal Being', ['handtrap']],
    ["Maxx \"C\"",               ['handtrap']],
    ['Droll & Lock Bird',        ['handtrap']],
    ['Lightning Storm',          ['staple']],
    ['Dark Ruler No More',       ['staple']],
    ['Triple Tactics Talent',    ['staple']],
    ['Solemn Judgment',          ['staple']],
    ['Solemn Strike',            ['staple']],
    ['Dimensional Barrier',      ['staple']],
  ]);

  const AutoTagger = {

    /**
     * Calcule les scores de rôle pour une carte.
     * @param {Object} card  - objet carte YGOProDeck (card.desc = texte EN)
     * @returns {Object}  { starter, extender, handtrap, brick, staple }  scores bruts
     */
    scoreCard(card) {
      const scores = { starter: 0, extender: 0, handtrap: 0, brick: 0, staple: 0 };
      const text = (card.desc || '').toLowerCase();
      const name = card.name || '';

      // Override manuel prioritaire
      if (MANUAL_TAG_OVERRIDES.has(name)) {
        const tags = MANUAL_TAG_OVERRIDES.get(name);
        tags.forEach(t => { scores[t] += 100; });
        return scores;
      }

      // Cartes non-monstres : spells/traps ont des règles différentes
      const type = (card.type || '').toLowerCase();
      const isSpell = type.includes('spell');
      const isTrap  = type.includes('trap');
      const isMonster = !isSpell && !isTrap;

      // Application des signaux
      for (const role of Object.keys(ROLE_SIGNALS)) {
        for (const { pattern, score } of ROLE_SIGNALS[role]) {
          if (pattern.test(text)) {
            scores[role] += score;
          }
        }
      }

      // Bonus/pénalités contextuels
      if (isMonster) {
        const lvl = card.level || card.rank || 0;
        // Monstres Lv 4- avec effet = potentiellement starters/extenders
        if (lvl <= 4 && lvl > 0) scores.starter  += 5;
        if (lvl <= 4 && lvl > 0) scores.extender += 5;
        // Monstres Lv 7+ sans SS auto → briques potentielles
        if (lvl >= 7 && !text.includes('special summon')) scores.brick += 15;
      }

      if (isSpell) {
        // Les spells normaux qui cherchent une carte → starters
        if (type.includes('normal')) scores.starter += 5;
        // Field spells = souvent starters architecturaux
        if (type.includes('field')) scores.starter += 10;
      }

      if (isTrap) {
        // Les traps ont du mal à être starters/extenders
        scores.starter  -= 10;
        scores.extender -= 10;
        // Quick-play traps → handtrap potentielle
        if (type.includes('counter')) scores.handtrap += 15;
      }

      // Normaliser à 0 minimum
      Object.keys(scores).forEach(k => { if (scores[k] < 0) scores[k] = 0; });
      return scores;
    },

    /**
     * Suggère les tags automatiques pour une carte.
     * Retourne un tableau de tags suggérés avec leur confiance.
     *
     * @param {Object} card
     * @returns {Array<{tag: string, score: number, confidence: 'high'|'medium'|'low'}>}
     */
    suggestTags(card) {
      const scores = this.scoreCard(card);
      const suggestions = [];

      for (const [tag, threshold] of Object.entries(TAG_THRESHOLDS)) {
        if (scores[tag] >= threshold) {
          const s = scores[tag];
          const confidence = s >= threshold * 2 ? 'high' : s >= threshold * 1.4 ? 'medium' : 'low';
          suggestions.push({ tag, score: s, confidence });
        }
      }

      // Trier par score décroissant
      suggestions.sort((a, b) => b.score - a.score);

      // Résoudre les conflits : une carte ne peut pas être à la fois brick et starter
      const hasBrick   = suggestions.some(s => s.tag === 'brick');
      const hasStarter = suggestions.some(s => s.tag === 'starter');
      if (hasBrick && hasStarter) {
        const brickScore   = scores.brick;
        const starterScore = scores.starter;
        // Garder celui qui a le plus haut score
        if (brickScore > starterScore) {
          return suggestions.filter(s => s.tag !== 'starter');
        } else {
          return suggestions.filter(s => s.tag !== 'brick');
        }
      }

      return suggestions;
    },

    /**
     * Applique les suggestions de tags directement sur la carte.
     * Ne remplace PAS les tags manuels existants.
     *
     * @param {Object}  card
     * @param {boolean} overwrite  - si true, remplace tout; sinon fusionne
     */
    applyTags(card, overwrite = false) {
      const suggestions = this.suggestTags(card);
      const newTags = suggestions
        .filter(s => s.confidence !== 'low')
        .map(s => s.tag);

      if (overwrite) {
        card._tags = newTags;
      } else {
        if (!card._tags) card._tags = [];
        newTags.forEach(t => {
          if (!card._tags.includes(t)) card._tags.push(t);
        });
      }
      card._autoTagged = true;
      return newTags;
    },

    /**
     * Batch : applique le tagger sur un tableau de cartes.
     * @param {Object[]} cards
     * @param {boolean}  overwrite
     * @returns {number}  nombre de cartes taggées
     */
    tagAll(cards, overwrite = false) {
      let count = 0;
      cards.forEach(card => {
        const added = this.applyTags(card, overwrite);
        if (added.length > 0) count++;
      });
      return count;
    },
  };


  /* ══════════════════════════════════════════════════════════════════════════
     §4 — DECK SEGMENTER
     Segment le main deck en groupes fonctionnels pour les calculs proba.
     ══════════════════════════════════════════════════════════════════════════ */

  const DeckSegmenter = {

    /**
     * Segments le main deck (array de cartes avec ._tags).
     * Retourne des groupes avec leur K (nb total de cartes dans le groupe).
     *
     * @param {Object[]} mainDeck
     * @returns {Object}  { starters, extenders, handtraps, bricks, staples, neutral, total }
     */
    segment(mainDeck) {
      mainDeck = (mainDeck || []).filter(Boolean);
      const groups = {
        starter:     [],
        extender:    [],
        handtrap:    [],
        brick:       [],
        breakboard:  [],
        staple:      [],
        consistance: [],
        neutral:     [],
      };

      mainDeck.forEach(card => {
        if (!card) return;
        const tags = card._tags || [];
        // Consistance est collectée en parallèle (multi-tag possible)
        if (tags.includes('consistance')) groups.consistance.push(card);

        // Priorité stricte : brick > handtrap > breakboard > starter > extender > staple > neutral
        // IMPORTANT : une carte taggée 'consistance' ET un tag de bas niveau (extender/staple)
        // est exclue des groupes exclusifs pour éviter le double-comptage dans multiExact.
        // multiExact suppose des groupes DISJOINTS (N - sumK = neutres restants).
        // Si une même carte est dans deux groupes, sumK > nb cartes réelles → calcul faussé.
        // Les cartes consistance+brick/handtrap/starter gardent la priorité car leur rôle
        // fonctionnel prime sur leur rôle de consistance.
        const isConsistanceOnly =
          tags.includes('consistance') &&
          !tags.includes('brick') &&
          !tags.includes('handtrap') &&
          !tags.includes('breakboard') &&
          !tags.includes('starter');

        if      (tags.includes('brick'))                          groups.brick.push(card);
        else if (tags.includes('handtrap'))                       groups.handtrap.push(card);
        else if (tags.includes('breakboard'))                     groups.breakboard.push(card);
        else if (tags.includes('starter'))                        groups.starter.push(card);
        else if (tags.includes('extender') && !isConsistanceOnly) groups.extender.push(card);
        else if (tags.includes('staple')   && !isConsistanceOnly) groups.staple.push(card);
        else if (!tags.includes('consistance'))                   groups.neutral.push(card);
        // Une carte purement 'consistance' (sans autre rôle fort) n'est comptée
        // que dans groups.consistance — elle est traitée à part dans calcConsistanceBoost.
      });

      const result = {};
      for (const [key, arr] of Object.entries(groups)) {
        result[key] = { cards: arr, K: arr.length };
      }
      result.total = mainDeck.length;
      return result;
    },

    /**
     * Résumé textuel du deck segmenté.
     */
    summary(mainDeck) {
      const seg = this.segment(mainDeck);
      return [
        `📦 Total Main Deck : ${seg.total}`,
        `🟢 Starters   : ${seg.starter.K}`,
        `🟡 Extenders  : ${seg.extender.K}`,
        `🔵 Handtraps  : ${seg.handtrap.K}`,
        `🔴 Bricks     : ${seg.brick.K}`,
        `⭐ Staples génériques : ${seg.staple.K}`,
        `🔵 Consistance : ${seg.consistance.K}`,
        `⬜ Neutres    : ${seg.neutral.K}`,
      ].join('\n');
    },
  };


  /* ══════════════════════════════════════════════════════════════════════════
     §5 — DEAD COPY ENGINE (HOPT)
     Calcule l'impact des doublons morts pour les cartes "Hard Once Per Turn".
     ══════════════════════════════════════════════════════════════════════════ */

  const DeadCopyEngine = {

    /**
     * Détecte si une carte est Hard Once Per Turn.
     * Critères : texte contient "once per turn" ET "this card name" (ou "once per duel").
     */
    isHOPT(card) {
      const text = (card.desc || '').toLowerCase();
      return (
        (text.includes('once per turn') && text.includes('this card name')) ||
        text.includes('hard once per turn') ||
        text.includes('once per duel')
      );
    },

    /**
     * Calcule l'impact des doublons morts sur la qualité d'une main.
     *
     * Un doublon mort = avoir 2+ copies d'une HOPT en main au tour 1.
     * La 2ème copie est inutilisable immédiatement → brique fonctionnelle.
     *
     * @param {number} N     - Taille du deck
     * @param {number} K     - Copies dans le deck (2 ou 3)
     * @param {number} n     - Taille de la main (5 ou 6)
     * @returns {Object}  { pExact1, pDeadDouble, pDeadTriple, deadBrickRate }
     */
    deadDoubleRate(N, K, n) {
      const p0 = HyperGeo.exact(N, K, n, 0); // pas en main
      const p1 = HyperGeo.exact(N, K, n, 1); // exactement 1 → idéal
      const p2 = HyperGeo.exact(N, K, n, 2); // doublon → 1 brique morte
      const p3 = K >= 3 ? HyperGeo.exact(N, K, n, 3) : 0; // triple → 2 briques mortes

      return {
        pNone:        p0,
        pExact1:      p1,
        pDeadDouble:  p2,
        pDeadTriple:  p3,
        // Taux de brique fonctionnelle : E[briques mortes] / n
        deadBrickRate: (p2 * 1 + p3 * 2) / n,
      };
    },

    /**
     * Pour une liste de cartes HOPT dans le deck, calcule le taux global
     * de briques mortes attendues dans la main d'ouverture.
     *
     * @param {Object[]} mainDeck  - main deck complet
     * @param {number}   n         - taille main (5 ou 6)
     * @returns {Object}  { hoptCards, totalDeadBrickRate, details[] }
     */
    analyzeHOPTs(mainDeck, n = 5) {
      const N = mainDeck.length;
      const details = [];
      let totalDeadBrickRate = 0;

      // Grouper les cartes par nom (copies multiples)
      const byName = new Map();
      mainDeck.forEach(card => {
        const name = card.name;
        if (!byName.has(name)) byName.set(name, []);
        byName.get(name).push(card);
      });

      byName.forEach((copies, name) => {
        const K = copies.length;
        if (K < 2) return; // pas de risque de doublon si 1 copie seulement
        const card = copies[0];
        if (!this.isHOPT(card)) return;

        const rates = this.deadDoubleRate(N, K, n);
        totalDeadBrickRate += rates.deadBrickRate;
        details.push({
          name,
          copies: K,
          ...rates,
          suggestion: K === 3 && rates.pDeadDouble > 0.2
            ? '⚠️ Considérer x2 (doublon mort fréquent)'
            : K === 2 && rates.pDeadDouble > 0.15
            ? '💡 Acceptable mais surveiller'
            : '✅ OK',
        });
      });

      return {
        hoptCards: details.length,
        totalDeadBrickRate,
        deadBricksPerHand: (totalDeadBrickRate * n).toFixed(2),
        details,
      };
    },
  };


  /* ══════════════════════════════════════════════════════════════════════════
     §6 — HAND SIMULATOR
     Interface principale pour les calculs d'ouverture.
     ══════════════════════════════════════════════════════════════════════════ */

  const HandSimulator = {

    /**
     * Calcule les probabilités de base pour chaque groupe du deck.
     *
     * @param {Object[]} mainDeck  - main deck avec _tags
     * @param {number}   handSize  - 5 (premier joueur) ou 6 (second joueur)
     * @returns {Object}  résultats complets
     */
    basicStats(mainDeck, handSize = 5) {
      mainDeck = (mainDeck || []).filter(Boolean).filter(c => c && c.id != null);
      const N   = mainDeck.length;
      const n   = handSize;
      const seg = DeckSegmenter.segment(mainDeck);

      const groups = ['starter', 'extender', 'handtrap', 'brick', 'breakboard', 'staple', 'consistance'];
      const result = { N, n, groups: {} };

      groups.forEach(grp => {
        const K = seg[grp].K;
        if (K === 0) {
          result.groups[grp] = { K: 0, pAtLeast1: 0, pExact0: 1, expected: 0 };
          return;
        }
        result.groups[grp] = {
          K,
          distribution: HyperGeo.distribution(N, K, n),
          pAtLeast1:    HyperGeo.atLeast(N, K, n, 1),
          pExact0:      HyperGeo.exact(N, K, n, 0),
          pExact1:      HyperGeo.exact(N, K, n, 1),
          pAtLeast2:    HyperGeo.atLeast(N, K, n, 2),
          expected:     HyperGeo.expected(N, K, n),
          stdDev:       Math.sqrt(HyperGeo.variance(N, K, n)),
        };
      });

      return result;
    },

    /**
     * Calcule la probabilité d'une main d'ouverture spécifique.
     *
     * @param {Object[]} mainDeck
     * @param {number}   handSize
     * @param {Array<{
     *   tag: string,        // 'starter'|'handtrap'|etc.
     *   mode: 'exact'|'atLeast'|'atMost',
     *   k: number
     * }>} scenario         - ex: [{tag:'starter',mode:'atLeast',k:1}, {tag:'brick',mode:'exact',k:0}]
     * @returns {number}    probabilité [0, 1]
     */
    scenarioProbability(mainDeck, handSize, scenario) {
      const N   = mainDeck.length;
      const n   = handSize;
      const seg = DeckSegmenter.segment(mainDeck);

      const groups = scenario.map(s => ({
        K:    seg[s.tag]?.K ?? 0,
        mode: s.mode,
        k:    s.k,
      }));

      return HyperGeo.multiCondition(N, n, groups);
    },

    /**
     * Monte Carlo — calcule le boost de probabilité apporté par les cartes de Consistance.
     *
     * Pour chaque main simulée :
     *   - Baseline : main jouable SANS résoudre les cartes de consistance
     *   - Boosted  : main jouable APRÈS résolution (la carte regarde `seen` cartes
     *                du deck restant et en garde `kept` — on priorise les starters)
     *
     * @param {Object[]} mainDeck
     * @param {number}   handSize
     * @param {number}   iterations  (défaut: 40 000 — assez précis, assez rapide)
     * @returns {{ boost: number, baseRate: number, boostedRate: number, cards: Object[] }}
     */
    calcConsistanceBoost(mainDeck, handSize = 5, iterations = 80_000) {
      mainDeck = (mainDeck || []).filter(Boolean).filter(c => c && c.id != null);
      const consCards = mainDeck.filter(c => (c._tags||[]).includes('consistance') && c._consistanceCoeff);
      if (!consCards.length) return { boost: 0, baseRate: 0, boostedRate: 0, cards: [] };

      const N = mainDeck.length;
      let baseline = 0, boosted = 0;

      // Pré-calcul des coefficients uniques par id
      const coeffMap = new Map();
      consCards.forEach(c => coeffMap.set(c.id, c._consistanceCoeff));

      function isPlayable(hand) {
        let starters = 0, bricks = 0;
        hand.forEach(c => {
          if (!c) return;
          const tags = c._tags || [];
          if (tags.includes('brick'))   bricks++;
          if (tags.includes('starter')) starters++;
          // Break Board Go Second Only = demi-brique en Go First
          if (tags.includes('breakboard') && handSize === 5) {
            if (!c._breakboardMode || c._breakboardMode === 'goSecondOnly') {
              bricks += 0.5; // pénalise légèrement
            }
            // 'bothWays' = pas de pénalité, comptée comme protection (cf. handtrap)
          }
        });
        // Main jouable si : ≥1 starter sans brick, OU une ligne de combo est complète
        if (typeof ComboLines !== 'undefined' && ComboLines.isComboPlayable(hand)) return true;
        return starters >= 1 && bricks < 1;
      }

      for (let i = 0; i < iterations; i++) {
        // Fisher-Yates sur une copie légère (filter pour éviter undefined)
        const deck = mainDeck.slice();
        for (let j = 0; j < handSize; j++) {
          const r = j + Math.floor(Math.random() * (N - j));
          const tmp = deck[j]; deck[j] = deck[r]; deck[r] = tmp;
        }
        const hand     = deck.slice(0, handSize);
        const rest     = deck.slice(handSize);

        if (isPlayable(hand)) { baseline++; boosted++; continue; }

        // Résoudre chaque carte de consistance dans la main (dans l'ordre)
        let currentRest = rest.slice();
        let currentHand = hand.slice();
        let resolved    = false;

        for (let hi = 0; hi < currentHand.length; hi++) {
          const card = currentHand[hi];
          const coeff = coeffMap.get(card.id);
          if (!coeff) continue;

          const { seen, kept } = coeff;
          if (seen === 0) {
            // Carte type "pioche X" (Allure, Upstart) — gain direct en main
            // On remplace la carte par `kept` cartes du dessus du deck restant
            const drawn = currentRest.splice(0, kept);
            currentHand.splice(hi, 1, ...drawn);
            // Ajuster l'index si plusieurs cartes insérées
            hi += kept - 1;
          } else {
            // Carte type "révèle X, garde 1" (Prosperity)
            // Regarder `seen` cartes, garder le meilleur (priorité starter > non-brick)
            const pool = currentRest.splice(0, Math.min(seen, currentRest.length));
            if (!pool.length) continue;
            // Scorer chaque carte dans le pool
            const scored = pool.map(pc => {
              const t = pc._tags || [];
              let score = 0;
              if (t.includes('starter'))  score = 3;
              else if (t.includes('extender')) score = 2;
              else if (!t.includes('brick'))   score = 1;
              return { pc, score };
            });
            scored.sort((a, b) => b.score - a.score);
            const picks   = scored.slice(0, kept).map(x => x.pc);
            const leftovers = scored.slice(kept).map(x => x.pc);
            // Remplacer la carte de consistance par les picks
            currentHand.splice(hi, 1, ...picks);
            hi += picks.length - 1;
            // Remettre les non-sélectionnées dans le deck (bannis face verso = ignorées)
            // Pour Prosperity on ne les remet pas (bannies face verso)
            // Pour d'autres on pourrait — on laisse simple : retirées
          }
          resolved = true;
        }

        if (resolved && isPlayable(currentHand)) boosted++;
      }

      const baseRate    = baseline / iterations;
      const boostedRate = boosted  / iterations;
      const boost       = boostedRate - baseRate;

      // Détail par carte de consistance
      const cardDetails = [...new Set(consCards.map(c => c.id))].map(id => {
        const card  = consCards.find(c => c.id === id);
        const coeff = coeffMap.get(id);
        const qty   = mainDeck.filter(c => c.id === id).length;
        return {
          name:  card._frName || card.name || '?',
          qty,
          seen:  coeff.seen,
          kept:  coeff.kept,
        };
      });

      return { boost, baseRate, boostedRate, cards: cardDetails };
    },

    /**
     * Calcule les probabilités de main pour les scénarios standards YGO.
     * Retourne un rapport complet.
     *
     * @param {Object[]} mainDeck
     * @param {number}   handSize  (5 ou 6)
     * @returns {Object}
     */

    /**
     * Monte Carlo — calcule la probabilité de compléter chaque ligne de combo
     * et classe chaque ligne en 1-card / 2-card / 3-card combo.
     *
     * @param {Object[]} mainDeck
     * @param {number}   handSize
     * @param {number}   iterations
     * @returns {Object} { lines, overallBoost, playableWithCombo }
     */
    calcComboLinesBoost(mainDeck, handSize = 5, iterations = 60_000) {
      mainDeck = (mainDeck || []).filter(Boolean).filter(c => c && c.id != null);
      if (typeof ComboLines === 'undefined' || !ComboLines.getActiveLines().length) {
        return { lines: [], overallBoost: 0, playableWithCombo: 0 };
      }

      const lines  = ComboLines.getActiveLines();
      const N      = mainDeck.filter(c => c && c.id != null).length;
      mainDeck     = mainDeck.filter(c => c && c.id != null);
      if (N < handSize) return { lines: [], overallBoost: 0, playableWithCombo: 0 };
      let baseline = 0, withCombo = 0;
      const lineHits = lines.map(() => 0);

      for (let i = 0; i < iterations; i++) {
        // Fisher-Yates
        const deck = mainDeck.filter(Boolean).slice();
        for (let j = 0; j < handSize; j++) {
          const r = j + Math.floor(Math.random() * (N - j));
          const t = deck[j]; deck[j] = deck[r]; deck[r] = t;
        }
        const hand = deck.slice(0, handSize);
        const handIds = new Set(hand.filter(Boolean).map(c => c.id));

        // Baseline : starter classique sans brick
        let starters = 0, bricks = 0;
        hand.forEach(c => {
          if (!c) return;
          const tags = c._tags || [];
          if (tags.includes('starter')) starters++;
          if (tags.includes('brick'))   bricks++;
        });
        const baseOk = starters >= 1 && bricks === 0;
        if (baseOk) baseline++;

        // Vérifier chaque ligne
        let anyLineComplete = false;
        lines.forEach((line, li) => {
          if (!line.cards.length) return;
          const needed = [...new Set(line.cards.map(c => c.id))];
          if (needed.every(id => handIds.has(id))) {
            lineHits[li]++;
            anyLineComplete = true;
          }
        });

        if (baseOk || anyLineComplete) withCombo++;
      }

      const baseRate   = baseline  / iterations;
      const comboRate  = withCombo / iterations;
      const boost      = Math.max(0, comboRate - baseRate);

      // Détail par ligne avec classification 1-card/2-card/3-card
      const lineDetails = lines.map((line, li) => {
        const needed = [...new Set(line.cards.map(c => c.id))];
        const size   = needed.length;
        const type   = size === 1 ? '1-card' : size === 2 ? '2-card' : size <= 4 ? `${size}-card` : 'multi';
        return {
          id:    line.id,
          name:  line.name,
          cards: line.cards,
          size,
          type,
          prob:  lineHits[li] / iterations,
        };
      });

      return { lines: lineDetails, overallBoost: boost, playableWithCombo: comboRate };
    },

    fullReport(mainDeck, handSize = 5) {
      // Filtrer les cartes undefined/null (double passe défensive)
      mainDeck = (mainDeck || []).filter(Boolean).filter(c => c && c.id != null && typeof c === 'object');
      if (!mainDeck.length) return null;
      try {
      // S'assurer que les Break Boards ne sont jamais dans le groupe brick
      // (une carte peut avoir les deux tags par erreur ou ambiguïté)
      const cleanDeck = mainDeck.map(card => {
        if ((card._tags||[]).includes('breakboard') && (card._tags||[]).includes('brick')) {
          return { ...card, _tags: card._tags.filter(t => t !== 'brick') };
        }
        return card;
      });
      const basic = this.basicStats(cleanDeck, handSize);
      const N = cleanDeck.length;
      const n = handSize;
      const seg = DeckSegmenter.segment(cleanDeck);
      // Remplacer mainDeck par cleanDeck pour tous les calculs suivants
      mainDeck = cleanDeck;

      // ── Monte Carlo unifié pour tous les scénarios ──────────────────────────
      // Pourquoi Monte Carlo plutôt qu'analytique ?
      //   1. Les cartes multi-rôles (Elzette = starter ET extender) sont dans
      //      un seul groupe dans DeckSegmenter (priorité starter > extender).
      //      multiCondition(starter≥1 & extender≥1) avec 2 Elzette renvoie 0
      //      car Elzette n'est PAS dans le groupe extender. Monte Carlo regarde
      //      les _tags réels de chaque carte → une 2ème Elzette peut jouer
      //      le rôle d'extender si la 1ère joue le rôle de starter.
      //   2. Les combos (A+B en main) sont équivalents à un starter — ils doivent
      //      être comptés dans playableHand, comboHand, etc.
      //   3. Pas de risque de faux 100% par arrondi sur les grands groupes.
      const MC_ITER = 80_000;
      const _N = mainDeck.length; // sera recalculé en _N_real après filtre

      // Pré-calcul des sets de combo (IDs uniques requis par ligne)
      const _comboSets = (typeof ComboLines !== 'undefined')
        ? ComboLines.getActiveLines()
            .filter(l => l.cards && l.cards.length >= 2)
            .map(l => new Set(l.cards.map(c => c.id)))
        : [];

      // Compteurs Monte Carlo
      const mc = {
        playableHand: 0, comboHand: 0, doubleStarter: 0, doubleStarterHT: 0,
        starterOnly: 0,  starterDoubleHT: 0, doubleHandtrap: 0, tripleHandtrap: 0,
        anyBrick: 0,     brickedHand: 0,
        goSecondHand: 0, goSecondCombo: 0,
        deadHand: 0,  // main morte : 0 starter, 0 combo, ≥1 brique — la vraie catastrophe
        consistanceBoostHits: 0,
      };

      // Copie de travail pour Fisher-Yates (filtrée défensivement)
      const _deck = mainDeck.filter(Boolean).slice();
      const _N_real = _deck.length; // taille réelle après filtre — PAS mainDeck.length

      // Pré-index : tags de chaque carte (accès O(1) pendant la sim)
      // Une carte peut avoir plusieurs tags → on lit _tags directement
      for (let _i = 0; _i < MC_ITER; _i++) {
        // Fisher-Yates partiel
        for (let _j = 0; _j < handSize; _j++) {
          const _r  = _j + Math.floor(Math.random() * (_N_real - _j));
          const _t  = _deck[_j]; _deck[_j] = _deck[_r]; _deck[_r] = _t;
        }
        const _hand = _deck.slice(0, handSize);

        // Compter chaque rôle dans la main — une carte peut contribuer à plusieurs
        // rôles si elle a plusieurs tags (multi-rôle réel).
        // On compte par rôle indépendamment (pas de priorité exclusive ici).
        let _starters = 0, _extenders = 0, _handtraps = 0, _bricks = 0,
            _breakboards = 0, _staples = 0;

        _hand.forEach(c => {
          if (!c) return;
          const t = c._tags || [];
          if (t.includes('starter'))    _starters++;
          if (t.includes('extender'))   _extenders++;
          if (t.includes('handtrap'))   _handtraps++;
          if (t.includes('brick'))      _bricks++;
          if (t.includes('breakboard')) _breakboards++;
          if (t.includes('staple'))     _staples++;
        });

        // Vérifier si un combo est complété en main (A ET B présents)
        const _handIdSet = new Set(_hand.filter(Boolean).map(c => c.id));
        const _comboOk   = _comboSets.some(needed => {
          for (const id of needed) { if (!_handIdSet.has(id)) return false; }
          return true;
        });

        // Briques effectives : une brique couverte par un combo complété en main
        // n'est plus une brique pure — elle joue un rôle dans le combo.
        let _effectiveBricks = _bricks;
        if (_comboOk && _bricks > 0) {
          const _coveredIds = new Set();
          for (const needed of _comboSets) {
            if ([...needed].every(id => _handIdSet.has(id))) {
              needed.forEach(id => _coveredIds.add(id));
            }
          }
          _effectiveBricks = _hand.filter(c =>
            (c._tags || []).includes('brick') && !_coveredIds.has(c.id)
          ).length;
        }

        // "Jouable" = ≥1 starter OU combo complet
        const _playable = _starters >= 1 || _comboOk;

        // playableHand : jouable (starter OU combo) — les briques ne bloquent pas
        if (_playable) mc.playableHand++;
        if (_playable && _handtraps >= 1) mc.comboHand++;
        if (_starters >= 2 || (_comboOk && _starters >= 1)) mc.doubleStarter++;
        if ((_starters >= 2 || (_comboOk && _starters >= 1)) && _handtraps >= 1) mc.doubleStarterHT++;
        if (_playable && _handtraps === 0) mc.starterOnly++;
        if (_playable && _handtraps >= 2) mc.starterDoubleHT++;
        if (_handtraps >= 2) mc.doubleHandtrap++;
        if (_handtraps >= 3) mc.tripleHandtrap++;
        // Risques — briques effectives (hors cartes couvertes par un combo)
        if (_effectiveBricks >= 1) mc.anyBrick++;
        if (_effectiveBricks >= 2) mc.brickedHand++;
        // Main morte : 0 starter, 0 combo, des briques effectives
        if (!_playable && _effectiveBricks >= 1) mc.deadHand++;
        // Go Second
        if (_breakboards >= 1 && _effectiveBricks === 0) mc.goSecondHand++;
        if (_breakboards >= 1 && (_starters >= 1 || _comboOk)) mc.goSecondCombo++;
      }

      // Normaliser
      const scenarios = {};
      for (const [k, v] of Object.entries(mc)) {
        if (k === 'consistanceBoostHits') continue;
        scenarios[k] = v / MC_ITER;
      }

      // Analyse HOPT
      const hoptAnalysis = DeadCopyEngine.analyzeHOPTs(mainDeck, handSize);

      // Boost de consistance (Monte Carlo séparé — cartes type Prosperity)
      const consistanceBoost = this.calcConsistanceBoost(mainDeck, handSize);

      // playableHand déjà inclut les combos grâce au Monte Carlo ci-dessus.
      // On ajoute le boost de consistance par-dessus.
      const boostedPlayable = Math.min(1, scenarios.playableHand + consistanceBoost.boost);

      // Calcul Monte Carlo des lignes de combo pour le détail par ligne (prob individuelle)
      const comboLinesReport = this.calcComboLinesBoost(mainDeck, handSize);

      // finalPlayable = boostedPlayable (combos déjà inclus dans le Monte Carlo principal)
      const finalPlayable = boostedPlayable;

      // Segmenter les break boards selon leur mode
      const bbGoSecondOnly = seg.breakboard ? seg.breakboard.cards.filter(c => !c._breakboardMode || c._breakboardMode === 'goSecondOnly').length : 0;
      const bbBothWays     = seg.breakboard ? seg.breakboard.cards.filter(c => c._breakboardMode === 'bothWays').length : 0;
      const bbCount        = seg.breakboard ? seg.breakboard.K : 0;

      // Score de consistance contextuel selon Go First / Go Second
      let consistency;
      if (handSize === 6) {
        // ── Go Second ──
        // En go second on veut :
        //   1. Pouvoir briser le board adverse (BB, HT)
        //   2. Pouvoir jouer sa propre combo (starters + extenders)
        //   3. Avoir des starters multiples = main explosive capable de remonter des boards lourds
        //   4. Les briques sont moins pénalisantes (main de 6 cartes)

        // explosiveHand : ≥2 pièces jouables en main sans brick
        // Déjà calculé dans le MC principal via doubleStarter (≥2 starters ou combo+starter, sans brick)
        const explosiveHand = scenarios.doubleStarter || 0;

        if (bbCount > 0) {
          // Deck avec Break Boards : idéal go second
          consistency = Math.round(
            (scenarios.goSecondCombo  * 30) +  // BB + starter = parfait (briser + jouer)
            (scenarios.goSecondHand   * 25) +  // ≥1 BB sans brick = peut briser
            (explosiveHand            * 20) +  // main explosive (2+ pièces de combo)
            (finalPlayable            * 15) +  // main jouable de base
            ((1-scenarios.brickedHand)* 10)    // pas trop brickée
          );
        } else {
          // Deck sans BB : on mise sur les starters multiples + HT pour remonter
          // Une main avec 3+ starters/extenders peut souvent remonter un board en go second
          consistency = Math.round(
            (explosiveHand            * 35) +  // main explosive = capacité à remonter
            (finalPlayable            * 25) +  // main jouable
            (scenarios.comboHand      * 20) +  // starter + HT = jouer + interrompre
            ((1-scenarios.brickedHand)* 20)    // pas trop brickée
          );
        }
      } else {
        // ── Go First ──
        // Objectif : poser un board. Les briques seules sont mauvaises, mais une brique
        // avec un starter reste jouable (elle peut extend). Ce qui est catastrophique
        // c'est la main MORTE : 0 starter, 0 combo, que des briques/neutres.
        //
        // Calibration cible :
        //   Deck compétitif viable tournoi (18 starters, 8 HT, 11 briques/40) → grade A (70-84)
        //   Deck très consistant (20+ starters, 5 briques) → grade S (85+)
        //   Deck fragile (10 starters, 15 briques) → grade C ou moins
        //
        // Poids :
        //   45% playableHand  — critère principal : ouvre-t-on un starter ou un combo ?
        //   25% comboHand     — qualité : starter + handtrap en même temps
        //   15% doubleStarter — explosivité : main avec plusieurs pièces
        //   15% pénalité main morte (deadHand) — la vraie catastrophe, pas juste "avoir des briques"
        //
        // Break Boards "Both Ways" agissent comme des handtraps en go first (protection)
        const bbBoostGoFirst = bbBothWays > 0
          ? HyperGeo.atLeast(mainDeck.length, bbBothWays, handSize, 1) * 0.08
          : 0;
        // Break Boards "Go Second Only" = soft bricks, pénalité légère
        const softBrickPenalty = bbGoSecondOnly > 0
          ? Math.max(0, (bbGoSecondOnly / mainDeck.length) * 0.10)
          : 0;

        const adjPlayable = Math.min(1, Math.max(0, finalPlayable - softBrickPenalty + bbBoostGoFirst));

        consistency = Math.round(
          ((1 - scenarios.deadHand) * 35) +  // priorité 1 : éviter les mains mortes
          (scenarios.comboHand      * 30) +  // priorité 2 : starter + handtrap
          (scenarios.doubleStarter  * 20) +  // priorité 3 : double starter
          (adjPlayable              * 15)    // priorité 4 : jouable basique
        );
      }

      return {
        deckSize: N,
        handSize: n,
        segmentation: Object.fromEntries(
          Object.entries(seg).filter(([k]) => k !== 'total').map(([k, v]) => [k, v.K])
        ),
        basicStats: basic,
        scenarios,
        hoptAnalysis,
        consistanceBoost,
        boostedPlayable,
        comboLinesReport,
        finalPlayable,
        consistencyScore: consistency,
        grade: consistency >= 85 ? 'S' : consistency >= 70 ? 'A' : consistency >= 50 ? 'B' : consistency >= 40 ? 'C' : consistency >= 31 ? 'D' : consistency >= 20 ? 'E' : 'F',
      };
      } catch(e) {
        console.error('[ProbaEngine.fullReport] CRASH:', e);
        return { error: 'Erreur interne: ' + e.message };
      }
    },

    /**
     * Calcule la probabilité d'une main personnalisée (interface builder).
     *
     * @param {Object[]} mainDeck
     * @param {number}   handSize
     * @param {Object}   conditions  - ex: { starter:{mode:'atLeast',k:1}, brick:{mode:'exact',k:0} }
     * @returns {number}
     */
    customScenario(mainDeck, handSize, conditions) {
      const scenario = Object.entries(conditions).map(([tag, cond]) => ({
        tag,
        mode: cond.mode,
        k:    cond.k,
      }));
      return this.scenarioProbability(mainDeck, handSize, scenario);
    },

    /**
     * Monte Carlo — simulation de N mains pour validation.
     * À utiliser pour vérifier les calculs analytiques.
     *
     * @param {Object[]} mainDeck
     * @param {number}   handSize
     * @param {number}   iterations  (default: 100 000)
     * @returns {Object}  fréquences observées par tag
     */
    monteCarlo(mainDeck, handSize = 5, iterations = 100_000) {
      const N   = mainDeck.length;
      const counts = { starter:0, extender:0, handtrap:0, brick:0, breakboard:0, staple:0, consistance:0, neutral:0 };
      const playable = { playableHand: 0, brickedHand: 0 };

      for (let i = 0; i < iterations; i++) {
        // Shuffle rapide (Fisher-Yates partiel)
        const deck = mainDeck.slice();
        for (let j = 0; j < handSize; j++) {
          const r = j + Math.floor(Math.random() * (N - j));
          [deck[j], deck[r]] = [deck[r], deck[j]];
        }
        const hand = deck.slice(0, handSize);

        const handCounts = { starter:0, extender:0, handtrap:0, brick:0, breakboard:0, staple:0, consistance:0, neutral:0 };
        hand.forEach(card => {
          const tags = card._tags || [];
          if      (tags.includes('brick'))    handCounts.brick++;
          else if (tags.includes('handtrap')) handCounts.handtrap++;
          else if (tags.includes('starter'))  handCounts.starter++;
          else if (tags.includes('extender')) handCounts.extender++;
          else if (tags.includes('breakboard'))  handCounts.breakboard++;
          else if (tags.includes('staple'))      handCounts.staple++;
          else if (tags.includes('consistance')) handCounts.consistance++;
          else                                   handCounts.neutral++;
        });

        for (const k of Object.keys(counts)) counts[k] += handCounts[k];

        if (handCounts.starter >= 1 && handCounts.brick === 0) playable.playableHand++;
        if (handCounts.brick >= 2) playable.brickedHand++;
      }

      const result = {};
      for (const [k, v] of Object.entries(counts)) {
        result[k] = { avgPerHand: (v / iterations).toFixed(3) };
      }
      result.scenarios = {};
      for (const [k, v] of Object.entries(playable)) {
        result.scenarios[k] = ((v / iterations) * 100).toFixed(2) + '%';
      }
      return result;
    },
  };


  /* ══════════════════════════════════════════════════════════════════════════
     §7 — INTERFACE PUBLIQUE
     ══════════════════════════════════════════════════════════════════════════ */

  const ProbaEngine = {
    HyperGeo,
    AutoTagger,
    DeckSegmenter,
    DeadCopyEngine,
    HandSimulator,

    /**
     * Point d'entrée rapide : analyse complète du main deck courant.
     * S'intègre avec l'objet A (deckbuilder) de app.js.
     *
     * @param {number} handSize  5 (going first) ou 6 (going second)
     * @returns {Object}  rapport complet
     */
    analyze(handSize = 5) {
      const deck = typeof A !== 'undefined' ? A.getDeck() : null;
      if (!deck || !deck.main || deck.main.length === 0) {
        return { error: 'Aucun main deck disponible.' };
      }
      const report = HandSimulator.fullReport(deck.main, handSize);
      if (!report) return { error: 'Aucun main deck disponible.' };
      return report;
    },

    /**
     * Auto-tag toutes les cartes du deck courant.
     */
    autoTagDeck(overwrite = false) {
      const deck = typeof A !== 'undefined' ? A.getDeck() : null;
      if (!deck) return 0;
      const all = [...(deck.main || []), ...(deck.extra || []), ...(deck.side || [])];
      return AutoTagger.tagAll(all, overwrite);
    },

    /**
     * Formate un rapport en HTML pour insertion dans une modal.
     * @param {Object} report  retour de analyze()
     * @returns {string}  HTML
     */
    reportToHTML(report) {
      if (report.error) return `<p style="color:var(--red)">${report.error}</p>`;

      const _isEn = (window._lang === 'en');
      const pct     = v => (v * 100).toFixed(1) + '%';
      const gradeColor = { S:'#7c3aed', A:'#16a34a', B:'#65a30d', C:'#ca8a04', D:'#ea580c', E:'#f97316', F:'#dc2626' };
      const segColors  = { starter:'var(--green)', extender:'var(--gold)', handtrap:'var(--blue)', breakboard:'#f97316', brick:'var(--red)', staple:'#a855f7', consistance:'#06b6d4', neutral:'var(--tx3)' };
      const segLabels  = _isEn ? { starter:'Starters', extender:'Extenders', handtrap:'Hand Traps', breakboard:'Board Breakers', brick:'Bricks', staple:'Staples', consistance:'Consistency', neutral:'Neutral' } : { starter:'Starters', extender:'Extenders', handtrap:'Handtraps', breakboard:'Break Boards', brick:'Briques', staple:'Staples', consistance:'Consistance', neutral:'Neutres' };
      const gc = report.grade, gcol = gradeColor[gc] || 'var(--tx)';

      // ── Scénarios — labels et sous-titres sans abréviations ──
      const _sl_fr = [
        { key:'playableHand',    label:'Main jouable',         sub:'≥1 Starter ou combo · 0 Brique — simulation 80k',             color:'var(--green)',  pos:true  },
        { key:'comboHand',       label:'Combo + Handtrap',     sub:'≥1 Starter · ≥1 Handtrap · 0 Brique',color:'#a855f7',     pos:true  },
        { key:'doubleStarter',   label:'Double Starter',       sub:'≥2 Starters · 0 Brique',            color:'#22c55e',      pos:true  },
        { key:'doubleStarterHT', label:'2 Starters + Handtrap',sub:'≥2 Starters · ≥1 Handtrap',         color:'#06b6d4',      pos:true  },
        { key:'starterOnly',     label:'Starter seul',         sub:'≥1 Starter · 0 Handtrap · 0 Brique',color:'var(--gold)',  pos:true  },
        { key:'starterDoubleHT', label:'Starter + 2 Handtraps',sub:'≥1 Starter · ≥2 Handtraps',         color:'#818cf8',      pos:true  },
        { key:'doubleHandtrap',  label:'2 Handtraps',          sub:'≥2 Handtraps en main',               color:'var(--blue)',  pos:true  },
        { key:'tripleHandtrap',  label:'3 Handtraps +',        sub:'≥3 Handtraps en main',               color:'#1d4ed8',      pos:true  },
        { key:'anyBrick',        label:'Au moins 1 Brique',    sub:'≥1 Brique dans la main',             color:'#ea580c',      pos:false },
        { key:'brickedHand',     label:'Main brickée',         sub:'≥2 Briques dans la main',            color:'var(--red)',   pos:false },
        { key:'goSecondHand',    label:'Break Board en main',  sub:'≥1 Break Board · 0 Brique',          color:'#f97316',      pos:true,  goSecond:true },
        { key:'goSecondCombo',   label:'Break Board + Starter',sub:'≥1 Break Board · ≥1 Starter',        color:'#fb923c',      pos:true,  goSecond:true },
      ];
      const _sl_en = [
        { key:'playableHand',    label:'Playable Hand',        sub:'≥1 Starter or combo · 0 Brick — 80k simulation',              color:'var(--green)',  pos:true  },
        { key:'comboHand',       label:'Combo + Hand Trap',    sub:'≥1 Starter · ≥1 Hand Trap · 0 Brick',color:'#a855f7',    pos:true  },
        { key:'doubleStarter',   label:'Double Starter',       sub:'≥2 Starters · 0 Brick',             color:'#22c55e',      pos:true  },
        { key:'doubleStarterHT', label:'2 Starters + HT',      sub:'≥2 Starters · ≥1 Hand Trap',        color:'#06b6d4',      pos:true  },
        { key:'starterOnly',     label:'Starter Only',         sub:'≥1 Starter · 0 Hand Trap · 0 Brick',color:'var(--gold)',  pos:true  },
        { key:'starterDoubleHT', label:'Starter + 2 HTs',      sub:'≥1 Starter · ≥2 Hand Traps',        color:'#818cf8',      pos:true  },
        { key:'doubleHandtrap',  label:'2 Hand Traps',         sub:'≥2 Hand Traps in hand',              color:'var(--blue)',  pos:true  },
        { key:'tripleHandtrap',  label:'3 Hand Traps+',        sub:'≥3 Hand Traps in hand',              color:'#1d4ed8',      pos:true  },
        { key:'anyBrick',        label:'At Least 1 Brick',     sub:'≥1 Brick in hand',                  color:'#ea580c',      pos:false },
        { key:'brickedHand',     label:'Bricked Hand',         sub:'≥2 Bricks in hand',                 color:'var(--red)',   pos:false },
        { key:'goSecondHand',    label:'Board Breaker',        sub:'≥1 Board Breaker · 0 Brick',        color:'#f97316',      pos:true,  goSecond:true },
        { key:'goSecondCombo',   label:'Breaker + Starter',    sub:'≥1 Board Breaker · ≥1 Starter',     color:'#fb923c',      pos:true,  goSecond:true },
      ];
      const scenarioList = _isEn ? _sl_en : _sl_fr;

      // ── COLONNE GAUCHE ──
      let left = '';

      // Header : Grade + Score + Composition
      left += `
        <div style="display:grid;grid-template-columns:80px 120px 1fr;gap:8px;margin-bottom:16px">
          <div style="background:${gcol}18;border:2px solid ${gcol}40;border-radius:10px;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:12px 8px">
            <div style="font-size:42px;font-weight:900;line-height:1;color:${gcol}">${gc}</div>
            <div style="font-size:10px;font-weight:700;letter-spacing:1px;color:${gcol}80;text-transform:uppercase;margin-top:3px">Grade</div>
          </div>
          <div style="background:var(--sur2);border:1px solid var(--bor);border-radius:10px;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:12px 8px">
            <div style="font-size:36px;font-weight:800;line-height:1;color:var(--tx)">${report.consistencyScore}<span style="font-size:14px;color:var(--tx3);font-weight:500">/100</span></div>
            <div style="font-size:10px;font-weight:600;color:var(--tx3);margin-top:4px">${_isEn ? (report.handSize === 5 ? 'Go First — 5 cards' : 'Go Second — 6 cards') : (report.handSize === 5 ? 'Go First — 5 cartes' : 'Go Second — 6 cartes')}</div>
          </div>
          <div style="background:var(--sur2);border:1px solid var(--bor);border-radius:10px;padding:10px 14px;display:flex;flex-wrap:wrap;gap:8px;align-items:center">
            ${Object.entries(report.segmentation).filter(([k])=>k!=='neutral'&&report.segmentation[k]>0).map(([k,v])=>`
              <div style="display:flex;flex-direction:column;align-items:center;min-width:52px">
                <img src="/assets/img/tags/${k}.png" style="width:20px;height:20px;object-fit:contain;background:transparent;margin-bottom:2px" onerror="this.style.display='none'">
                <div style="font-size:24px;font-weight:800;color:${segColors[k]};line-height:1">${v}</div>
                <div style="font-size:10px;color:var(--tx3);white-space:nowrap;margin-top:2px">${segLabels[k]}</div>
              </div>`).join('')}
          </div>
        </div>`;

      // Section titre helper
      const sectionTitle = (t) => `<div style="font-size:10px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:var(--tx3);margin:14px 0 8px;padding-bottom:6px;border-bottom:1px solid var(--bor)">${t}</div>`;

      // ── Probabilités pures starters (hypergéométrique exacte) ──
      const _N   = report.deckSize;
      const _n   = report.handSize;
      const _K   = report.segmentation.starter || 0;
      const _Kb  = report.segmentation.brick    || 0;

      // P(≥1 starter)
      const _pAtLeast1St  = _K > 0 ? HyperGeo.atLeast(_N, _K, _n, 1) : 0;
      // P(≥1 starter, 0 brick) — combinaison exacte via Monte Carlo déjà calculé → on recalcule proprement
      // P(0 brick) * P(≥1 starter | 0 brick) ≈ on utilise multiCondition
      const _pSt0Br = _K > 0 ? HyperGeo.multiCondition(_N, _n, [
        { K: _K,  mode: 'atLeast', k: 1 },
        { K: _Kb, mode: 'exact',   k: 0 },
      ]) : 0;
      // P(≥2 starters, 0 brick)
      const _pDblSt0Br = _K >= 2 ? HyperGeo.multiCondition(_N, _n, [
        { K: _K,  mode: 'atLeast', k: 2 },
        { K: _Kb, mode: 'exact',   k: 0 },
      ]) : 0;

      const _pct = v => (v * 100).toFixed(1) + '%';
      const _col1 = _pAtLeast1St >= 0.6 ? 'var(--green)' : _pAtLeast1St >= 0.4 ? 'var(--gold)' : 'var(--red)';
      const _col2 = _pSt0Br     >= 0.5 ? 'var(--green)' : _pSt0Br     >= 0.35 ? 'var(--gold)' : 'var(--red)';
      const _col3 = _pDblSt0Br  >= 0.3 ? 'var(--green)' : _pDblSt0Br  >= 0.15 ? 'var(--gold)' : 'var(--red)';

      left += sectionTitle(_isEn ? 'Pure Starter Odds' : 'Probabilités starters pures');
      left += `<div style="font-size:11px;color:var(--tx3);margin-bottom:8px;line-height:1.5;background:var(--sur2);border-left:3px solid var(--blue);border-radius:0 6px 6px 0;padding:6px 10px">
        ${_isEn
          ? '📐 <b style="color:var(--tx)">Exact hypergeometric calculation</b> — based on tagged starters only. Unlike "Playable Hand" below (which counts combos + consistency via 80k simulation), these odds reflect the raw probability of drawing a tagged starter card.'
          : '📐 <b style="color:var(--tx)">Calcul hypergéométrique exact</b> — basé uniquement sur les cartes taggées <i>starter</i>. Contrairement à "Main jouable" ci-dessous (qui compte combos + consistance via simulation 80k mains), ces probabilités reflètent les chances brutes de piocher un starter taggé.'}
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-bottom:4px">
        <div style="background:var(--sur2);border:1px solid var(--bor);border-radius:8px;padding:10px 12px;border-left:3px solid ${_col1}">
          <div style="font-size:10px;color:var(--tx3);margin-bottom:4px">${_isEn ? '≥1 Starter' : '≥1 Starter'}</div>
          <div style="font-size:22px;font-weight:800;color:${_col1};line-height:1">${_pct(_pAtLeast1St)}</div>
          <div style="font-size:10px;color:var(--tx3);margin-top:3px">${_K} starter${_K>1?'s':''} / ${_N} cartes</div>
        </div>
        <div style="background:var(--sur2);border:1px solid var(--bor);border-radius:8px;padding:10px 12px;border-left:3px solid ${_col2}">
          <div style="font-size:10px;color:var(--tx3);margin-bottom:4px">${_isEn ? '≥1 Starter · 0 Brick' : '≥1 Starter · 0 Brique'}</div>
          <div style="font-size:22px;font-weight:800;color:${_col2};line-height:1">${_pct(_pSt0Br)}</div>
          <div style="font-size:10px;color:var(--tx3);margin-top:3px">${_Kb} brique${_Kb>1?'s':''} dans le deck</div>
        </div>
        <div style="background:var(--sur2);border:1px solid var(--bor);border-radius:8px;padding:10px 12px;border-left:3px solid ${_col3}">
          <div style="font-size:10px;color:var(--tx3);margin-bottom:4px">${_isEn ? '≥2 Starters · 0 Brick' : '≥2 Starters · 0 Brique'}</div>
          <div style="font-size:22px;font-weight:800;color:${_col3};line-height:1">${_pct(_pDblSt0Br)}</div>
          <div style="font-size:10px;color:var(--tx3);margin-top:3px">${_isEn ? 'Double opener' : 'Double ouverture'}</div>
        </div>
      </div>`;

      // Scénarios positifs
      left += sectionTitle(_isEn ? 'Opening Hand Scenarios' : 'Scénarios d\'ouverture positifs');
      left += `<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;margin-bottom:4px;align-items:start">`;
      // Charger les états collapsed depuis localStorage
      let _scCollapsed = {};
      try { _scCollapsed = JSON.parse(localStorage.getItem('ygo_proba_collapsed') || '{}'); } catch(_) {}

      scenarioList.filter(s=>s.pos && (!s.goSecond || report.handSize===6)).forEach(s => {
        const v = report.scenarios[s.key] ?? 0;
        const pctVal = (v * 100).toFixed(1);
        const sid = 'sc-' + s.key;
        const isCollapsed = !!_scCollapsed[s.key];
        left += `
          <div style="background:var(--sur2);border-radius:7px;border-left:3px solid ${s.color};overflow:hidden">
            <div style="display:flex;align-items:center;gap:10px;padding:6px 10px;cursor:pointer" onclick="(function(el){const b=el.nextElementSibling;const collapsed=b.style.display==='none';b.style.display=collapsed?'':'none';el.querySelector('.sc-arrow').textContent=collapsed?'▾':'▸';try{const k=JSON.parse(localStorage.getItem('ygo_proba_collapsed')||'{}');k['${s.key}']=!collapsed;localStorage.setItem('ygo_proba_collapsed',JSON.stringify(k));}catch(e){}})(this)">
              <div style="flex:1;min-width:0">
                <div style="font-size:12px;font-weight:700;color:var(--tx);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${s.label}</div>
              </div>
              <div style="font-size:15px;font-weight:800;color:${s.color};min-width:42px;text-align:right">${pctVal}%</div>
              <span class="sc-arrow" style="font-size:10px;color:var(--tx3);flex-shrink:0">${isCollapsed ? '▸' : '▾'}</span>
            </div>
            <div style="padding:0 10px 6px;${isCollapsed ? 'display:none' : ''}">
              <div style="font-size:11px;color:var(--tx3);margin-bottom:4px">${s.sub}</div>
              <div style="height:4px;border-radius:2px;background:var(--sur3);overflow:hidden">
                <div style="height:100%;width:${Math.round(v*100)}%;background:${s.color};border-radius:2px;transition:width .5s"></div>
              </div>
            </div>
          </div>`;
      });
      left += `</div>`;

      // Scénarios négatifs
      left += sectionTitle(_isEn ? 'Risks' : 'Risques');
      left += `<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;align-items:start">`;
      scenarioList.filter(s=>!s.pos).forEach(s => {
        const v = report.scenarios[s.key] ?? 0;
        const pctVal = (v * 100).toFixed(1);
        const isCollapsed = !!_scCollapsed[s.key];
        left += `
          <div style="background:var(--sur2);border-radius:7px;border-left:3px solid ${s.color};overflow:hidden">
            <div style="display:flex;align-items:center;gap:10px;padding:6px 10px;cursor:pointer" onclick="(function(el){const b=el.nextElementSibling;const collapsed=b.style.display==='none';b.style.display=collapsed?'':'none';el.querySelector('.sc-arrow').textContent=collapsed?'▾':'▸';try{const k=JSON.parse(localStorage.getItem('ygo_proba_collapsed')||'{}');k['${s.key}']=!collapsed;localStorage.setItem('ygo_proba_collapsed',JSON.stringify(k));}catch(e){}})(this)">
              <div style="flex:1;min-width:0">
                <div style="font-size:12px;font-weight:700;color:var(--tx)">${s.label}</div>
              </div>
              <div style="font-size:15px;font-weight:800;color:${s.color};min-width:42px;text-align:right">${pctVal}%</div>
              <span class="sc-arrow" style="font-size:10px;color:var(--tx3);flex-shrink:0">${isCollapsed ? '▸' : '▾'}</span>
            </div>
            <div style="padding:0 10px 6px;${isCollapsed ? 'display:none' : ''}">
              <div style="font-size:11px;color:var(--tx3);margin-bottom:4px">${s.sub}</div>
              <div style="height:4px;border-radius:2px;background:var(--sur3);overflow:hidden">
                <div style="height:100%;width:${Math.round(v*100)}%;background:${s.color};border-radius:2px;transition:width .5s"></div>
              </div>
            </div>
          </div>`;
      });
      left += `</div>`;

      // Boost consistance
      if (report.consistanceBoost && report.consistanceBoost.cards.length > 0) {
        const cb = report.consistanceBoost;
        const boostCol = cb.boost >= 0.08 ? 'var(--green)' : cb.boost >= 0.03 ? 'var(--gold)' : 'var(--tx3)';
        left += sectionTitle(_isEn ? 'Consistency Boost' : 'Boost de consistance');
        left += `<div style="background:var(--sur2);border:1px solid var(--bor);border-radius:8px;padding:10px 12px">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
            <div style="flex:1;text-align:center">
              <div style="font-size:10px;color:var(--tx3);margin-bottom:2px">Sans résolution</div>
              <div style="font-size:16px;font-weight:700;color:var(--tx)">${(cb.baseRate*100).toFixed(1)}%</div>
            </div>
            <div style="color:var(--tx3);font-size:16px">→</div>
            <div style="flex:1;text-align:center">
              <div style="font-size:10px;color:var(--tx3);margin-bottom:2px">Après résolution</div>
              <div style="font-size:16px;font-weight:700;color:${boostCol}">${(cb.boostedRate*100).toFixed(1)}%</div>
            </div>
            <div style="background:${boostCol}18;border:1px solid ${boostCol}40;border-radius:6px;padding:5px 10px;text-align:center">
              <div style="font-size:10px;color:var(--tx3)">${t('combo.boostNet')}</div>
              <div style="font-size:17px;font-weight:800;color:${boostCol}">+${(cb.boost*100).toFixed(1)}%</div>
            </div>
          </div>
          ${cb.cards.map(cd=>`<div style="display:flex;align-items:center;gap:6px;border-top:1px solid var(--bor);padding-top:5px;margin-top:5px;font-size:11px">
            <span style="font-weight:600;flex:1;color:var(--tx)">${cd.qty}× ${cd.name}</span>
            ${cd.seen>0?`<span style="color:var(--tx3)">Voit <b style="color:var(--tx)">${cd.seen}</b> cartes · garde <b style="color:var(--tx)">${cd.kept}</b></span>`:`<span style="color:var(--tx3)">Pioche <b style="color:var(--tx)">${cd.kept}</b></span>`}
          </div>`).join('')}
        </div>`;
      }

      // ── Scénario personnalisé ──
      left += sectionTitle(_isEn ? 'Custom Scenario' : 'Scénario personnalisé');
      left += `<div style="font-size:11px;color:var(--tx3);line-height:1.5;margin-bottom:8px">${_isEn ? 'Define a combination of conditions and calculate the probability of drawing that exact hand.' : "Définis une combinaison de conditions et calcule la probabilité d'obtenir cette main précise."}</div>`
            + '<div id="custom-proba-conditions" style="display:flex;flex-direction:column;gap:5px;margin-bottom:6px"></div>'
            + `<div id="custom-proba-empty-btn" style="margin-bottom:6px"><button onclick="_probaAddCondition();document.getElementById('custom-proba-empty-btn').style.display='none'" style="padding:5px 12px;background:var(--sur2);border:1px solid var(--bor);border-radius:6px;color:var(--tx2);font-size:11px;font-weight:600;cursor:pointer;transition:.15s" onmouseenter="this.style.borderColor='var(--blue)';this.style.color='var(--blue)'" onmouseleave="this.style.borderColor='var(--bor)';this.style.color='var(--tx2)'">${_isEn ? '+ Add condition' : '+ Ajouter une condition'}</button></div>`
            + '<div id="custom-proba-result"></div>';

      // (Lignes de combo déplacées dans la colonne droite)

      // HOPT
      if (report.hoptAnalysis.hoptCards > 0) {
        left += sectionTitle(_isEn ? 'Potentially Dead Copies' : 'Doublons potentiellement morts');
        left += `<div style="background:var(--sur2);border:1px solid var(--bor);border-radius:8px;padding:10px 12px">
          <div style="font-size:11px;color:var(--tx3);margin-bottom:6px">Briques mortes / main : <strong style="color:${parseFloat(report.hoptAnalysis.deadBricksPerHand)>0.3?'var(--red)':'var(--green)'}">${report.hoptAnalysis.deadBricksPerHand}</strong></div>`;
        report.hoptAnalysis.details.forEach(d => {
          left += `<div style="border-top:1px solid var(--bor);padding-top:5px;margin-top:5px">
            <div style="font-weight:600;font-size:12px;color:var(--tx)">${d.name} ×${d.copies}</div>
            <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:2px;font-size:11px;color:var(--tx3)">
              <span>1 en main : <b style="color:var(--tx)">${pct(d.pExact1)}</b></span>
              <span>Doublon mort : <b style="color:var(--red)">${pct(d.pDeadDouble)}</b></span>
              ${d.copies>=3?`<span>Triple : <b style="color:var(--red)">${pct(d.pDeadTriple)}</b></span>`:''}
            </div>
            <div style="margin-top:3px;font-size:11px;color:var(--tx3)">${d.suggestion}</div>
          </div>`;
        });
        left += `</div>`;
      }

      // ── Lignes de combo pour colonne droite ──
      let comboLinesHTML = '';
      // Utilise TOUTES les lignes (cachées ou non) pour l'affichage — getLines() pas getActiveLines()
      const _allComboLines = typeof ComboLines !== 'undefined' ? ComboLines.getLines().filter(l=>l.cards.length>=2) : [];
      const _clReport = (_allComboLines.length > 0)
        ? { lines: _allComboLines.map(l => ({
                id: l.id, name: l.name, cards: l.cards,
                size: [...new Set(l.cards.map(c=>c.id))].length,
                type: [...new Set(l.cards.map(c=>c.id))].length <= 4
                  ? [...new Set(l.cards.map(c=>c.id))].length + '-card' : 'multi',
                // prob depuis le report si dispo, sinon 0
                prob: (report.comboLinesReport?.lines?.find(r=>r.id===l.id)?.prob) ?? 0
              })), overallBoost: report.comboLinesReport?.overallBoost ?? 0, playableWithCombo: 0 }
        : null;
      if (_clReport && _clReport.lines.length > 0) {
        const cl = _clReport;
        const tcl = { '1-card':'var(--green)', '2-card':'var(--blue)', '3-card':'var(--gold)', 'multi':'var(--purple)' };
        // Vérifier si tous les combos sont actifs ou non pour le label du toggle global
        const _allLines = typeof ComboLines !== 'undefined' ? ComboLines.getLines() : [];
        const _allHidden = _allLines.length > 0 && _allLines.every(l => l.hidden);
        const _allActive = _allLines.length > 0 && _allLines.every(l => !l.hidden);
        const _toggleAllLabel = _allHidden ? t('combo.allEnable') : t('combo.allDisable');
        const _toggleAllFn = _allHidden ? '_comboActivateAll()' : '_comboDeactivateAll()';

        comboLinesHTML += `<div style="display:flex;align-items:center;gap:6px;padding-bottom:6px;border-bottom:1px solid var(--bor);margin-bottom:10px">
            <span style="font-size:10px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:var(--tx3);flex:1">Lignes de combo</span>
            <button onclick="${_toggleAllFn}"
              style="font-size:10px;padding:2px 8px;background:var(--sur3);border:1px solid var(--bor);border-radius:4px;color:var(--tx2);cursor:pointer;transition:.15s;white-space:nowrap"
              onmouseenter="this.style.borderColor='var(--blue)';this.style.color='var(--blue)'"
              onmouseleave="this.style.borderColor='var(--bor)';this.style.color='var(--tx2)'">${_toggleAllLabel}</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:5px;margin-bottom:14px">`;
        cl.lines.forEach((l, li) => {
          const col = tcl[l.type] || 'var(--tx3)';
          // Récupérer l'état hidden réel depuis ComboLines (pas depuis le report qui peut être stale)
          const _realLine = typeof ComboLines !== 'undefined' ? ComboLines.getLines().find(x => x.id === l.id) : null;
          const _isHidden = _realLine ? !!_realLine.hidden : false;
          const _eyeIcon  = _isHidden ? '⊘' : '👁';
          const _eyeCol   = _isHidden ? 'var(--tx3)' : 'var(--tx2)';
          comboLinesHTML += `<div style="background:var(--sur3);border-radius:7px;padding:6px 8px;opacity:${_isHidden ? '.45' : '1'};transition:opacity .2s">
            <div style="display:flex;align-items:center;gap:4px;margin-bottom:5px">
              <span style="font-size:9px;font-weight:800;background:${col};color:#fff;border-radius:3px;padding:1px 6px">${l.type}</span>
              <div style="flex:1;height:3px;border-radius:2px;background:var(--sur2);overflow:hidden"><div style="height:100%;width:${Math.round(l.prob*100)}%;background:${col};border-radius:2px"></div></div>
              <span style="font-size:13px;font-weight:800;color:${col};flex-shrink:0">${(l.prob*100).toFixed(1)}%</span>
              <button onclick="ComboLines.toggleHidden(${l.id})" title="${_isHidden ? 'Activer' : 'Désactiver'}"
                style="background:none;border:none;cursor:pointer;font-size:12px;padding:1px 3px;color:${_eyeCol};line-height:1;flex-shrink:0"
                onmouseenter="this.style.color='var(--gold)'"
                onmouseleave="this.style.color='${_eyeCol}'">${_eyeIcon}</button>
              <button onclick="_comboDeleteFromProba(${l.id})" title="Supprimer"
                style="background:none;border:none;cursor:pointer;font-size:11px;padding:1px 3px;color:var(--tx3);line-height:1;flex-shrink:0"
                onmouseenter="this.style.color='var(--red)'"
                onmouseleave="this.style.color='var(--tx3)'">✕</button>
            </div>
            <div style="display:flex;gap:3px;flex-wrap:wrap;align-items:center">
              ${l.cards.map(cd => {
                const imgSrc = typeof imgProxy === 'function' ? imgProxy(cd.img||'') : (cd.img||'');
                return `<img src="${imgSrc}" title="${cd.name}" style="width:28px;height:41px;object-fit:cover;border-radius:3px;flex-shrink:0" onerror="this.style.opacity='.3'">`;
              }).join('')}
              <button onclick="_statsCombosAddCard(${l.id})"
                style="width:28px;height:41px;border-radius:3px;border:1px dashed var(--bor2);background:transparent;color:var(--tx3);font-size:16px;cursor:pointer;flex-shrink:0;transition:.15s"
                onmouseenter="this.style.borderColor='var(--blue)';this.style.color='var(--blue)'"
                onmouseleave="this.style.borderColor='var(--bor2)';this.style.color='var(--tx3)'"
                title="Modifier ce combo">+</button>
            </div>
          </div>`;
        });
        if (cl.overallBoost > 0.005) {
          const bc = cl.overallBoost>=0.08?'var(--green)':cl.overallBoost>=0.03?'var(--gold)':'var(--tx3)';
          comboLinesHTML += `<div style="display:flex;justify-content:space-between;font-size:11px;padding:4px 2px">
            <span style="color:var(--tx3)">${t('combo.boostNet')}</span>
            <span style="font-weight:800;color:${bc}">+${(cl.overallBoost*100).toFixed(1)}%</span>
          </div>`;
        }
        comboLinesHTML += `<button onclick="_statsCombosNew()"
          style="width:100%;margin-top:6px;padding:5px;background:transparent;border:1px dashed var(--bor2);border-radius:6px;color:var(--tx3);font-size:11px;font-weight:600;cursor:pointer;transition:.15s"
          onmouseenter="this.style.borderColor='var(--blue)';this.style.color='var(--blue)'"
          onmouseleave="this.style.borderColor='var(--bor2)';this.style.color='var(--tx3)'">
          ${t('combo.newCombo')}
        </button>`;
        comboLinesHTML += '</div>';
      }

      // Si aucun combo : afficher un bouton pour en créer un
      if (!comboLinesHTML) {
        comboLinesHTML = `<div style="text-align:center;padding:10px 0">
          <div style="font-size:11px;color:var(--tx3);margin-bottom:8px;line-height:1.5">Aucun combo défini.<br>Lie des cartes qui fonctionnent ensemble.</div>
          <button onclick="_statsCombosNew()"
            style="padding:6px 16px;background:var(--blue);border:none;border-radius:6px;color:#fff;font-size:11px;font-weight:700;cursor:pointer">
            + Nouveau combo
          </button>
        </div>`;
      }

      // ── COLONNE DROITE : Lignes de combo uniquement ──
      const right = `
        <div style="display:flex;flex-direction:column;gap:10px">
          ${comboLinesHTML}
        </div>`;

      // ── Layout 2 colonnes, scroll indépendant de chaque côté ──
      const html = `
        <div style="display:grid;grid-template-columns:1fr 280px;gap:16px;flex:1;min-height:0;align-items:start;padding:12px 0">
          <div style="overflow-y:auto;overflow-x:hidden;padding-right:6px;max-height:calc(90vh - 140px)">${left}</div>
          <div style="background:var(--sur2);border:1px solid var(--bor);border-radius:10px;padding:12px 14px;overflow-y:auto;max-height:calc(90vh - 140px)">${right}</div>
        </div>`;

      return html;
    },
  };

  /* ── Export global ──

  /* ── Export global ── */
  global.ProbaEngine = ProbaEngine;

  // Auto-log au chargement
  console.log('[ProbaEngine] Moteur hypergéométrique YGO chargé ✓');
  console.log('  → ProbaEngine.analyze(5|6)         Rapport complet');
  console.log('  → ProbaEngine.autoTagDeck()         Auto-tag du deck courant');
  console.log('  → ProbaEngine.HyperGeo.exact(N,K,n,k)');
  console.log('  → ProbaEngine.HandSimulator.fullReport(mainDeck, handSize)');

}(window));