/* ═══════════════════════════════════════════════════════════════════════════
   i18n.js — Internationalisation YGO Deck Manager
   Toutes les chaînes UI en FR / EN centralisées ici.
   Accès : t('key') ou t('key', { var: val })
   ═══════════════════════════════════════════════════════════════════════════ */

;(function(global) {
  'use strict';

  const STRINGS = {
    // ── Deck sections ──
    'deck.empty':          { fr: 'Aucune carte — déposez ici',       en: 'No cards — drop here' },
    'deck.chooseFormat':   { fr: 'Choisissez un format',             en: 'Choose a format' },
    'deck.chooseFormatSub':{ fr: 'Sélectionnez un format de jeu avant de créer ou importer votre deck', en: 'Select a game format before creating or importing your deck' },
    'deck.defineCombo':    { fr: '🔗 Définir les combos',            en: '🔗 Define Combos' },
    'deck.cardsFull':      { fr: '🃏', en: '🃏' },
    'deck.listView':       { fr: 'Liste', en: 'List' },
    'deck.cardsView':      { fr: 'Cartes entières', en: 'Full cards' },
    'deck.artworkView':    { fr: 'Artworks', en: 'Artworks' },

    // ── Status / warnings ──
    'status.undone':       { fr: '↩ Annulé',                         en: '↩ Undone' },
    'status.redone':       { fr: '↪ Rétabli',                        en: '↪ Redone' },
    'status.sorted':       { fr: '✓ Deck trié',                      en: '✓ Deck sorted' },
    'status.moved':        { fr: '✓ Carte déplacée vers {sec}',       en: '✓ Card moved to {sec}' },
    'status.noCard':       { fr: '⚠ Aucune carte sélectionnée',       en: '⚠ No card selected' },
    'status.chooseFormat': { fr: "Sélectionne un <b>format</b> avant d'ajouter des cartes (TCG, OCG, Goat…)", en: "Select a <b>format</b> before adding cards (TCG, OCG, Goat…)" },
    'status.extraDeckOnly':{ fr: '⚠ Seules les cartes Fusion / Synchro / Xyz / Link vont dans l\'Extra Deck', en: '⚠ Only Fusion / Synchro / Xyz / Link cards go in the Extra Deck' },
    'status.mainDeckOnly': { fr: '⚠ {name} est Extra Deck',           en: '⚠ {name} is an Extra Deck card' },
    'status.maxCopies':    { fr: '⚠ Max {max} copies',                en: '⚠ Max {max} copies' },
    'status.sectionFull':  { fr: '⚠ {sec} plein (max {max})',         en: '⚠ {sec} full (max {max})' },
    'status.sectionFullShort': { fr: '⚠ Section pleine',             en: '⚠ Section full' },
    'status.extraDeckOnlyShort': { fr: '⚠ Extra Deck uniquement',    en: '⚠ Extra Deck only' },
    'status.mainDeckOnlyShort':  { fr: '⚠ Seulement Fusion/Synchro/Xyz/Link', en: '⚠ Only Fusion/Synchro/Xyz/Link' },
    'status.noDescription':{ fr: 'Aucune description.',               en: 'No description.' },

    // ── Deck detail panel ──
    'detail.label':        { fr: 'DÉTAIL',                            en: 'DETAIL' },
    'detail.probas':       { fr: 'Probabilités (main 5 / 6)',         en: 'Probabilities (hand 5 / 6)' },

    // ── Tags menu ──
    'tag.added.staple':    { fr: '⭐ <b>{name}</b> ajoutée aux staples génériques', en: '⭐ <b>{name}</b> added to generic staples' },
    'tag.removed.staple':  { fr: '✕ <b>{name}</b> retirée des staples génériques', en: '✕ <b>{name}</b> removed from generic staples' },
    'tag.added.consistance':{ fr: '🔵 <b>{name}</b> taguée Consistance — définissez ses coefficients', en: '🔵 <b>{name}</b> tagged as Consistency — set its coefficients' },
    'tag.removed.consistance':{ fr: '✕ <b>{name}</b> retirée de la Consistance', en: '✕ <b>{name}</b> removed from Consistency' },
    'tag.noStaple':        { fr: 'Aucun staple perso.',               en: 'No custom staples.' },
    'tag.remove':          { fr: 'Retirer',                           en: 'Remove' },

    // ── Consistency popup ──
    'cons.title':          { fr: '🔵 Carte de Consistance',           en: '🔵 Consistency Card' },
    'cons.desc':           { fr: 'Réservé aux cartes qui <b style="color:var(--tx)">piochent</b>, <b style="color:var(--tx)">révèlent</b> ou <b style="color:var(--tx)">cherchent dans le deck</b> de façon générique (Pots, tuteurs non-spécifiques, etc.)', en: 'For cards that <b style="color:var(--tx)">draw</b>, <b style="color:var(--tx)">reveal</b> or <b style="color:var(--tx)">search the deck</b> generically (Pots, non-specific tutors, etc.)' },
    'cons.seen':           { fr: 'Cartes vues / révélées',            en: 'Cards seen / revealed' },
    'cons.seenSub':        { fr: 'Combien de cartes la carte regarde dans le deck ?', en: 'How many cards does it look at in the deck?' },
    'cons.kept':           { fr: 'Cartes piochées',                   en: 'Cards drawn' },
    'cons.keptSub':        { fr: 'Combien de cartes elle ajoute en main ?', en: 'How many cards does it add to hand?' },
    'cons.examples':       { fr: 'Exemples',                          en: 'Examples' },
    'cons.cancel':         { fr: 'Annuler',                           en: 'Cancel' },
    'cons.confirm':        { fr: 'Confirmer',                         en: 'Confirm' },
    'cons.toast':          { fr: '🔵 <b>{name}</b> — vues: {seen}, gardées: {kept}', en: '🔵 <b>{name}</b> — seen: {seen}, kept: {kept}' },

    // ── Break Board popup ──
    'bb.title':            { fr: '💥 Break Board',                    en: '💥 Board Breaker' },
    'bb.desc':             { fr: 'Cette carte est-elle activable <b style="color:var(--tx)">pendant le tour adverse</b> (effet rapide, piège) ou <b style="color:var(--tx)">uniquement en Go Second</b> ?<br><span style="font-size:10px">Cela impacte son poids dans le score Go First.</span>', en: 'Can this card be activated <b style="color:var(--tx)">during the opponent\'s turn</b> (quick effect, trap) or <b style="color:var(--tx)">only Go Second</b>?<br><span style="font-size:10px">This affects its weight in the Go First score.</span>' },
    'bb.goSecond':         { fr: 'Go Second uniquement',              en: 'Go Second only' },
    'bb.goSecondEx':       { fr: 'Ex: Dark Ruler No More, Lightning Storm, Evenly Matched — légèrement pénalisante Go First', en: 'Ex: Dark Ruler No More, Lightning Storm, Evenly Matched — slightly penalizes Go First' },
    'bb.both':             { fr: 'Activable aussi Go First',          en: 'Also usable Go First' },
    'bb.bothEx':           { fr: 'Ex: Forbidden Droplet — booste le score Go First', en: 'Ex: Forbidden Droplet — boosts the Go First score' },
    'bb.cancel':           { fr: 'Annuler',                           en: 'Cancel' },
    'bb.confirm':          { fr: 'Confirmer',                         en: 'Confirm' },

    // ── Combos modal ──
    'combo.desc':          { fr: 'Ne laisse pas les "bricks" fausser tes statistiques. En liant les cartes qui dépendent les unes des autres, tu permets au moteur de probabilités d\'identifier tes véritables mains de départ.<br><br>Ton score de consistance reflétera alors la viabilité réelle de ton deck, et non juste la présence de cartes individuelles.<br><br><span style="color:var(--blue);font-weight:600">Note :</span> Les combos à 1 carte ne sont pas pris en compte ici — utilise le tag <b style="color:var(--tx)">Starter</b> pour ça. Seules les cartes du <b style="color:var(--tx)">Main Deck</b> sont concernées.',
                             en: 'Don\'t let "bricks" skew your statistics. By linking cards that depend on each other, you allow the probability engine to identify your true opening hands.<br><br>Your consistency score will then reflect the real viability of your deck, not just the presence of individual cards.<br><br><span style="color:var(--blue);font-weight:600">Note:</span> 1-card combos are not counted here — use the <b style="color:var(--tx)">Starter</b> tag instead. Only <b style="color:var(--tx)">Main Deck</b> cards are counted.' },
    'combo.defineTitle':   { fr: 'Définis tes Cartes combos !',       en: 'Define your Combo Cards!' },
    'combo.newCombo':      { fr: '+ Nouveau combo',                   en: '+ New Combo' },
    'combo.modeActive':    { fr: 'Mode liaison activé — clique sur les cartes dans le deck, puis clique <b style="color:var(--tx)">Valider</b>.', en: 'Link mode active — click cards in the deck, then click <b style="color:var(--tx)">Validate</b>.' },
    'combo.none':          { fr: 'Aucun combo défini — clique le bouton ci-dessous pour commencer.', en: 'No combo defined — click the button below to start.' },
    'combo.noComboStats':  { fr: 'Aucun combo défini',                en: 'No combos defined' },
    'combo.defineBtn':     { fr: '🔗 Définir les combos',             en: '🔗 Define Combos' },
    'combo.addCard':       { fr: '+ Ajouter carte',                   en: '+ Add card' },
    'combo.allDisable':    { fr: 'Tout désactiver',                   en: 'Disable all' },
    'combo.allEnable':     { fr: 'Tout activer',                      en: 'Enable all' },
    'combo.hide':          { fr: 'Désactiver',                        en: 'Disable' },
    'combo.show':          { fr: 'Activer',                           en: 'Enable' },
    'combo.linesTitle':    { fr: 'Lignes de combo',                   en: 'Combo Lines' },
    'combo.boostNet':      { fr: 'Boost net',                         en: 'Net boost' },

    // ── Stats modal ──
    'stats.tab.stats':     { fr: 'Stats',                             en: 'Stats' },
    'stats.tab.proba':     { fr: 'Probas',                            en: 'Probas' },
    'stats.goFirst':       { fr: 'Go First — 5 cartes',              en: 'Go First — 5 cards' },
    'stats.goSecond':      { fr: 'Go Second — 6 cartes',             en: 'Go Second — 6 cards' },

    // ── Deck list UI ──
    'decks.addFav':        { fr: 'Ajouter aux favoris',               en: 'Add to favorites' },
    'decks.removeFav':     { fr: 'Retirer des favoris',               en: 'Remove from favorites' },
    'decks.rename':        { fr: 'Renommer',                          en: 'Rename' },
    'decks.delete':        { fr: 'Supprimer',                         en: 'Delete' },
    'decks.deleteTitle':   { fr: 'Supprimer ce deck ?',               en: 'Delete this deck?' },
    'decks.deleteConfirm': { fr: '🗑 Supprimer',                      en: '🗑 Delete' },
    'decks.cancel':        { fr: 'Annuler',                           en: 'Cancel' },
    'decks.deleted':       { fr: '✓ Deck supprimé',                   en: '✓ Deck deleted' },
    'decks.cleared':       { fr: 'Toutes les cartes du deck seront retirées.<br>Cette action peut être annulée avec <strong>Ctrl+Z</strong>.', en: 'All cards will be removed from the deck.<br>This action can be undone with <strong>Ctrl+Z</strong>.' },

    // ── Search mode ──
    'search.modeAuto':     { fr: 'Mode Auto — archétype → nom exact → anglais → français', en: 'Auto Mode — archetype → exact name → English → French' },
    'search.modeArchetype':{ fr: 'Archétype exact',                   en: 'Exact archetype' },
    'search.modeEn':       { fr: 'Nom anglais (fuzzy)',               en: 'English name (fuzzy)' },
    'search.modeFr':       { fr: 'Nom français (base partielle)',     en: 'French name (partial)' },

    // ── Combo pending bar ──
    'combo.pending.hint':  { fr: 'Clique les cartes à lier…',        en: 'Click cards to link…' },
    'combo.pending.validate': { fr: '✓ Valider — {n}-card combo',    en: '✓ Validate — {n}-card combo' },
    'combo.exitMode':      { fr: '✕ Quitter le mode liaison',         en: '✕ Exit link mode' },
    'combo.minCards':      { fr: 'Un combo nécessite au moins 2 cartes différentes — utilise le tag Starter pour les one-card combos', en: 'A combo requires at least 2 different cards — use the Starter tag for one-card combos' },
    'combo.created':       { fr: '🔗 {n}-card combo #{num} créé',     en: '🔗 {n}-card combo #{num} created' },
    'combo.addedCards':    { fr: 'Les cartes du combo sont déjà sélectionnées — clique pour en ajouter d\'autres', en: 'Combo cards are already selected — click to add more' },

    // ── Engine proba ──
    'proba.section.opening': { fr: 'Scénarios d\'ouverture positifs', en: 'Opening Hand Scenarios' },
    'proba.section.risks':   { fr: 'Risques',                         en: 'Risks' },
    'proba.section.boost':   { fr: 'Boost de consistance',            en: 'Consistency Boost' },
    'proba.section.hopt':    { fr: 'Doublons potentiellement morts',  en: 'Potentially Dead Copies' },
    'proba.section.custom':  { fr: 'Scénario personnalisé',           en: 'Custom Scenario' },
    'proba.custom.desc':     { fr: "Définis une combinaison de conditions et calcule la probabilité d'obtenir cette main précise.", en: 'Define a combination of conditions and calculate the probability of drawing that exact hand.' },
    'proba.custom.addBtn':   { fr: '+ Ajouter une condition',         en: '+ Add condition' },
    'proba.calculate':       { fr: 'Calculer',                        en: 'Calculate' },
    'proba.addCond':         { fr: '+ Cond.',                         en: '+ Cond.' },
    'proba.noResults':       { fr: 'Ajoutez au moins une condition.',  en: 'Add at least one condition.' },
    'proba.deckEmpty':       { fr: 'Deck vide.',                      en: 'Empty deck.' },
    'proba.simulating':      { fr: '⏳ Simulation en cours…',          en: '⏳ Simulating…' },
    'proba.hand':            { fr: 'main de {n}',                     en: 'hand of {n}' },
    'proba.simCount':        { fr: '{k}k simulations',                en: '{k}k simulations' },
    'proba.comboLine':       { fr: 'dont <b style="color:var(--blue)">{pct}%</b> via une ligne de combo', en: 'including <b style="color:var(--blue)">{pct}%</b> via a combo line' },
  };

  /**
   * Traduit une clé selon window._lang.
   * Supporte les variables : t('status.moved', { sec: 'Extra' }) → "✓ Card moved to Extra"
   */
  function t(key, vars) {
    const lang = window._lang || 'fr';
    const entry = STRINGS[key];
    if (!entry) return key;
    let str = entry[lang] || entry.fr || key;
    if (vars) {
      Object.entries(vars).forEach(([k, v]) => {
        str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), v);
      });
    }
    return str;
  }

  // Export global
  global.t = t;
  global._i18n = { STRINGS, t };

  console.log('[i18n] Module de traduction chargé ✓');

}(window));
