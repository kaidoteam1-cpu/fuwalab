/* ═══════════════════════════════════════════════════════════════════════════
   combo_lines.js — Lignes de combo YGO Deck Manager
   - Bouton 🔗 dans le header Main Deck → active mode liaison
   - En mode liaison : toutes les cartes du deck se grisent
   - Cliquer une carte la remet en couleur + l'ajoute à la sélection
   - Bouton Valider → crée le combo
   - Modal dédiée pour gérer / supprimer les combos
   ═══════════════════════════════════════════════════════════════════════════ */
;(function(global) {
  'use strict';
  const STORAGE_PREFIX = 'ygo_combo_';
  let _lines   = [];
  let _deckKey = '';
  let _mode    = false;
  let _pending = [];   // [{id, name, img}]

  /* ── §1 PERSISTANCE ── */
  function load(deckName) {
    _deckKey = deckName || 'default';
    try { _lines = JSON.parse(localStorage.getItem(STORAGE_PREFIX + _deckKey) || '[]'); }
    catch(_) { _lines = []; }
    _purgeOrphanCombos();
  }

  function _purgeOrphanCombos() {
    const deck = typeof A !== 'undefined' && A.getDeck ? A.getDeck() : null;
    if (!deck) return;
    const deckIds = new Set([
      ...(deck.main||[]), ...(deck.extra||[]), ...(deck.side||[])
    ].map(c => c.id));
    if (!deckIds.size) return;
    const before = _lines.length;
    _lines = _lines.filter(line =>
      (line.cards || []).every(c => deckIds.has(c.id))
    );
    if (_lines.length !== before) save();
  }
  function save() {
    try { localStorage.setItem(STORAGE_PREFIX + _deckKey, JSON.stringify(_lines)); }
    catch(_) {}
  }
  function getLines() { return _lines; }
  function getActiveLines() { return _lines.filter(l => !l.hidden); }

  function toggleHidden(lineId, _skipRerender) {
    const line = _lines.find(l => l.id === lineId);
    if (!line) return;
    line.hidden = !line.hidden;
    save();

    if (_skipRerender) return; // mode batch — le caller fera le re-render

    // Re-render la modal combos si elle est ouverte
    const modalCombosOpen = document.getElementById('modal-combos')?.classList.contains('open');
    if (modalCombosOpen && typeof _renderCombosModal === 'function') {
      const deck = typeof A !== 'undefined' && A.getDeck ? A.getDeck() : null;
      _renderCombosModal((deck?.main) || []);
    }

    // Re-render proba en live si la modal stats est ouverte
    if (typeof _reRenderProba === 'function') {
      _reRenderProba();
    } else {
      // Fallback : invalider uniquement proba-content
      const pc = document.getElementById('proba-content');
      if (pc) pc.innerHTML = '';
    }
  }

  /* ── §2 MODE LIAISON ── */
  function isActive() { return _mode; }

  function toggleMode() {
    _mode = !_mode;
    _pending = [];
    _applyGrayEffect();
    _updateLinkBtn();
    if (typeof A !== 'undefined') A.render();
  }

  function toggleCard(card) {
    if (!_mode) return false;
    const alreadyIn = _pending.some(c => c.id === card.id);
    if (alreadyIn) {
      // Désélectionner — retire toutes les occurrences de cet id
      _pending = _pending.filter(c => c.id !== card.id);
    } else {
      // Sélectionner — compter les copies dans le main deck
      const deck = typeof A !== 'undefined' && A.getDeck ? A.getDeck() : null;
      // Uniquement les copies du Main Deck
      const qty  = deck ? (deck.main||[]).filter(dc => dc.id === card.id).length : 1;
      if (qty === 0) return false; // carte pas dans le main deck → ignorer
      _pending.push({
        id:   card.id,
        name: card._frName || card.name || '?',
        img:  card.card_images?.[0]?.image_url_small || '',
        qty,
      });
    }
    _refreshPendingBar();
    return true;
  }

  function isPending(cardId) { return _pending.some(c => c.id === cardId); }

  function validate() {
    // Si mode "ajout à une ligne existante"
    if (_targetLineId !== null) {
      const line = _lines.find(l => l.id === _targetLineId);
      if (line && _pending.length) {
        _pending.forEach(p => {
          if (!line.cards.find(c => c.id === p.id)) line.cards.push(p);
        });
        save();
      }
      _pending = [];
      _mode    = false;
      _targetLineId = null;
      _applyGrayEffect();
      _updateLinkBtn();
      if (typeof A !== 'undefined') A.render();
      _invalidateProba();
      // Rouvrir les stats sur l'onglet Probas
      setTimeout(() => {
        if (typeof _statsActiveTab !== 'undefined') window._statsActiveTab = 'proba';
        if (typeof openModal === 'function') openModal('modal-stats');
        if (typeof renderStats === 'function') renderStats();
      }, 150);
      return;
    }
    if (_pending.length < 2) {
      if (typeof showToast === 'function') showToast(t('combo.minCards'));
      return;
    }
    const cardsExpanded = [];
    _pending.forEach(p => {
      for (let q = 0; q < (p.qty || 1); q++) {
        cardsExpanded.push({ id: p.id, name: p.name, img: p.img });
      }
    });
    const line = { id: Date.now(), cards: _pending.slice(), cardsExpanded };
    _lines.push(line);
    save();
    const label = _cardLabel(line.cards.length);
    const num   = _lines.length;
    _pending = [];
    _mode    = false;
    _applyGrayEffect();
    _updateLinkBtn();
    if (typeof A !== 'undefined') A.render();
    _invalidateProba();
    if (typeof showToast === 'function') showToast(t('combo.created',{n:label,num:num}));
    // Rouvrir les stats sur l'onglet Probas
    setTimeout(() => {
      if (typeof _statsActiveTab !== 'undefined') window._statsActiveTab = 'proba';
      if (typeof openModal === 'function') openModal('modal-stats');
      if (typeof renderStats === 'function') renderStats();
    }, 150);
  }

  function removeCardFromCombo(lineId, cardId) {
    const line = _lines.find(l => l.id === lineId);
    if (!line) return;
    line.cards = line.cards.filter(c => c.id !== cardId);
    if (line.cards.length < 1) {
      _lines = _lines.filter(l => l.id !== lineId);
    }
    save();
    _invalidateProba();
    _reRenderCurrentView();
  }

  function removeCardFromLine(lineId, cardId) {
    const line = _lines.find(l => l.id === lineId);
    if (!line) return;
    line.cards = line.cards.filter(c => c.id !== cardId);
    if (!line.cards.length) removeCombo(lineId);
    else save();
  }

  function removeCombo(lineId) {
    _lines = _lines.filter(l => l.id !== lineId);
    save();
    _invalidateProba();
    _reRenderCurrentView();
  }

  /* ── §3 EFFET VISUEL GRISÉ ── */
  function _applyGrayEffect() {
    // Main deck : grisé par défaut, couleur si sélectionné
    // Main deck : image grisée par défaut, en couleur si sélectionnée
    document.querySelectorAll('#zone-main .dc-card').forEach(card => {
      const img = card.querySelector('img');
      card.style.transition = 'outline .15s';
      const id  = parseInt(card.dataset.comboId || '0');
      const sel = _mode && isPending(id);
      if (img) img.style.filter = _mode && !sel ? 'grayscale(1) brightness(.5)' : '';
      card.style.outline       = sel ? '2px solid var(--blue)' : '';
      card.style.outlineOffset = sel ? '1px' : '';
    });
    // Extra deck & Side deck : pointer-events bloqués en mode liaison, légère transparence
    ['#zone-extra .dc-card', '#zone-side .dc-card'].forEach(sel => {
      document.querySelectorAll(sel).forEach(card => {
        const img = card.querySelector('img');
        if (img) img.style.filter = '';
        card.style.outline       = '';
        card.style.pointerEvents = _mode ? 'none' : '';
        card.style.opacity       = _mode ? '0.4' : '';
      });
    });
    // Sync la barre pending
    if (_mode) _refreshPendingBar();
  }

  /** Appelé par deck.js après avoir rendu une carte — applique ou retire l'effet */
  function applyCardEffect(cardEl, cardId) {
    const img = cardEl.querySelector('img');
    if (!_mode) {
      if (img) img.style.filter = '';
      cardEl.style.outline = '';
      return;
    }
    // Ne touche pas aux cartes extra/side
    if (!cardEl.closest('#zone-main')) return;
    if (isPending(cardId)) {
      if (img) img.style.filter = '';
      cardEl.style.outline       = '2px solid var(--blue)';
      cardEl.style.outlineOffset = '1px';
    } else {
      if (img) img.style.filter = 'grayscale(1) brightness(.55)';
      cardEl.style.outline = '';
    }
  }

  /* ── §4 BARRE PENDING ── */
  function _refreshPendingBar() {
    let bar = document.getElementById('combo-pending-bar');
    if (!_mode) { bar?.remove(); return; }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'combo-pending-bar';
      bar.style.cssText = 'display:flex;align-items:center;gap:6px;padding:5px 10px;background:color-mix(in srgb,var(--blue) 8%,var(--sur2));border-bottom:1px solid var(--bor);flex-shrink:0;flex-wrap:wrap;min-height:40px;transition:.2s';
      const dscroll = document.getElementById('dscroll');
      if (dscroll?.parentNode) dscroll.parentNode.insertBefore(bar, dscroll);
    }
    if (!_pending.length) {
      bar.innerHTML = '<span style="font-size:11px;color:var(--tx3)">'+t('combo.pending.hint')+'</span>';
      return;
    }
    bar.innerHTML =
      '<div style="display:flex;gap:3px;align-items:center;flex:1;flex-wrap:wrap">' +
      _pending.map(c =>
        '<div style="display:flex;align-items:center;gap:3px;background:var(--sur3);border-radius:4px;padding:2px 6px 2px 3px">' +
        (c.qty > 1 ? '<span style="font-size:9px;font-weight:800;color:var(--blue);min-width:14px">×' + c.qty + '</span>' : '') +
        '<img src="' + _esc(_img(c.img)) + '" style="width:18px;height:26px;object-fit:cover;border-radius:2px" onerror="this.style.display=\'none\'">' +
        '<span style="font-size:10px;font-weight:600;color:var(--tx);max-width:80px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + _esc(c.name) + '</span>' +
        '</div>'
      ).join('') +
      '</div>' +
      '<button onclick="ComboLines.validate()" style="padding:5px 14px;background:var(--blue);border:none;border-radius:5px;color:#fff;font-size:11px;font-weight:700;cursor:pointer;flex-shrink:0">' +
      t('combo.pending.validate',{n:_cardLabel(_pending.length)}) +
      '</button>';
  }

  /* ── §5 BOUTON HEADER ── */
  function _updateLinkBtn() {
    const btn = document.getElementById('combo-link-btn');
    if (!btn) return;
    btn.textContent  = _mode ? '🔗 Combos' : '🔗 Combos';
    btn.style.background  = _mode ? 'var(--blue)' : '';
    btn.style.borderColor = _mode ? 'var(--blue)' : '';
    btn.style.color       = _mode ? '#fff' : '';
    btn.style.boxShadow   = _mode ? 'inset 0 2px 4px rgba(0,0,0,.2)' : '';
    if (!_mode) {
      document.getElementById('combo-pending-bar')?.remove();
      document.getElementById('combo-exit-btn')?.remove();
    } else {
      _ensureExitBtn();
    }
    _refreshPendingBar();
  }

  function _ensureExitBtn() {
    if (document.getElementById('combo-exit-btn')) return;
    const btn = document.createElement('button');
    btn.id = 'combo-exit-btn';
    btn.textContent = t('combo.exitMode');
    btn.style.cssText = [
      'position:fixed;bottom:24px;left:50%;transform:translateX(-50%)',
      'padding:10px 28px;background:var(--red);border:none;border-radius:99px',
      'color:#fff;font-size:13px;font-weight:700;cursor:pointer',
      'box-shadow:0 4px 20px rgba(220,38,38,.45);z-index:9990',
      'transition:transform .15s,filter .15s;white-space:nowrap'
    ].join(';');
    btn.onmouseenter = () => { btn.style.filter='brightness(1.1)'; btn.style.transform='translateX(-50%) scale(1.04)'; };
    btn.onmouseleave = () => { btn.style.filter=''; btn.style.transform='translateX(-50%)'; };
    btn.onclick = () => ComboLines.toggleMode();
    document.body.appendChild(btn);
  }

  /* ── §6 MODAL ── */

  /**
   * Détermine le contexte courant et re-render le bon conteneur.
   * Appelé après toute mutation des _lines (remove, toggleHidden…).
   * → Si la modal-combos est ouverte        : _renderCombosModal (ui.js)
   */
  function _reRenderCurrentView() {
    const deck = typeof A !== 'undefined' && A.getDeck ? A.getDeck() : null;
    // Re-render la modal combos si elle est ouverte
    const modalCombosOpen = document.getElementById('modal-combos')?.classList.contains('open');
    if (modalCombosOpen && typeof _renderCombosModal === 'function') {
      _renderCombosModal((deck?.main) || []);
    }
  }

  function _startFromModal() {
    // Fermer la modal puis activer le mode liaison
    document.getElementById('modal-combos')?.classList.remove('open');
    _mode = false; // reset pour que toggleMode l'active
    toggleMode();
  }

  /* ── §7 LOGIQUE PROBA ── */
  function isComboPlayable(hand) {
    const activeLines = _lines.filter(l => !l.hidden);
    if (!activeLines.length) return false;
    const handIds = hand.map(c => c.id); // tableau avec doublons (pour compter les copies)
    return activeLines.some(line => {
      if (line.cards.length < 2) return false;
      // Pour chaque carte unique de la ligne, vérifier qu'on a assez de copies en main
      const uniqueIds = [...new Set(line.cards.map(c => c.id))];
      return uniqueIds.every(id => {
        // Nombre de copies requises dans la ligne (= qty stocké dans _pending)
        const required = line.cards.find(c => c.id === id)?.qty || 1;
        const inHand   = handIds.filter(hid => hid === id).length;
        return inHand >= 1; // ≥1 copie suffit pour activer le combo
      });
    });
  }

  function _invalidateProba() {
    const pc = document.getElementById('proba-content');
    if (pc) pc.innerHTML = '';
  }

  /* ── §8 HELPERS ── */
  function _cardLabel(n) { return n + '-card'; }
  function _esc(str) {
    return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function _img(url) { return typeof imgProxy === 'function' ? imgProxy(url) : (url || ''); }

  /* ── §9 INIT ── */
  function init(deckName) {
    const key = deckName || 'default';
    // Si le deck a changé, _deckKey a déjà été mis à jour par load() appelé avant render()
    // On ré-applique juste l'effet visuel si le mode est actif
    if (_mode) {
      requestAnimationFrame(() => _applyGrayEffect());
    }
  }

  /** Activation du mode liaison ciblé sur une ligne existante (depuis onglet stats) */
  function startAddToLine(lineId) {
    _targetLineId = lineId;
    // Pré-remplir _pending avec les cartes déjà dans ce combo
    const line = _lines.find(l => l.id === lineId);
    _pending = line ? line.cards.map(card => ({
      id:   card.id,
      name: card.name,
      img:  card.img,
      qty:  card.qty || 1,
    })) : [];
    _mode = true;
    // Appliquer le grisé APRÈS avoir rempli _pending (les cartes existantes sont déjà en couleur)
    _applyGrayEffect();
    _updateLinkBtn();
    if (typeof showToast === 'function') showToast(t('combo.addedCards'));
  }

  let _targetLineId = null; // ligne cible si on ajoute à une ligne existante

  /* ── §10 EXPORT ── */
  global.ComboLines = {
    load, save, getLines, getActiveLines, toggleHidden, init,
    isActive, toggleMode,
    toggleCard, isPending, validate, applyCardEffect,
    removeCombo, removeCardFromLine,
    isComboPlayable,
    _reRenderCurrentView,
    startAddToLine,
    _startFromModal, _updateLinkBtn,
    _applyAll: function(){ _applyGrayEffect(); },
  };

}(window));
