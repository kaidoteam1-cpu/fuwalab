/**
 * tags.js — Gestion des tags de cartes + persistance localStorage
 * YGO Deck Manager
 *
 * Dépendances globales :
 *   window._allCardsRef  — tableau de toutes les cartes chargées
 *   showToast(html)      — notification toast (défini dans app.js)
 *   Search.refreshSearchCardBadges(card)
 *   A.render()
 *   window._refilter()
 */

/* ═══════════════════════════════════════════════════════════════
   1. PERSISTANCE UNIFIÉE — tous les tags en un seul localStorage
═══════════════════════════════════════════════════════════════ */

const TAG_STORAGE_KEY = 'ygo_card_tags';

/**
 * Sauvegarde { cardId: { tags: [...], name: "..." } } pour toutes les cartes taguées.
 * Le nom est conservé pour debug / migration future.
 */
function _saveAllTags() {
  const data = {};

  // Collecter depuis _allCardsRef (cartes de la recherche)
  (window._allCardsRef || []).forEach(c => {
    if (c._tags && c._tags.length) {
      data[c.id] = { tags: c._tags.slice(), name: c._frName || c.name || '' };
      if (c._consistanceCoeff) data[c.id].consistanceCoeff = c._consistanceCoeff;
      if (c._breakboardMode)   data[c.id].breakboardMode   = c._breakboardMode;
    }
  });

  // Collecter aussi depuis le deck (objets JSON indépendants)
  // pour ne pas rater les tags posés sur des copies deck
  const deck = (typeof A !== 'undefined' && A.getDeck) ? A.getDeck() : null;
  if (deck) {
    [...(deck.main||[]), ...(deck.extra||[]), ...(deck.side||[])].forEach(c => {
      if (c._tags && c._tags.length && !data[c.id]) {
        data[c.id] = { tags: c._tags.slice(), name: c._frName || c.name || '' };
        if (c._consistanceCoeff) data[c.id].consistanceCoeff = c._consistanceCoeff;
      if (c._breakboardMode)   data[c.id].breakboardMode   = c._breakboardMode;
      }
    });
  }

  localStorage.setItem(TAG_STORAGE_KEY, JSON.stringify(data));
}

/** Alias pour rétrocompatibilité */
function _saveCustomStaples() { _saveAllTags(); }
function _customStapleKey()   { return TAG_STORAGE_KEY; }

/**
 * Extrait le tableau de tags quel que soit le format stocké
 * (ancien : tableau ["tag"], nouveau : objet { tags: [...], name: "..." })
 */
function _tagsOf(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (Array.isArray(val.tags)) return val.tags;
  return [];
}

/**
 * Charge tous les tags sauvegardés et les applique sur _allCardsRef.
 * - Migre l'ancien format ygo_custom_staples si présent
 * - Gère les deux formats de valeur : tableau ou objet { tags, name }
 * - Double indexation (number + string) pour éviter les erreurs de type
 */
function _loadCustomStaples() {
  // ── Migration ancien format staples (liste d'objets carte) ──
  const oldRaw = localStorage.getItem('ygo_custom_staples');
  if (oldRaw) {
    try {
      const oldList = JSON.parse(oldRaw);
      const existing = JSON.parse(localStorage.getItem(TAG_STORAGE_KEY) || '{}');
      oldList.forEach(s => {
        const key = String(s.id);
        if (!existing[key])                                existing[key] = { tags: ['staple'], name: s.name || '' };
        else if (!_tagsOf(existing[key]).includes('staple')) _tagsOf(existing[key]).push('staple');
      });
      localStorage.setItem(TAG_STORAGE_KEY, JSON.stringify(existing));
      localStorage.removeItem('ygo_custom_staples');
    } catch (_) {}
  }

  // ── Chargement ──
  try {
    const saved = JSON.parse(localStorage.getItem(TAG_STORAGE_KEY) || '{}');
    if (!Object.keys(saved).length) return;
    const all = window._allCardsRef || [];
    if (!all.length) return; // cartes pas encore chargées — sera rappelé après

    // Double indexation : number et string pour robustesse
    const idMap = new Map();
    all.forEach(c => { idMap.set(c.id, c); idMap.set(String(c.id), c); });

    Object.entries(saved).forEach(([idStr, val]) => {
      const tags = _tagsOf(val);
      if (!tags.length) return;
      const card = idMap.get(parseInt(idStr, 10)) || idMap.get(idStr);
      if (!card) return;
      card._tags = tags.slice(); // copie défensive
      if (tags.includes('staple')) card._staple = true;
      if (val.consistanceCoeff)   card._consistanceCoeff = val.consistanceCoeff;
      if (val.breakboardMode)     card._breakboardMode   = val.breakboardMode;
    });
    renderStapleList();
  } catch (e) {
    console.error('[TAGS] Erreur chargement:', e);
  }
}


/* ═══════════════════════════════════════════════════════════════
   2. MENU CONTEXTUEL
═══════════════════════════════════════════════════════════════ */

let _tagTarget = null; // carte ciblée par le clic droit

function openTagMenu(card, e) {
  e.preventDefault();
  e.stopPropagation();
  _tagTarget = card;
  const m = document.getElementById('tag-menu');
  if (!m) return;

  // Détecter si la carte est de type Extra Deck (fusion/synchro/xyz/link)
  // On vérifie par TYPE de carte, pas par position dans le deck
  const cardType = (card.type || '').toLowerCase();
  const isExtraType = cardType.includes('fusion') || cardType.includes('synchro') ||
                      cardType.includes('xyz') || cardType.includes('link');

  // Masquer les tags non pertinents pour les cartes Extra Deck
  const extraOnlyTags = new Set(['staple','favorite']);
  m.querySelectorAll('.tag-menu-item').forEach(item => {
    const tag = item.getAttribute('data-tag');
    if (isExtraType && tag && !extraOnlyTags.has(tag)) {
      item.style.display = 'none';
    } else {
      item.style.display = '';
    }
    if (tag) item.classList.toggle('active', !!(card._tags && card._tags.includes(tag)));
  });
  m.style.left = Math.min(e.clientX, window.innerWidth  - 170) + 'px';
  m.style.top  = Math.min(e.clientY, window.innerHeight - 220) + 'px';
  m.classList.add('open');
  // Stopper la propagation sur chaque item pour éviter
  // que le click ne déclenche closeTagMenu via bubbling
  m.querySelectorAll('.tag-menu-item').forEach(item => {
    item.onclick = function(ev) {
      ev.stopPropagation();
      // Support data-tag ET onclick="toggleTag(...)" pour compat
      const tag = this.getAttribute('data-tag');
      if (tag) toggleTag(tag);
      else if (this.getAttribute('data-clear')) clearTags();
      // Si onclick HTML classique, il s'exécute naturellement
    };
  });
  setTimeout(() => document.addEventListener('click', closeTagMenu, { once: true }), 50);
}

function closeTagMenu() {
  const m = document.getElementById('tag-menu');
  if (m) m.classList.remove('open');
  // _tagTarget reste valide jusqu'à la prochaine ouverture
  // pour permettre les clics multiples sans perdre la cible
  setTimeout(() => { _tagTarget = null; }, 50);
}


/* ═══════════════════════════════════════════════════════════════
   3. TOGGLE TAG
═══════════════════════════════════════════════════════════════ */

const _TAG_TOASTS = {
  staple:      [t('tag.added.staple').replace('{name}','{name}'), t('tag.removed.staple').replace('{name}','{name}')],
  consistance: [t('tag.added.consistance').replace('{name}','{name}'), t('tag.removed.consistance').replace('{name}','{name}')],
  favorite:    ['❤️ <b>{name}</b> ajoutée aux favoris',   '✕ <b>{name}</b> retirée des favoris'],
  starter:     ['🟢 <b>{name}</b> taguée starter',         '✕ <b>{name}</b> retirée des starters'],
  brick:       ['🔴 <b>{name}</b> taguée brick',            '✕ <b>{name}</b> retirée des bricks'],
  handtrap:    ['🔵 <b>{name}</b> taguée handtrap',         '✕ <b>{name}</b> retirée des handtraps'],
  breakboard:  ['💥 <b>{name}</b> taguée break board',      '✕ <b>{name}</b> retirée des break boards'],
  extender:    ['🟡 <b>{name}</b> taguée extender',         '✕ <b>{name}</b> retirée des extenders'],
};

function toggleTag(tag) {
  if (!_tagTarget) return;
  if (!_tagTarget._tags) _tagTarget._tags = [];

  const idx   = _tagTarget._tags.indexOf(tag);
  const wasOn = idx >= 0;
  if (wasOn) _tagTarget._tags.splice(idx, 1);
  else       _tagTarget._tags.push(tag);

  // Synchroniser aussi sur l'objet _allCardsRef (source de vérité pour _saveAllTags)
  const ref = (window._allCardsRef || []).find(c => c.id === _tagTarget.id);
  if (ref && ref !== _tagTarget) {
    ref._tags = _tagTarget._tags.slice();
    if (tag === 'staple') ref._staple = !wasOn;
  }

  const isNow    = !wasOn;
  const cardName = _tagTarget._frName || _tagTarget.name || '?';

  // Toast
  if (_TAG_TOASTS[tag]) {
    const msg = (_TAG_TOASTS[tag][isNow ? 0 : 1]).replace(/{name}/g, cardName);
    if (typeof showToast === 'function') showToast(msg);
  }

  // Sync staple UI
  if (tag === 'staple') {
    _tagTarget._staple = isNow;
    if (isNow) addStapleItem(_tagTarget);
    else       removeStapleItem(_tagTarget.id);
  }

  // Popup consistance : demander les coefficients quand on ajoute le tag
  if (tag === 'consistance' && isNow) {
    const cardRef = _tagTarget;
    setTimeout(() => _showConsistancePopup(cardRef), 80);
  }

  // Popup breakboard : demander si activable Go First
  if (tag === 'breakboard' && isNow) {
    const cardRef = _tagTarget;
    setTimeout(() => _showBreakboardPopup(cardRef), 80);
  }

  // Propager les tags sur toutes les copies dans le deck (même id)
  // Les objets du deck chargés depuis localStorage sont des copies JSON
  // sans référence à _allCardsRef — on les sync manuellement
  const targetId = _tagTarget.id;
  const newTags  = _tagTarget._tags.slice();
  if (typeof A !== 'undefined') {
    const d = A.getDeck ? A.getDeck() : null;
    if (d) {
      [...(d.main||[]), ...(d.extra||[]), ...(d.side||[])].forEach(c => {
        if (c.id === targetId) c._tags = newTags.slice();
      });
    }
  }

  // Persister tous les tags
  _saveAllTags();

  // Rafraîchir l'affichage
  if (typeof Search !== 'undefined') Search.refreshSearchCardBadges(_tagTarget);
  if (typeof A !== 'undefined') A.render();
  closeTagMenu();
  if (typeof renderSim === 'function' && document.getElementById('modal-sim')?.classList.contains('open')) renderSim();
}

function clearTags() {
  if (!_tagTarget) return;
  _tagTarget._tags   = [];
  _tagTarget._staple = false;
  // Synchroniser sur _allCardsRef
  const ref = (window._allCardsRef || []).find(c => c.id === _tagTarget.id);
  if (ref && ref !== _tagTarget) { ref._tags = []; ref._staple = false; }
  // Propager sur toutes les copies dans le deck
  const targetId = _tagTarget.id;
  if (typeof A !== 'undefined') {
    const d = A.getDeck ? A.getDeck() : null;
    if (d) {
      [...(d.main||[]), ...(d.extra||[]), ...(d.side||[])].forEach(c => {
        if (c.id === targetId) { c._tags = []; c._staple = false; }
      });
    }
  }
  _saveAllTags();
  removeStapleItem(_tagTarget.id);
  if (typeof Search !== 'undefined') Search.refreshSearchCardBadges(_tagTarget);
  if (typeof A !== 'undefined') A.render();
  closeTagMenu();
  if (typeof renderSim === 'function' && document.getElementById('modal-sim')?.classList.contains('open')) renderSim();
}


/* ═══════════════════════════════════════════════════════════════
   4. UI LISTE STAPLES
═══════════════════════════════════════════════════════════════ */

function _stapleItemHtml(c) {
  return `<div id="staple-item-${c.id}" style="display:flex;align-items:center;gap:6px;background:var(--sur2);border-radius:5px;padding:3px 6px">
    <img src="${imgProxy(c.card_images?.[0]?.image_url_small || '')}" style="width:22px;height:32px;object-fit:cover;border-radius:2px;flex-shrink:0" onerror="this.style.display='none'">
    <span style="font-size:11px;flex:1;color:var(--tx);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${c._frName || c.name}</span>
    <button onclick="removeCustomStaple(${c.id})" style="background:none;border:none;color:var(--tx3);cursor:pointer;font-size:12px;padding:0 2px;line-height:1" title=t('tag.remove')>✕</button>
  </div>`;
}

function renderStapleList() {
  const el = document.getElementById('staple-list');
  if (!el) return;
  const staples = (window._allCardsRef || []).filter(c => c._tags && c._tags.includes('staple'));
  if (!staples.length) {
    el.innerHTML = '<div id="staple-empty" style="font-size:11px;color:var(--tx3);padding:2px 0">'+t('tag.noStaple')+'</div>';
    return;
  }
  el.innerHTML = staples.map(_stapleItemHtml).join('');
}

function addStapleItem(c) {
  const el = document.getElementById('staple-list');
  if (!el) return;
  document.getElementById('staple-empty')?.remove();
  if (!document.getElementById('staple-item-' + c.id)) {
    el.insertAdjacentHTML('beforeend', _stapleItemHtml(c));
  }
}

function removeStapleItem(cardId) {
  document.getElementById('staple-item-' + cardId)?.remove();
  const el = document.getElementById('staple-list');
  if (el && !el.children.length) {
    el.innerHTML = '<div id="staple-empty" style="font-size:11px;color:var(--tx3);padding:2px 0">'+t('tag.noStaple')+'</div>';
  }
}

function removeCustomStaple(cardId) {
  const card = (window._allCardsRef || []).find(c => c.id === cardId);
  if (!card) return;
  if (card._tags) {
    const i = card._tags.indexOf('staple');
    if (i >= 0) card._tags.splice(i, 1);
  }
  card._staple = false;
  _saveAllTags();
  removeStapleItem(cardId);
  if (window._refilterKeepPage) window._refilterKeepPage(); else if (window._refilter) window._refilter();
  if (typeof A !== 'undefined') A.render();
}

/* ═══════════════════════════════════════════════════════════════
   5. POPUP CONSISTANCE
═══════════════════════════════════════════════════════════════ */

/**
 * Affiche une popup pour saisir les coefficients d'une carte de consistance.
 * @param {Object} card  — carte à configurer
 */
function _showConsistancePopup(card) {
  // Nettoyer toute popup existante
  document.getElementById('_cons-popup')?.remove();
  document.getElementById('_cons-overlay')?.remove();

  const existing = card._consistanceCoeff || { seen: 0, kept: 0 };

  // Overlay
  const overlay = document.createElement('div');
  overlay.id = '_cons-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:99998';
  document.body.appendChild(overlay);

  // Popup
  const popup = document.createElement('div');
  popup.id = '_cons-popup';
  popup.style.cssText = [
    'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%)',
    'background:var(--sur);border:1px solid var(--bor2);border-radius:12px',
    'padding:20px 22px;z-index:99999;box-shadow:0 12px 40px rgba(0,0,0,.5)',
    'min-width:300px;max-width:360px'
  ].join(';');

  popup.innerHTML = `
    <div style="font-family:var(--title);font-size:16px;letter-spacing:1px;margin-bottom:6px;color:var(--tx)">${t('cons.title')}</div>
    <div style="font-size:11px;color:var(--tx3);margin-bottom:10px;line-height:1.5">${t('cons.desc')}</div>
    <div style="font-size:12px;font-weight:600;color:var(--blue);margin-bottom:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(card._frName || card.name || '')}</div>

    <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:14px">
      <div style="display:flex;align-items:center;gap:8px">
        <div style="flex:1">
          <div style="font-size:10px;font-weight:700;color:var(--tx3);letter-spacing:.5px;text-transform:uppercase;margin-bottom:3px">${t('cons.seen')}</div>
          <div style="font-size:10px;color:var(--tx3)">${t('cons.seenSub')}</div>
        </div>
        <input id="_cons-seen" type="number" min="0" max="40" value="${existing.seen}"
          style="width:56px;padding:5px 8px;background:var(--sur2);border:1px solid var(--bor);border-radius:6px;color:var(--tx);font-size:14px;font-weight:700;text-align:center">
      </div>
      <div style="display:flex;align-items:center;gap:8px">
        <div style="flex:1">
          <div style="font-size:10px;font-weight:700;color:var(--tx3);letter-spacing:.5px;text-transform:uppercase;margin-bottom:3px">${t('cons.kept')}</div>
          <div style="font-size:10px;color:var(--tx3)">${t('cons.keptSub')}</div>
        </div>
        <input id="_cons-kept" type="number" min="0" max="10" value="${existing.kept}"
          style="width:56px;padding:5px 8px;background:var(--sur2);border:1px solid var(--bor);border-radius:6px;color:var(--tx);font-size:14px;font-weight:700;text-align:center">
      </div>
    </div>

    <div style="background:var(--sur2);border:1px solid var(--bor);border-radius:6px;padding:8px 10px;margin-bottom:14px">
      <div style="font-size:10px;font-weight:700;color:var(--tx3);margin-bottom:4px">${t('cons.examples')}</div>
      <div style="font-size:10px;color:var(--tx2);line-height:1.7">
        Pot of Prosperity → vues: <b>6</b>, gardées: <b>1</b><br>
        Allure of Darkness → vues: <b>0</b>, gardées: <b>2</b><br>
        Upstart Goblin → vues: <b>0</b>, gardées: <b>1</b>
      </div>
    </div>

    <div style="display:flex;gap:8px;justify-content:flex-end">
      <button id="_cons-cancel" style="padding:7px 16px;border-radius:7px;border:1px solid var(--bor);background:var(--sur2);color:var(--tx2);font-size:12px;font-weight:600;cursor:pointer">${t('cons.cancel')}</button>
      <button id="_cons-confirm" style="padding:7px 16px;border-radius:7px;border:none;background:var(--blue);color:#fff;font-size:12px;font-weight:700;cursor:pointer">${t('cons.confirm')}</button>
    </div>`;

  document.body.appendChild(popup);

  function _closePopup() {
    popup.remove();
    overlay.remove();
  }

  function _cancelAndRemoveTag() {
    // Retire le tag consistance de la carte
    if (card._tags) {
      const i = card._tags.indexOf('consistance');
      if (i >= 0) card._tags.splice(i, 1);
    }
    const ref = (window._allCardsRef || []).find(c => c.id === card.id);
    if (ref && ref !== card) {
      if (ref._tags) { const i = ref._tags.indexOf('consistance'); if (i >= 0) ref._tags.splice(i, 1); }
    }
    if (typeof A !== 'undefined') {
      const d = A.getDeck ? A.getDeck() : null;
      if (d) [...(d.main||[]), ...(d.extra||[]), ...(d.side||[])].forEach(c => {
        if (c.id === card.id && c._tags) { const i = c._tags.indexOf('consistance'); if (i >= 0) c._tags.splice(i, 1); }
      });
    }
    _saveAllTags();
    if (typeof Search !== 'undefined') Search.refreshSearchCardBadges(card);
    if (typeof A !== 'undefined') A.render();
    _closePopup();
  }

  document.getElementById('_cons-cancel').onclick = _cancelAndRemoveTag;
  overlay.onclick = _cancelAndRemoveTag;

  document.getElementById('_cons-confirm').onclick = () => {
    const seen = Math.max(0, parseInt(document.getElementById('_cons-seen').value) || 0);
    const kept = Math.max(0, parseInt(document.getElementById('_cons-kept').value) || 0);
    card._consistanceCoeff = { seen, kept };

    // Sync sur _allCardsRef
    const ref = (window._allCardsRef || []).find(c => c.id === card.id);
    if (ref) ref._consistanceCoeff = { seen, kept };

    // Sync sur les copies dans le deck
    if (typeof A !== 'undefined') {
      const d = A.getDeck ? A.getDeck() : null;
      if (d) {
        [...(d.main||[]), ...(d.extra||[]), ...(d.side||[])].forEach(c => {
          if (c.id === card.id) c._consistanceCoeff = { seen, kept };
        });
      }
    }

    _saveAllTags();
    _closePopup();
    if (typeof showToast === 'function')
      showToast(t('cons.toast',{name:esc(card._frName||card.name||''),seen,kept}));
  };
}


/* ═══════════════════════════════════════════════════════════════
   6. POPUP BREAK BOARD
═══════════════════════════════════════════════════════════════ */

/**
 * Demande si la carte Break Board est activable Go First (effet rapide / piège).
 * Stocke _breakboardMode : 'goSecondOnly' | 'bothWays'
 */
function _showBreakboardPopup(card) {
  document.getElementById('_bb-popup')?.remove();
  document.getElementById('_bb-overlay')?.remove();

  const existing = card._breakboardMode || 'goSecondOnly';

  const overlay = document.createElement('div');
  overlay.id = '_bb-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:99998';
  document.body.appendChild(overlay);

  const popup = document.createElement('div');
  popup.id = '_bb-popup';
  popup.style.cssText = [
    'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%)',
    'background:var(--sur);border:1px solid var(--bor2);border-radius:12px',
    'padding:20px 22px;z-index:99999;box-shadow:0 12px 40px rgba(0,0,0,.5)',
    'min-width:320px;max-width:380px'
  ].join(';');

  popup.innerHTML = `
    <div style="font-family:var(--title);font-size:16px;letter-spacing:1px;margin-bottom:6px;color:var(--tx)">${t('bb.title')}</div>
    <div style="font-size:12px;font-weight:600;color:var(--orange);margin-bottom:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(card._frName || card.name || '')}</div>

    <div style="font-size:11px;color:var(--tx3);margin-bottom:14px;line-height:1.6">
      ${t('bb.desc')}
    </div>

    <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:16px">
      <label style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:var(--sur2);border:2px solid ${existing==='goSecondOnly'?'var(--orange)':'var(--bor)'};border-radius:8px;cursor:pointer;transition:.15s" id="_bb-opt-gosecond">
        <input type="radio" name="_bb-mode" value="goSecondOnly" ${existing==='goSecondOnly'?'checked':''} style="accent-color:var(--orange)">
        <div>
          <div style="font-size:12px;font-weight:700;color:var(--tx)">${t('bb.goSecond')}</div>
          <div style="font-size:10px;color:var(--tx3)">${t('bb.goSecondEx')}</div>
        </div>
      </label>
      <label style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:var(--sur2);border:2px solid ${existing==='bothWays'?'var(--blue)':'var(--bor)'};border-radius:8px;cursor:pointer;transition:.15s" id="_bb-opt-both">
        <input type="radio" name="_bb-mode" value="bothWays" ${existing==='bothWays'?'checked':''} style="accent-color:var(--blue)">
        <div>
          <div style="font-size:12px;font-weight:700;color:var(--tx)">${t('bb.both')}</div>
          <div style="font-size:10px;color:var(--tx3)">${t('bb.bothEx')}</div>
        </div>
      </label>
    </div>

    <div style="display:flex;gap:8px;justify-content:flex-end">
      <button id="_bb-cancel" style="padding:7px 16px;border-radius:7px;border:1px solid var(--bor);background:var(--sur2);color:var(--tx2);font-size:12px;font-weight:600;cursor:pointer">${t('bb.cancel')}</button>
      <button id="_bb-confirm" style="padding:7px 16px;border-radius:7px;border:none;background:var(--orange);color:#fff;font-size:12px;font-weight:700;cursor:pointer">${t('bb.confirm')}</button>
    </div>`;

  document.body.appendChild(popup);

  // Highlight on change
  popup.querySelectorAll('input[name="_bb-mode"]').forEach(radio => {
    radio.addEventListener('change', () => {
      document.getElementById('_bb-opt-gosecond').style.borderColor = radio.value==='goSecondOnly' ? 'var(--orange)' : 'var(--bor)';
      document.getElementById('_bb-opt-both').style.borderColor     = radio.value==='bothWays'     ? 'var(--blue)'   : 'var(--bor)';
    });
  });

  function _close() { popup.remove(); overlay.remove(); }

  document.getElementById('_bb-cancel').onclick = () => {
    // Annuler → retirer le tag
    if (card._tags) { const i = card._tags.indexOf('breakboard'); if (i>=0) card._tags.splice(i,1); }
    const ref = (window._allCardsRef||[]).find(c=>c.id===card.id);
    if (ref && ref !== card && ref._tags) { const i=ref._tags.indexOf('breakboard'); if(i>=0) ref._tags.splice(i,1); }
    _saveAllTags();
    if (typeof Search!=='undefined') Search.refreshSearchCardBadges(card);
    if (typeof A!=='undefined') A.render();
    _close();
  };

  overlay.onclick = document.getElementById('_bb-cancel').onclick;

  document.getElementById('_bb-confirm').onclick = () => {
    const mode = popup.querySelector('input[name="_bb-mode"]:checked')?.value || 'goSecondOnly';
    card._breakboardMode = mode;
    const ref = (window._allCardsRef||[]).find(c=>c.id===card.id);
    if (ref) ref._breakboardMode = mode;
    if (typeof A!=='undefined') {
      const d = A.getDeck ? A.getDeck() : null;
      if (d) [...(d.main||[]),(d.extra||[]),(d.side||[])].flat().forEach(c=>{
        if (c.id===card.id) c._breakboardMode = mode;
      });
    }
    _saveAllTags();
    if (typeof showToast==='function') showToast('💥 ' + esc(card._frName||card.name||'') + ' — ' + (mode==='bothWays'?(window._lang==='en'?'also usable Go First':'activable Go First aussi'):t('bb.goSecond')));
    _close();
  };
}

/**
 * Retire tous les tags des cartes d'une section du deck (main/extra/side).
 * Met à jour _allCardsRef et sauvegarde en localStorage.
 */
function clearSectionTags(secKey) {
  const deck = typeof A !== 'undefined' && A.getDeck ? A.getDeck() : null;
  if (!deck || !deck[secKey]) return;

  // IDs uniques de la section
  const ids = new Set(deck[secKey].map(c => c.id));
  if (!ids.size) return;

  // Effacer dans _allCardsRef (source de vérité)
  (window._allCardsRef || []).forEach(c => {
    if (ids.has(c.id)) {
      c._tags = [];
      c._staple = false;
      c._consistanceCoeff = undefined;
      c._breakboardMode = undefined;
    }
  });

  // Effacer dans les cartes du deck elles-mêmes (references distinctes possibles)
  deck[secKey].forEach(c => {
    if (c) {
      c._tags = [];
      c._staple = false;
      c._consistanceCoeff = undefined;
      c._breakboardMode = undefined;
    }
  });

  _saveAllTags();

  // Re-render deck + recherche
  if (typeof A !== 'undefined' && A.render) A.render();
  if (typeof Search !== 'undefined' && Search.refilter) Search.refilter();
  if (typeof window._refilterKeepPage === 'function') window._refilterKeepPage();
  else if (typeof window._refilter === 'function') window._refilter();

  if (typeof showToast === 'function') {
    const labels = { main: 'Main Deck', extra: 'Extra Deck', side: 'Side Deck' };
    showToast('🗑️ Tags retirés — ' + (labels[secKey] || secKey));
  }
}
window.clearSectionTags = clearSectionTags;
