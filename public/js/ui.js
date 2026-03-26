/**
 * ui.js — Composants UI YGO Deck Manager
 * Modals, tooltip, decks sauvegardés, stats, simulateur de main, filtres
 */
/* ─── MODALS ─── */
function openModal(id){
  document.getElementById(id).classList.add('open');
  if(id==='modal-stats')   renderStats();
  if(id==='modal-decks'){
    _deckFilter='all';
    document.querySelectorAll('.deck-filter-btn').forEach(b=>b.classList.toggle('on',b.dataset.f==='all'));
    renderSavedDecks();
  }
  if(id==='modal-options'){
    const btn=document.getElementById('opt-dark');
    if(btn) btn.classList.toggle('on', document.documentElement.dataset.theme==='dark');
  }
}

function openCombosModal(){
  if(typeof ComboLines==='undefined') return;
  // Si on est en mode liaison → désactiver le mode (bouton "enfoncé" → relâché)
  if(ComboLines.isActive()){
    ComboLines.toggleMode();
    return;
  }
  const deck=window.A?.getDeck();
  const _dn=document.getElementById('dname')?.value||'default';
  ComboLines.load(_dn);
  _renderCombosModal(deck.main||[]);
  openModal('modal-combos');
}

function _renderCombosModal(mainDeck){
  const body=document.getElementById('combos-body');
  if(!body) return;
  const lines=ComboLines.getLines();

  // ── Descriptif collapsible ──
  const _descCollapsed = localStorage.getItem('ygo_combo_desc_collapsed') === '1';
  let html=`<div style="background:var(--sur2);border:1px solid var(--bor);border-radius:7px;margin-bottom:12px;overflow:hidden">
    <div onclick="_toggleComboDesc()" style="display:flex;align-items:center;gap:8px;padding:8px 11px;cursor:pointer;user-select:none">
      <b style="color:var(--tx);font-size:12px;flex:1">${t('combo.defineTitle')}</b>
      <span id="combo-desc-chevron" style="font-size:11px;color:var(--tx3);transition:transform .2s;display:inline-block;transform:${_descCollapsed?'rotate(-90deg)':''}"">▼</span>
    </div>
    <div id="combo-desc-body" style="padding:0 11px ${_descCollapsed?'0':'10px'};max-height:${_descCollapsed?'0':'300px'};overflow:hidden;transition:max-height .25s,padding .25s">
      <div style="font-size:11px;color:var(--tx3);line-height:1.7;padding-bottom:2px">
        ${t('combo.desc')}
      </div>
    </div>
  </div>`;

  // ── Liste des combos existants ──
  if(lines.length){
    html+=`<div style="display:flex;flex-direction:column;gap:6px;margin-bottom:16px">`;
    lines.forEach((line,li)=>{
      const n=line.cards.length;
      const label=n<=4?n+'-card':n+'-card';
      const col=n===2?'var(--blue)':n===3?'var(--gold)':'var(--purple)';
      const eyeIcon    = line.hidden ? '⊘' : '👁';
      const eyeColor   = line.hidden ? 'var(--tx3)' : 'var(--tx2)';
      const eyeOpacity = line.hidden ? '.5' : '1';
      const eyeTitle   = line.hidden ? 'Réactiver' : 'Masquer';
      html+=`<div style="background:var(--sur2);border:1px solid var(--bor);border-radius:8px;padding:8px 10px;opacity:${line.hidden ? '.45' : '1'};transition:opacity .2s">
        <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px">
          <span style="font-size:10px;font-weight:800;background:${col};color:#fff;border-radius:4px;padding:2px 8px">${label} combo #${li+1}</span>
          <div style="flex:1"></div>
          <button onclick="ComboLines.toggleHidden(${line.id})" title="${eyeTitle}" style="background:none;border:none;cursor:pointer;font-size:13px;padding:2px;color:${eyeColor}" onmouseenter="this.style.color='var(--gold)'" onmouseleave="this.style.color='${eyeColor}'">${eyeIcon}</button>
          <button onclick="_removeCombosLine(${line.id})" style="background:none;border:none;color:var(--tx3);cursor:pointer;font-size:13px;padding:2px" onmouseenter="this.style.color='var(--red)'" onmouseleave="this.style.color='var(--tx3)'">✕</button>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center">
          ${line.cards.map(c=>`
            <div style="display:flex;align-items:center;gap:4px;background:var(--sur3);border-radius:5px;padding:2px 8px 2px 4px;position:relative">
              <img src="${typeof imgProxy==='function'?imgProxy(c.img):c.img}" style="width:22px;height:32px;object-fit:cover;border-radius:3px" onerror="this.style.display='none'">
              <span style="font-size:11px;color:var(--tx);font-weight:500;max-width:100px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.name)}</span>
              <button onclick="_removeCardFromCombo(${line.id},${c.id})" style="background:none;border:none;color:var(--tx3);cursor:pointer;font-size:10px;padding:0 0 0 2px;line-height:1" onmouseenter="this.style.color='var(--red)'" onmouseleave="this.style.color='var(--tx3)'">✕</button>
            </div>`).join('')}
        </div>
      </div>`;
    });
    html+='</div>';
  } else {
    html+=`<div style="font-size:12px;color:var(--tx3);text-align:center;padding:10px 0;margin-bottom:12px">${t('combo.none')}</div>`;
  }

  // ── Bouton nouveau combo ──
  html+=`<button onclick="_startNewCombo()" id="combo-new-btn"
    style="width:100%;padding:9px;background:var(--blue);border:none;border-radius:8px;color:#fff;font-size:12px;font-weight:700;cursor:pointer;transition:.15s"
    onmouseenter="this.style.opacity='.85'" onmouseleave="this.style.opacity='1'">
    ${t('combo.newCombo')}
  </button>
  <div id="combo-new-info" style="display:none;margin-top:10px;padding:8px 10px;background:color-mix(in srgb,var(--blue) 10%,var(--sur2));border:1px solid var(--blue);border-radius:7px;font-size:11px;color:var(--tx3);text-align:center">
    ${t('combo.modeActive')}
  </div>`;

  body.innerHTML=html;
}

function _toggleComboDesc(){
  const body   = document.getElementById('combo-desc-body');
  const chev   = document.getElementById('combo-desc-chevron');
  const isOpen = body.style.maxHeight !== '0px' && body.style.maxHeight !== '0';
  if(isOpen){
    body.style.maxHeight = '0';
    body.style.paddingBottom = '0';
    if(chev) chev.style.transform = 'rotate(-90deg)';
    localStorage.setItem('ygo_combo_desc_collapsed','1');
  } else {
    body.style.maxHeight = '300px';
    body.style.paddingBottom = '10px';
    if(chev) chev.style.transform = '';
    localStorage.setItem('ygo_combo_desc_collapsed','0');
  }
}

function _renderStatsCombosTab(container, deck){
  const lines = ComboLines.getLines();
  const mainDeck = deck.main || [];

  if(!lines.length){
    container.innerHTML = `
      <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:10px;color:var(--tx3);padding:30px">
        <div style="font-size:32px;opacity:.3">🔗</div>
        <div style="font-size:13px;font-weight:600;color:var(--tx2)">${t('combo.noComboStats')}</div>
        <div style="font-size:11px;text-align:center;line-height:1.6;margin-bottom:12px">window._lang==='en'?'Link cards that work together to refine your probabilities.':'Lie tes cartes qui fonctionnent ensemble pour affiner tes probabilités.'</div>
        <button onclick="_statsCombosNew()" style="padding:8px 20px;background:var(--blue);border:none;border-radius:8px;color:#fff;font-size:12px;font-weight:700;cursor:pointer;transition:.15s" onmouseenter="this.style.opacity='.85'" onmouseleave="this.style.opacity='1'">${t('combo.defineBtn')}</button>
      </div>`;
    return;
  }

  const nColor = n => n===2?'var(--blue)':n===3?'var(--gold)':'var(--purple)';

  let html = `<div style="display:flex;flex-direction:column;gap:8px;padding:4px 2px">`;

  lines.forEach((line, li) => {
    const n     = line.cards.length;
    const label = n + '-card combo';
    const col   = nColor(n);
    html += `
      <div style="background:var(--sur2);border:1px solid var(--bor);border-radius:9px;padding:10px 12px;opacity:${line.hidden?.45:1};transition:opacity .2s">
        <div style="display:flex;align-items:center;gap:6px;margin-bottom:8px">
          <span style="font-size:10px;font-weight:800;background:${col};color:#fff;border-radius:4px;padding:2px 9px">${label} #${li+1}</span>
          <div style="flex:1"></div>
          <button onclick="_statsCombosAddCard(${line.id})"
            style="font-size:10px;padding:2px 9px;background:var(--sur3);border:1px solid var(--bor);border-radius:4px;color:var(--tx2);cursor:pointer;transition:.15s"
            onmouseenter="this.style.borderColor='var(--blue)';this.style.color='var(--blue)'"
            onmouseleave="this.style.borderColor='var(--bor)';this.style.color='var(--tx2)'">${t('combo.addCard')}</button>
          <button onclick="ComboLines.toggleHidden(${line.id})" title="${line.hidden?'Réactiver':'Masquer'}"
            style="font-size:13px;padding:2px 7px;background:var(--sur3);border:1px solid var(--bor);border-radius:4px;cursor:pointer;transition:.15s;color:${line.hidden?'var(--tx3)':'var(--tx2)'}"
            onmouseenter="this.style.borderColor='var(--gold)';this.style.color='var(--gold)'"
            onmouseleave="this.style.borderColor='var(--bor)';this.style.color='${line.hidden?'var(--tx3)':'var(--tx2)'}'">${line.hidden?'⊘':'👁'}</button>
          <button onclick="_statsRemoveCombo(${line.id})"
            style="font-size:10px;padding:2px 9px;background:var(--sur3);border:1px solid var(--bor);border-radius:4px;color:var(--tx2);cursor:pointer;transition:.15s"
            onmouseenter="this.style.borderColor='var(--red)';this.style.color='var(--red)'"
            onmouseleave="this.style.borderColor='var(--bor)';this.style.color='var(--tx2)'">✕</button>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px">
          ${line.cards.map(card => `
            <div style="display:flex;align-items:center;gap:4px;background:var(--sur3);border-radius:6px;padding:3px 8px 3px 4px">
              <img src="${typeof imgProxy==='function'?imgProxy(card.img):card.img}"
                style="width:24px;height:35px;object-fit:cover;border-radius:3px;flex-shrink:0"
                onerror="this.style.display='none'">
              <span style="font-size:11px;font-weight:600;color:var(--tx);max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(card.name)}</span>
              ${line.cards.length > 2 ? `
              <button onclick="_statsRemoveCardFromCombo(${line.id},${card.id})"
                style="background:none;border:none;color:var(--tx3);cursor:pointer;font-size:11px;padding:0 0 0 2px;line-height:1"
                onmouseenter="this.style.color='var(--red)'" onmouseleave="this.style.color='var(--tx3)'">✕</button>` : ''}
            </div>`).join('')}
        </div>
      </div>`;
  });

  html += `</div>
    <button onclick="_statsCombosNew()"
      style="width:100%;margin-top:10px;padding:9px;background:transparent;border:1px dashed var(--bor2);border-radius:8px;color:var(--tx3);font-size:12px;font-weight:600;cursor:pointer;transition:.15s"
      onmouseenter="this.style.borderColor='var(--blue)';this.style.color='var(--blue)'"
      onmouseleave="this.style.borderColor='var(--bor2)';this.style.color='var(--tx3)'">
      + Nouveau combo
    </button>`;

  container.innerHTML = html;
}

function _statsRemoveCombo(lineId){
  if(typeof ComboLines==='undefined') return;
  ComboLines.removeCombo(lineId);
}

function _statsRemoveCardFromCombo(lineId, cardId){
  if(typeof ComboLines==='undefined') return;
  ComboLines.removeCardFromLine(lineId, cardId);
}

function _statsCombosAddCard(lineId){
  // Ferme la modal stats et active le mode liaison sur cette ligne
  closeModal('modal-stats');
  if(typeof ComboLines==='undefined') return;
  ComboLines.startAddToLine(lineId);
}

function _statsCombosNew(){
  closeModal('modal-stats');
  if(typeof ComboLines==='undefined') return;
  if(!ComboLines.isActive()) ComboLines.toggleMode();
}

function _startNewCombo(){
  document.getElementById('combo-new-info').style.display='';
  document.getElementById('combo-new-btn').textContent='En attente…';
  document.getElementById('combo-new-btn').disabled=true;
  if(typeof ComboLines!=='undefined') ComboLines.toggleMode();
  closeModal('modal-combos');
}

// ── Helpers appelés depuis la colonne combo dans Probas ──
function _comboDeleteFromProba(lineId){
  if(typeof ComboLines==='undefined') return;
  ComboLines.removeCombo(lineId);
  // Re-render proba en live
  _reRenderProba();
}

function _comboActivateAll(){
  if(typeof ComboLines==='undefined') return;
  ComboLines.getLines().forEach(l=>{ if(l.hidden){ ComboLines.toggleHidden(l.id, true); } });
  // Un seul re-render après le batch
  const deck=window.A?.getDeck();
  const modalCombosOpen=document.getElementById('modal-combos')?.classList.contains('open');
  if(modalCombosOpen) _renderCombosModal(deck?.main||[]);
  _reRenderProba();
}

function _comboDeactivateAll(){
  if(typeof ComboLines==='undefined') return;
  ComboLines.getLines().forEach(l=>{ if(!l.hidden){ ComboLines.toggleHidden(l.id, true); } });
  const deck=window.A?.getDeck();
  const modalCombosOpen=document.getElementById('modal-combos')?.classList.contains('open');
  if(modalCombosOpen) _renderCombosModal(deck?.main||[]);
  _reRenderProba();
}

function _removeCombosLine(lineId){
  if(typeof ComboLines==='undefined') return;
  ComboLines.removeCombo(lineId);
  _renderCombosModal(window.A?.getDeck().main||[]);
}

function _removeCardFromCombo(lineId, cardId){
  if(typeof ComboLines==='undefined') return;
  ComboLines.removeCardFromLine(lineId, cardId);
  _renderCombosModal(window.A?.getDeck().main||[]);
}
function closeModal(id){document.getElementById(id).classList.remove('open');}
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.modal-bg.open').forEach(m=>m.classList.remove('open'));});

/* ─── TOOLTIP ─── */
let _ttTimer=null;
function _TT(){return document.getElementById('card-tooltip');}
function _TTIMG(){return document.getElementById('tt-img');}
function showTooltip(card,e){
  const tt=_TT();if(!tt)return;
  clearTimeout(_ttTimer);
  const img=imgProxy(card?.card_images?.[0]?.image_url||'');
  if(!img)return;
  const ti=_TTIMG();if(ti)ti.src=img;
  posTooltip(e);
  _ttTimer=setTimeout(()=>tt.classList.add('visible'),120);
}
function hideTooltip(){
  const tt=_TT();if(!tt)return;
  clearTimeout(_ttTimer);
  tt.classList.remove('visible');
}
function posTooltip(e){
  const tt=_TT();if(!tt)return;
  const W=window.innerWidth,H=window.innerHeight,tw=190,th=280;
  let x=e.clientX+16, y=e.clientY+10;
  if(x+tw>W) x=e.clientX-tw-8;
  if(y+th>H) y=H-th-8;
  if(y<8) y=8;
  tt.style.left=x+'px'; tt.style.top=y+'px';
}
document.addEventListener('mousemove',e=>{
  const tt=_TT();
  if(!tt||!tt.classList.contains('visible')) return;
  // Hide if cursor is not over any tooltipped element
  const over=document.elementFromPoint(e.clientX,e.clientY);
  if(!over||!over.closest('[data-tt]')) hideTooltip();
  else posTooltip(e);
});

/* ─── DECKS SAUVEGARDÉS ─── */

/** Sauvegarde l'ordre des decks */
function _saveDeckOrder(keys){
  try{ localStorage.setItem('ygo_deck_order', JSON.stringify(keys)); }catch(_){}
}

/** Charge l'ordre des decks */
function _loadDeckOrder(allKeys){
  try{
    const saved = JSON.parse(localStorage.getItem('ygo_deck_order')||'[]');
    // Merge : conserver l'ordre sauvegardé, ajouter les nouveaux à la fin
    const ordered = saved.filter(k=>allKeys.includes(k));
    allKeys.forEach(k=>{ if(!ordered.includes(k)) ordered.push(k); });
    return ordered;
  }catch(_){ return allKeys; }
}

/** Détecte l'archétype principal d'un deck (carte la plus fréquente par archétype) */
function _detectArchetype(cards){
  if(!cards||!cards.length) return '';
  const freq={};
  cards.forEach(c=>{
    const a=c.archetype||'';
    if(a) freq[a]=(freq[a]||0)+1;
  });
  const entries=Object.entries(freq);
  if(!entries.length) return '';
  entries.sort((a,b)=>b[1]-a[1]);
  return entries[0][0];
}

/* ─── FILTRE ACTIF DECKS ─── */
let _deckFilter = 'all'; // all | fav | az | price-asc | price-desc | tcg | ocg | goat | edison | genesys

function setDeckFilter(f){
  _deckFilter = f;
  document.querySelectorAll('.deck-filter-btn').forEach(b => b.classList.toggle('on', b.dataset.f === f));
  renderSavedDecks();
}

function toggleDeckFavorite(deckName, e){
  e.stopPropagation();
  try{
    const raw = localStorage.getItem('yd_'+deckName);
    if(!raw) return;
    const d = JSON.parse(raw);
    d._favorite = !d._favorite;
    localStorage.setItem('yd_'+deckName, JSON.stringify(d));
    renderSavedDecks();
  }catch(_){}
}

function renderSavedDecks(){
  const grid = document.getElementById('decks-grid');
  const rawKeys = Object.keys(localStorage).filter(k=>k.startsWith('yd_')).map(k=>k.slice(3));

  if(!rawKeys.length){
    grid.innerHTML='<div style="color:var(--tx3);font-size:13px;padding:12px 0">Aucun deck sauvegardé.</div>';
    return;
  }

  let keys = _loadDeckOrder(rawKeys);

  // ── Charger les données pour le tri/filtre ──
  const decksData = keys.map(n => {
    try{
      const d = JSON.parse(localStorage.getItem('yd_'+n));
      const total = [...(d.main||[]),...(d.extra||[]),...(d.side||[])];
      return { n, d, total, price: total.reduce((a,c)=>a+getPrice(c),0) };
    }catch(_){ return null; }
  }).filter(Boolean);

  // ── Filtrer ──
  const FORMAT_FILTERS = ['tcg','ocg','goat','edison','genesys','masterduel'];
  let filtered = decksData;
  if(_deckFilter === 'fav')      filtered = decksData.filter(x => x.d._favorite);
  else if(_deckFilter === 'az')  filtered = [...decksData].sort((a,b)=>a.n.localeCompare(b.n));
  else if(_deckFilter === 'price-desc') filtered = [...decksData].sort((a,b)=>b.price-a.price);
  else if(_deckFilter === 'price-asc')  filtered = [...decksData].sort((a,b)=>a.price-b.price);
  else if(FORMAT_FILTERS.includes(_deckFilter)) filtered = decksData.filter(x=>(x.d.format||'')=== _deckFilter);

  grid.innerHTML = '';

  if(!filtered.length){
    grid.innerHTML='<div style="color:var(--tx3);font-size:13px;padding:20px 0;text-align:center">Aucun deck dans cette catégorie.</div>';
    return;
  }

  let _dragKey = null;

  filtered.forEach(({ n, d, price }) => {
    const archetype = _detectArchetype(d.main||[]);
    // coverSrc : chemin local direct, data: direct, URL externe → imgProxy
    const rawCover  = d._cover || d.main?.[0]?.card_images?.[0]?.image_url_cropped || '';
    const coverSrc  = !rawCover ? '' :
                      (rawCover.startsWith('./') || rawCover.startsWith('data:')) ? rawCover :
                      imgProxy(rawCover);
    const isFav     = !!d._favorite;
    const fmt       = d.format || '';
    const fmtLabel  = {tcg:'TCG',ocg:'OCG',goat:'GOAT',edison:'EDISON',genesys:'GENESYS',masterduel:'MASTER DUEL'}[fmt] || '';

    const el = document.createElement('div');
    el.className = 'deck-card-saved' + (isFav ? ' dcs-fav' : '');
    el.draggable = true;
    el.dataset.key = n;
    el.innerHTML = `
      <div class="dcs-cover" style="background-image:url('${coverSrc}')">
        ${coverSrc?'':`<div class="dcs-cover-empty"></div>`}
        <button class="dcs-fav-btn${isFav?' on':''}" title="${isFav?t('decks.removeFav'):t('decks.addFav')}" onclick="toggleDeckFavorite('${esc(n)}',event)">${isFav?'❤️':'🤍'}</button>
        <div class="dcs-drag-handle" title="Déplacer">⠿</div>
        <button class="dcs-cover-btn" title="Changer l'image" onclick="event.stopPropagation();_pickDeckCover('${esc(n)}')">📷</button>
      </div>
      <div class="dcs-body">
        <div class="dcs-name-wrap">
          <div class="dcs-name" id="dcs-name-${esc(n)}">${esc(n)}</div>
          <button class="dcs-rename-btn" title="Renommer" onclick="event.stopPropagation();_renameDeck('${esc(n)}',this)">✏️</button>
        </div>
        ${archetype?`<div class="dcs-archetype">${esc(archetype)}</div>`:''}
        ${fmtLabel?`<div class="dcs-format-badge">${fmtLabel}</div>`:''}
        <div class="dcs-info">
          Main: ${(d.main||[]).length} · Extra: ${(d.extra||[]).length} · Side: ${(d.side||[]).length}
          ${d.date?'<br>'+new Date(d.date).toLocaleDateString('fr-FR'):''}
        </div>
        <div class="dcs-price">${price>0?price.toFixed(2)+' €':''}</div>
      </div>
      <button class="dcs-del" title="Supprimer">✕</button>`;

    // Drag & drop réordonnancement
    el.addEventListener('dragstart', e => {
      _dragKey = n; e.dataTransfer.effectAllowed='move';
      setTimeout(()=>el.classList.add('dcs-dragging'), 0);
    });
    el.addEventListener('dragend', () => {
      el.classList.remove('dcs-dragging');
      grid.querySelectorAll('.dcs-over').forEach(x=>x.classList.remove('dcs-over'));
      _dragKey = null;
    });
    el.addEventListener('dragover', e => {
      if(!_dragKey||_dragKey===n) return;
      e.preventDefault();
      grid.querySelectorAll('.dcs-over').forEach(x=>x.classList.remove('dcs-over'));
      el.classList.add('dcs-over');
    });
    el.addEventListener('dragleave', ()=>el.classList.remove('dcs-over'));
    el.addEventListener('drop', e => {
      e.preventDefault(); el.classList.remove('dcs-over');
      if(!_dragKey||_dragKey===n) return;
      const order = [...grid.querySelectorAll('.deck-card-saved')].map(x=>x.dataset.key);
      const fi = order.indexOf(_dragKey), ti = order.indexOf(n);
      order.splice(fi,1); order.splice(ti,0,_dragKey);
      _saveDeckOrder(order); renderSavedDecks();
    });

    el.querySelector('.dcs-del').addEventListener('click', e=>{e.stopPropagation();deleteDeck(n);});
    el.onclick = ()=>{ window.A?.loadDeck(n); closeModal('modal-decks'); };
    el.addEventListener('contextmenu', e => { e.preventDefault(); _openDeckContextMenu(n, isFav, e); });
    grid.appendChild(el);
  });
}

/** Ouvre une modale pour choisir la carte cover parmi celles du deck */
function _pickDeckCover(deckName){
  try{
    const raw = localStorage.getItem('yd_'+deckName);
    if(!raw) return;
    const d = JSON.parse(raw);
    const allCards = [...(d.main||[]), ...(d.extra||[]), ...(d.side||[])];
    if(!allCards.length) return;

    // Créer la modale de sélection
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:999999;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center;backdrop-filter:blur(3px)';

    const box = document.createElement('div');
    box.style.cssText = 'background:var(--sur);border:1px solid var(--bor2);border-radius:14px;padding:20px;max-width:800px;width:92%;max-height:88vh;display:flex;flex-direction:column;gap:12px;box-shadow:0 24px 80px rgba(0,0,0,.6)';

    box.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between">
        <div style="font-family:var(--title);font-size:16px;letter-spacing:.5px;color:var(--tx)">Choisir l'image de couverture</div>
        <button id="_pcv-close" style="background:none;border:none;color:var(--tx3);font-size:18px;cursor:pointer;line-height:1">✕</button>
      </div>
      <div style="font-size:11px;color:var(--tx3)">Cliquez sur une carte pour l'utiliser comme bannière</div>
      <div id="_pcv-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:8px;overflow-y:auto;max-height:65vh;padding:2px"></div>`;

    overlay.appendChild(box);
    document.body.appendChild(overlay);

    const grid = box.querySelector('#_pcv-grid');

    // Dédupliquer par id
    const seen = new Set();
    allCards.forEach(c=>{
      if(seen.has(c.id)) return;
      seen.add(c.id);

      const item = document.createElement('div');
      item.style.cssText = 'cursor:pointer;border-radius:6px;overflow:hidden;border:2px solid transparent;transition:.15s;position:relative';
      item.innerHTML = `<img src="${imgProxy(c.card_images?.[0]?.image_url_cropped||c.card_images?.[0]?.image_url||'')}" style="width:100%;display:block;aspect-ratio:1;object-fit:cover" onerror="this.style.opacity=.2">
        <div style="position:absolute;bottom:0;left:0;right:0;background:rgba(0,0,0,.7);color:#fff;font-size:7px;padding:2px 3px;text-overflow:ellipsis;overflow:hidden;white-space:nowrap">${esc(c._frName||c.name)}</div>`;
      item.addEventListener('mouseenter',()=>item.style.borderColor='var(--blue)');
      item.addEventListener('mouseleave',()=>item.style.borderColor='transparent');
      item.addEventListener('click',()=>{
        // Stocker l'URL brute (pas proxifiée) pour éviter la double-conversion
        const coverUrl = c.card_images?.[0]?.image_url_cropped || c.card_images?.[0]?.image_url || '';
        try{
          const d2 = JSON.parse(localStorage.getItem('yd_'+deckName)||'{}');
          d2._cover = coverUrl; // URL YGOPRODeck brute, sera proxifiée à l'affichage
          localStorage.setItem('yd_'+deckName, JSON.stringify(d2));
        }catch(err){}
        overlay.remove();
        renderSavedDecks();
      });
      grid.appendChild(item);
    });

    box.querySelector('#_pcv-close').onclick = ()=>overlay.remove();
    overlay.addEventListener('click', e=>{ if(e.target===overlay) overlay.remove(); });
  }catch(err){ console.error(err); }
}

/** Renommage inline du deck */
function _renameDeck(oldName, btn){
  const nameEl=document.getElementById('dcs-name-'+oldName);
  if(!nameEl) return;
  const current=nameEl.textContent.trim();
  // Remplacer le texte par un input
  const inp=document.createElement('input');
  inp.type='text'; inp.value=current;
  inp.style.cssText='font-family:var(--title);font-size:16px;letter-spacing:.5px;background:var(--sur3);border:1px solid var(--blue);border-radius:4px;padding:2px 6px;width:100%;color:var(--tx);outline:none';
  nameEl.replaceWith(inp);
  inp.focus(); inp.select();

  const commit=()=>{
    const newName=inp.value.trim();
    if(!newName||newName===oldName){
      inp.replaceWith(nameEl); // annuler
      return;
    }
    try{
      const raw=localStorage.getItem('yd_'+oldName);
      if(!raw){ inp.replaceWith(nameEl); return; }
      const d=JSON.parse(raw);
      d.n=newName;
      localStorage.setItem('yd_'+newName, JSON.stringify(d));
      localStorage.removeItem('yd_'+oldName);
      // Si c'est le deck actif, mettre à jour le champ dname
      const dnameEl=document.getElementById('dname');
      if(dnameEl&&dnameEl.value===oldName) dnameEl.value=newName;
      renderSavedDecks();
    }catch(err){ inp.replaceWith(nameEl); }
  };
  inp.addEventListener('keydown', e=>{ if(e.key==='Enter') commit(); if(e.key==='Escape'){inp.replaceWith(nameEl);} });
  inp.addEventListener('blur', commit);
  inp.addEventListener('click', e=>e.stopPropagation());
}

function _openDeckContextMenu(name, isFav, e) {
  // Nettoyer menu existant
  document.getElementById('_deck-ctx-menu')?.remove();
  const menu = document.createElement('div');
  menu.id = '_deck-ctx-menu';
  menu.style.cssText = [
    'position:fixed;z-index:99999',
    'background:var(--sur);border:1px solid var(--bor2);border-radius:9px',
    'box-shadow:0 8px 28px rgba(0,0,0,.25);min-width:180px;overflow:hidden',
    'padding:4px'
  ].join(';');
  menu.style.left = Math.min(e.clientX, window.innerWidth  - 190) + 'px';
  menu.style.top  = Math.min(e.clientY, window.innerHeight - 160) + 'px';

  const item = (icon, label, fn, danger) => {
    const b = document.createElement('div');
    b.style.cssText = 'display:flex;align-items:center;gap:9px;padding:8px 12px;cursor:pointer;border-radius:6px;font-size:12px;font-weight:600;color:' + (danger ? 'var(--red)' : 'var(--tx)') + ';transition:background .1s';
    b.innerHTML = `<span>${icon}</span><span>${label}</span>`;
    b.onmouseenter = () => b.style.background = 'var(--sur2)';
    b.onmouseleave = () => b.style.background = '';
    b.onclick = () => { menu.remove(); fn(); };
    return b;
  };

  menu.appendChild(item(isFav ? '❤️' : '🤍', isFav ? t('decks.removeFav') : t('decks.addFav'), () => {
    toggleDeckFavorite(name, { stopPropagation: ()=>{} });
  }));
  menu.appendChild(item('✏️', 'Renommer', () => {
    const btn = document.querySelector(`#dcs-name-${CSS.escape(name)}`);
    if (btn) _renameDeck(name, btn);
  }));
  menu.appendChild(item('📋', 'Dupliquer', () => {
    try {
      const raw = localStorage.getItem('yd_' + name);
      if (!raw) return;
      let newName = name + ' (copie)';
      let i = 1;
      while (localStorage.getItem('yd_' + newName)) newName = name + ' (copie ' + (++i) + ')';
      const d = JSON.parse(raw); d.n = newName;
      localStorage.setItem('yd_' + newName, JSON.stringify(d));
      renderSavedDecks();
    } catch(_) {}
  }));
  menu.appendChild(item('🗑', 'Supprimer', () => deleteDeck(name), true));

  document.body.appendChild(menu);
  setTimeout(() => document.addEventListener('click', () => menu.remove(), { once: true }), 10);
}

function deleteDeck(n){
  _confirmDialog({
    icon: '/assets/img/favicon.png',
    title: t('decks.deleteTitle'),
    message: `Le deck <strong>${_escHtml(n)}</strong> sera définitivement supprimé.<br>Cette action est irréversible.`,
    confirmLabel: t('decks.deleteConfirm'),
    cancelLabel: t('decks.cancel'),
    danger: true,
    onConfirm: () => {
      localStorage.removeItem('yd_'+n);
      renderSavedDecks();
      if(typeof status === 'function') status('✓ Deck supprimé', 'ok');
    }
  });
}

/**
 * Fenêtre de confirmation custom — remplace window.confirm()
 * @param {Object} opts
 *   icon         {string}   URL de l'icône (optionnel)
 *   title        {string}   Titre
 *   message      {string}   Corps HTML
 *   confirmLabel {string}   Texte bouton confirmation
 *   cancelLabel  {string}   Texte bouton annulation
 *   danger       {boolean}  Bouton confirm en rouge
 *   onConfirm    {Function} Callback si confirmé
 */
function _confirmDialog({ icon='', title='', message='', confirmLabel='Confirmer', cancelLabel='Annuler', danger=false, onConfirm=null }={}) {
  // Supprimer toute modale confirm existante
  const existing = document.getElementById('_confirm-modal-bg');
  if(existing) existing.remove();

  const bg = document.createElement('div');
  bg.id = '_confirm-modal-bg';
  bg.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(5,4,15,.82);display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .15s';

  const box = document.createElement('div');
  box.style.cssText = `
    background:var(--sur);
    border:1px solid rgba(123,159,249,.18);
    border-radius:18px;
    width:min(92vw,420px);
    padding:32px 28px 24px;
    box-shadow:0 24px 60px rgba(0,0,0,.7);
    display:flex;flex-direction:column;align-items:center;gap:0;
    transform:translateY(14px) scale(.97);
    opacity:0;
    transition:transform .18s cubic-bezier(.22,1,.36,1),opacity .15s;
    text-align:center;
  `;

  // Icône favicon
  let iconHTML = '';
  if(icon) {
    iconHTML = `<div style="width:52px;height:52px;border-radius:14px;background:rgba(248,113,113,.1);border:1px solid rgba(248,113,113,.2);display:flex;align-items:center;justify-content:center;margin-bottom:18px;flex-shrink:0">
      <img src="${icon}" style="width:30px;height:30px;object-fit:contain" onerror="this.parentElement.style.display='none'">
    </div>`;
  }

  box.innerHTML = `
    ${iconHTML}
    <div style="font-size:17px;font-weight:800;color:var(--tx);margin-bottom:10px;line-height:1.3">${title}</div>
    <div style="font-size:13px;color:var(--tx2);line-height:1.6;margin-bottom:24px">${message}</div>
    <div style="display:flex;gap:10px;width:100%">
      <button id="_confirm-cancel" style="flex:1;padding:11px 16px;border-radius:10px;border:1px solid var(--bor2);background:var(--sur2);color:var(--tx2);font-size:13px;font-weight:600;cursor:pointer;transition:.15s"
        onmouseenter="this.style.background='var(--sur3)'" onmouseleave="this.style.background='var(--sur2)'">${cancelLabel}</button>
      <button id="_confirm-ok" style="flex:1;padding:11px 16px;border-radius:10px;border:none;background:${danger?'rgba(248,113,113,.15)':'rgba(123,159,249,.15)'};color:${danger?'#f87171':'var(--blue)'};font-size:13px;font-weight:700;cursor:pointer;transition:.15s;border:1px solid ${danger?'rgba(248,113,113,.3)':'rgba(123,159,249,.3)'};"
        onmouseenter="this.style.background='${danger?'rgba(248,113,113,.25)':'rgba(123,159,249,.25)'}'" onmouseleave="this.style.background='${danger?'rgba(248,113,113,.15)':'rgba(123,159,249,.15)'}'">${confirmLabel}</button>
    </div>
  `;

  bg.appendChild(box);
  document.body.appendChild(bg);

  // Animer l'entrée
  requestAnimationFrame(() => {
    bg.style.opacity = '1';
    box.style.opacity = '1';
    box.style.transform = 'translateY(0) scale(1)';
  });

  const close = () => {
    bg.style.opacity = '0';
    box.style.opacity = '0';
    box.style.transform = 'translateY(8px) scale(.97)';
    setTimeout(() => bg.remove(), 180);
  };

  bg.addEventListener('click', e => { if(e.target === bg) close(); });
  document.getElementById('_confirm-cancel').addEventListener('click', close);
  document.getElementById('_confirm-ok').addEventListener('click', () => {
    close();
    if(typeof onConfirm === 'function') onConfirm();
  });

  // Escape
  const onKey = e => { if(e.key === 'Escape') { close(); document.removeEventListener('keydown', onKey); } };
  document.addEventListener('keydown', onKey);
}

function _escHtml(str) {
  return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/* ─── STATISTIQUES ─── */
let _statsChart1=null,_statsChart2=null,_statsChart3=null;
let _statsActiveTab='stats';

function switchStatsTab(tab){
  _statsActiveTab=tab;
  document.querySelectorAll('.stats-tab-btn').forEach(b=>{
    const on=b.dataset.tab===tab;
    b.classList.toggle('on',on);
    b.style.background=on?'var(--blue)':'var(--sur2)';
    b.style.color=on?'#fff':'var(--tx)';
    b.style.borderColor=on?'var(--blue)':'var(--bor)';
  });
  const sp=document.getElementById('stats-tab-stats');
  const pp=document.getElementById('stats-tab-proba');
  const sel=document.getElementById('proba-handsize-select');
  if(sp)sp.style.display=tab==='stats'?'grid':'none';
  if(pp)pp.style.display=tab==='proba'?'':'none';
  if(sel)sel.style.display=tab==='proba'?'':'none';
  if(tab==='proba'){
    const pc=document.getElementById('proba-content');
    if(pc && !pc.innerHTML.trim()){
      if(typeof ComboLines!=='undefined') ComboLines.load(document.getElementById('dname')?.value||'default');
      if(typeof ProbaEngine !== 'undefined'){
        try{
          const report = ProbaEngine.analyze(window._probaHandSize || 5);
          pc.innerHTML = ProbaEngine.reportToHTML(report);
          if(typeof _probaRestoreCustom==='function') _probaRestoreCustom();
        }catch(e){ console.error('[switchStatsTab proba]',e); pc.innerHTML='<div style="color:var(--red);padding:20px;text-align:center">Erreur: '+e.message+'</div>'; }
      } else {
        pc.innerHTML='<div style="color:var(--tx3);padding:20px;text-align:center">Moteur de probabilités en cours de chargement…</div>';
      }
    }
  }

}

function _reRenderProba(){
  const pc=document.getElementById('proba-content');
  if(!pc) return;
  const hs=window._probaHandSize||5;
  if(typeof ComboLines!=='undefined'){
    const dn=document.getElementById('dname')?.value||'default';
    ComboLines.load(dn);
  }
  if(typeof ProbaEngine === 'undefined'){
    pc.innerHTML='<div style="color:var(--tx3);padding:20px;text-align:center">Moteur de probabilités en cours de chargement…</div>';
    return;
  }
  pc.innerHTML='';
  try{
    const report=ProbaEngine.analyze(hs);
    pc.innerHTML=ProbaEngine.reportToHTML(report);
    if(typeof _probaRestoreCustom==='function') _probaRestoreCustom();
    const sel=document.getElementById('proba-handsize-select');
    if(sel) sel.value=hs;
  }catch(e){ console.error('[_reRenderProba]',e); pc.innerHTML='<div style="color:var(--red);padding:20px;text-align:center">Erreur: '+e.message+'</div>'; }
}

function renderStats(){
  const body=document.getElementById('stats-body');
  if(!body) return;
  if(!window.A){ body.innerHTML='<div style="color:var(--tx3);text-align:center;padding:40px">Chargement en cours…</div>'; return; }
  let all; try{ all=window.A.getDeck(); }catch(e){ all=null; }
  if(!all){ body.innerHTML='<div style="color:var(--tx3);text-align:center;padding:40px">Chargement en cours…</div>'; return; }
  const main=all.main||[], extra=all.extra||[], side=all.side||[];
  const all3=[...main,...extra,...side];
  if(!all3.length){body.innerHTML='<div style="color:var(--tx3);text-align:center;padding:40px">Aucune carte dans le deck.</div>';return;}

  // Charger les lignes de combo pour ce deck
  if(typeof ComboLines !== 'undefined') ComboLines.load(document.getElementById('dname')?.value||'default');

  // Squelette onglets
  body.innerHTML=`
    <div style="display:flex;gap:6px;align-items:center;padding:12px 16px 10px;border-bottom:1px solid var(--bor);flex-shrink:0">
      <button class="stats-tab-btn" data-tab="stats" onclick="switchStatsTab('stats')"
        style="font-size:11px;font-weight:700;padding:5px 14px;border-radius:5px;border:1px solid var(--blue);background:var(--blue);color:#fff;cursor:pointer">${t('stats.tab.stats')}</button>
      <button class="stats-tab-btn" data-tab="proba" onclick="switchStatsTab('proba')"
        style="font-size:11px;font-weight:700;padding:5px 14px;border-radius:5px;border:1px solid var(--bor);background:var(--sur2);color:var(--tx);cursor:pointer">${t('stats.tab.proba')}</button>
      <div style="flex:1"></div>
      <select id="proba-handsize-select"
        style="font-size:11px;font-weight:600;padding:4px 8px;background:var(--sur2);border:1px solid var(--bor);border-radius:5px;color:var(--tx);cursor:pointer;display:none">
        <option value="5">${t('stats.goFirst')}</option>
        <option value="6">${t('stats.goSecond')}</option>
      </select>
    </div>
    <div id="stats-tab-proba" style="display:none;flex:1;min-height:0;overflow:hidden"><div id="proba-content" style="height:100%;display:flex;flex-direction:column;overflow:hidden;padding:0 14px;box-sizing:border-box"></div></div>
    <div id="stats-tab-stats" style="flex:1;min-height:0;overflow:hidden"></div>`;

  // Restaurer le dernier onglet actif
  if(_statsActiveTab==='proba'){
    document.querySelector('.stats-tab-btn[data-tab="stats"]').style.cssText='font-size:11px;font-weight:700;padding:5px 14px;border-radius:5px;border:1px solid var(--bor);background:var(--sur2);color:var(--tx);cursor:pointer';
    document.querySelector('.stats-tab-btn[data-tab="proba"]').style.cssText='font-size:11px;font-weight:700;padding:5px 14px;border-radius:5px;border:1px solid var(--blue);background:var(--blue);color:#fff;cursor:pointer';
    document.getElementById('stats-tab-stats').style.display='none';
    document.getElementById('stats-tab-proba').style.display='';
    if(typeof ProbaEngine !== 'undefined'){
      try{
        const report = ProbaEngine.analyze(window._probaHandSize || 5);
        document.getElementById('proba-content').innerHTML = ProbaEngine.reportToHTML(report);
        if(typeof _probaRestoreCustom==='function') _probaRestoreCustom();
        const sel=document.getElementById('proba-handsize-select');
        if(sel){ sel.style.display=''; sel.value=window._probaHandSize||5; }
      }catch(e){ console.error('[renderStats proba]',e); document.getElementById('proba-content').innerHTML='<div style="color:var(--red);padding:20px;text-align:center">Erreur: '+e.message+'</div>'; }
    } else {
      document.getElementById('proba-content').innerHTML='<div style="color:var(--tx3);padding:20px;text-align:center">Moteur de probabilités en cours de chargement…</div>';
    }
  }

  // Attacher le listener Go First / Go Second après injection du HTML
  const handsizeSel = document.getElementById('proba-handsize-select');
  if(handsizeSel){
    handsizeSel.value = window._probaHandSize || 5;
    handsizeSel.addEventListener('change', function(){
      window._probaHandSize = parseInt(this.value);
      _reRenderProba();
    });
  }

  // Peuple le panneau stats
  const statsPane=document.getElementById('stats-tab-stats');

  // Comptages
  const byType={}, byAttr={}, byLevel={};
  all3.forEach(c=>{
    const t=c.type||'?'; byType[t]=(byType[t]||0)+1;
    const a=c.attribute||'—'; if(a!=='—') byAttr[a]=(byAttr[a]||0)+1;
    const l=c.level||c.rank||c.linkval;
    if(l){byLevel[l]=(byLevel[l]||0)+1;}
  });
  const totalPrice=all3.reduce((a,c)=>a+getPrice(c),0);
  // Dédupliquer par nom, garder le prix unitaire, trier par prix desc
  const _expMap={};
  all3.forEach(c=>{
    const k=c.name;
    if(!_expMap[k]) _expMap[k]={c, qty:0, p:getPrice(c)};
    _expMap[k].qty++;
  });
  const mostExpensive=Object.values(_expMap)
    .filter(x=>x.p>0)
    .sort((a,b)=>b.p-a.p);
  let _expPage=0; const _expPerPage=12;

  // Couleurs par attribut
  const attrColors=window.ATTR_COLORS;
  const typeColors=window.typeColor;

  // Mini decklist — dédupliquée par nom avec quantité
  const _miniMap={};
  main.forEach(c=>{const k=c.name;if(!_miniMap[k])_miniMap[k]={c,qty:0};_miniMap[k].qty++;});
  const miniList=Object.values(_miniMap);

  statsPane.style.cssText='grid-template-columns:180px 1fr;gap:0;height:100%;overflow:hidden';
  if(_statsActiveTab==='stats') statsPane.style.display='grid'; else statsPane.style.display='none';
  statsPane.innerHTML=`
    <!-- Décklist miniature -->
    <div style="overflow-y:auto;border-right:1px solid var(--bor);padding:8px 6px;display:flex;flex-direction:column;gap:2px">
      <div style="font-size:9px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:var(--tx3);margin-bottom:6px;padding:0 4px">Décklist — Main (${main.length})</div>
      ${miniList.map(({c:card,qty})=>{
        const img=typeof imgProxy==='function'?imgProxy(card.card_images?.[0]?.image_url_small||''):(card.card_images?.[0]?.image_url_small||'');
        const p=getPrice(card);
        return `<div style="display:flex;align-items:center;gap:5px;padding:2px 4px;border-radius:4px;cursor:pointer;transition:background .1s" onmouseenter="this.style.background='var(--sur2)'" onmouseleave="this.style.background=''" onclick="if(typeof pick==='function')pick(${JSON.stringify({id:card.id}).replace(/"/g,'&quot;')},null,null)">
          <img src="${img}" style="width:20px;height:29px;object-fit:cover;border-radius:2px;flex-shrink:0" onerror="this.style.display='none'">
          <span style="font-size:10px;color:var(--tx);flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(card._frName||card.name)}</span>
          <span style="font-size:10px;font-weight:700;color:var(--tx3);flex-shrink:0">${qty>1?'×'+qty:''}</span>
          ${p>0?`<span style="font-size:9px;color:var(--gold);flex-shrink:0">${p.toFixed(2)}€</span>`:''}
        </div>`;
      }).join('')}
      ${extra.length?`<div style="font-size:9px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:var(--tx3);margin:8px 0 4px;padding:0 4px">Extra (${extra.length})</div>
      ${[...new Map(extra.map(c=>[c.name,c])).values()].map(card=>{
        const qty=extra.filter(x=>x.name===card.name).length;
        const img=typeof imgProxy==='function'?imgProxy(card.card_images?.[0]?.image_url_small||''):(card.card_images?.[0]?.image_url_small||'');
        return `<div style="display:flex;align-items:center;gap:5px;padding:2px 4px;border-radius:4px">
          <img src="${img}" style="width:20px;height:29px;object-fit:cover;border-radius:2px;flex-shrink:0" onerror="this.style.display='none'">
          <span style="font-size:10px;color:var(--tx2);flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(card._frName||card.name)}</span>
          <span style="font-size:10px;font-weight:700;color:var(--tx3)">${qty>1?'×'+qty:''}</span>
        </div>`;
      }).join('')}`:''}
    </div>
    <!-- Graphiques à droite -->
    <div style="overflow-y:auto;padding:10px 12px;display:flex;flex-direction:column;gap:0">
      <div class="stats-summary" style="margin-bottom:12px">
        <div class="stats-pill"><div class="stats-pill-n">${main.length}</div><div class="stats-pill-l">Main</div></div>
        <div class="stats-pill"><div class="stats-pill-n">${extra.length}</div><div class="stats-pill-l">Extra</div></div>
        <div class="stats-pill"><div class="stats-pill-n">${side.length}</div><div class="stats-pill-l">Side</div></div>
        <div class="stats-pill"><div class="stats-pill-n" style="color:var(--green)">${totalPrice.toFixed(2)}€</div><div class="stats-pill-l">Valeur</div></div>
        <div class="stats-pill"><div class="stats-pill-n">${all3.length}</div><div class="stats-pill-l">Total</div></div>
      </div>
      <div class="stats-grid">
        <div class="stat-chart-box"><div class="stat-chart-title">Par type</div><div id="bars-type"></div></div>
        <div class="stat-chart-box"><div class="stat-chart-title">Par attribut</div><div id="bars-attr"></div></div>
        <div class="stat-chart-box"><div class="stat-chart-title">Par niveau / rang</div><div class="stat-chart-wrap"><canvas id="chart-level"></canvas></div></div>
        <div class="stat-chart-box" id="stat-box-expensive">
          <div style="display:flex;align-items:center;margin-bottom:14px">
            <div class="stat-chart-title" style="margin:0;flex:1">Cartes les plus chères</div>
            <div style="display:flex;gap:4px" id="exp-pages"></div>
          </div>
          <div id="exp-list"></div>
        </div>
      </div>
    </div>`;

  // Barres types
  const maxT=Math.max(...Object.values(byType));
  statsPane.querySelector('#bars-type').innerHTML=Object.entries(byType).sort((a,b)=>b[1]-a[1]).map(([t,n])=>
    `<div class="stat-bar-row"><div class="stat-bar-lbl">${t.replace(' Monster','').replace(' Card','')}</div>
    <div class="stat-bar-track"><div class="stat-bar-fill" style="width:${n/maxT*100}%;background:${typeColors(t)}"></div></div>
    <div class="stat-bar-cnt">${n}</div></div>`).join('');

  // Barres attributs
  const maxA=Math.max(...Object.values(byAttr));
  statsPane.querySelector('#bars-attr').innerHTML=Object.entries(byAttr).sort((a,b)=>b[1]-a[1]).map(([a,n])=>
    `<div class="stat-bar-row"><div class="stat-bar-lbl">${a}</div>
    <div class="stat-bar-track"><div class="stat-bar-fill" style="width:${n/maxA*100}%;background:${attrColors[a]||'#6b7280'}"></div></div>
    <div class="stat-bar-cnt">${n}</div></div>`).join('');

  // Cartes les plus chères — paginées 12 par page avec bouton Cardmarket
  function _renderExpensive(){
    const total=mostExpensive.length;
    const totalPages=Math.max(1,Math.ceil(total/_expPerPage));
    const page=mostExpensive.slice(_expPage*_expPerPage, (_expPage+1)*_expPerPage);
    const listEl=statsPane.querySelector('#exp-list');
    const pagesEl=statsPane.querySelector('#exp-pages');
    if(!listEl||!pagesEl) return;
    listEl.innerHTML=page.map(({c,qty,p})=>{
      const cmUrl='https://www.cardmarket.com/en/YuGiOh/Products/Search?searchString='+encodeURIComponent(c.name);
      return `<div class="stat-bar-row" style="min-height:28px">
        <div style="font-size:11px;font-weight:700;color:var(--tx3);flex-shrink:0;width:20px;text-align:center">${qty}×</div>
        <div class="stat-bar-lbl" style="width:auto;flex:1;font-size:12px">${esc(c._frName||c.name)}</div>
        <a href="${cmUrl}" target="_blank" onclick="event.stopPropagation()"
           style="font-size:9px;font-weight:700;padding:2px 6px;background:var(--sur3);border:1px solid var(--bor);border-radius:4px;color:var(--tx2);text-decoration:none;flex-shrink:0;margin:0 6px;white-space:nowrap">CM</a>
        <div style="font-family:var(--title);font-size:13px;color:var(--gold);flex-shrink:0;white-space:nowrap">${p.toFixed(2)} € <span style="font-size:9px;color:var(--tx3);font-family:var(--sans)">/unité</span></div>
      </div>`;
    }).join('');
    // Pagination
    if(totalPages<=1){ pagesEl.innerHTML=''; return; }
    pagesEl.innerHTML='';
    for(let i=0;i<totalPages;i++){
      const btn=document.createElement('button');
      btn.style.cssText='width:22px;height:22px;border-radius:4px;border:1px solid var(--bor);background:'+(i===_expPage?'var(--blue)':'var(--sur2)')+';color:'+(i===_expPage?'#fff':'var(--tx3)')+';font-size:10px;font-weight:700;cursor:pointer';
      btn.textContent=i+1;
      btn.onclick=()=>{ _expPage=i; _renderExpensive(); };
      pagesEl.appendChild(btn);
    }
  }
  _renderExpensive();
  if(_statsChart3){try{_statsChart3.destroy()}catch(e){}}
  const lvls=Object.entries(byLevel).sort((a,b)=>a[0]-b[0]);
  const dark=document.documentElement.dataset.theme==='dark';
  const gc=dark?'rgba(255,255,255,.05)':'rgba(0,0,0,.05)';
  const tc2=dark?'#44445a':'#8888a0';
  if(typeof Chart !== 'undefined'){
    try{
      _statsChart3=new Chart(statsPane.querySelector('#chart-level'),{
        type:'bar',
        data:{labels:lvls.map(l=>'Lv.'+l[0]),datasets:[{data:lvls.map(l=>l[1]),backgroundColor:lvls.map((_,i)=>`hsl(${200+i*15},70%,${dark?55:45}%)`),borderRadius:4}]},
        options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},
          scales:{x:{ticks:{color:tc2,font:{size:9}},grid:{display:false},border:{display:false}},
                  y:{ticks:{color:tc2,font:{size:9},stepSize:1},grid:{color:gc},border:{display:false}}}}
      });
    }catch(e){ console.error('[renderStats chart]',e); }
  }
}

/* ─── SIMULATEUR DE MAIN ─── */
let _simDeck=[], _simHand=[], _simRest=[];
let _simSelectedIdx=null;

function openSim(){
  const all=window.A?.getDeck();
  _simDeck=[...(all.main||[])];
  if(!_simDeck.length){status('Le Main Deck est vide','warn');return;}
  _simSelectedIdx=null;
  _simDragAttached=false;
  openModal('modal-sim');
  drawHand();
  // Attacher après que renderSim() ait créé sim-hand-zone et sim-rest-zone
  setTimeout(_attachSimDragDrop, 0);
}
function drawHand(){
  _simDeck=[...window.A?.getDeck().main];
  for(let i=_simDeck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[_simDeck[i],_simDeck[j]]=[_simDeck[j],_simDeck[i]];}
  _simHand=_simDeck.slice(0,5);
  _simRest=_simDeck.slice(5);
  _simSelectedIdx=null;
  renderSim();
}
// _simSelectedFrom : 'hand' ou 'rest'
let _simSelectedFrom = 'hand';
function simSelectCard(idx){
  if(_simSelectedFrom==='rest'&&_simSelectedIdx!==null){
    // Une carte du deck est déjà sélectionnée → swap avec la main
    const tmp=_simHand[idx];
    _simHand[idx]=_simRest[_simSelectedIdx];
    _simRest[_simSelectedIdx]=tmp;
    _simSelectedIdx=null; _simSelectedFrom='hand';
  } else {
    _simSelectedIdx=(_simSelectedIdx===idx&&_simSelectedFrom==='hand')?null:idx;
    _simSelectedFrom='hand';
  }
  renderSim();
}
function simSwapWithDeck(deckIdx){
  if(_simSelectedIdx===null||_simSelectedFrom==='rest'){
    // Sélectionner la carte du deck restant
    _simSelectedIdx=(_simSelectedIdx===deckIdx&&_simSelectedFrom==='rest')?null:deckIdx;
    _simSelectedFrom='rest';
    renderSim(); return;
  }
  // Une carte de la main est sélectionnée → swap
  const tmp=_simHand[_simSelectedIdx];
  _simHand[_simSelectedIdx]=_simRest[deckIdx];
  _simRest[deckIdx]=tmp;
  _simSelectedIdx=null; _simSelectedFrom='hand';
  renderSim();
}
function mulliganCard(idx){
  if(!_simRest.length)return;
  const drawn=_simRest.splice(Math.floor(Math.random()*_simRest.length),1)[0];
  _simRest.push(_simHand[idx]);
  _simHand[idx]=drawn;
  _simSelectedIdx=null;
  renderSim();
}
function mulliganRandom(deckIdx){
  const tmp=_simHand[0]; // unused, kept for compat
  // clic sur carte du deck sans sélection = ne rien faire (le swap nécessite une sélection)
  renderSim();
}
function simHandProbability(){
  const N = _simDeck.length;
  const n = _simHand.length;
  if(!N || !n) return null;

  const deckCount = {};
  _simDeck.forEach(c => { deckCount[c.id] = (deckCount[c.id] || 0) + 1; });

  const handCount = {};
  _simHand.forEach(c => { handCount[c.id] = (handCount[c.id] || 0) + 1; });

  function comb(n, k) {
    if(k < 0 || k > n) return 0;
    if(k === 0 || k === n) return 1;
    k = Math.min(k, n - k);
    let r = 1;
    for(let i = 0; i < k; i++) r = r * (n - i) / (i + 1);
    return r;
  }

  let numerator = 1;
  for(const id in handCount) {
    numerator *= comb(deckCount[id] || 0, handCount[id]);
  }
  const denominator = comb(N, n);
  if(!denominator) return null;
  return (numerator / denominator) * 100;
}
function simHyperHtml(){
  const N=_simDeck.length;
  if(!N) return '';
  const tags=['starter','handtrap','breakboard','extender','brick','staple'];
  const tagLabels=window.TAG_LABELS;
  const tagColors=window.TAG_COLORS;
  let html='<div style="margin-top:12px;padding:12px 14px;background:var(--sur2);border-radius:8px">';
  html+='<div style="font-size:12px;font-weight:700;letter-spacing:1.2px;color:var(--tx3);text-transform:uppercase;margin-bottom:10px">Probabilités globales — 5 / 6 cartes</div>';
  let hasAny=false;
  tags.forEach(tag=>{
    const count=_simDeck.filter(c=>c._tags&&c._tags.includes(tag)).length;
    if(!count) return;
    hasAny=true;
    const col=tagColors[tag];
    const p5=(ProbaEngine.HyperGeo.atLeast(N,count,5,1)*100).toFixed(0);
    const p6=(ProbaEngine.HyperGeo.atLeast(N,count,6,1)*100).toFixed(0);
    html+='<div style="display:flex;align-items:center;gap:8px;margin-bottom:7px">'
      +'<span style="font-size:13px;font-weight:700;color:'+col+';width:120px;flex-shrink:0">'+tagLabels[tag]+'</span>'
      +'<span style="font-size:12px;color:var(--tx3);width:24px;flex-shrink:0">'+count+'×</span>'
      +'<div style="flex:1;height:5px;background:var(--sur3);border-radius:3px"><div style="width:'+p5+'%;height:100%;background:'+col+';border-radius:3px"></div></div>'
      +'<span style="font-size:13px;font-weight:700;color:'+col+';width:38px;text-align:right">'+p5+'%</span>'
      +'<span style="font-size:12px;color:var(--tx3);width:34px;text-align:right">'+p6+'%</span>'
    +'</div>';
  });
  if(!hasAny) html+='<div style="font-size:13px;color:var(--tx3)">Taguez vos cartes (clic droit) pour voir les probabilités.</div>';
  html+='</div>';
  return html;
}
function renderSim(){
  const body=document.getElementById('sim-body');
  const prob=simHandProbability();

  // Statistiques rapides de la main
  const handTags={};
  _simHand.forEach(c=>(c._tags||[]).forEach(t=>{ handTags[t]=(handTags[t]||0)+1; }));
  const tagIcons=window.TAG_ICONS||{};
  const tagHexColors=window.TAG_COLORS_HEX||{};
  const handTagBadges=Object.entries(handTags).map(([t,n])=>
    `<span style="display:inline-flex;align-items:center;gap:5px;background:${tagHexColors[t]||'#444'};color:#fff;font-size:11px;font-weight:700;padding:3px 8px;border-radius:12px"><img src="/assets/img/tags/${t}.png" style="width:14px;height:14px;object-fit:contain;background:transparent" onerror="this.style.display='none'"> ×${n}</span>`
  ).join('');

  const probHtml=prob!==null
    ?`<div style="text-align:center;margin-bottom:10px;padding:10px;background:var(--sur2);border-radius:8px">
        <div style="font-size:11px;color:var(--tx3);letter-spacing:1px;text-transform:uppercase;margin-bottom:4px">Probabilité de cette combinaison</div>
        <span style="font-size:20px;font-weight:800;color:${prob>=1?'var(--green)':prob>=0.1?'var(--gold)':'var(--red)'}">${prob.toFixed(4)}%</span>
        <span style="font-size:12px;color:var(--tx3);margin-left:8px">≈ 1 main sur ${prob>0?Math.round(100/prob).toLocaleString():'∞'}</span>
      </div>`
    :'';

  const tagColors2=window.TAG_COLORS_HEX||{};
  const tagIcons2=window.TAG_ICONS||{};
  const tagLabels2=window.TAG_LABELS||{};
  const legendeHtml='<div style="display:flex;flex-wrap:wrap;gap:5px;justify-content:center;margin-bottom:10px">'
    +['starter','handtrap','extender','breakboard','brick','staple'].map(t=>
      `<span style="display:inline-flex;align-items:center;gap:3px;font-size:11px;color:var(--tx2);padding:2px 0">
        <span style="display:inline-flex;align-items:center;justify-content:center;background:${tagColors2[t]||'#444'};padding:3px 6px;border-radius:10px"><img src="/assets/img/tags/${t}.png" style="width:12px;height:12px;object-fit:contain;background:transparent" onerror="this.style.display='none'"></span>
        <span>${(tagLabels2[t]||t).replace(/^[^\s]+\s/,'')}</span>
      </span>`
    ).join('')
  +'</div>';

  const selMsg=_simSelectedIdx!==null
    ?'<div style="text-align:center;font-size:13px;color:var(--blue);margin-bottom:8px">Carte sélectionnée — clique sur une carte du deck pour l\'échanger</div>'
    :'';

  body.innerHTML=
    // Boutons principaux
    '<div class="sim-btns">'
      +'<button class="sim-btn prim" onclick="drawHand()">Nouvelle main</button>'
      +'<button class="sim-btn" onclick="drawNext()">+1 Piocher</button>'
      +'<button class="sim-btn" onclick="simSendToDeck()" title="Renvoyer la carte sélectionnée au fond du deck">-1 Renvoyer</button>'
    +'</div>'
    // Info
    +`<div class="sim-info">${_simHand.length} en main · ${_simRest.length} dans le deck · ${_simDeck.length} total</div>`
    // Badges tags de la main
    +(handTagBadges?`<div style="display:flex;flex-wrap:wrap;gap:5px;justify-content:center;margin-bottom:12px">${handTagBadges}</div>`:'')
    +probHtml
    // Section main
    +`<div style="margin:10px 0 6px;font-size:13px;font-weight:700;letter-spacing:1.5px;color:var(--tx3);text-transform:uppercase;text-align:center">Main (${_simHand.length})</div>`
    +legendeHtml
    +selMsg
    +'<div class="sim-hand" id="sim-hand-zone">'
      +_simHand.map((card,i)=>{
        const sel=(_simSelectedIdx===i);
        const cardTags=card._tags||[];
        const tagBadgesHtml=cardTags.length
          ?'<div style="position:absolute;bottom:3px;left:0;right:0;display:flex;flex-wrap:wrap;justify-content:center;gap:2px;padding:0 2px">'
            +cardTags.map(t=>`<span title="${((window.TAG_LABELS||{})[t]||'').replace(/^[^\s]+\s/,'')}" style="background:transparent;display:inline-flex;align-items:center;padding:1px 2px;border-radius:2px;border-left:2px solid ${(window.TAG_COLORS_HEX||{})[t]||'#666'}"><img src="/assets/img/tags/${t}.png" style="width:10px;height:10px;object-fit:contain;display:block;background:transparent" onerror="this.style.display='none'"></span>`).join('')
          +'</div>'
          :'';
        return '<div class="sim-card'+(sel?' sim-card-sel':'')+'" draggable="true" data-sim-from="hand" data-sim-idx="'+i+'" ondblclick="simSendToDeck('+i+')" onclick="simSelectCard('+i+')" oncontextmenu="event.preventDefault();window._simOpenTagMenu(event,'+i+')" title="'+(card._frName||card.name)+'">'
          +'<img src="'+imgProxy(card.card_images?.[0]?.image_url||'')+'" loading="lazy" onerror="this.style.opacity=.2">'
          +(sel?'<div style="position:absolute;inset:0;border:2px solid var(--blue);border-radius:5px;pointer-events:none"></div>':'')
          +tagBadgesHtml
        +'</div>';
      }).join('')
    +'</div>'
    +simHyperHtml()
    +`<div style="margin:14px 0 6px;font-size:13px;font-weight:700;letter-spacing:1.5px;color:var(--tx3);text-transform:uppercase;text-align:center">Deck restant (${_simRest.length})</div>`
    +'<div class="sim-rest" id="sim-rest-zone">'
      +_simRest.map((card,i)=>'<div class="sim-mini'+((_simSelectedIdx!==null)?' sim-mini-swap':'')+(_simSelectedFrom==='rest'&&_simSelectedIdx===i?' sim-card-sel':'')+'" draggable="true" data-sim-from="rest" data-sim-idx="'+i+'" onclick="simSwapWithDeck('+i+')" title="'+(card._frName||card.name)+'">'
        +'<img src="'+imgProxy(card.card_images?.[0]?.image_url_small||'')+'" loading="lazy" onerror="this.style.opacity=.2">'
      +'</div>').join('')
    +'</div>';
}

let _simDragAttached = false;
function _attachSimDragDrop(){
  if (_simDragAttached) return;
  _simDragAttached = true;
  let _dragFrom = null, _dragIdx = null;
  const body = document.getElementById('sim-body');
  if(!body) return;
  body.addEventListener('dragstart', e => {
    const el = e.target.closest('[data-sim-from]');
    if(!el) return;
    _dragFrom = el.dataset.simFrom;
    _dragIdx  = parseInt(el.dataset.simIdx);
    el.style.opacity = '0.4';
  });
  body.addEventListener('dragend', e => {
    const el = e.target.closest('[data-sim-from]');
    if(el) el.style.opacity = '';
    _dragFrom = null; _dragIdx = null;
  });
  body.addEventListener('dragover', e => {
    const el = e.target.closest('[data-sim-from]');
    if(!el) return;
    e.preventDefault();
    el.style.outline = '2px solid var(--blue)';
  });
  body.addEventListener('dragleave', e => {
    const el = e.target.closest('[data-sim-from]');
    if(el) el.style.outline = '';
  });
  body.addEventListener('drop', e => {
    e.preventDefault();
    const el = e.target.closest('[data-sim-from]');
    if(el) el.style.outline = '';
    if(_dragFrom === null || _dragIdx === null) return;
    const toFrom = el?.dataset?.simFrom;
    const toIdx  = el ? parseInt(el.dataset.simIdx) : null;
    if(!toFrom || toFrom === _dragFrom) return; // même zone → rien
    if(_dragFrom === 'hand' && toFrom === 'rest') {
      // Échanger main[_dragIdx] ↔ rest[toIdx]
      const tmp = _simHand[_dragIdx];
      _simHand[_dragIdx] = _simRest[toIdx];
      _simRest[toIdx] = tmp;
    } else if(_dragFrom === 'rest' && toFrom === 'hand') {
      const tmp = _simRest[_dragIdx];
      _simRest[_dragIdx] = _simHand[toIdx];
      _simHand[toIdx] = tmp;
    }
    _simSelectedIdx = null;
    renderSim();
  });
  // Drop sur la zone main (pas sur une carte spécifique) → envoyer dans la main
  const handZone = document.getElementById('sim-hand-zone');
  const restZone = document.getElementById('sim-rest-zone');
  if(handZone) {
    handZone.addEventListener('dragover', e => { e.preventDefault(); handZone.style.background = 'color-mix(in srgb,var(--blue) 8%,transparent)'; });
    handZone.addEventListener('dragleave', () => { handZone.style.background = ''; });
    // Drop sur zone main vide → swap avec première carte du rest si possible
    handZone.addEventListener('drop', e => {
      e.preventDefault(); handZone.style.background = '';
    });
  }
  if(restZone) {
    restZone.addEventListener('dragover', e => { e.preventDefault(); restZone.style.background = 'color-mix(in srgb,var(--blue) 8%,transparent)'; });
    restZone.addEventListener('dragleave', () => { restZone.style.background = ''; });
    restZone.addEventListener('drop', e => {
      e.preventDefault(); restZone.style.background = '';
    });
  }
}

function drawNext(){
  if(!_simRest.length)return;
  const drawn=_simRest.splice(0,1)[0];
  _simHand.push(drawn);
  renderSim();
}

function simSendToDeck(idx){
  // Si idx fourni (double-clic direct), on l'utilise ; sinon carte sélectionnée
  const i = (idx !== undefined) ? idx : _simSelectedIdx;
  if(i === null || i === undefined || i >= _simHand.length) return;
  const card = _simHand.splice(i, 1)[0];
  _simRest.push(card);
  _simSelectedIdx = null;
  _simSelectedFrom = 'hand';
  renderSim();
}

/* ─── THEME ─── */
function toggleTheme(){
  const d=document.documentElement,dk=d.dataset.theme==='dark';
  d.dataset.theme=dk?'light':'dark';
  document.getElementById('thm').textContent=dk?'Clair':'Sombre';
  if(window.A&&window.A?._chart)try{window.A?._chart.update()}catch(e){}
}

/* ─── STORE ─── */
const S={
  px(id){try{return JSON.parse(localStorage.getItem('yp_'+id)||'[]')}catch{return[]}},
  spx(id,v){const h=this.px(id);h.push({v,d:Date.now()});localStorage.setItem('yp_'+id,JSON.stringify(h.slice(-60)))},
  sdeck(n,d){localStorage.setItem('yd_'+n,JSON.stringify(d))},
  ldeck(n){try{return JSON.parse(localStorage.getItem('yd_'+n))}catch{return null}},
};

/* ─── FILTRES ─── */

/* ─── UI FILTRES (chips + visibilité) ─── */
function clearFilters(){
  document.querySelectorAll('.fchip.on').forEach(b=>b.classList.remove('on'));
  const sinEl=document.getElementById('sin');if(sinEl)sinEl.value='';
  const ffmt=document.getElementById('f-format');if(ffmt)ffmt.value='';
  // Conserver le format actif — ne jamais le réinitialiser via clearFilters
  const savedFmt = window._activeFmt || 'tcg';
  document.querySelectorAll('.fmt-pill').forEach(b=>b.classList.remove('on'));
  const activeFmtPill = document.querySelector(`.fmt-pill[data-fmt="${savedFmt}"]`);
  if(activeFmtPill) activeFmtPill.classList.add('on');
  ['f-atk-min','f-atk-max','f-def-min','f-def-max','f-price-min','f-price-max'].forEach(id=>{
    const el=document.getElementById(id);if(el)el.value='';
  });
  const fset=document.getElementById('f-set');if(fset)fset.value='';
  const fsort=document.getElementById('f-sort');if(fsort)fsort.value='name-asc';
  ['f-ban-tcg','f-ban-ocg','f-ban-goat'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
  updateFilterVisibility();
  const tab=document.getElementById('tab-filters');
  if(tab)tab.textContent='Filtres';
  if(window._refilter) window._refilter();
  renderActivePills();
}
async function newDeck(){
  // Réinitialiser le deck
  if(typeof A !== 'undefined') {
    if(typeof window.A?._setDeck === 'function') window.A?._setDeck({ main:[], extra:[], side:[] });
    if(typeof window.A?.render === 'function') window.A?.render();
  }
  // Remettre le nom par défaut
  const dname = document.getElementById('dname');
  if(dname) dname.value = 'Nouveau Deck';
  // Reset le format
  window._activeFmt = '';
  localStorage.removeItem('ygo_active_fmt');
  document.querySelectorAll('.fmt-pill').forEach(b => b.classList.remove('on'));
  if(typeof _updateBanlistVisibility === 'function') _updateBanlistVisibility('');
  clearFilters();
  // Fermer le modal
  if(typeof closeModal === 'function') closeModal('modal-decks');
  // Demander le format
  if(typeof showFormatChoiceModal === 'function') {
    const fmt = await showFormatChoiceModal();
    if(fmt) {
      window._activeFmt = fmt;
      localStorage.setItem('ygo_active_fmt', fmt);
      const pillBtn = document.querySelector(`.fmt-pill[data-fmt="${fmt}"]`);
      if(pillBtn) {
        document.querySelectorAll('.fmt-pill').forEach(b=>b.classList.remove('on'));
        pillBtn.classList.add('on');
      }
      if(typeof _updateBanlistVisibility === 'function') _updateBanlistVisibility(fmt);
      if(typeof renderActivePills === 'function') renderActivePills();
    }
  }
  if(typeof status === 'function') status('✓ Nouveau deck prêt', 'ok');
}

function chipVal(id){
  const el=document.querySelector('#'+id+' .fchip.on');
  return el?el.dataset.v:'';
}
function updateFilterBadge(){
  const chips=document.querySelectorAll('#filter-drawer .fchip.on').length;
  const inputs=['f-atk-min','f-atk-max','f-def-min','f-def-max','f-price-min','f-price-max','f-ban-tcg','f-ban-ocg','f-ban-goat','f-set']
    .filter(id=>{const el=document.getElementById(id);return el&&el.value!=='';}).length;
  const active=chips+inputs;
  const badge=document.getElementById('fd-badge');
  if(badge){badge.style.display=active>0?'inline':'none';badge.textContent=active;}
  const tab=document.getElementById('tab-filters');
  if(tab){tab.textContent=active>0?'Filtres ('+active+')':'Filtres';}
}
function renderActivePills(){
  const bar = document.getElementById('active-pills-bar');
  if(!bar) return;
  const pills = [];
  // Le format n'est pas affiché dans les pills — ne peut pas être retiré depuis ici
  document.querySelectorAll('#filter-drawer .fchip.on').forEach(chip=>{
    const group = chip.closest('.sf-group');
    const lbl = group?.querySelector('.sf-lbl')?.textContent?.trim()||'';
    const display = chip.textContent.trim();
    pills.push({label: lbl ? lbl+': '+display : display, clear:()=>{
      chip.classList.remove('on');
      updateFilterVisibility();
      if(window._refilter) window._refilter();
    }});
  });
  const selectFilters = [
    {id:'f-set',lbl:'Set'},{id:'f-ban-tcg',lbl:'Ban TCG'},{id:'f-ban-ocg',lbl:'Ban OCG'},
    {id:'f-ban-goat',lbl:'Ban Goat'},{id:'f-ban-edison',lbl:'Ban Edison'},
    {id:'f-sort',lbl:'Tri',skip:'name-asc'},
  ];
  selectFilters.forEach(({id,lbl,skip})=>{
    const el=document.getElementById(id);
    if(!el||!el.value||el.value===''||(skip&&el.value===skip)) return;
    const txt=el.options?el.options[el.selectedIndex]?.text:el.value;
    pills.push({label:lbl+': '+txt, clear:()=>{el.value=skip||'';if(window._refilter)window._refilter();}});
  });
  [{min:'f-atk-min',max:'f-atk-max',lbl:'ATK'},{min:'f-def-min',max:'f-def-max',lbl:'DEF'},{min:'f-price-min',max:'f-price-max',lbl:'Prix'}]
  .forEach(({min,max,lbl})=>{
    const eMin=document.getElementById(min),eMax=document.getElementById(max);
    const vMin=eMin?.value,vMax=eMax?.value;
    if(!vMin&&!vMax) return;
    pills.push({label:lbl+': '+(vMin||'')+' – '+(vMax||''), clear:()=>{
      if(eMin)eMin.value='';if(eMax)eMax.value='';
      if(window._refilter)window._refilter();
    }});
  });
  if(!pills.length){bar.style.display='none';return;}
  bar.style.display='flex';
  const clearAllBtn='<button class="active-pill active-pill-clear-all" onclick="clearFilters()" style="background:var(--orange)">✕ Tout effacer</button>';
  bar.innerHTML=clearAllBtn+pills.map((p,i)=>
    '<button class="active-pill" data-i="'+i+'"><span>'+p.label+'</span><span class="active-pill-x">✕</span></button>'
  ).join('');
  bar.querySelectorAll('.active-pill[data-i]').forEach((btn,i)=>{
    btn.addEventListener('click',()=>{pills[i].clear();renderActivePills();});
  });
}


function chipsVals(id){
  return [...document.querySelectorAll('#'+id+' .fchip.on')].map(b=>b.dataset.v);
}
function getFilters(){
  const n=id=>{ const v=document.getElementById(id)?.value; return v?parseInt(v):null; };
  const pf=id=>{ const v=document.getElementById(id)?.value; return v!==''&&v!==undefined?parseFloat(v):null; };
  return{
    cat:   chipsVals('f-cat'),
    mtype: chipsVals('f-mtype'),
    stype: chipsVals('f-stype'),
    ttype: chipsVals('f-ttype'),
    attr:  chipsVals('f-attr'),
    race:  chipsVals('f-race'),
    level: chipsVals('f-level-chips'),
    linkVal: chipsVals('f-link-val'),
    scale:   chipsVals('f-scale'),
    set:   (document.getElementById('f-set')?.value||'').toLowerCase().trim(),
    atkMin:n('f-atk-min'), atkMax:n('f-atk-max'),
    defMin:n('f-def-min'), defMax:n('f-def-max'),
    priceMin:pf('f-price-min'), priceMax:pf('f-price-max'),
    banTcg: (document.getElementById('f-ban-tcg')?.value||''),
    banOcg: (document.getElementById('f-ban-ocg')?.value||''),
    banGoat: (document.getElementById('f-ban-goat')?.value||''),
    banEdison: (document.getElementById('f-ban-edison')?.value||''),
    banMd: (document.getElementById('f-ban-md')?.value||''),
    mdRarity: [...document.querySelectorAll('#f-md-rarity .fchip.on')].map(b=>b.dataset.v),
    sortBy:  (document.getElementById('f-sort')?.value||'name'),
    format:  (window._activeFmt||''),
    tags: chipsVals('f-tags'),
    dpMin: (()=>{ const v=document.getElementById('f-dp-min')?.value; return v!==''&&v!==undefined?parseInt(v):null; })(),
    dpMax: (()=>{ const v=document.getElementById('f-dp-max')?.value; return v!==''&&v!==undefined?parseInt(v):null; })(),
  };
}
function updateFilterVisibility(){
  const cats=chipsVals('f-cat');
  const onlyNonMonster = cats.length>0 && !cats.includes('monster');
  const hasMonster = !onlyNonMonster;
  const hasSpell = cats.includes('spell');
  const hasTrap  = cats.includes('trap');
  const show = v => v ? '' : 'none';
  document.getElementById('fg-mtype').style.display = show(hasMonster);
  document.getElementById('fg-stype').style.display = show(hasSpell);
  document.getElementById('fg-ttype').style.display = show(hasTrap);
  ['fg-attr','fg-race','fg-level','fg-atk','fg-def'].forEach(id=>{
    const el=document.getElementById(id);
    if(el) el.style.display=show(hasMonster);
  });
  const mtypes=chipsVals('f-mtype');
  const hasLink=mtypes.some(v=>v.toLowerCase().includes('link'));
  const hasPend=mtypes.some(v=>v.toLowerCase().includes('pendulum'));
  const fgl=document.getElementById('fg-link');
  const fgs=document.getElementById('fg-scale');
  if(fgl)fgl.style.display=hasLink&&hasMonster?'':'none';
  if(fgs)fgs.style.display=hasPend&&hasMonster?'':'none';
}
function initChips(){
  document.querySelectorAll('.fchip').forEach(btn=>{
    btn.addEventListener('click',()=>{
      const wasOn = btn.classList.contains('on');
      btn.classList.toggle('on');
      if(wasOn && btn.closest('#f-cat')){
        const v = btn.dataset.v;
        if(v==='spell')  document.querySelectorAll('#f-stype .fchip.on').forEach(b=>b.classList.remove('on'));
        if(v==='trap')   document.querySelectorAll('#f-ttype .fchip.on').forEach(b=>b.classList.remove('on'));
        if(v==='monster'){
          document.querySelectorAll('#f-mtype .fchip.on, #f-attr .fchip.on, #f-race .fchip.on, #f-level-chips .fchip.on, #f-link-val .fchip.on, #f-scale .fchip.on').forEach(b=>b.classList.remove('on'));
          ['f-atk-min','f-atk-max','f-def-min','f-def-max'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
        }
      }
      updateFilterVisibility();
      const active=document.querySelectorAll('#panel-filters .fchip.on').length;
      const tab=document.getElementById('tab-filters');
      if(tab)tab.textContent=active>0?'Filtres ('+active+')':'Filtres';
      if(window._refilter) window._refilter();
    });
  });
  ['f-atk-min','f-atk-max','f-def-min','f-def-max','f-price-min','f-price-max'].forEach(id=>{
    const el=document.getElementById(id);
    if(el) el.addEventListener('input',()=>{if(window._refilter)window._refilter();});
  });
}

/* ─── STATUS ─── */
let _st;
/* ─── BAN / FORMAT TOAST ─── */
function showBanToast(html, color) {
  let el = document.getElementById('ban-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'ban-toast';
    document.body.appendChild(el);
  }
  el.innerHTML = html;
  el.style.borderColor = color || 'var(--red)';
  el.classList.remove('ban-toast-out');
  el.classList.add('ban-toast-in');
  clearTimeout(el._t);
  el._t = setTimeout(() => {
    el.classList.remove('ban-toast-in');
    el.classList.add('ban-toast-out');
  }, 3200);
}

function status(m,t=''){
  const e=document.getElementById('sb');
  const wrap=document.getElementById('sbar-wrap');
  const col={ok:'var(--green)',warn:'var(--orange)',err:'var(--red)','':'var(--tx3)'};
  const bor={ok:'#16a34a',warn:'var(--orange)',err:'var(--red)','':'var(--bor)'};
  e.textContent=m;
  e.style.color=col[t]||col[''];
  if(wrap) wrap.style.borderTopColor=bor[t]||bor[''];
  clearTimeout(_st);
  if(t) _st=setTimeout(()=>{ e.style.color=col['']; if(wrap) wrap.style.borderTopColor=bor['']; },3500);
}

/* ─── DESCRIPTION FONT SIZE ─── */
let _descFontSizePx = parseFloat(localStorage.getItem('ygo_desc_fontsize') || '11.5');
function _descFontSize(delta){
  _descFontSizePx = Math.max(8, Math.min(18, _descFontSizePx + delta));
  localStorage.setItem('ygo_desc_fontsize', _descFontSizePx);
  const el = document.getElementById('d-desc-text');
  if(el) el.style.fontSize = _descFontSizePx + 'px';
}
/* ─── Simulateur : clic droit pour tagger une carte ─── */
window._simOpenTagMenu = function(e, idx) {
  e.preventDefault();
  if (!window.openTagMenu) return;
  const card = _simHand[idx];
  if (!card) return;
  window.openTagMenu(card, e);
  // Observer la fermeture du menu pour rafraîchir le sim
  const menu = document.getElementById('tag-menu');
  if (!menu) return;
  const obs = new MutationObserver(() => {
    if (!menu.classList.contains('open')) {
      obs.disconnect();
      if (typeof renderSim === 'function') renderSim();
    }
  });
  obs.observe(menu, { attributes: true, attributeFilter: ['class'] });
};

/* ═══════════════════════════════════════════════════════════════════════════
   EXPOSITION GLOBALE — Rend toutes les fonctions accessibles depuis window
   Nécessaire en contexte Next.js / webpack (scope module isolé)
   ═══════════════════════════════════════════════════════════════════════════ */
if (typeof window !== 'undefined') {
  // Utilitaires modaux
  window.openModal            = openModal;
  window.closeModal           = closeModal;
  window.openCombosModal      = openCombosModal;

  // Deck management
  window.newDeck              = newDeck;
  window.renderSavedDecks     = renderSavedDecks;
  window.setDeckFilter        = setDeckFilter;
  window.deleteDeck           = deleteDeck;
  window.toggleDeckFavorite   = toggleDeckFavorite;

  // Stats / Probas

// ── Listener changement de langue — re-render les éléments statiques du DOM ──
document.addEventListener('ygo:langchange', function() {
  // Re-render proba si ouverte
  const modalStats = document.getElementById('modal-stats');
  if (modalStats?.classList.contains('open')) {
    if (typeof _reRenderProba === 'function') _reRenderProba();
  }
  // Re-render la modal combos si ouverte
  const modalCombos = document.getElementById('modal-combos');
  if (modalCombos?.classList.contains('open')) {
    const deck = window.A?.getDeck();
    if (typeof _renderCombosModal === 'function') _renderCombosModal(deck?.main || []);
  }
  // Re-render le deck (toolbar, sections, vide state)
  if (window.A?.render) window.A.render();
  // Mettre à jour le select Go First/Go Second si présent
  const sel = document.getElementById('proba-handsize-select');
  if (sel) {
    const hs = window._probaHandSize || 5;
    sel.innerHTML = `<option value="5">${t('stats.goFirst')}</option><option value="6">${t('stats.goSecond')}</option>`;
    sel.value = hs;
  }
});
  window.renderStats          = renderStats;
  window.switchStatsTab       = switchStatsTab;

  // Combo lines
  window._statsCombosNew      = _statsCombosNew;
  window._statsCombosAddCard  = _statsCombosAddCard;
  window._statsRemoveCombo    = _statsRemoveCombo;
  window._statsRemoveCardFromCombo = _statsRemoveCardFromCombo;

  // Simulateur
  window.openSim              = openSim;
  window.drawHand             = drawHand;
  window.drawNext             = drawNext;
  window.simSendToDeck        = simSendToDeck;
  window.simSelectCard        = simSelectCard;
  window.simSwapWithDeck      = simSwapWithDeck;
  window.mulliganCard         = mulliganCard;
  window.mulliganRandom       = mulliganRandom;
  window.renderSim            = renderSim;

  // Filtres
  window.clearFilters         = clearFilters;
  window.updateFilterBadge    = updateFilterBadge;
  window.renderActivePills    = renderActivePills;
  window.getFilters           = getFilters;
  window.updateFilterVisibility = updateFilterVisibility;
  window.initChips            = initChips;

  // Tooltip / UI
  window.showTooltip          = showTooltip;
  window.hideTooltip          = hideTooltip;
  window.posTooltip           = posTooltip;
  window.showBanToast         = showBanToast;
  window.status               = status;
  window.toggleTheme          = toggleTheme;

  // Tabs
  window.showTab              = (tab) => {
    document.querySelectorAll('.sh-tab').forEach(t => t.classList.remove('on'));
    document.querySelectorAll('.sh-panel').forEach(p => { p.style.display = 'none'; });
    const tabBtn = document.getElementById('tab-' + tab);
    const panel  = document.getElementById('panel-' + tab);
    if (tabBtn) tabBtn.classList.add('on');
    if (panel)  panel.style.display = 'flex';
  };
  window.toggleFilterDrawer   = () => {
    const drawer = document.getElementById('filter-drawer');
    if (drawer) drawer.classList.toggle('open');
  };
  window.closeFilterDrawer    = () => {
    const drawer = document.getElementById('filter-drawer');
    if (drawer) drawer.classList.remove('open');
  };

  // Probas custom
  window._probaAddCondition   = (typeof _probaAddCondition   !== 'undefined') ? _probaAddCondition   : undefined;
  window._probaCalculate      = (typeof _probaCalculate      !== 'undefined') ? _probaCalculate      : undefined;
  window._probaSaveCustom     = (typeof _probaSaveCustom     !== 'undefined') ? _probaSaveCustom     : undefined;
}
