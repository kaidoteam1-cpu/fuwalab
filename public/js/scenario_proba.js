/* ═══════════════════════════════════════════════════════════════════════════
   scenario_proba.js — Scénario personnalisé de probabilités
   YGO Deck Manager

   Gère le builder de scénario custom dans l'onglet Probas :
     - _probaAddCondition()    Ajoute une ligne de condition
     - _probaCalculate()       Calcule la probabilité
     - _probaSaveCustom()      Persiste en localStorage
     - _probaRestoreCustom()   Restaure après re-render
   ═══════════════════════════════════════════════════════════════════════════ */

const _PROBA_TAGS = ['starter','handtrap','breakboard','extender','brick','staple','consistance','neutral'];
const _PROBA_TAG_LABELS = {
  fr: {
    starter:     '🟢 Starter',
    handtrap:    '🔵 Handtrap',
    breakboard:  '💥 Break Board',
    extender:    '🟡 Extender',
    brick:       '🔴 Brick',
    staple:      '⭐ Staple générique',
    consistance: '🔵 Consistance',
    neutral:     '⬜ Neutre',
  },
  en: {
    starter:     '🟢 Starter',
    handtrap:    '🔵 Hand Trap',
    breakboard:  '💥 Board Breaker',
    extender:    '🟡 Extender',
    brick:       '🔴 Brick',
    staple:      '⭐ Generic Staple',
    consistance: '🔵 Consistency',
    neutral:     '⬜ Neutral',
  }
};

// Retourne la map {key, label} selon la langue courante
function _getProbaTagLabels() {
  const lang = window._lang || 'fr';
  const map = _PROBA_TAG_LABELS[lang] || _PROBA_TAG_LABELS.fr;
  return _PROBA_TAGS.map(k => ({ key: k, label: map[k] }));
}

// Raccourci : label d'un tag dans la langue courante
function _probaTagLabel(tag) {
  const lang = window._lang || 'fr';
  return (_PROBA_TAG_LABELS[lang] || _PROBA_TAG_LABELS.fr)[tag] || tag;
}

const _PROBA_STORAGE_KEY = 'ygo_custom_proba';

/* ── Sauvegarde les conditions + taille de main dans localStorage ── */
function _probaSaveCustom() {
  const wrap = document.getElementById('custom-proba-conditions');
  const hs   = document.getElementById('proba-handsize-select');
  if (!wrap) return;
  const conditions = [...wrap.children].map(row => ({
    tag:  row.querySelector('[data-role="tag"]')?.value,
    mode: row.querySelector('[data-role="mode"]')?.value,
    k:    row.querySelector('[data-role="k"]')?.value,
  })).filter(c => c.tag);
  localStorage.setItem(_PROBA_STORAGE_KEY, JSON.stringify({
    conditions,
    handSize: hs ? hs.value : '5',
  }));
}

/* ── Restaure les conditions sauvegardées dans le DOM ── */
function _probaRestoreCustom() {
  const wrap = document.getElementById('custom-proba-conditions');
  const hs   = document.getElementById('proba-handsize-select');
  if (!wrap) return;
  try {
    const saved = JSON.parse(localStorage.getItem(_PROBA_STORAGE_KEY) || 'null');
    if (!saved) return;
    if (hs && saved.handSize && !window._probaHandSize) {
      hs.value = saved.handSize;
      window._probaHandSize = parseInt(saved.handSize);
    }
    saved.conditions.forEach(c => _probaAddCondition(c));
    if (saved.conditions.length) _probaCalculate();
  } catch(e) {}
}

/* ── Ajoute une ligne de condition dans le builder ── */
function _probaAddCondition(preset) {
  const wrap = document.getElementById('custom-proba-conditions');
  if (!wrap) return;
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:5px;align-items:center;flex-wrap:wrap';
  row.innerHTML =
    `<select data-role="tag" style="font-size:10px;padding:2px 5px;background:var(--sur);border:1px solid var(--bor);border-radius:4px;color:var(--tx);flex:0 0 auto;width:150px;max-width:150px">
      ${_getProbaTagLabels().map((item) => `<option value="${item.key}">${item.label}</option>`).join('')}
    </select>
    <select data-role="mode" style="font-size:10px;padding:2px 5px;background:var(--sur);border:1px solid var(--bor);border-radius:4px;color:var(--tx);flex:0 0 auto;width:42px">
      <option value="atLeast">≥</option>
      <option value="exact">=</option>
      <option value="atMost">≤</option>
    </select>
    <select data-role="k" style="font-size:10px;padding:2px 5px;background:var(--sur);border:1px solid var(--bor);border-radius:4px;color:var(--tx);flex:0 0 auto;width:42px">
      ${[0,1,2,3,4,5].map(n => `<option value="${n}"${n===1?' selected':''}>${n}</option>`).join('')}
    </select>
    <button onclick="(function(btn){const row=btn.parentElement;const wrap=row.parentElement;row.remove();_probaSaveCustom();const last=wrap?.lastElementChild;if(last&&!last.querySelector('.proba-action-btns'))_probaInjectActionBtns(last);})(this)" style="font-size:11px;padding:1px 6px;background:var(--sur);border:1px solid var(--bor);border-radius:4px;color:var(--tx3);cursor:pointer">✕</button>`;
  // Retirer les boutons de la dernière row existante avant d'en ajouter une nouvelle
  const prevRow = wrap.lastElementChild;
  if (prevRow) {
    prevRow.querySelector('.proba-action-btns')?.remove();
  }

  wrap.appendChild(row);
  if (preset) {
    row.querySelector('[data-role="tag"]').value  = preset.tag  || _PROBA_TAGS[0];
    row.querySelector('[data-role="mode"]').value = preset.mode || 'atLeast';
    row.querySelector('[data-role="k"]').value    = preset.k    ?? '1';
  }
  row.querySelectorAll('select').forEach(sel => sel.addEventListener('change', _probaSaveCustom));

  // Masquer le bouton initial "Ajouter une condition"
  const emptyBtn = document.getElementById('custom-proba-empty-btn');
  if (emptyBtn) emptyBtn.style.display = 'none';

  // Injecter les boutons + Condition / Calculer à la fin de cette row
  _probaInjectActionBtns(row);
}

function _probaInjectActionBtns(row) {
  // Supprimer anciens boutons si présents
  row.querySelector('.proba-action-btns')?.remove();
  const btns = document.createElement('div');
  btns.className = 'proba-action-btns';
  btns.style.cssText = 'display:flex;gap:5px;align-items:center;flex-shrink:0';
  const _bl = window._lang === 'en';
  btns.innerHTML =
    `<button onclick="_probaAddCondition()" style="padding:3px 9px;background:var(--sur);border:1px solid var(--bor);border-radius:5px;color:var(--tx2);font-size:10px;font-weight:600;cursor:pointer;white-space:nowrap;transition:.15s" onmouseenter="this.style.borderColor='var(--blue)';this.style.color='var(--blue)'" onmouseleave="this.style.borderColor='var(--bor)';this.style.color='var(--tx2)'">${_bl ? '+ Cond.' : '+ Cond.'}</button>` +
    `<button onclick="_probaCalculate()" style="padding:3px 10px;background:var(--blue);border:none;border-radius:5px;color:#fff;font-size:10px;font-weight:700;cursor:pointer;white-space:nowrap;transition:.15s" onmouseenter="this.style.opacity='.85'" onmouseleave="this.style.opacity='1'">${_bl ? 'Calculate' : 'Calculer'}</button>`;
  row.appendChild(btns);
}

/* ── Simule une main (Monte Carlo) et vérifie les conditions + combos ──
 *
 * Une main est "valide" si :
 *   1. Elle satisfait TOUTES les conditions de tags définies par l'utilisateur
 *   OU
 *   2. Elle complète au moins une ligne de combo (A+B en main) — point final.
 *      Un combo = main jouable quoi qu'il arrive dans le reste de la main
 *      (brick, handtrap, consistance… n'ont aucune importance si le combo est là).
 *      Le reste de la main ne bloque rien : si tu as A+B, tu joues.
 *
 * Les conditions de tags servent à calculer des scénarios précis
 * ("combien de fois j'ouvre starter + handtrap + 0 brick"), mais le combo
 * est une porte de sortie totale — il bypass tout.
 */
function _probaSimulate(mainDeck, handSize, conditions, iterations) {
  const N = mainDeck.length;

  // Pré-calcul des combos (toujours actif si des lignes existent, peu importe les conditions)
  const hasComboFallback = typeof ComboLines !== 'undefined' && ComboLines.getActiveLines().length > 0;
  const comboSets = hasComboFallback
    ? ComboLines.getActiveLines()
        .filter(l => l.cards && l.cards.length >= 2)
        .map(l => new Set(l.cards.map(c => c.id)))
    : [];

  // Pré-calcul : pour chaque condition, on lit les _tags directement sur les cartes
  // (PAS via DeckSegmenter qui force une priorité exclusive par carte).
  // Ainsi une carte multi-rôle (starter+extender) est comptée dans les deux groupes
  // si elle a les deux tags — ce qui reflète la réalité du jeu.
  // On stocke juste le tag string, le comptage se fait carte par carte en simulation.

  let hits          = 0;
  let comboOnlyHits = 0;

  const deck = mainDeck.slice();

  for (let i = 0; i < iterations; i++) {
    // Fisher-Yates partiel
    for (let j = 0; j < handSize; j++) {
      const r   = j + Math.floor(Math.random() * (N - j));
      const tmp = deck[j]; deck[j] = deck[r]; deck[r] = tmp;
    }
    const hand = deck.slice(0, handSize);

    // ── 1. Vérifier les conditions de tags ──
    // Comptage par tag directement sur les _tags de chaque carte en main.
    // Une carte avec ['starter','extender'] compte +1 pour starter ET +1 pour extender.
    let tagsOk = true;
    for (const cond of conditions) {
      let count = 0;
      for (const card of hand) {
        if ((card._tags || []).includes(cond.tag)) count++;
      }
      const ok = cond.mode === 'atLeast' ? count >= cond.k
               : cond.mode === 'exact'   ? count === cond.k
               :                           count <= cond.k;
      if (!ok) { tagsOk = false; break; }
    }

    if (tagsOk) { hits++; continue; }

    // ── 2. Fallback combo : A+B en main = main jouable, bypass toutes les conditions ──
    if (!hasComboFallback) continue;

    const handIdSet = new Set(hand.map(c => c.id));
    const comboOk   = comboSets.some(needed => {
      for (const id of needed) { if (!handIdSet.has(id)) return false; }
      return true;
    });

    if (comboOk) { hits++; comboOnlyHits++; }
  }

  return {
    prob:          hits / iterations,
    comboOnlyProb: comboOnlyHits / iterations,
    iterations,
  };
}

/* ── Calcule et affiche le résultat ── */
function _probaCalculate() {
  const wrap  = document.getElementById('custom-proba-conditions');
  const resEl = document.getElementById('custom-proba-result');
  const hs    = window._probaHandSize || 5;
  if (!wrap || !resEl) return;
  _probaSaveCustom();

  const rows = [...wrap.children];
  if (!rows.length) {
    resEl.innerHTML = "<span style=\"font-size:10px;color:var(--tx3)\">"+t('proba.noResults')+"</span>";
    return;
  }

  const conditions = rows.map(row => ({
    tag:  row.querySelector('[data-role="tag"]').value,
    mode: row.querySelector('[data-role="mode"]').value,
    k:    parseInt(row.querySelector('[data-role="k"]').value),
  }));

  const deck = typeof A !== 'undefined' ? A.getDeck() : null;
  if (!deck || !deck.main.length) {
    resEl.innerHTML = "<span style=\"font-size:10px;color:var(--tx3)\">"+t('proba.deckEmpty')+"</span>";
    return;
  }

  // Afficher un loader pendant le Monte Carlo (~0.5s)
  resEl.innerHTML = "<span style=\"font-size:10px;color:var(--tx3)\">"+t('proba.simulating')+"</span>";

  // Laisser le navigateur repeindre avant de lancer le calcul bloquant
  setTimeout(() => {
    const ITERATIONS = 80_000;
    const result = _probaSimulate(deck.main, hs, conditions, ITERATIONS);

    const prob = result.prob;
    const pct  = (prob * 100).toFixed(1);
    const col  = prob >= 0.7 ? 'var(--green)' : prob >= 0.4 ? 'var(--gold)' : 'var(--red)';

    const desc = conditions.map(c => {
      const m = c.mode === 'atLeast' ? '≥' : c.mode === 'exact' ? '=' : '≤';
      return `${_probaTagLabel(c.tag)} ${m}${c.k}`;
    }).join(' & ');

    // Ligne de détail combo si des mains ont été sauvées par les combos
    let comboLine = '';
    if (result.comboOnlyProb > 0.001) {
      const comboPct = (result.comboOnlyProb * 100).toFixed(1);
      comboLine = `
        <div style="display:flex;align-items:center;gap:5px;margin-top:5px;padding:4px 7px;background:var(--sur3);border-radius:5px;border-left:2px solid var(--blue)">
          <span style="font-size:9px">🔗</span>
          <span style="font-size:10px;color:var(--tx3)">dont <b style="color:var(--blue)">${comboPct}%</b> via une ligne de combo</span>
        </div>`;
    }

    resEl.innerHTML = `
      <div style="font-size:10px;color:var(--tx3);margin-bottom:4px">${desc}</div>
      <div style="display:flex;align-items:baseline;gap:6px">
        <span style="font-size:26px;font-weight:800;color:${col}">${pct}%</span>
        <span style="font-size:10px;color:var(--tx3)">${window._lang==='en'?'hand of '+hs:'main de '+hs} · ${(ITERATIONS/1000).toFixed(0)}k simulations</span>
      </div>
      ${comboLine}
      <div style="height:5px;border-radius:3px;background:var(--sur3);overflow:hidden;margin-top:6px">
        <div style="height:100%;width:${pct}%;background:${col};border-radius:3px;transition:width .4s"></div>
      </div>`;
  }, 16);
}
