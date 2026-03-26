/**
 * app.js — Point d'entrée et divers
 * Scroll molette, options, lightbox, tabs, proba builder
 */
/* ─── SCROLL MOLETTE → CHANGEMENT PAGE ─── */
// Enregistré en { passive: false } pour autoriser preventDefault()
// (l'attribut onwheel HTML ne le permet plus dans les navigateurs modernes)
function handleResultWheel(e){
  e.preventDefault();
  Search.handleResultWheel(e);
}

// Next.js : DOMContentLoaded déjà passé quand ce script s'exécute
(function _initWheel() {
  const panel = document.getElementById('panel-results');
  if (panel) {
    panel.addEventListener('wheel', handleResultWheel, { passive: false });
    panel.removeAttribute('onwheel');
  }
})();

// Search.init() est appelé à la fin de search.js

/* ─── OPTIONS ─── */
window._lang = 'fr';
function optToggleDark(btn){
  btn.classList.toggle('on');
  const isDark = btn.classList.contains('on');
  const newTheme = isDark ? 'dark' : 'light';
  document.documentElement.dataset.theme = newTheme;
  localStorage.setItem('ygo_theme', newTheme);
  localStorage.setItem('fuwa_theme', newTheme);
}

function optToggleHideTags(btn){
  btn.classList.toggle('on');
  window._hideTagIcons = btn.classList.contains('on');
  localStorage.setItem('ygo_hide_tags', window._hideTagIcons ? '1' : '0');
  if(window._refilterKeepPage) window._refilterKeepPage();
  else if(window._refilter) window._refilter();
  if(typeof A !== 'undefined' && A.render) A.render();
}

(function _restoreHideTags(){
  window._hideTagIcons = localStorage.getItem('ygo_hide_tags') === '1';
  const sync = () => { const btn = document.getElementById('opt-hide-tags'); if(btn) btn.classList.toggle('on', !!window._hideTagIcons); };
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sync); else sync();
})();

/* ── Mode tag (clic droit) ── */
function optToggleTagMode(checked) {
  window._tagMode = !!checked;
  localStorage.setItem('ygo_tag_mode', window._tagMode ? '1' : '0');
}

(function _restoreTagMode(){
  window._tagMode = localStorage.getItem('ygo_tag_mode') === '1';
  const sync = () => {
    const cb = document.getElementById('tag-mode-checkbox');
    if (cb) cb.checked = !!window._tagMode;
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sync); else sync();
})();

function optToggleAnimations(btn){
  btn.classList.toggle('on');
  const disabled = btn.classList.contains('on');
  localStorage.setItem('ygo_no_animations', disabled ? '1' : '0');
  document.documentElement.classList.toggle('no-animations', disabled);
}

(function _restoreAnimations(){
  const disabled = localStorage.getItem('ygo_no_animations') === '1';
  if(disabled) document.documentElement.classList.add('no-animations');
  const sync = () => {
    const btn = document.getElementById('opt-no-anim');
    if(btn) btn.classList.toggle('on', disabled);
  };
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sync); else sync();
})();

// Restaurer le thème sauvegardé dès que le DOM est prêt
// Dark par défaut — synchronisé avec la landing via fuwa_theme
(function _restoreTheme(){
  // Lire depuis les deux clés possibles (builder = ygo_theme, landing = fuwa_theme)
  const saved = localStorage.getItem('ygo_theme') || localStorage.getItem('fuwa_theme') || 'dark';
  // Dark par défaut si rien de sauvegardé
  document.documentElement.dataset.theme = saved;
  localStorage.setItem('ygo_theme', saved);
  localStorage.setItem('fuwa_theme', saved);
  const btn = document.getElementById('opt-dark');
  if(btn) btn.classList.toggle('on', saved === 'dark');
})();
function optSetLang(lang, btn){
  window._lang = lang;
  localStorage.setItem('ygo_lang', lang);
  document.querySelectorAll('[id^=opt-lang-]').forEach(b=>b.classList.remove('on'));
  btn.classList.add('on');
  if(window._refilter) window._refilter();
  // Notifier tous les modules du changement de langue
  document.dispatchEvent(new CustomEvent('ygo:langchange', { detail: { lang } }));
}

(function _restoreLang(){
  const saved = localStorage.getItem('ygo_lang') || 'fr';
  window._lang = saved;
  const sync = () => {
    document.querySelectorAll('[id^=opt-lang-]').forEach(b=>b.classList.remove('on'));
    const btn = document.getElementById('opt-lang-'+saved);
    if(btn) btn.classList.add('on');
  };
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sync);
  else sync();
})();
// Sync dark toggle state on open


/* ─── Masquer tooltip si on quitte la page ─── */
document.addEventListener('visibilitychange',()=>{if(document.hidden)hideTooltip();});
window.addEventListener('blur',hideTooltip);

function toggleSizeMenu(e){
  if(e) e.stopPropagation();
  const m=document.getElementById('size-menu');
  const btn=document.getElementById('size-btn');
  if(!m||!btn) return;
  if(m.classList.contains('open')){m.classList.remove('open');return;}
  const r=btn.getBoundingClientRect();
  m.style.top=(r.bottom+4)+'px';
  m.style.right=(window.innerWidth-r.right)+'px';
  m.classList.add('open');
}
function closeSizeMenu(){
  const m=document.getElementById('size-menu');
  if(m) m.classList.remove('open');
}
document.addEventListener('click',e=>{
  const wrap=document.getElementById('size-drop-wrap');
  if(wrap && !wrap.contains(e.target)) closeSizeMenu();
});

/* ─── MENU TÉLÉCHARGER ─── */
function toggleDlMenu(e){
  if(e) e.stopPropagation();
  const m=document.getElementById('dl-menu');
  const wrap=document.getElementById('dl-wrap');
  if(!m) return;
  const open=m.style.display!=='none';
  if(open){m.style.display='none';return;}
  const r=wrap.getBoundingClientRect();
  m.style.top=(r.bottom+4)+'px';
  m.style.right=(window.innerWidth-r.right)+'px';
  m.style.left='auto';
  m.style.display='block';
}
function closeDlMenu(){
  const m=document.getElementById('dl-menu');
  if(m) m.style.display='none';
}
document.addEventListener('click',e=>{
  const wrap=document.getElementById('dl-wrap');
  if(wrap && !wrap.contains(e.target)) closeDlMenu();
});


/* ─── PROBA BUILDER PERSONNALISÉ ─── */
/* → Déplacé dans scenario_proba.js */

/* ═══════════════════════════════════════════════════════
   CARD LIGHTBOX — image HD + infos + cartes liées/synergies
   ═══════════════════════════════════════════════════════ */

/* ─── TABLE DE SYNERGIES ─────────────────────────────────
   Groupes d'archétypes qui fonctionnent ensemble.
   Ajouter / modifier librement selon le méta.
   ──────────────────────────────────────────────────────── */
const _ARCHETYPE_SYNERGIES = [
  // ── Snake-Eye cluster ──
  { group: 'Snake-Eye Cluster',     archetypes: ['Snake-Eye', 'FIRE King', 'Diabellstar', 'Sinful Spoils'] },
  // ── White Forest / Azamina ──
  { group: 'White Forest / Azamina', archetypes: ['White Forest', 'Azamina', 'Diabell'] },
  // ── Yubel ──
  { group: 'Yubel',                  archetypes: ['Yubel', 'Nightmare Throne'] },
  // ── Tenpai Dragon ──
  { group: 'Tenpai',                 archetypes: ['Tenpai Dragon'] },
  // ── Branded / Despia / Albaz ──
  { group: 'Branded / Despia',       archetypes: ['Branded', 'Despia', 'Albaz', 'Fallen of Albaz', 'Dogmatika'] },
  // ── Tearlaments / Ishizu ──
  { group: 'Tearlaments',            archetypes: ['Tearlaments', 'Ishizu', 'Keldo', 'Mudora', 'Agido', 'Kelbek'] },
  // ── Spright / Runick ──
  { group: 'Spright / Runick',       archetypes: ['Spright', 'Runick', 'Nimble'] },
  // ── Rescue-ACE ──
  { group: 'Rescue-ACE',             archetypes: ['Rescue-ACE'] },
  // ── Purrely ──
  { group: 'Purrely',                archetypes: ['Purrely', 'Epurrely'] },
  // ── Kashtira ──
  { group: 'Kashtira',               archetypes: ['Kashtira'] },
  // ── Labrynth ──
  { group: 'Labrynth',               archetypes: ['Labrynth', 'Lovely'] },
  // ── Voiceless Voice ──
  { group: 'Voiceless Voice',        archetypes: ['Voiceless Voice', 'Lo the Prayers of the Voiceless Voice'] },
  // ── Superheavy Samurai ──
  { group: 'Superheavy Samurai',     archetypes: ['Superheavy Samurai'] },
  // ── Blue-Eyes ──
  { group: 'Blue-Eyes',              archetypes: ['Blue-Eyes', 'Burst Stream'] },
  // ── Dark Magician ──
  { group: 'Dark Magician',          archetypes: ['Dark Magician', 'Magician Girl', 'Skilled Dark Magician'] },
  // ── HERO ──
  { group: 'HERO',                   archetypes: ['Elemental HERO', 'Destiny HERO', 'Vision HERO', 'Evil HERO', 'Masked HERO'] },
  // ── Blackwing ──
  { group: 'Blackwing',              archetypes: ['Blackwing', 'Black-Winged Dragon'] },
  // ── Swordsoul / Wyrm ──
  { group: 'Swordsoul',              archetypes: ['Swordsoul', 'Tenyi'] },
  // ── Tri-Brigade / Zoodiac ──
  { group: 'Tri-Brigade / Zoodiac',  archetypes: ['Tri-Brigade', 'Zoodiac'] },
  // ── Floowandereeze ──
  { group: 'Floowandereeze',         archetypes: ['Floowandereeze'] },
  // ── Exosisters ──
  { group: 'Exosisters',             archetypes: ['Exosister'] },
  // ── Mathmech ──
  { group: 'Mathmech',               archetypes: ['Mathmech'] },
  // ── Orcust ──
  { group: 'Orcust',                 archetypes: ['Orcust', 'World Legacy'] },
  // ── Thunder Dragon ──
  { group: 'Thunder Dragon',         archetypes: ['Thunder Dragon'] },
  // ── Salamangreat ──
  { group: 'Salamangreat',           archetypes: ['Salamangreat'] },
  // ── Eldlich ──
  { group: 'Eldlich',                archetypes: ['Eldlich', 'Golden Land'] },
  // ── Dragon Link ──
  { group: 'Dragon Link',            archetypes: ['Rokket', 'Borreload', 'Borrel', 'Resonator'] },
  // ── Virtual World ──
  { group: 'Virtual World',          archetypes: ['Virtual World'] },
  // ── Sky Striker ──
  { group: 'Sky Striker',            archetypes: ['Sky Striker'] },
];

/**
 * Retourne le groupe de synergies auquel appartient un archétype,
 * et la liste des archétypes partenaires (hors lui-même).
 */
function _getSynergyGroup(archetype){
  if(!archetype) return null;
  const al = archetype.toLowerCase();
  const group = _ARCHETYPE_SYNERGIES.find(g =>
    g.archetypes.some(a => a.toLowerCase() === al || al.includes(a.toLowerCase()) || a.toLowerCase().includes(al))
  );
  if(!group) return null;
  const partners = group.archetypes.filter(a => a.toLowerCase() !== al && !al.includes(a.toLowerCase()));
  return { groupName: group.group, partners };
}

/**
 * Cherche des cartes dans _allCardsRef selon un archétype (exact ou partiel).
 */
function _cardsByArchetype(archName, excludeId){
  const al = archName.toLowerCase();
  return (window._allCardsRef || []).filter(c =>
    c.id !== excludeId &&
    (c.archetype || '').toLowerCase() === al
  );
}

/**
 * Construit le HTML des infos de la carte pour la lightbox.
 * Inclut : stats, banlist, description de l'effet, boutons ajout deck, lien Cardmarket.
 */
function _lightboxInfoHtml(card){
  // Appliquer banlists rétro si pas encore fait (cartes venant du deck)
  if(typeof _applyGoatBanlist==='function'&&!card._banGoat)   _applyGoatBanlist([card]);
  if(typeof _applyEdisonBanlist==='function'&&!card._banEdison) _applyEdisonBanlist([card]);
  const name    = window._lang === 'en' ? card.name : (card._frName || card.name || '');
  const type    = card.type || '';
  const race    = card.race || '';
  const attr    = card.attribute || '';
  const arch    = card.archetype || '';
  const level   = card.level || card.rank || card.linkval || null;
  const levelLbl= card.level ? '⭐ Niv.' : card.rank ? '✦ Rang' : card.linkval ? '🔗 Link' : null;
  const atk     = card.atk !== undefined ? card.atk : null;
  const def     = card.def !== undefined ? card.def : null;
  const scale   = card.scale !== undefined ? card.scale : null;
  const bi      = card.banlist_info || {};
  const col     = tc(type);
  const px      = getPrice(card);

  const banTcg  = bi.ban_tcg  || 'Unlimited';
  const banOcg  = bi.ban_ocg  || 'Unlimited';
  const banIcon = v => v==='Forbidden'?'🚫':v==='Limited'?'⚠️':v==='Semi-Limited'?'⚡':'✅';
  const banCol  = v => v==='Forbidden'?'#dc2626':v==='Limited'?'#ea580c':v==='Semi-Limited'?'#ca8a04':'#16a34a';

  const rows = [];
  if(type)  rows.push(['Type',      `<span style="color:${col}">${esc(type)}</span>`]);
  if(race)  rows.push(['Race',      esc(race)]);
  if(attr)  rows.push(['Attribut',  `<span style="color:${(window.ATTR_COLORS||{})[attr]||'#fff'}">${attr}</span>`]);
  if(arch)  rows.push(['Archétype', `<strong style="color:#fff">${esc(arch)}</strong>`]);
  if(levelLbl && level) rows.push([levelLbl, level]);
  if(scale !== null)    rows.push(['Scale ◆', scale]);
  if(atk !== null)      rows.push(['ATK', `<span style="color:#f97316;font-weight:700">${atk}</span>`]);
  if(def !== null)      rows.push(['DEF', `<span style="color:#60a5fa;font-weight:700">${def}</span>`]);
  if(px > 0)            rows.push(['Prix', `<span style="color:#4ade80;font-weight:700">${px.toFixed(2)} €</span>`]);
  rows.push(['TCG', `<span style="color:${banCol(banTcg)}">${banIcon(banTcg)} ${banTcg}</span>`]);
  if(banOcg !== banTcg)
    rows.push(['OCG', `<span style="color:${banCol(banOcg)}">${banIcon(banOcg)} ${banOcg}</span>`]);
  if(card._banGoat)
    rows.push(['Goat', `<span style="color:${banCol(card._banGoat)}">${banIcon(card._banGoat)} ${card._banGoat}</span>`]);
  if(card._banEdison)
    rows.push(['Edison', `<span style="color:${banCol(card._banEdison)}">${banIcon(card._banEdison)} ${card._banEdison}</span>`]);
  if(typeof _applyMdBanlist==='function'&&!card._banMd) _applyMdBanlist([card]);
  const banMd = card._banMd;
  if(banMd)
    rows.push(['Master Duel', `<span style="color:${banCol(banMd)}">${banIcon(banMd)} ${banMd}</span>`]);
  if(window._activeFmt==='genesys' && typeof GenesysDP!=='undefined'){
    const dp=GenesysDP.getDP(card);
    if(dp>0) rows.push(['Genesys', `<span style="color:#8b5cf6;font-weight:800">${dp} DP</span>`]);
    else     rows.push(['Genesys', `<span style="color:var(--tx3)">0 DP (gratuite)</span>`]);
  }

  const tableRows = rows.map(([lbl, val]) =>
    `<tr>
      <td style="color:rgba(255,255,255,.4);font-size:10px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;padding:5px 10px 5px 0;white-space:nowrap;vertical-align:top">${lbl}</td>
      <td style="color:rgba(255,255,255,.9);font-size:12px;padding:5px 0;line-height:1.4">${val}</td>
    </tr>`
  ).join('');

  // ── Description de l'effet ──
  const rawDesc = window._lang === 'en' ? card.desc : (card._frDesc || card.desc || '');
  let descHtml = '';
  if(rawDesc){
    const lines = rawDesc.split('\n');
    const first = lines[0] || '';
    const isX_card = typeof isX === 'function' && isX(card);
    const isMat = isX_card && (first.includes('+') || /^\d/.test(first) || first.toLowerCase().includes('tuner') || first.toLowerCase().includes('material'));
    let formatted;
    if(isMat && lines.length > 1){
      formatted = `<strong style="display:block;margin-bottom:6px;color:rgba(255,255,255,.9)">${esc(first)}</strong>` +
        lines.slice(1).map(l => esc(l)).join('<br>').replace(/(\(Effet Rapide\)|\(Quick Effect\)|\(Quick effect\))/g, '<strong style="color:#fbbf24">$1</strong>');
    } else {
      formatted = lines.map(l => esc(l)).join('<br>')
        .replace(/(\(Effet Rapide\)|\(Quick Effect\)|\(Quick effect\))/g, '<strong style="color:#fbbf24">$1</strong>');
    }
    descHtml = `
      <div id="lb-desc-label">Effet</div>
      <div id="lb-desc-text">${formatted}</div>`;
  }

  // ── Boutons ajout/retrait au deck avec compteurs ──
  const addBtns = `
    <div id="lb-add-btns">
      <div class="lb-btn-row">
        <button class="lb-add-btn lb-add-main"  onclick="_lbAddToDeck('main',  ${card.id})">➕ Main <span class="lb-btn-count" id="lb-count-main"></span></button>
        <button class="lb-rm-btn" onclick="_lbRmFromDeck('main',  ${card.id})" title="Retirer du Main">−</button>
      </div>
      <div class="lb-btn-row">
        <button class="lb-add-btn lb-add-extra" onclick="_lbAddToDeck('extra', ${card.id})">🌟 Extra <span class="lb-btn-count" id="lb-count-extra"></span></button>
        <button class="lb-rm-btn" onclick="_lbRmFromDeck('extra', ${card.id})" title="Retirer de l'Extra">−</button>
      </div>
      <div class="lb-btn-row">
        <button class="lb-add-btn lb-add-side"  onclick="_lbAddToDeck('side',  ${card.id})">🔄 Side <span class="lb-btn-count" id="lb-count-side"></span></button>
        <button class="lb-rm-btn" onclick="_lbRmFromDeck('side',  ${card.id})" title="Retirer du Side">−</button>
      </div>
    </div>`;

  // ── Lien Cardmarket ──
  const cmName   = encodeURIComponent(card.name || '');
  const cmUrl    = `https://www.cardmarket.com/fr/YuGiOh/Products/Search?searchString=${cmName}`;
  const cmBtn    = `<a id="lb-cm-link" href="${cmUrl}" target="_blank" rel="noopener">
    <span>🛒</span> Voir sur Cardmarket
  </a>`;

  return `
    <div id="lb-info-name">${esc(name)}</div>
    <table style="border-collapse:collapse;width:100%">${tableRows}</table>
    ${descHtml}
    <div id="lb-info-actions">
      ${addBtns}
      ${cmBtn}
    </div>`;
}

/**
 * Met à jour les compteurs sur les boutons Main/Extra/Side.
 * Appelé à l'ouverture et après chaque ajout.
 */
function _lbUpdateCounts(cardName){
  const deck = (typeof A !== 'undefined' && A.getDeck) ? A.getDeck() : null;
  if(!deck || !cardName) return;

  const all   = [...(deck.main||[]), ...(deck.extra||[]), ...(deck.side||[])];
  const total = all.filter(c => c.name === cardName).length;
  const MAX   = 3;

  const inMain  = (deck.main  ||[]).filter(c => c.name === cardName).length;
  const inExtra = (deck.extra ||[]).filter(c => c.name === cardName).length;
  const inSide  = (deck.side  ||[]).filter(c => c.name === cardName).length;

  const elMain  = document.getElementById('lb-count-main');
  const elExtra = document.getElementById('lb-count-extra');
  const elSide  = document.getElementById('lb-count-side');

  if(elMain)  { elMain.textContent  = inMain  + '/' + MAX; elMain.className  = 'lb-btn-count' + (total >= MAX ? ' lb-btn-count-max' : ''); }
  if(elExtra) { elExtra.textContent = inExtra + '/' + MAX; elExtra.className = 'lb-btn-count' + (total >= MAX ? ' lb-btn-count-max' : ''); }
  if(elSide)  { elSide.textContent  = inSide  + '/' + MAX; elSide.className  = 'lb-btn-count' + (total >= MAX ? ' lb-btn-count-max' : ''); }
}

/**
 * Ajoute la carte au deck depuis la lightbox + feedback visuel.
 */
function _lbAddToDeck(sec, cardId){
  const card = (window._allCardsRef || []).find(c => c.id === cardId);
  if(!card){ _lbToast('⚠ Carte introuvable', 'warn'); return; }

  const isExtra = typeof isX === 'function' && isX(card);
  if(sec === 'main' && isExtra){ _lbToast('⚠ Carte Extra Deck uniquement', 'warn'); return; }
  if(sec === 'extra' && !isExtra){ _lbToast('⚠ Uniquement Fusion / Synchro / Xyz / Link', 'warn'); return; }

  if(typeof A !== 'undefined' && A.add){
    const deckBefore = A.getDeck ? A.getDeck() : null;
    const countBefore = deckBefore
      ? [...(deckBefore.main||[]),...(deckBefore.extra||[]),...(deckBefore.side||[])].filter(c=>c.name===card.name).length
      : 0;

    A.add(sec, card);

    const deckAfter = A.getDeck ? A.getDeck() : null;
    const countAfter = deckAfter
      ? [...(deckAfter.main||[]),...(deckAfter.extra||[]),...(deckAfter.side||[])].filter(c=>c.name===card.name).length
      : 0;

    const name = card._frName || card.name || '';
    const secLabels = { main:'Main Deck', extra:'Extra Deck', side:'Side Deck' };
    const secIcons  = { main:'⚔️', extra:'🌟', side:'🔄' };

    if(countAfter > countBefore){
      _lbToast(`${secIcons[sec]} <strong>${name}</strong> → ${secLabels[sec]}`, 'ok');
      _lbUpdateCounts(card.name);
    } else {
      _lbToast(`⚠ Impossible d'ajouter (max 3 copies ou deck plein)`, 'warn');
    }
  }
}


/**
 * Retire la dernière copie de la carte d'une section du deck.
 */
function _lbRmFromDeck(sec, cardId){
  const card = (window._allCardsRef || []).find(c => c.id === cardId);
  if(!card || typeof A === 'undefined') return;
  const deck = A.getDeck ? A.getDeck() : null;
  if(!deck) return;
  const idx = (deck[sec]||[]).map(c => c.name).lastIndexOf(card.name);
  if(idx === -1){ _lbToast('⚠ Aucune copie dans ce deck', 'warn'); return; }
  if(A._rm) A._rm(idx, sec);
  const name = card._frName || card.name || '';
  const secLabels = { main:'Main Deck', extra:'Extra Deck', side:'Side Deck' };
  _lbToast('🗑 <strong>' + name + '</strong> retirée du ' + secLabels[sec], 'warn');
  _lbUpdateCounts(card.name);
}
/**
 * Affiche un toast de feedback dans la lightbox.
 */
function _lbToast(html, type = 'ok'){
  let toast = document.getElementById('lb-toast');
  if(!toast){
    toast = document.createElement('div');
    toast.id = 'lb-toast';
    document.getElementById('lightbox-inner')?.appendChild(toast);
  }
  toast.innerHTML = html;
  toast.className = 'lb-toast-' + type;
  toast.classList.add('visible');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('visible'), 2200);
}

/**
 * Remplit le panneau de cartes liées avec onglets Archétype / Synergie / Extension.
 */
function _fillLightboxRelated(card, relEl){
  relEl.innerHTML = '';
  const allCards  = window._allCardsRef || [];
  if(!allCards.length || !card) return;

  const cardId   = card.id;
  const archetype = (card.archetype || '').trim();

  // ── Collecter les données pour chaque onglet ──
  const tabs = [];

  // 1. Même archétype
  if(archetype){
    const same = allCards.filter(c => c.id !== cardId && (c.archetype||'') === archetype);
    if(same.length) tabs.push({ id:'arch', icon:'🔗', label: archetype, cards: same.slice(0,32) });
  }

  // 2. Synergies (archétypes partenaires)
  const synergy = _getSynergyGroup(archetype);
  if(synergy && synergy.partners.length){
    const synCards = [];
    synergy.partners.forEach(partner => {
      _cardsByArchetype(partner, cardId).slice(0,10).forEach(c => {
        if(!synCards.find(x => x.id === c.id)) synCards.push(c);
      });
    });
    if(synCards.length) tabs.push({ id:'syn', icon:'⚡', label: synergy.groupName, cards: synCards.slice(0,32) });
  }

  // 3. Mot-clé dans le nom (fallback si pas d'archétype)
  if(!archetype){
    const enName  = (card.name || '').trim();
    const keyword = enName.split(/[\s\-–]/)
      .filter(w => w.length >= 4 && !/^(the|and|of|with|from|into|your|this|that|when)$/i.test(w))
      .sort((a,b) => b.length - a.length)[0] || '';
    if(keyword){
      const kl = keyword.toLowerCase();
      const byName = allCards.filter(c => c.id !== cardId && (c.name||'').toLowerCase().includes(kl));
      if(byName.length >= 2) tabs.push({ id:'name', icon:'🔍', label: keyword, cards: byName.slice(0,32) });
    }
  }

  // 4. Même extension (toujours présent en dernier recours)
  const firstSet = card.card_sets?.[0]?.set_name || '';
  if(firstSet){
    const bySet = allCards.filter(c =>
      c.id !== cardId && (c.card_sets||[]).some(s => s.set_name === firstSet)
    );
    if(bySet.length >= 2) tabs.push({ id:'set', icon:'📦', label: firstSet, cards: bySet.slice(0,32) });
  }

  const hasSyncTabs = tabs.length > 0;
  if (!hasSyncTabs && typeof SynergyEngine === 'undefined') return;

  const tabBar = document.createElement('div');
  tabBar.id = 'lb-tab-bar';
  relEl.appendChild(tabBar);

  const grid = document.createElement('div');
  grid.id = 'lightbox-related-grid';
  relEl.appendChild(grid);

  function _rebuildTabBar(allTabs, activeIdx) {
    tabBar.innerHTML = '';
    allTabs.forEach((tab, i) => {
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

  // Placeholder 🔥 en premier, onglets sync après
  const placeholder = { id: 'lift', icon: '🔥', label: '…', cards: [] };
  _rebuildTabBar(hasSyncTabs ? [placeholder, ...tabs] : [placeholder], 0);
  if (hasSyncTabs) _renderLightboxGrid(tabs[0].cards, grid);

  // Calcul lift asynchrone → onglet 🔥 en tête une fois prêt
  if (typeof SynergyEngine !== 'undefined' && (window._allCardsRef || []).length > 0) {
    SynergyEngine.computeLift(card, window._allCardsRef).then(results => {
      const liftTab = results.length ? {
        id: 'lift', icon: '🔥', label: 'Co-occurrence', cards: results.map(r => r.card),
      } : null;

      const finalTabs = liftTab
        ? (hasSyncTabs ? [liftTab, ...tabs] : [liftTab])
        : tabs;

      if (!finalTabs.length) return;
      _rebuildTabBar(finalTabs, 0);
      _renderLightboxGrid(finalTabs[0].cards, grid);
    }).catch(err => {
      console.warn('[SynergyEngine] Erreur lift:', err);
      if (hasSyncTabs) { _rebuildTabBar(tabs, 0); _renderLightboxGrid(tabs[0].cards, grid); }
    });
  }
}

function _renderLightboxGrid(cards, grid){
  grid.innerHTML = '';
  cards.forEach(rc => {
    const imgUrl = imgProxy(rc.card_images?.[0]?.image_url_small || rc.card_images?.[0]?.image_url || '');
    const name   = window._lang === 'en' ? rc.name : (rc._frName || rc.name || '');
    const div    = document.createElement('div');
    div.className = 'lightbox-rel-card';
    div.title     = name;
    div.innerHTML = `<img src="${imgUrl}" alt="${esc(name)}" loading="lazy" onerror="this.style.opacity='.15'">
                     <div class="lightbox-rel-name">${esc(name)}</div>`;
    div.addEventListener('click', () => openCardLightbox(imgProxy(rc.card_images?.[0]?.image_url || ''), rc));
    grid.appendChild(div);
  });
}

/**
 * Ouvre la lightbox.
 * @param {string} src   — URL de l'image HD
 * @param {object} card  — objet carte complet
 * @param {boolean} _fromNav — true si appelé par ← / → (ne push pas dans l'historique)
 */

// ── Historique de navigation de la lightbox ──
let _lbHistory  = [];   // tableau de { src, card }
let _lbHistIdx  = -1;   // position courante dans l'historique

function _lbNavTo(idx){
  if(idx < 0 || idx >= _lbHistory.length) return;
  _lbHistIdx = idx;
  const { src, card } = _lbHistory[idx];
  openCardLightbox(src, card, true);
}

function openCardLightbox(src, card, _fromNav = false){
  if(!src) return;

  // ── Gérer l'historique ──
  if(!_fromNav){
    // Tronquer si on est au milieu de l'historique
    _lbHistory = _lbHistory.slice(0, _lbHistIdx + 1);
    _lbHistory.push({ src, card });
    if(_lbHistory.length > 50) _lbHistory.shift(); // limite à 50 entrées
    _lbHistIdx = _lbHistory.length - 1;
  }

  // ── Créer le DOM une seule fois ──
  let ov = document.getElementById('card-lightbox');
  if(!ov){
    ov = document.createElement('div');
    ov.id = 'card-lightbox';
    ov.innerHTML = `
      <div id="lightbox-inner">
        <div id="lb-window-btns">
          <button id="lb-btn-minimize" onclick="_lbToggleMini()" title="Réduire">⊟</button>
          <button id="lb-btn-close"    onclick="closeCardLightbox()" title="Fermer">✕</button>
        </div>
        <div id="lb-info-panel"></div>
        <div id="lb-center-col">
          <div id="lb-nav-bar">
            <button id="lb-nav-prev" onclick="_lbNavTo(_lbHistIdx-1)" title="Carte précédente (←)">‹</button>
            <span id="lb-nav-label"></span>
            <button id="lb-nav-next" onclick="_lbNavTo(_lbHistIdx+1)" title="Carte suivante (→)">›</button>
          </div>
          <img id="lightbox-img" src="" alt="">
        </div>
        <div id="lightbox-related"></div>
      </div>
      <div id="lb-mini-bar">
        <img id="lb-mini-img" src="" alt="">
        <div id="lb-mini-info">
          <div id="lb-mini-name"></div>
          <div id="lb-mini-btns"></div>
        </div>
        <div id="lb-mini-actions">
          <button onclick="_lbToggleMini()" title="Agrandir">⊞</button>
          <button onclick="closeCardLightbox()" title="Fermer">✕</button>
        </div>
      </div>`;
    ov.addEventListener('click', e => { if(e.target === ov) closeCardLightbox(); });
    document.body.appendChild(ov);
  }

  // ── Mettre à jour l'image ──
  document.getElementById('lightbox-img').src = src;

  // ── Mettre à jour la mini-bar ──
  const miniImg  = document.getElementById('lb-mini-img');
  const miniName = document.getElementById('lb-mini-name');
  const miniBtns = document.getElementById('lb-mini-btns');
  if(miniImg)  miniImg.src = src;
  if(miniName && card) miniName.textContent = window._lang === 'en' ? card.name : (card._frName || card.name || '');
  if(miniBtns && card) miniBtns.innerHTML = `
    <button onclick="_lbAddToDeck('main',  ${card.id})">➕ Main</button>
    <button onclick="_lbAddToDeck('extra', ${card.id})">🌟 Extra</button>
    <button onclick="_lbAddToDeck('side',  ${card.id})">🔄 Side</button>`;

  // ── Mettre à jour la nav ──
  const prevBtn  = document.getElementById('lb-nav-prev');
  const nextBtn  = document.getElementById('lb-nav-next');
  const navLabel = document.getElementById('lb-nav-label');
  if(prevBtn)  prevBtn.disabled  = _lbHistIdx <= 0;
  if(nextBtn)  nextBtn.disabled  = _lbHistIdx >= _lbHistory.length - 1;
  if(navLabel) navLabel.textContent = _lbHistory.length > 1
    ? `${_lbHistIdx + 1} / ${_lbHistory.length}`
    : '';

  // ── Panneau infos ──
  const infoEl = document.getElementById('lb-info-panel');
  infoEl.innerHTML = card ? _lightboxInfoHtml(card) : '';

  // Mettre à jour les compteurs dès l'ouverture
  if(card) setTimeout(() => _lbUpdateCounts(card.name), 0);

  // ── Cartes liées ──
  const relEl = document.getElementById('lightbox-related');
  _fillLightboxRelated(card, relEl);

  ov.classList.add('open');
}

// ── Mode mini (réduit en widget flottant) ──
let _lbIsMini = false;
const _LB_POS_KEY = 'ygo_minibar_pos';

function _lbToggleMini(){
  const ov = document.getElementById('card-lightbox');
  if(!ov) return;
  _lbIsMini = !_lbIsMini;
  ov.classList.toggle('lb-mini', _lbIsMini);

  if(_lbIsMini){
    // Restaurer la position sauvegardée
    const mini = document.getElementById('lb-mini-bar');
    if(mini){
      try {
        const saved = JSON.parse(localStorage.getItem(_LB_POS_KEY) || 'null');
        if(saved){
          mini.style.top   = saved.top  + 'px';
          mini.style.right = 'auto';
          mini.style.left  = saved.left + 'px';
        }
      } catch(e){}
      _lbInitDrag(mini);
    }
  }
}

function _lbInitDrag(el){
  if(el._dragInit) return; // éviter double init
  el._dragInit = true;

  let startX, startY, startLeft, startTop;

  el.addEventListener('mousedown', e => {
    // Ne pas déclencher le drag sur les boutons
    if(e.target.closest('button') || e.target.closest('a')) return;
    e.preventDefault();

    const rect = el.getBoundingClientRect();
    startX    = e.clientX;
    startY    = e.clientY;
    startLeft = rect.left;
    startTop  = rect.top;

    el.style.right  = 'auto';
    el.style.left   = startLeft + 'px';
    el.style.top    = startTop  + 'px';
    el.style.cursor = 'grabbing';

    function onMove(e){
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      const newLeft = Math.max(0, Math.min(window.innerWidth  - el.offsetWidth,  startLeft + dx));
      const newTop  = Math.max(0, Math.min(window.innerHeight - el.offsetHeight, startTop  + dy));
      el.style.left = newLeft + 'px';
      el.style.top  = newTop  + 'px';
    }

    function onUp(){
      el.style.cursor = 'grab';
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup',   onUp);
      // Sauvegarder la position
      try {
        localStorage.setItem(_LB_POS_KEY, JSON.stringify({
          left: parseInt(el.style.left),
          top:  parseInt(el.style.top)
        }));
      } catch(e){}
    }

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup',   onUp);
  });
}

function closeCardLightbox(){
  const ov = document.getElementById('card-lightbox');
  if(!ov) return;
  // Retirer open sans toucher lb-mini pour éviter le flash plein écran
  ov.classList.remove('open');
  // Réinitialiser lb-mini après la fin de la transition (220ms)
  setTimeout(() => {
    _lbIsMini = false;
    ov.classList.remove('lb-mini');
  }, 250);
}

// Clavier : Échap = fermer, ← / → = naviguer
document.addEventListener('keydown', e => {
  const ov = document.getElementById('card-lightbox');
  if(!ov || !ov.classList.contains('open')) return;
  if(e.key === 'Escape')     { closeCardLightbox(); return; }
  if(e.key === 'ArrowLeft')  { e.preventDefault(); _lbNavTo(_lbHistIdx - 1); }
  if(e.key === 'ArrowRight') { e.preventDefault(); _lbNavTo(_lbHistIdx + 1); }
});

/* ─── FILTER DRAWER ─── */
// Déplacer le drawer dans <body> pour l'isoler de tout stacking context parent
(function(){
  const d = document.getElementById('filter-drawer');
  if (d && d.parentElement !== document.body) document.body.appendChild(d);
})();

function toggleFilterDrawer(){
  const d=document.getElementById('filter-drawer');
  const search=document.getElementById('pnl-search');
  if(search && !d.classList.contains('open')){
    const r=search.getBoundingClientRect();
    d.style.left=r.right+'px';
  }
  d.classList.toggle('open');
  const tab=document.getElementById('tab-filters');
  tab.classList.toggle('on', d.classList.contains('open'));
}
function closeFilterDrawer(){
  document.getElementById('filter-drawer').classList.remove('open');
  document.getElementById('tab-filters').classList.remove('on');
}
// Fermer si clic en dehors — mais PAS si on clique dans la zone de recherche (résultats, cartes)
document.addEventListener('click',e=>{
  const drawer=document.getElementById('filter-drawer');
  const tab=document.getElementById('tab-filters');
  if(!drawer||!drawer.classList.contains('open')) return;
  if(drawer.contains(e.target)) return;
  if(tab.contains(e.target)) return;
  // Zones qui ne ferment PAS le drawer : résultats de recherche, panel search
  const safeIds = ['pnl-search','panel-results','res-g','res','res-m','res-g-loader'];
  if(safeIds.some(id => document.getElementById(id)?.contains(e.target))) return;
  closeFilterDrawer();
});

/* ─── TABS RECHERCHE ─── */
function showTab(t){
  const pr=document.getElementById('panel-results');
  if(pr)pr.style.display='flex';
  const tr=document.getElementById('tab-results');
  if(tr)tr.classList.toggle('on',t==='results');
}
function setSRCols(v){
  document.getElementById('res-g').style.setProperty('--cols',v);
  document.getElementById('cols-val').textContent=v;
}
/* ═══════════════════════════════════════════════════════════════════════════
   EXPOSITION GLOBALE — Next.js/webpack isole le scope module
   Toutes les fonctions appelées depuis React (page.js) ou d'autres scripts
   doivent être explicitement posées sur window.
   ═══════════════════════════════════════════════════════════════════════════ */
if (typeof window !== 'undefined') {
  window.optToggleDark        = optToggleDark;
  window.optToggleHideTags    = optToggleHideTags;
  window.optToggleTagMode     = optToggleTagMode;
  window.optToggleAnimations  = optToggleAnimations;
  window.optSetLang           = optSetLang;
  window.toggleSizeMenu       = toggleSizeMenu;
  window.closeSizeMenu        = closeSizeMenu;
  window.toggleDlMenu         = toggleDlMenu;
  window.closeDlMenu          = closeDlMenu;
  window.openCardLightbox     = openCardLightbox;
  window.closeCardLightbox    = closeCardLightbox;
  window.toggleFilterDrawer   = toggleFilterDrawer;
  window.closeFilterDrawer    = closeFilterDrawer;
  window.showTab              = showTab;
  window.setSRCols            = setSRCols;
  window.setFormatPill        = window.setFormatPill || null; // défini dans search.js
  window.handleResultWheel    = handleResultWheel;
}
