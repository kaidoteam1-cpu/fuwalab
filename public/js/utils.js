/**
 * utils.js — Utilitaires globaux YGO Deck Manager
 * Cache SW, imgProxy, esc(), banlists, formats, modals de base
 */
/* ─── CACHE SERVICE WORKER ─── */
async function clearImageCache() {
  try {
    // Vider directement depuis la page (pas besoin de passer par le SW)
    if ('caches' in window) {
      const deleted = await caches.delete('ygo-images-v1');
      console.log('[CACHE] ygo-images-v1 supprimé :', deleted);
      await caches.delete('ygo-api-v1');
    }
    // Vider IndexedDB (cache cartes)
    try {
      await new Promise((res, rej) => {
        const req = indexedDB.deleteDatabase('ygo-cache');
        req.onsuccess = () => res();
        req.onerror   = () => rej(req.error);
      });
    } catch(e) { console.warn('[CACHE] IndexedDB suppression :', e); }
    // Vider localStorage formats
    ['tcg','ocg','goat','edison','genesys'].forEach(f => localStorage.removeItem('ygo_fmt_' + f));
    if(typeof status==='function') status('🗑️ Cache vidé — rechargement au prochain démarrage', 'ok');
  } catch(e) {
    console.error('[CACHE] Erreur suppression :', e);
    if(typeof status==='function') status('⚠️ Erreur vidage cache', 'warn');
  }
  _updateCacheInfo();
}

async function _updateCacheInfo() {
  const el = document.getElementById('sw-cache-info');
  if (!el) return;

  // Pas de Cache API dispo (file://, navigateur ancien)
  if (!('caches' in window)) {
    el.textContent = 'Cache non disponible (besoin de localhost)';
    return;
  }

  try {
    // Vérifier si le cache existe déjà avant de l'ouvrir
    // (caches.open() le crée s'il n'existe pas, faussant le compte)
    const exists = await caches.has('ygo-images-v1');
    if (!exists) {
      el.textContent = "Pas encore d'images en cache (navigue sur des cartes)";
      return;
    }
    const cache = await caches.open('ygo-images-v1');
    const keys  = await cache.keys();
    const total = (window._allCardsRef || []).length;
    if (!keys.length) {
      el.textContent = "Pas encore d'images en cache";
    } else if (total && keys.length < total) {
      el.textContent = `${keys.length} / ${total} images en cache (préchargement en cours…)`;
    } else {
      el.textContent = `${keys.length} images en cache local ✓`;
    }
  } catch {
    el.textContent = 'Cache indisponible';
  }
}

// Mettre à jour l'info cache quand le modal options s'ouvre
const _origOpenModal = window.openModal;
window.openModal = function(id) {
  _origOpenModal?.(id);
  if (id === 'modal-options') _updateCacheInfo();
};

/* ─── PROXY IMAGE — sert les images depuis le dossier local ─── */
function imgProxy(url) {
  if (!url) return '';
  if (location.protocol === 'file:') return url;
  // Artworks croppés → dossier local cards_cropped/
  if (url.includes('cards_cropped')) {
    const match = url.match(/\/([0-9]+)\.jpg/i);
    if (match) return '/assets/img/cards_cropped/' + match[1] + '.jpg';
    return '/api/proxy?url=' + encodeURIComponent(url);
  }
  // Cartes complètes → dossier local cards/
  const match = url.match(/\/([0-9]+)\.jpg/i);
  if (match) return '/assets/img/cards/' + match[1] + '.jpg';
  return '/api/proxy?url=' + encodeURIComponent(url);
}

/* ─── HELPER SÉCURITÉ — échappe les caractères HTML dangereux ─── */
function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Décode les entités HTML basiques (évite &amp;amp; sur les noms venant de l'API) */
function unescHtml(str) {
  return String(str ?? '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}
window.unescHtml = unescHtml;

function _applyGoatBanlist(cards){
  const gb = window._goatBan;
  cards.forEach(card=>{
    const name = card.name||'';
    if(gb.forbidden.has(name))        card._banGoat='Forbidden';
    else if(gb.limited.has(name))     card._banGoat='Limited';
    else if(gb.semiLimited.has(name)) card._banGoat='Semi-Limited';
  });
}

function _applyEdisonBanlist(cards){
  const eb = window._edisonBan;
  if(!eb) return;
  cards.forEach(card=>{
    const name = card.name||'';
    if(eb.forbidden.has(name))        card._banEdison='Forbidden';
    else if(eb.limited.has(name))     card._banEdison='Limited';
    else if(eb.semiLimited.has(name)) card._banEdison='Semi-Limited';
  });
}

function _applyMdBanlist(cards){
  const mb = window._mdBan;
  if(!mb) return;
  cards.forEach(card=>{
    const name = card.name||'';
    if(mb.forbidden.has(name))        card._banMd='Forbidden';
    else if(mb.limited.has(name))     card._banMd='Limited';
    else if(mb.semiLimited.has(name)) card._banMd='Semi-Limited';
    else                              card._banMd='';
  });
}

function _applyMdBanlist(cards){
  const mb = window._mdBan;
  if(!mb) return;
  cards.forEach(card=>{
    const name = card.name||'';
    if(mb.forbidden.has(name))        card._banMd='Forbidden';
    else if(mb.limited.has(name))     card._banMd='Limited';
    else if(mb.semiLimited.has(name)) card._banMd='Semi-Limited';
    else                              card._banMd='';
  });
}

function _goatBanStatus(card){
  const v = card._banGoat;
  if(!v) return null;
  if(v==='Forbidden')    return {t:'🚫 GOAT',     bg:'rgba(220,38,38,.1)',  bc:'#dc2626',tc:'#dc2626'};
  if(v==='Limited')      return {t:'⚠ GOAT ×1',   bg:'rgba(234,88,12,.08)', bc:'#ea580c',tc:'#ea580c'};
  if(v==='Semi-Limited') return {t:'⚡ GOAT ×2',   bg:'rgba(202,138,4,.08)', bc:'#ca8a04',tc:'#ca8a04'};
  return null;
}

function onFormatChange(){
  if(window._refilter) window._refilter();
}

/* ─── FORMAT PILLS ─── */
window._activeFmt = localStorage.getItem('ygo_active_fmt') || 'tcg';
// IDs légaux par format retro (chargés au démarrage)
window._fmtIds = { tcg: null, ocg: null, goat: null, edison: null, genesys: null, masterduel: null };
window._fmtLoading = {}; // Track si un format est en cours de chargement

const _FMT_CACHE_TTL = 7 * 24 * 60 * 60 * 1000; // 7 jours — les formats changent rarement

async function _loadFormatIds(fmt){
  if(window._fmtIds[fmt] !== null) return;
  if(window._fmtLoading[fmt]) return; // Éviter double chargement
  
  window._fmtLoading[fmt] = true;
  window._fmtIds[fmt] = new Set();

  // ── Cache localStorage ──
  try {
    const raw = localStorage.getItem('ygo_fmt_' + fmt);
    if (raw) {
      const { ids, ts } = JSON.parse(raw);
      if (Date.now() - ts < _FMT_CACHE_TTL) {
        window._fmtIds[fmt] = new Set(ids);
        window._fmtLoading[fmt] = false; // Marquer comme terminé
        console.log('[FORMAT] '+fmt+' depuis cache : '+ids.length+' cartes');
        if(window._activeFmt === fmt && window._refilter) window._refilter();
        return;
      }
    }
  } catch(_) {}

  // ── Fetch réseau avec pagination ──
  try {
    let allIds = new Set();
    let offset = 0;
    while(true){
      const apiParam = fmt === 'masterduel' ? 'master duel' : fmt;
      const r = await fetch('/api/proxy?url=' + encodeURIComponent('https://db.ygoprodeck.com/api/v7/cardinfo.php?format='+apiParam+'&num=500&offset='+offset+'&misc=yes'));
      const d = await r.json();
      const batch = d.data||[];
      batch.forEach(c=>{
        allIds.add(c.id);
        // Stocker md_rarity si format masterduel
        if(fmt==='masterduel' && c.misc_info?.[0]?.md_rarity){
          window._mdRarity = window._mdRarity || {};
          window._mdRarity[c.id] = c.misc_info[0].md_rarity;
        }
      });
      if(batch.length < 500) break;
      offset += 500;
    }
    window._fmtIds[fmt] = allIds;
    try {
      localStorage.setItem('ygo_fmt_' + fmt, JSON.stringify({ ids: [...allIds], ts: Date.now() }));
    } catch(_) {}
    console.log('[FORMAT] '+fmt+' : '+allIds.size+' cartes');
    // Master Duel : injecter les raretés sur toutes les cartes chargées + re-render deck
    if(fmt === 'masterduel' && window._mdRarity && window._allCardsRef) {
      const map = window._mdRarity;
      window._allCardsRef.forEach(card => { if(map[card.id]) card.md_rarity = map[card.id]; });
      if(window._activeFmt === 'masterduel' && typeof A !== 'undefined' && A.render) A.render();
    }
    if(window._activeFmt === fmt && window._refilter) window._refilter();
  } catch(e){ console.error('[FORMAT] Erreur chargement '+fmt, e); }
  finally {
    window._fmtLoading[fmt] = false; // Marquer comme terminé
  }
}

['tcg','ocg','goat','edison','genesys','masterduel'].forEach(f=>_loadFormatIds(f));

(function _applyDefaultFormat(){
  const fmt = window._activeFmt || 'tcg';
  const btn = document.querySelector(`.fmt-pill[data-fmt="${fmt}"]`);
  if(btn){
    document.querySelectorAll('.fmt-pill').forEach(b=>b.classList.remove('on'));
    btn.classList.add('on');
  }
  if(typeof _updateBanlistVisibility === 'function') _updateBanlistVisibility(fmt);
})();

async function setFormatPill(btn, fmt){
  // Si pas de deck (pas de A défini), appliquer directement
  if(typeof A === 'undefined') { _applyFormatPill(btn, fmt); return; }
  
  const deck = A.getDeck();
  const allCards = [...(deck.main||[]), ...(deck.extra||[]), ...(deck.side||[])];

  // Si deck vide, appliquer directement sans vérification
  if(allCards.length === 0) {
    _applyFormatPill(btn, fmt);
    setTimeout(()=>{ if(window._refilter) window._refilter(); }, 50);
    return;
  }

  // TCG, OCG et Master Duel : pas de vérification d'incompatibilité
  if(fmt === 'tcg' || fmt === 'ocg' || fmt === 'masterduel') {
    _applyFormatPill(btn, fmt);
    return;
  }

  // Genesys : vérifier Link/Pendulum et afficher modal de confirmation
  if(fmt === 'genesys') {
    const forbidden = allCards.filter(card => {
      const t=(card.type||'').toLowerCase();
      return t.includes('link')||t.includes('pendulum');
    });
    if(forbidden.length > 0) {
      _showFormatChangeConfirm(btn, fmt, forbidden);
      return;
    }
    _applyFormatPill(btn, fmt);
    return;
  }

  // Formats rétro (GOAT, Edison) : vérifier les IDs autorisés et afficher modal de confirmation
  // Attendre que le format soit chargé si nécessaire
  if(window._fmtLoading[fmt]) {
    console.log('[FORMAT] Attente du chargement de ' + fmt + '...');
    let waited = 0;
    while(window._fmtLoading[fmt] && waited < 100) {
      await new Promise(r => setTimeout(r, 100));
      waited++;
    }
  }

  const ids = window._fmtIds[fmt];
  if(ids && ids.size > 0 && allCards.length > 0) {
    const incompatible = allCards.filter(c => !ids.has(c.id));
    if(incompatible.length > 0) { 
      console.log('[FORMAT] Cartes incompatibles détectées:', incompatible.map(c => c.name));
      _showFormatChangeConfirm(btn, fmt, incompatible);
      return;
    }
  }
  _applyFormatPill(btn, fmt);
}

function _applyFormatPill(btn, fmt) {
  document.querySelectorAll('.fmt-pill').forEach(b=>b.classList.remove('on'));
  btn.classList.add('on');
  window._activeFmt = fmt;
  localStorage.setItem('ygo_active_fmt', fmt);
  if(fmt === 'masterduel' && window._mdRarity && window._allCardsRef) {
    const map = window._mdRarity;
    window._allCardsRef.forEach(card => { if(map[card.id]) card.md_rarity = map[card.id]; });
  }
  // Master Duel : injecter les raretés si déjà chargées
  if(fmt === 'masterduel' && window._mdRarity && window._allCardsRef) {
    const map = window._mdRarity;
    window._allCardsRef.forEach(card => { if(map[card.id]) card.md_rarity = map[card.id]; });
  }
  window._deckBanFmt = fmt || 'tcg';
  const sel = document.getElementById('f-format');
  if(sel) sel.value = fmt;
  if(fmt && window._fmtIds[fmt] && window._fmtIds[fmt].size === 0){
    status('⏳ Chargement du format '+fmt.toUpperCase()+'…');
  }
  _updateBanlistVisibility(fmt);
  if(window._refilter) window._refilter();
  renderActivePills();
  setTimeout(()=>{ if(typeof A!=='undefined'&&A.render) A.render(); }, 0);
  // _enforceBanlistOnDeck supprimé - les cartes incompatibles sont retirées dans setFormatPill
}


function _updateBanlistVisibility(fmt){
  const rowTcg     = document.getElementById('ban-row-tcg');
  const rowOcg     = document.getElementById('ban-row-ocg');
  const rowGoat    = document.getElementById('ban-row-goat');
  const rowEdison  = document.getElementById('ban-row-edison');
  const rowGenesys = document.getElementById('ban-row-genesys');
  const rowMd      = document.getElementById('ban-row-md');
  const fgMdRarity = document.getElementById('fg-md-rarity');
  if(!rowTcg) return;
  const isGoat       = fmt === 'goat';
  const isEdison     = fmt === 'edison';
  const isGenesys    = fmt === 'genesys';
  const isMasterDuel = fmt === 'masterduel';
  const isRetro      = isGoat || isEdison || isGenesys || isMasterDuel;
  rowTcg.style.display     = isRetro       ? 'none' : '';
  rowOcg.style.display     = isRetro       ? 'none' : '';
  rowGoat.style.display    = isGoat        ? ''     : 'none';
  rowEdison.style.display  = isEdison      ? ''     : 'none';
  if(rowGenesys) rowGenesys.style.display  = isGenesys    ? '' : 'none';
  if(rowMd)      rowMd.style.display       = isMasterDuel ? '' : 'none';
  if(fgMdRarity) fgMdRarity.style.display  = isMasterDuel ? '' : 'none';
  // Chips Pendule / Lien + label niveau
  const chipPend = document.getElementById('chip-pendulum');
  const chipLink = document.getElementById('chip-link');
  const lblLevel = document.getElementById('lbl-level-rank');
  if(chipPend){ chipPend.style.display=isGenesys?'none':''; if(isGenesys)chipPend.classList.remove('on'); }
  if(chipLink){ chipLink.style.display=isGenesys?'none':''; if(isGenesys)chipLink.classList.remove('on'); }
  if(lblLevel) lblLevel.textContent = isGenesys ? 'Niveau / Rang' : 'Niveau / Rang / Lien';
  // Options de tri DP
  ['sort-dp-asc','sort-dp-desc'].forEach(id=>{ const el=document.getElementById(id); if(el) el.style.display=isGenesys?'':'none'; });
  if(isRetro){
    const t=document.getElementById('f-ban-tcg'), o=document.getElementById('f-ban-ocg');
    if(t)t.value=''; if(o)o.value='';
  }
  if(!isGoat)       { const el=document.getElementById('f-ban-goat');   if(el) el.value=''; }
  if(!isEdison)     { const el=document.getElementById('f-ban-edison'); if(el) el.value=''; }
  if(!isMasterDuel) { const el=document.getElementById('f-ban-md');     if(el) el.value='';
                      if(fgMdRarity) document.querySelectorAll('#f-md-rarity .fchip.on').forEach(b=>b.classList.remove('on')); }
  if(!isGenesys){
    const mn=document.getElementById('f-dp-min'), mx=document.getElementById('f-dp-max');
    if(mn)mn.value=''; if(mx)mx.value='';
  }
}

/* ─── MODAL CHOIX FORMAT ─── */
function showFormatChoiceModal(compatibility = null) {
  return new Promise(resolve => {
    const existing = document.getElementById('format-choice-overlay');
    if (existing) existing.remove();

    // Compatibilité par défaut : tout actif
    const compat = compatibility || {
      tcg: { ok: true },
      ocg: { ok: true },
      goat: { ok: true },
      edison: { ok: true },
      genesys: { ok: true },
      masterduel: { ok: true }
    };

    const overlay = document.createElement('div');
    overlay.id = 'format-choice-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center';
    
    const formatButtons = [
      { fmt: 'tcg', icon: '🌍', title: 'TCG (Trading Card Game)', desc: 'Format officiel international' },
      { fmt: 'ocg', icon: '🇯🇵', title: 'OCG (Official Card Game)', desc: 'Format officiel japonais' },
      { fmt: 'goat', icon: '🐐', title: 'GOAT Format', desc: 'Banlist Avril 2005' },
      { fmt: 'edison', icon: '⚡', title: 'Edison Format', desc: 'Jusqu\'au 20 mars 2010 (avant SJC Edison)' },
      { fmt: 'genesys', icon: '🌌', title: 'Genesys Format', desc: 'Sans Link ni Pendule — avec système de points' },
      { fmt: 'masterduel', icon: '🎮', title: 'Master Duel', desc: 'Format du jeu vidéo officiel Konami' }
    ].map(({ fmt, icon, title, desc }) => {
      const isOk = compat[fmt].ok;
      const reason = compat[fmt].reason || '';
      const disabled = !isOk;
      const opacity = disabled ? '0.4' : '1';
      const cursor = disabled ? 'not-allowed' : 'pointer';
      const events = disabled ? 'none' : '';
      
      return `
        <button class="fmt-choice-btn" data-fmt="${fmt}" ${disabled ? 'disabled' : ''} 
          style="padding:14px 20px;background:var(--sur2);border:1px solid var(--bor);color:var(--tx);font-size:14px;font-weight:600;border-radius:8px;cursor:${cursor};text-align:left;transition:.2s;opacity:${opacity};pointer-events:${events || 'auto'}" 
          ${!disabled ? `onmouseenter="this.style.background='var(--sur3)';this.style.borderColor='var(--blue)'" onmouseleave="this.style.background='var(--sur2)';this.style.borderColor='var(--bor)'"` : ''}>
          <div style="font-weight:700;margin-bottom:4px">${icon} ${title}</div>
          <div style="font-size:11px;color:var(--tx3)">${disabled ? reason : desc}</div>
        </button>`;
    }).join('');

    overlay.innerHTML = `
      <div style="background:var(--sur);border:1px solid var(--bor2);border-radius:14px;padding:28px;max-width:480px;width:92vw;box-shadow:0 24px 80px rgba(0,0,0,.6)">
        <div style="font-family:var(--title);font-size:20px;letter-spacing:1px;margin-bottom:8px">Choisissez un format</div>
        <p style="font-size:13px;color:var(--tx2);margin-bottom:20px;line-height:1.6">Sélectionnez le format de jeu pour ce deck :</p>
        <div style="display:flex;flex-direction:column;gap:10px">
          ${formatButtons}
        </div>
        <button id="fmt-choice-cancel" style="margin-top:16px;width:100%;padding:10px;background:transparent;border:1px solid var(--bor);border-radius:8px;color:var(--tx3);font-size:13px;cursor:pointer">Annuler</button>
      </div>`;
    document.body.appendChild(overlay);

    overlay.querySelectorAll('.fmt-choice-btn:not([disabled])').forEach(btn => {
      btn.onclick = () => { const fmt = btn.dataset.fmt; overlay.remove(); resolve(fmt); };
    });
    overlay.querySelector('#fmt-choice-cancel').onclick = () => { overlay.remove(); resolve(null); };
  });
}

/* ─── MODAL CONFIRMATION CHANGEMENT FORMAT ─── */
function _showFormatChangeConfirm(btn, fmt, incompatibleCards) {
  const existing = document.getElementById('fmt-change-overlay');
  if(existing) existing.remove();

  const fmtLabels = { tcg:'TCG', ocg:'OCG', goat:'GOAT', edison:'EDISON', genesys:'GENESYS' };
  const fmtLabel = fmtLabels[fmt] || fmt.toUpperCase();

  const isGenesys = fmt === 'genesys';
  const reason = isGenesys
    ? 'ne sont pas autorisées en format Genesys (Link et Pendulum)'
    : 'ne sont pas disponibles dans le format ' + fmtLabel;

  // Dédoublonner par nom
  const seen = new Set();
  const unique = incompatibleCards.filter(c => {
    const k = c.name; if(seen.has(k)) return false; seen.add(k); return true;
  });
  const listHtml = unique.map(c => {
    const name = c._frName || c.name;
    return `<li style="color:var(--red);font-size:12px;padding:3px 0">• ${name}</li>`;
  }).join('');

  const overlay = document.createElement('div');
  overlay.id = 'fmt-change-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center';
  overlay.innerHTML = `
    <div style="background:var(--sur);border:1px solid var(--bor2);border-radius:14px;padding:28px;max-width:480px;width:92vw;box-shadow:0 24px 80px rgba(0,0,0,.6)">
      <div style="font-family:var(--title);font-size:20px;letter-spacing:1px;margin-bottom:10px;text-transform:uppercase">Activer ${fmtLabel} ?</div>
      <p style="font-size:13px;color:var(--tx2);margin-bottom:12px;line-height:1.6">Les cartes suivantes ${reason} et seront retirées de ta decklist :</p>
      <ul style="list-style:none;padding:0;margin:0 0 20px 0;max-height:200px;overflow-y:auto">${listHtml}</ul>
      <div style="display:flex;gap:10px;justify-content:flex-end">
        <button id="fmt-change-cancel" style="padding:10px 20px;background:var(--sur2);border:1px solid var(--bor);color:var(--tx);font-size:13px;font-weight:600;border-radius:8px;cursor:pointer;transition:.2s" onmouseenter="this.style.background='var(--sur3)'" onmouseleave="this.style.background='var(--sur2)'">Annuler</button>
        <button id="fmt-change-ok" style="padding:10px 20px;background:var(--blue);border:none;color:#fff;font-size:13px;font-weight:700;border-radius:8px;cursor:pointer;transition:.2s" onmouseenter="this.style.background='var(--blue2)'" onmouseleave="this.style.background='var(--blue)'">Oui, activer ${fmtLabel}</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  const incompatibleIds = new Set(incompatibleCards.map(c => c.id));
  
  document.getElementById('fmt-change-cancel').onclick = () => {
    overlay.remove();
  };
  
  document.getElementById('fmt-change-ok').onclick = () => {
    overlay.remove();
    if(typeof A !== 'undefined' && A._setDeck) {
      const deck = A.getDeck();
      const isOk = card => !incompatibleIds.has(card.id);
      A._setDeck({ 
        main: deck.main.filter(isOk), 
        extra: deck.extra.filter(isOk), 
        side: deck.side.filter(isOk) 
      });
    }
    _applyFormatPill(btn, fmt);
  };
  
  overlay.addEventListener('click', e => { 
    if(e.target === overlay) overlay.remove(); 
  });
}

/* ─── PRIX CARTE ─── */
let getPrice = function(card) {
  const prices = card.card_prices?.[0] || {};
  return parseFloat(prices.cardmarket_price)
      || parseFloat(prices.tcgplayer_price)
      || parseFloat(prices.ebay_price)
      || parseFloat(prices.amazon_price)
      || 0;
};