/**
 * deck.js — Moteur principal du Deck Builder
 * App A{}, render(), drag&drop, resize colonnes
 */
/* ─── MAIN APP ─── */
const A=(()=>{
  const MAX=3,LIM={main:[40,60],extra:[0,15],side:[0,15]};

  /* ─── UNDO / REDO ─── */
  const _UR=(()=>{
    const MAX_S=100; let stack=[],cur=-1;
    const _snap=()=>({main:deck.main.slice(),extra:deck.extra.slice(),side:deck.side.slice()});
    const _upd=()=>{
      const u=document.getElementById('undo-btn'),r=document.getElementById('redo-btn');
      if(u){const ok=cur>0;u.disabled=!ok;u.style.opacity=ok?'1':'.3';u.style.pointerEvents=ok?'':'none';}
      if(r){const ok=cur<stack.length-1;r.disabled=!ok;r.style.opacity=ok?'1':'.3';r.style.pointerEvents=ok?'':'none';}
    };
    const _apply=s=>{deck.main=(s.main||[]).filter(Boolean).slice();deck.extra=(s.extra||[]).filter(Boolean).slice();deck.side=(s.side||[]).filter(Boolean).slice();render();refreshProba();_upd();};
    function record(){stack=stack.slice(0,cur+1);stack.push(_snap());if(stack.length>MAX_S)stack.shift();cur=stack.length-1;_upd();}
    function undo(){if(cur<=0)return;cur--;_apply(stack[cur]);status(t('status.undone'),'ok');}
    function redo(){if(cur>=stack.length-1)return;cur++;_apply(stack[cur]);status(t('status.redone'),'ok');}
    function reset(){stack=[];cur=-1;stack.push(_snap());cur=0;_upd();}
    document.addEventListener('keydown',e=>{
      const t=document.activeElement?.tagName;
      if(t==='INPUT'||t==='TEXTAREA')return;
      if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==='z'){e.preventDefault();undo();}
      if((e.ctrlKey||e.metaKey)&&(e.key.toLowerCase()==='y'||(e.shiftKey&&e.key.toLowerCase()==='z'))){e.preventDefault();redo();}
    });
    return {record,undo,redo,reset};
  })();
  let sel=null,deck={main:[],extra:[],side:[]},ctab='main',smode='auto',vmode='grid';
  _UR.reset(); // capture état initial vide
  // Drag depuis la recherche — helpers basés uniquement sur dataTransfer
  const _isFromSearch = ev =>
    !!(ev.dataTransfer && ev.dataTransfer.types.includes('text/plain'));

  function _cardFromTransfer(ev) {
    try {
      const id = parseInt(ev.dataTransfer.getData('text/plain'));
      if (!id) return null;
      return (window._allCardsRef||[]).find(c=>c.id===id) || null;
    } catch(e) { return null; }
  }
  let _dragDeckCard={sec:null,idx:null};
  let dragI=null,dragS=null,_chart=null;



  /* MODE */
  function setMode(btn){
    smode=btn.dataset.m;
    document.querySelectorAll('.mbtn').forEach(b=>b.classList.remove('on'));
    btn.classList.add('on');
    const h={auto:t('search.modeAuto'),archetype:t('search.modeArchetype'),en:t('search.modeEn'),fr:t('search.modeFr')};
    status(h[smode]);
  }

  /* VIEW */

  /* ─── ZOOM PANNEAU RECHERCHE (indépendant par vue) ─── */
  const _zoomState = {
    grid:    { idx: 3, steps: [45, 55, 65, 78, 95, 115, 145] }, // MIN_W en px (petit=petites cartes)
    list:    { idx: 3, steps: [22, 28, 32, 36, 42, 50, 60] },
    minimal: { idx: 3, steps: [18, 22, 25, 28, 33, 40, 48] },
  };
  window._zoomState = _zoomState; // exposer pour search.js
  const _zoomLabels = ['60%','75%','87%','100%','115%','135%','160%'];

  function zoomSearch(dir) {
    const mode  = vmode || 'grid';
    const state = _zoomState[mode];
    if (!state) return;
    const next = state.idx + dir;
    if (next < 0 || next >= state.steps.length) return;
    state.idx = next;
    _applyZoom(mode);
  }

  function _applyZoom(mode) {
    const state  = _zoomState[mode];
    const val    = state.steps[state.idx];
    const lbl    = document.getElementById('zoom-val');
    if (lbl) lbl.textContent = _zoomLabels[state.idx];

    const panel = document.getElementById('pnl-search');

    if (mode === 'grid') {
      // Grille : imposer une largeur minimale de carte
      window._zoomGridMinW = val;
      if (typeof Search !== 'undefined') {
        setTimeout(() => Search.updateGridLayout(), 0);
      }
    } else if (mode === 'list') {
      // Liste : changer la taille de l'image via CSS variable
      const res = document.getElementById('res');
      if (res) res.style.setProperty('--zoom-li-img', val + 'px');
      if (panel) panel.style.setProperty('--zoom-li-img', val + 'px');
      // Recalc page size car items plus grands/petits
      if (typeof Search !== 'undefined') setTimeout(() => Search.applyAndRender(false), 50);
    } else if (mode === 'minimal') {
      const res = document.getElementById('res-m');
      if (res) res.style.setProperty('--zoom-mi-img', val + 'px');
      if (panel) panel.style.setProperty('--zoom-mi-img', val + 'px');
      if (typeof Search !== 'undefined') setTimeout(() => Search.applyAndRender(false), 50);
    }
  }

  // Mettre à jour le label zoom quand on change de vue
  const _origSetView = null;

  function setView(v){
    vmode=v; window._vmode=v;
    const resList   =document.getElementById('res');
    const resGrid   =document.getElementById('res-g');
    const resMinimal=document.getElementById('res-m');
    ['grid','list','minimal'].forEach(m=>{
      const btn=document.getElementById('vb-'+m);
      if(btn)btn.classList.toggle('on',m===v);
    });
    if(resGrid)   resGrid.style.display    = v==='grid'    ? 'grid'  : 'none';
    if(resList){
      resList.style.display = v==='list' ? 'flex' : 'none';
      resList.style.flexDirection = 'column';
    }
    if(resMinimal){
      resMinimal.style.display       = v==='minimal' ? 'flex' : 'none';
      resMinimal.style.flexDirection = 'column';
    }
    window._listItemHCache = {};
    const _zs = _zoomState[v];
    const _lbl = document.getElementById('zoom-val');
    if (_lbl && _zs) _lbl.textContent = _zoomLabels[_zs.idx];
    clearTimeout(window._setViewTimer);
    window._setViewTimer = setTimeout(() => {
      if (typeof Search !== 'undefined') Search.applyAndRender(false);
    }, 30);
  }


  /* PREVIEW (hover) vs PIN (click) */
  let pinned=null; // pinned card stays even when hovering elsewhere

  async function preview(c){
    if(pinned) return; // détail verrouillé sur la carte cliquée
    await showDetail(c,false);
  }
  window.preview = preview;

  async function pick(c,elL,elG){
    pinned=c;
    document.querySelectorAll('.ri,.rg,.rm-card').forEach(x=>x.classList.remove('on'));
    if(elL)elL.classList.add('on');
    if(elG)elG.classList.add('on');
    sel=c;

    await showDetail(c,true);
  }
  window.pick = pick;

  function unpin(){
    pinned=null;
    document.querySelectorAll('.ri,.rg,.rm-card').forEach(x=>x.classList.remove('on'));

    // Réafficher l'état vide
    document.getElementById('emp').style.display='';
    const wrap=document.getElementById('det');
    if(wrap)wrap.style.display='none';
    const ph=document.getElementById('det-ph-t');
    if(ph)ph.textContent=t('detail.label');
  }

  function _setsHtml(card){
    if(!card.card_sets||!card.card_sets.length) return '';
    const rows=card.card_sets.map(s=>{
      const _setP = parseFloat(s.set_price) || 0;
      const _globalP = parseFloat(card.card_prices?.[0]?.cardmarket_price) || 0;
      const _p = _setP > 0 ? _setP : _globalP;
      const price=_p>0?'<span class=\"d-set-price\">'+_p.toFixed(2)+'€</span>':'';
      const slug=s.set_name
        .replace(/\bVolume\s+(\d)/g,'$1')
        .replace(/[^a-zA-Z0-9 ]/g,'').trim()
        .replace(/\s+/g,'-');
      const url='https://www.cardmarket.com/en/YuGiOh/Expansions/'+slug;
      return '<div class="d-set-row"><a class="d-set-name" href="'+url+'" target="_blank" rel="noopener" title="Voir sur Cardmarket">'+s.set_name+'</a><span class="d-set-meta">'+(s.set_rarity_code||'')+'</span>'+price+'</div>';
    }).join('');
    const collapsed = localStorage.getItem('ygo_sets_collapsed') === '1';
    const toggleFn = "var s=this.nextElementSibling,c=s.classList.contains('d-sets--hidden'),btn=this.querySelector('.d-toggle-btn');s.classList.toggle('d-sets--hidden');if(btn)btn.textContent=c?'-':'+';localStorage.setItem('ygo_sets_collapsed',c?'0':'1')";
    return '<div class="d-lbl d-lbl-toggle" onclick="'+toggleFn+'">' 
      + 'Extensions ('+card.card_sets.length+')'
      + '<span class="d-toggle-btn">'+(collapsed?'+':'-')+'</span>'
      + '</div>'
      + '<div class="d-sets'+(collapsed?' d-sets--hidden':'')+'">'+rows+'</div>';
  }
  function _banHtml(banlists){
    if(!banlists.length) return '<div class="d-ban" style="background:rgba(22,163,74,.08);border-color:#16a34a;color:#16a34a">✅ Autorisée</div>';
    return banlists.map(b=>'<div class="d-ban" style="background:'+b.bg+';border-color:'+b.bc+';color:'+b.tc+'">'+b.t+'</div>').join('');
  }

  /* DETAIL */
  async function showDetail(c,isPinned=false){
    document.getElementById('emp').style.display='none';document.getElementById('det-scroll').style.overflow='hidden';
    const wrap=document.getElementById('det');wrap.style.display='flex';
    // Stocker la référence pour la lightbox (accès aux cartes liées)
    window._lightboxCard = c;


    const px=getPrice(c);
    const id=String(c.id);
    const hist=S.px(id);
    let trend='→',tcol='var(--blue)';
    if(hist.length>=2){const pv=hist[hist.length-2].v;
      if(px>pv*1.02){trend='↑';tcol='var(--red)'}
      else if(px<pv*0.98){trend='↓';tcol='var(--green)'}}
    if(px>0){
      const hist=S.px(id);
      const today=new Date().toDateString();
      const lastEntry=hist[hist.length-1];
      if(!lastEntry||new Date(lastEntry.d).toDateString()!==today) S.spx(id,px);
    }

    // Banlist
    const bi=c.banlist_info||{};
    const banStatus=(v,fmt)=>{
      if(v==='Forbidden'||v==='Banned') return {t:'🚫 '+fmt,      bg:'rgba(220,38,38,.1)',  bc:'#dc2626',tc:'#dc2626'};
      if(v==='Limited')      return {t:'⚠ '+fmt+' ×1', bg:'rgba(234,88,12,.08)', bc:'#ea580c',tc:'#ea580c'};
      if(v==='Semi-Limited') return {t:'⚡ '+fmt+' ×2', bg:'rgba(202,138,4,.08)', bc:'#ca8a04',tc:'#ca8a04'};
      return null;
    };
    const banlists=[
      banStatus(bi.ban_tcg,'TCG'),banStatus(bi.ban_ocg,'OCG'),
      _goatBanStatus(c)
    ].filter(Boolean);
    const ban=banlists[0]||{t:'✅ Autorisée',bg:'rgba(22,163,74,.08)',bc:'#16a34a',tc:'#16a34a'};

    // Badges
    const col=tc(c.type),bgs=[];
    bgs.push(`<span class="bdg" style="background:${col}18;border-color:${col};color:${col}">${c.type||'?'}</span>`);
    if(c.attribute)bgs.push(`<span class="bdg" style="background:var(--sur3);border-color:var(--bor2);color:var(--tx2)">${c.attribute}</span>`);
    if(c.level)bgs.push(`<span class="bdg" style="background:rgba(184,134,11,.1);border-color:var(--gold);color:var(--gold)">⭐ Lv.${c.level}</span>`);
    if(c.rank)bgs.push(`<span class="bdg" style="background:rgba(184,134,11,.1);border-color:var(--gold);color:var(--gold)">✦ Rg.${c.rank}</span>`);
    if(c.linkval)bgs.push(`<span class="bdg" style="background:rgba(14,165,233,.1);border-color:#0ea5e9;color:#0ea5e9">🔗 Lk.${c.linkval}</span>`);

    const stats=(c.atk!==undefined)
      ?`<div class="d-stat"><div class="d-stat-l">ATK</div><div class="d-stat-v">${c.atk??'?'}</div></div>
        <div class="d-stat"><div class="d-stat-l">DEF</div><div class="d-stat-v">${c.def??'—'}</div></div>`
      :'';

    const ext=c.card_sets?.[0]?.set_name||'';

    wrap.innerHTML=`<div style="display:flex;flex-direction:column;height:100%;min-height:0">
      <div class="d-top">
        <div class="d-img-col">
          <img class="d-img" id="himg" src="${imgProxy(c.card_images?.[0]?.image_url||'')}" alt="${esc(c._frName||c.name)}" onerror="this.style.opacity='.15'" onclick="openCardLightbox(this.src, window._lightboxCard)" data-card-id="${c.id}" style="cursor:zoom-in">
          <button class="d-zoom-btn" onclick="openCardLightbox(document.getElementById('himg').src, window._lightboxCard)" title="Ouvrir en grand">⤢</button>
        </div>
        <div class="d-info-col">
          <div class="d-name">${esc(window._lang==='en'?c.name:(c._frName||c.name))}</div>
          <div class="d-badges">${bgs.join('')}</div>
          ${(c._tags&&c._tags.length)?'<div style="display:flex;flex-wrap:wrap;gap:3px;margin-top:2px">'+c._tags.map(t=>'<span style="display:inline-flex;align-items:center;gap:4px;background:'+(window.TAG_COLORS_HEX[t]||'#666')+'22;border:1px solid '+(window.TAG_COLORS_HEX[t]||'#666')+';border-radius:99px;padding:2px 8px;font-size:9px;font-weight:700;color:'+(window.TAG_COLORS_HEX[t]||'#666')+'"><img src="/assets/img/tags/'+t+'.png" style="width:11px;height:11px;object-fit:contain;background:transparent" onerror="this.style.display=\'none\'" > '+t+'</span>').join('')+'</div>':''}
          ${ext?'<div class="d-ext">📦 '+esc(ext)+'</div>':''}
          <div class="d-stats-row">
            ${stats}
            ${_banHtml(banlists)}
          </div>
          <div>
            <div class="d-prix-row">
              <span class="d-prix-val" style="color:${tcol}">${px>0?px.toFixed(2)+' €':'N/A'}</span>
              <span class="d-prix-trend">${px>0?trend:''}</span>
              <span class="d-prix-lbl">Cardmarket</span>
            </div>
            <div class="d-chart"><canvas id="pchart"></canvas></div>
          </div>
        </div>
      </div>
      <div class="d-add-row">
        <button class="d-add" onclick="A.add('main')">➕ Main</button>
        <button class="d-add" onclick="A.add('extra')">🌟 Extra</button>
        <button class="d-add" onclick="A.add('side')">🔄 Side</button>
      </div>
      <div class="d-body">
        <div class="d-lbl" style="display:flex;align-items:center">
          <span>Effet</span>
          <span style="flex:1;height:1px;background:var(--bor);margin:0 8px"></span>
          <div style="display:flex;gap:3px">
            <button onclick="_descFontSize(-1)" style="width:20px;height:20px;background:var(--sur2);border:1px solid var(--bor);color:var(--tx3);border-radius:4px;cursor:pointer;font-size:12px;line-height:1;display:flex;align-items:center;justify-content:center" title="Réduire texte">−</button>
            <button onclick="_descFontSize(1)"  style="width:20px;height:20px;background:var(--sur2);border:1px solid var(--bor);color:var(--tx3);border-radius:4px;cursor:pointer;font-size:12px;line-height:1;display:flex;align-items:center;justify-content:center" title="Agrandir texte">+</button>
          </div>
        </div>
        <div class="d-desc" id="d-desc-text">${(()=>{
          const raw=window._lang==='en'?c.desc:(c._frDesc||c.desc||'Aucune description.');
          if(!raw) return t('status.noDescription');
          const lines=raw.split('\n');
          const first=lines[0]||'';
          // Ligne de matériaux si elle contient "+" ou "Tuner" ou nombres
          const isMat=isX(c)&&(first.includes('+')||/^\d/.test(first)||first.toLowerCase().includes('tuner')||first.toLowerCase().includes('material'));
          if(isMat&&lines.length>1){
            return '<strong style="display:block;margin-bottom:6px;color:var(--tx)">'+esc(first)+'</strong>'+
              lines.slice(1).map(l=>esc(l)).join('<br>').replace(/(\(Effet Rapide\)|\(Quick Effect\)|\(Quick effect\))/g,'<strong>$1</strong>');
          }
          return lines.map(l=>esc(l)).join('<br>')
            .replace(/(\(Effet Rapide\)|\(Quick Effect\)|\(Quick effect\))/g,'<strong>$1</strong>');
        })()}</div>
        ${_setsHtml(c)}
        <div class="d-lbl">${t('detail.probas')}</div>
        <div class="d-proba" id="pb">${probaHtml(c)}</div>
      </div>
    </div>`;

    drawChart(id,px);
    // Apply saved font size
    const descEl = document.getElementById('d-desc-text');
    if(descEl) descEl.style.fontSize = _descFontSizePx + 'px';
  }

  /* CHART */
  function drawChart(id,curPx){
    const canvas=document.getElementById('pchart');if(!canvas)return;
    if(_chart){try{_chart.destroy()}catch(e){}; _chart=null;}
    const hist=S.px(id);
    const dark=document.documentElement.dataset.theme==='dark';
    const gc=dark?'rgba(255,255,255,.04)':'rgba(0,0,0,.04)';
    const tx=dark?'#44445a':'#8888a0';
    let labels=[],vals=[];
    if(hist.length>=2){
      labels=hist.map(h=>{const d=new Date(h.d);return`${d.getDate()}/${d.getMonth()+1}`});
      vals=hist.map(h=>h.v);
    } else {
      // Données simulées clairement marquées
      labels=['J-7','J-6','J-5','J-4','J-3','J-2','J-1','Auj.'];
      const b=curPx||1;
      vals=labels.map(()=>+(b*(0.88+Math.random()*.24)).toFixed(2));
      vals[7]=curPx;
    }
    const rising=vals[vals.length-1]>=(vals[vals.length-2]||0);
    const lc=rising?'#dc2626':'#16a34a';
    _chart=new Chart(canvas,{
      type:'line',
      data:{labels,datasets:[{data:vals,borderColor:lc,borderWidth:1.5,
        pointRadius:2,pointBackgroundColor:lc,fill:true,
        backgroundColor:ctx=>{const g=ctx.chart.ctx.createLinearGradient(0,0,0,72);
          g.addColorStop(0,lc+'30');g.addColorStop(1,lc+'00');return g},tension:.4}]},
      options:{responsive:true,maintainAspectRatio:false,animation:{duration:400},
        plugins:{legend:{display:false},tooltip:{
          callbacks:{label:v=>`${v.parsed.y.toFixed(2)} €`},
          backgroundColor:dark?'#13131e':'#fff',
          titleColor:tx,bodyColor:dark?'#eeeef5':'#0a0a10',
          borderColor:dark?'#22223a':'#e0e0e6',borderWidth:1}},
        scales:{
          x:{ticks:{color:tx,font:{size:9},maxRotation:0},grid:{color:gc},border:{display:false}},
          y:{ticks:{color:tx,font:{size:9},callback:v=>v.toFixed(2)+'€'},grid:{color:gc},border:{display:false}}
        }}
    });
    A._chart=_chart;
  }

/* PROBAS */
function probaHtml(card){
  const N=deck.main.length;
  if(!N)return '<div style="font-size:11px;color:var(--tx3);padding:4px 0">Ajoutez une carte au Main Deck.</div>';
  const K=deck.main.filter(x=>x.name===card.name).length;
  if(!K)return '<div style="font-size:11px;color:var(--tx3);padding:4px 0">Carte absente du Main Deck.</div>';
  const cols=['var(--blue)','var(--gold)','var(--green)'];
  let h='<div style="font-size:10px;color:var(--tx3);margin-bottom:6px">'+K+'× dans '+N+' cartes</div>';
  h+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">';
  for(const hand of [5,6]){
    h+='<div><div style="font-size:9px;font-weight:700;letter-spacing:1px;color:var(--tx3);text-transform:uppercase;margin-bottom:5px">Main de '+hand+'</div>';
    for(let d=1;d<=Math.min(K,3);d++){
      // MODIFICATION : utiliser ProbaEngine.HyperGeo.exact au lieu de hyp
      const p = ProbaEngine.HyperGeo.exact(N, K, hand, d);
      const pct = (p * 100).toFixed(0);
      const col = cols[d-1];
      h+='<div class="prow" style="margin-bottom:3px">'+
        '<div class="plbl" style="font-size:9px;width:50px">'+d+'× exact</div>'+
        '<div class="ptr"><div class="pfill" style="width:'+pct+'%;background:'+col+'"></div></div>'+
        '<div class="ppct" style="font-size:9px;color:'+col+';width:28px">'+pct+'%</div>'+
      '</div>';
    }
    h+='</div>';
  }
  h+='</div>';
  return h;
}
  function refreshProba(){const pb=document.getElementById('pb');if(pb&&sel)pb.innerHTML=probaHtml(sel);}


  /**
   * Détecte si une carte possède un alias nominatif vers une autre carte existante.
   * Ex: "This card is always treated as 'Fallen of Albaz'" → retourne "Fallen of Albaz"
   * Distingue des alias d'archétype ("always treated as a 'Mermail' card") qui ne partagent PAS la limite.
   * Les cartes Extra Deck sont exclues (pas ciblées par cette règle).
   */
  function getCardAliasName(card) {
    if (!card || !card.desc) return null;
    if (isX(card)) return null; // Extra deck non concerné
    const desc = card.desc;
    // Archétype EN → pas d'alias (ex: "always treated as a 'Mermail' card")
    if (/always treated as an? "[^"]+" card/i.test(desc)) return null;
    // Archétype FR → pas d'alias (ex: "toujours traitée comme une carte 'X'")
    if (/traitée comme une carte "[^"]+"/i.test(desc)) return null;
    // Alias nominatif EN (ex: 'always treated as "Fallen of Albaz"')
    const mEn = desc.match(/always treated as "([^"]+)"/i);
    if (mEn) return mEn[1];
    // Alias nominatif FR (ex: 'toujours traitée comme "Dame Harpie"')
    const mFr = desc.match(/toujours (?:aussi )?traitée comme "([^"]+)"/i);
    if (mFr) return mFr[1];
    return null;
  }

  /* ADD */
  function add(sec, cardOverride){
    const card = cardOverride || sel;
    if(!card){status(t('status.noCard'),'warn');return;}
    if(!window._activeFmt){
      const deckEmpty = !deck.main.length && !deck.extra.length && !deck.side.length;
      if(deckEmpty && typeof _showFormatPickerAfterImport === 'function'){
        _showFormatPickerAfterImport('', () => add(sec, card));
      } else if(typeof showBanToast==='function'){
        showBanToast(t('status.chooseFormat'));
      }
      return;
    }
    if(sec==='main'&&isX(card)){status(t('status.mainDeckOnly',{name:card._frName||card.name}),'warn');return;}
    if(sec==='extra'&&!isX(card)){status(t('status.extraDeckOnly'),'warn');return;}
    const _aliasName = getCardAliasName(card);
    const tot=[...deck.main,...deck.extra,...deck.side].filter(x=>{
      if (x.name === card.name) return true;
      // Compter aussi les cartes qui sont un alias de cette carte (ou de son alias)
      if (_aliasName && x.name === _aliasName) return true;
      if (_aliasName && getCardAliasName(x) === _aliasName) return true;
      if (!isX(card) && getCardAliasName(x) === card.name) return true;
      return false;
    }).length;
    if(tot>=MAX){
      if(_aliasName && tot > 0){
        // Vérifier si c'est l'alias qui cause le blocage
        const aliasCount = [...deck.main,...deck.extra,...deck.side].filter(x=>x.name===_aliasName).length;
        if(aliasCount > 0){
          showBanToast('⚠️ <b>'+(card._frName||card.name)+'</b> partage sa limite avec <b>'+_aliasName+'</b> ('+tot+'/3)');
          return;
        }
      }
      status(t('status.maxCopies',{max:MAX}),'warn');return;
    }
    const _cardName = card.name || '';
    const _frName = card._frName || _cardName;
    let _banLimit = MAX;
    const fmt = window._activeFmt || '';
    if(fmt==='masterduel' && window._mdBan){
      if(window._mdBan.forbidden.has(_cardName)){ showBanToast('🚫 <b>'+_frName+'</b> est <b>Interdite</b> en Master Duel'); return; }
      if(window._mdBan.limited.has(_cardName))     _banLimit = 1;
      if(window._mdBan.semiLimited.has(_cardName)) _banLimit = 2;
    } else if(fmt==='goat' && window._goatBan){
      if(window._goatBan.forbidden.has(_cardName)){ showBanToast('🚫 <b>'+_frName+'</b> est <b>Interdite</b> en Goat'); return; }
      if(window._goatBan.limited.has(_cardName))     _banLimit = 1;
      if(window._goatBan.semiLimited.has(_cardName)) _banLimit = 2;
    } else if(fmt==='edison' && window._edisonBan){
      if(window._edisonBan.forbidden.has(_cardName)){ showBanToast('🚫 <b>'+_frName+'</b> est <b>Interdite</b> en Edison'); return; }
      if(window._edisonBan.limited.has(_cardName))     _banLimit = 1;
      if(window._edisonBan.semiLimited.has(_cardName)) _banLimit = 2;
    } else if(fmt==='tcg' || fmt==='ocg'){
      const bi = card.banlist_info || {};
      const banVal = fmt==='ocg' ? bi.ban_ocg : bi.ban_tcg;
      if(banVal==='Forbidden'){ showBanToast('🚫 <b>'+_frName+'</b> est <b>Interdite</b> en '+(fmt==='ocg'?'OCG':'TCG')); return; }
      if(banVal==='Limited')      _banLimit = 1;
      if(banVal==='Semi-Limited') _banLimit = 2;
    }
    if(tot >= _banLimit){
      const lbl = _banLimit===1 ? 'Limitée à <b>1 copie</b>' : 'Semi-Limitée à <b>2 copies</b>';
      showBanToast('⚠️ <b>'+_frName+'</b> est '+lbl);
      return;
    }
    const [,mx]=LIM[sec];
    if(deck[sec].length>=mx){status(t('status.sectionFull',{sec:sec,max:mx}),'warn');return;}
    if(!card) return; deck[sec].push(card);_UR.record();render();refreshProba();setTimeout(()=>{if(window._refreshDeckCounters)window._refreshDeckCounters();},0);
    window._lastAddedCard = card;
    status('✓ "'+(card._frName||card.name)+'" → '+sec.charAt(0).toUpperCase()+sec.slice(1)+' Deck','ok');
  }

  /* REMOVE */
  function rm(i,s){deck[s].splice(i,1);_UR.record();render();refreshProba();setTimeout(()=>{if(window._refreshDeckCounters)window._refreshDeckCounters();},0);}

  /* TRI AUTO */
  function sortDeck(){
    const typeOrder=t=>{
      const l=(t||'').toLowerCase();
      if(l.includes('monster')){
        if(l.includes('fusion'))  return 10;
        if(l.includes('synchro')) return 11;
        if(l.includes('xyz'))     return 12;
        if(l.includes('link'))    return 13;
        if(l.includes('ritual'))  return 3;
        if(l.includes('pendulum'))return 4;
        if(l.includes('effect'))  return 2;
        return 1; // normal
      }
      if(l.includes('spell')) return 20;
      if(l.includes('trap'))  return 30;
      return 99;
    };
    const sortCards=arr=>[...arr].sort((a,b)=>{
      const ta=typeOrder(a.type), tb=typeOrder(b.type);
      if(ta!==tb) return ta-tb;
      // Même type : trier par niveau/rang décroissant
      const la=a.level||a.rank||a.linkval||0;
      const lb=b.level||b.rank||b.linkval||0;
      if(la!==lb) return lb-la;
      // Même niveau : alphabétique
      return (a._frName||a.name||'').localeCompare(b._frName||b.name||'');
    });
    deck.main=sortCards(deck.main);
    deck.extra=sortCards(deck.extra);
    deck.side=sortCards(deck.side);
    _UR.record();
    render();
    // Animer les cartes après render
    document.querySelectorAll('.dc-card').forEach((el,i)=>{
      el.classList.remove('sorting');
      void el.offsetWidth; // force reflow
      el.style.animationDelay=(i*22)+'ms';
      el.classList.add('sorting');
      el.addEventListener('animationend',()=>{
        el.classList.remove('sorting');
        el.style.animationDelay='';
      },{once:true});
    });
    status(t('status.sorted'),'ok');
  }

  /* ─── VUE DECKLIST ─── */
  let deckView = 'normal';
  function setDeckView(v){ deckView=v; render(); }

  /* ─── DÉPLACEMENT ↑ ↓ ─── */
  function moveCard(sec, idx, dir){
    const arr = deck[sec];
    const to = idx + dir;
    if(to < 0 || to >= arr.length) return;
    const tmp = arr[idx]; arr[idx] = arr[to]; arr[to] = tmp;
    render(); refreshProba();
  }
  function moveToSec(fromSec, idx, toSec){
    const [,mx] = {main:[40,60],extra:[0,15],side:[0,15]}[toSec];
    if(deck[toSec].length >= mx){ status(t('status.sectionFullShort'),'warn'); return; }
    const item = deck[fromSec][idx];
    if(toSec==='main'&&isX(item)){ status('⚠ '+(item._frName||item.name)+' est Extra Deck','warn'); return; }
    if(toSec==='extra'&&!isX(item)){ status(t('status.extraDeckOnly'),'warn'); return; }
    deck[fromSec].splice(idx, 1);
    deck[toSec].push(item);
    render(); refreshProba();
    status(t('status.moved',{sec:toSec}),'ok');
  }


  /* ─── RENDER ─── */
  const SECS=window.DECK_SECS;

  /* ─── HELPERS PARTAGÉS ─── */
  function _attachSectionDrop(block, zone, sec){
    block.addEventListener('dragover',ev=>{
      if(ev.dataTransfer&&ev.dataTransfer.types.includes('Files')) return;
      if(_dragDeckCard.sec!==null) return;
      if(!_isFromSearch(ev)) return;
      ev.preventDefault(); ev.dataTransfer.dropEffect='copy';
      block.classList.add('drop-over');
    });
    block.addEventListener('dragleave',ev=>{
      if(!block.contains(ev.relatedTarget)) block.classList.remove('drop-over');
    });
    block.addEventListener('drop',ev=>{
      if(ev.dataTransfer&&ev.dataTransfer.types.includes('Files')) return;
      ev.preventDefault(); block.classList.remove('drop-over');
      if(_dragDeckCard.sec!==null) return;
      if(!_isFromSearch(ev)) return;
      const card=_cardFromTransfer(ev);
      if(card) add(sec.key, card);
    });
    zone.addEventListener('dragover',ev=>{
      if(ev.dataTransfer&&ev.dataTransfer.types.includes('Files')) return;
      if(_dragDeckCard.sec===null) return;
      ev.preventDefault(); ev.stopPropagation();
      ev.dataTransfer.dropEffect='move';
      zone.style.background='color-mix(in srgb,var(--blue) 8%,var(--sur))';
    });
    zone.addEventListener('dragleave',ev=>{
      if(!zone.contains(ev.relatedTarget)) zone.style.background='';
    });
    zone.addEventListener('drop',ev=>{
      if(ev.dataTransfer&&ev.dataTransfer.types.includes('Files')) return;
      ev.preventDefault(); zone.style.background='';
      if(_dragDeckCard.sec===null) return;
      ev.stopPropagation();
      let from; try{from=JSON.parse(ev.dataTransfer.getData('text/x-deck'));}catch{return;}
      if(!from||from.sec===undefined) return;
      _dragDeckCard._dropped=true;
      const toSec=sec.key;
      const [,mx]={main:[40,60],extra:[0,15],side:[0,15]}[toSec];
      if(from.sec!==toSec&&deck[toSec].length>=mx){status(t('status.sectionFullShort'),'warn');return;}
      const item=deck[from.sec].splice(from.idx,1)[0];
      if(toSec==='main'&&isX(item)){status(t('status.extraDeckOnlyShort'),'warn');deck[from.sec].splice(from.idx,0,item);return;}
      if(toSec==='extra'&&!isX(item)){status(t('status.mainDeckOnlyShort'),'warn');deck[from.sec].splice(from.idx,0,item);return;}
      if(from.sec===toSec) deck[toSec].push(item); else deck[toSec].push(item);
      _dragDeckCard={sec:null,idx:null};
      render();refreshProba();
      status(t('status.moved',{sec:toSec}),'ok');
    });
  }

  function _attachCardEvents(card, c, i, sec){
    const sk=sec.key;
    card.addEventListener('click',()=>{
      if(typeof ComboLines!=='undefined' && ComboLines.isActive()){
        // Combo mode : uniquement les cartes du main deck
        if(sk !== 'main'){ return; }
        const wasHandled = ComboLines.toggleCard(c);
        if(wasHandled){
          // Relancer le grisé sur tout le main deck (plus fiable que par-carte)
          if(typeof ComboLines._applyAll==='function') ComboLines._applyAll();
          return;
        }
      }
      pick(c,null,null);
    });
    card.addEventListener('contextmenu',e=>{ e.preventDefault(); if(window._tagMode){ openTagMenu(c,e); } else { if(typeof ComboLines!=='undefined'&&ComboLines.isActive()) return; A._rm(i,sk); } });
    card.dataset.tt='1';
    card.addEventListener('mouseenter',e=>showTooltip(c,e));
    card.addEventListener('mouseleave',hideTooltip);
    card.addEventListener('mousemove',e=>posTooltip(e));
    card.addEventListener('dblclick',e=>{e.stopPropagation();if(typeof ComboLines!=='undefined'&&ComboLines.isActive())return;A._rm(i,sk);});
    card.draggable=true;
    card.addEventListener('dragstart',ev=>{
      _dragDeckCard={sec:sk,idx:i};
      ev.dataTransfer.effectAllowed='move';
      ev.dataTransfer.setData('text/x-deck',JSON.stringify({sec:sk,idx:i}));
      setTimeout(()=>card.classList.add('drg'),0);
      hideTooltip();
    });
    card.addEventListener('dragend',ev=>{
      card.classList.remove('drg');
      document.querySelectorAll('.deck-dov').forEach(e=>e.classList.remove('deck-dov'));
      if(_dragDeckCard.sec!==null && !_dragDeckCard._dropped){
        const {sec:fs,idx:fi}=_dragDeckCard;
        deck[fs].splice(fi,1); render(); refreshProba();
        setTimeout(()=>{if(window._refreshDeckCounters)window._refreshDeckCounters();},0);
        status('✓ Carte retirée du deck','ok');
      }
      _dragDeckCard={sec:null,idx:null}; hideTooltip();
    });
    card.addEventListener('dragover',ev=>{
      if(ev.dataTransfer&&ev.dataTransfer.types.includes('Files')) return;
      if(_dragDeckCard.sec===null && !_isFromSearch(ev)) return;
      ev.preventDefault(); ev.dataTransfer.dropEffect=_dragDeckCard.sec!==null?'move':'copy';
      document.querySelectorAll('.deck-dov').forEach(e=>e.classList.remove('deck-dov'));
      card.classList.add('deck-dov');
    });
    card.addEventListener('drop',ev=>{
      if(ev.dataTransfer&&ev.dataTransfer.types.includes('Files')) return;
      ev.preventDefault(); ev.stopPropagation();
      document.querySelectorAll('.deck-dov').forEach(e=>e.classList.remove('deck-dov'));
      const toSec=sk, toIdx=i;
      if(_dragDeckCard.sec===null){
        if(!_isFromSearch(ev)) return;
        const card=_cardFromTransfer(ev);
        if(card){ add(toSec,card); return; }
        return;
      }
      let from; try{from=JSON.parse(ev.dataTransfer.getData('text/x-deck'));}catch{return;}
      if(!from||from.sec===undefined) return;
      const {sec:fromSec,idx:fromIdx}=from;
      if(fromSec===toSec&&fromIdx===toIdx) return;
      const item=deck[fromSec][fromIdx];
      _dragDeckCard._dropped=true;
      if(toSec==='main'&&isX(item)){status(t('status.extraDeckOnlyShort'),'warn');return;}
      if(toSec==='extra'&&!isX(item)){status(t('status.mainDeckOnlyShort'),'warn');return;}
      deck[fromSec].splice(fromIdx,1);
      deck[toSec].splice(toIdx,0,item);
      _dragDeckCard={sec:null,idx:null};
      render(); refreshProba(); status('✓ Carte déplacée','ok');
    });
  }

  function _makeBadge(val,lbl){
    const badge=document.createElement('div');
    const cls=(val==='Forbidden'||val==='Banned')?'banned':val==='Limited'?'limited':'semi';
    badge.className='dc-ban-badge '+cls;
    badge.textContent=(val==='Forbidden'||val==='Banned')?'✕':val==='Limited'?'1':'2';
    if(lbl) badge.title=lbl+': '+val;
    return badge;
  }
  function _appendBanBadge(card, c){
    const bi2=c.banlist_info||{};
    const btcg=bi2.ban_tcg||'';
    const bmd=bi2.ban_md||'';
    const fmt2=window._activeFmt;
    if(fmt2==='goat'&&c._banGoat)              card.appendChild(_makeBadge(c._banGoat,'Goat'));
    else if(fmt2==='edison'&&c._banEdison)     card.appendChild(_makeBadge(c._banEdison,'Edison'));
    else if(fmt2==='masterduel'){
      if(bmd==='Forbidden'||bmd==='Banned'||bmd==='Limited'||bmd==='Semi-Limited')
        card.appendChild(_makeBadge(bmd,'MD'));
    } else if(!fmt2||fmt2==='tcg'||fmt2==='ocg'){
      if(btcg==='Forbidden'||btcg==='Banned'||btcg==='Limited'||btcg==='Semi-Limited')
        card.appendChild(_makeBadge(btcg,'TCG'));
    }
  }
  function _appendTagBadges(card, c){
    if(!c._tags||!c._tags.length) return;
    if(window._hideTagIcons) return;
    const tb=document.createElement('div');
    // En vue artwork, placer au-dessus du label nom (22px = hauteur dc-artwork-name)
    const isArtwork = card.classList.contains('dc-card-artwork');
    tb.style.cssText='position:absolute;'+(isArtwork?'bottom:22px':'bottom:2px')+';left:2px;right:2px;display:flex;flex-wrap:wrap;gap:1px;justify-content:center;pointer-events:none';
    tb.innerHTML=c._tags.map(t=>{
      const lbl=((window.TAG_LABELS||{})[t]||'').replace(/^[^\s]+\s/,'');
      return '<span title="'+lbl+'" style="background:rgba(0,0,0,.75);display:inline-flex;align-items:center;padding:2px 3px;border-radius:2px;border-left:2px solid '+((window.TAG_COLORS_HEX||{})[t]||'#666')+'"><img src="/assets/img/tags/'+t+'.png" style="width:10px;height:10px;object-fit:contain;display:block;background:transparent" onerror="this.style.display=\'none\'"></span>';
    }).join('');
    card.appendChild(tb);
  }

  /* ── MD Rarity badge ── */
  function _appendGenesysDpBadge(card, c){
    if(window._activeFmt !== 'genesys') return;
    const dp = c.genesys_points ?? (typeof GenesysDP !== 'undefined' ? GenesysDP.getDP(c) : 0);
    if(!dp) return; // ne pas afficher si 0
    const badge = document.createElement('div');
    badge.style.cssText = 'position:absolute;top:2px;left:2px;background:#7c3aed;color:#fff;font-size:8px;font-weight:800;padding:2px 4px;border-radius:10px;pointer-events:none;z-index:5;line-height:1.2;min-width:16px;text-align:center';
    badge.textContent = dp;
    card.appendChild(badge);
  }

  function _appendMdRarityBadge(card, c){
    if(window._activeFmt !== 'masterduel') return;
    if(!c.md_rarity && window._mdRarity?.[c.id]) c.md_rarity = window._mdRarity[c.id];
    const rarity = c.md_rarity || '';
    if(!rarity) return;
    const _mdMap = {'Normal':'N','Common':'N','Rare':'R','Super Rare':'SR','Ultra Rare':'UR'};
    const key = _mdMap[rarity] || rarity;
    const badge = document.createElement('img');
    badge.src = '/assets/img/MD/' + key + '.png';
    badge.title = rarity;
    card.style.overflow = 'visible';
    badge.style.cssText = 'position:absolute;top:-8px;right:-8px;width:26px;height:26px;object-fit:contain;background:transparent;pointer-events:none;z-index:10;filter:drop-shadow(0 1px 3px rgba(0,0,0,.9))';
    badge.onerror = function(){ this.style.display='none'; };
    card.appendChild(badge);
  }

  function _mdCostHtml(){
    if(window._activeFmt !== 'masterduel') return '';
    const allCards = [...deck.main, ...deck.extra, ...deck.side];
    const counts = { N:0, R:0, SR:0, UR:0 };
    const _mdMapC = {'Normal':'N','Common':'N','Rare':'R','Super Rare':'SR','Ultra Rare':'UR'};
    allCards.forEach(card => { const r=_mdMapC[card.md_rarity||'']||card.md_rarity||''; if(counts[r]!==undefined) counts[r]++; });
    const total = (counts.N+counts.R+counts.SR+counts.UR)*30;
    if(!total) return '';
    const gems = [
      {key:'N',img:'normal'},{key:'R',img:'rare'},{key:'SR',img:'super_rare'},{key:'UR',img:'ultra_rare'}
    ];
    const parts = gems.filter(g=>counts[g.key]>0)
      .map(g=>`${counts[g.key]*30}<img src="/assets/img/MD/${g.img}.png" style="width:16px;height:16px;vertical-align:middle;margin-left:2px;margin-right:6px">`)
      .join('');
    return `<span id="dtot-md" style="display:inline-flex;align-items:center;gap:3px;font-size:11px;font-weight:700;color:var(--tx2);margin-right:8px">${parts}</span>`;
  }

  function _genesysTotalHtml(){
    if(window._activeFmt !== 'genesys') return '';
    let total = 0;
    const allCards = [...deck.main, ...deck.extra, ...deck.side];
    allCards.forEach(c => {
      const dp = c.genesys_points ?? (typeof GenesysDP !== 'undefined' ? GenesysDP.getDP(c) : 0);
      total += Number(dp) || 0;
    });
    const limit = (typeof GenesysDP !== 'undefined' && GenesysDP.getLimit) ? GenesysDP.getLimit() : 60;
    const col = total > limit ? 'var(--red)' : total > limit * 0.85 ? 'var(--gold)' : '#a855f7';
    return `<span style="display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:800;color:${col};margin-right:8px" id="dtot-dp">
      <span style="background:#7c3aed;color:#fff;padding:2px 7px;border-radius:10px">${total} DP</span>
      <span style="color:var(--tx3);font-weight:400">/ ${limit}</span>
    </span>`;
  }

  function _appendGenesysDpBadge(card, c){
    if(window._activeFmt !== 'genesys') return;
    const dp = c.genesys_points ?? (typeof GenesysDP !== 'undefined' ? GenesysDP.getDP(c) : 0);
    if(!dp) return;
    const badge = document.createElement('div');
    badge.style.cssText = 'position:absolute;top:2px;left:2px;background:#7c3aed;color:#fff;font-size:8px;font-weight:800;padding:2px 4px;border-radius:10px;pointer-events:none;z-index:5;line-height:1.2;min-width:16px;text-align:center';
    badge.textContent = dp;
    card.appendChild(badge);
  }

  function _appendMdRarityBadge(card, c){
    if(window._activeFmt !== 'masterduel') return;
    if(!c.md_rarity && window._mdRarity?.[c.id]) c.md_rarity = window._mdRarity[c.id];
    const rarity = c.md_rarity || '';
    if(!rarity) return;
    const _mdMap = {'Normal':'N','Common':'N','Rare':'R','Super Rare':'SR','Ultra Rare':'UR'};
    const key = _mdMap[rarity] || rarity;
    const badge = document.createElement('img');
    badge.src = '/assets/img/MD/' + key + '.png';
    badge.title = rarity;
    card.style.overflow = 'visible';
    badge.style.cssText = 'position:absolute;top:-8px;right:-8px;width:26px;height:26px;object-fit:contain;background:transparent;pointer-events:none;z-index:10;filter:drop-shadow(0 1px 3px rgba(0,0,0,.9))';
    badge.onerror = function(){ this.style.display='none'; };
    card.appendChild(badge);
  }

  function _mdCostHtml(){
    if(window._activeFmt !== 'masterduel') return '';
    const allCards = [...deck.main, ...deck.extra, ...deck.side];
    const counts = { N:0, R:0, SR:0, UR:0 };
    const _mdMapC = {'Normal':'N','Common':'N','Rare':'R','Super Rare':'SR','Ultra Rare':'UR'};
    allCards.forEach(card => { const r=_mdMapC[card.md_rarity||'']||card.md_rarity||''; if(counts[r]!==undefined) counts[r]++; });
    const total = (counts.N+counts.R+counts.SR+counts.UR)*30;
    if(!total) return '';
    const gems = [{key:'N',img:'normal'},{key:'R',img:'rare'},{key:'SR',img:'super_rare'},{key:'UR',img:'ultra_rare'}];
    const parts = gems.filter(g=>counts[g.key]>0)
      .map(g=>`${counts[g.key]*30}<img src="/assets/img/MD/${g.img}.png" style="width:16px;height:16px;vertical-align:middle;margin-left:2px;margin-right:6px">`)
      .join('');
    return `<span id="dtot-md" style="display:inline-flex;align-items:center;gap:3px;font-size:11px;font-weight:700;color:var(--tx2);margin-right:8px">${parts}</span>`;
  }

  function _genesysTotalHtml(){
    if(window._activeFmt !== 'genesys') return '';
    let total = 0;
    const allCards = [...deck.main, ...deck.extra, ...deck.side];
    allCards.forEach(c => { const dp = c.genesys_points ?? (typeof GenesysDP !== 'undefined' ? GenesysDP.getDP(c) : 0); total += Number(dp) || 0; });
    const limit = (typeof GenesysDP !== 'undefined' && GenesysDP.getLimit) ? GenesysDP.getLimit() : 60;
    const col = total > limit ? 'var(--red)' : total > limit * 0.85 ? 'var(--gold)' : '#a855f7';
    return `<span style="display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:800;color:${col};margin-right:8px" id="dtot-dp"><span style="background:#7c3aed;color:#fff;padding:2px 7px;border-radius:10px">${total} DP</span><span style="color:var(--tx3);font-weight:400">/ ${limit}</span></span>`;
  }

  function _renderNormalGrid(zone, cards, sec){
    const COLS=10;
    const grid=document.createElement('div');
    grid.className='cards-grid';
    grid.style.gridTemplateColumns=`repeat(${COLS},1fr)`;
    grid.dataset.sec=sec.key;
    cards.forEach((c,i)=>{
      const p=getPrice(c);
      const img=imgProxy(c.card_images?.[0]?.image_url_small||'');
      const card=document.createElement('div');
      card.className='dc-card';
      card.dataset.cardId=c.id;
      card.dataset.comboId=c.id;
      card.title=esc(c._frName||c.name||'');
      const sk=sec.key;
      const mvUp  =i>0?'<button class="dc-mv" onclick="event.stopPropagation();A.mv(\''+sk+'\','+i+',-1)">▲</button>':'';
      const mvDown=i<cards.length-1?'<button class="dc-mv" onclick="event.stopPropagation();A.mv(\''+sk+'\','+i+',1)">▼</button>':'';
      const priceHtml=p>0?'<div class="dc-card-price">'+p.toFixed(2)+'€</div>':'';
      card.innerHTML=
        '<img src="'+img+'" loading="lazy" onerror="this.style.opacity=.2" alt="'+esc(c._frName||c.name)+'">'+
        '<div class="dc-card-overlay"><div class="dc-card-name">'+esc(c._frName||c.name)+'</div>'+priceHtml+'</div>'+
        '<div class="dc-moves">'+mvUp+mvDown+'</div>'+
        '<button class="dc-card-rm" title="Retirer">✕</button>';
      card.querySelector('.dc-card-rm').addEventListener('click',e=>{e.stopPropagation();if(typeof ComboLines!=='undefined'&&ComboLines.isActive())return;A._rm(i,sk);});
      _appendBanBadge(card,c);
      _appendTagBadges(card,c);
      _appendMdRarityBadge(card,c);
      _appendGenesysDpBadge(card,c);
      _attachCardEvents(card,c,i,sec);
      if(typeof ComboLines!=='undefined') ComboLines.applyCardEffect(card,c.id);
      grid.appendChild(card);
    });
    zone.appendChild(grid);
  }

  function _renderArtworkGrid(zone, cards, sec){
    const COLS=10;
    const grid=document.createElement('div');
    grid.className='cards-grid';
    grid.style.gridTemplateColumns=`repeat(${COLS},1fr)`;
    grid.dataset.sec=sec.key;
    cards.forEach((c,i)=>{
      const croppedUrl=c.card_images?.[0]?.image_url_cropped||'';
      const fallbackUrl=c.card_images?.[0]?.image_url_small||c.card_images?.[0]?.image_url||'';
      const img=imgProxy(croppedUrl||fallbackUrl);
      const fallback=imgProxy(fallbackUrl);
      const card=document.createElement('div');
      card.className='dc-card dc-card-artwork';
      card.dataset.comboId=c.id;
      card.title=esc(c._frName||c.name||'');
      const sk=sec.key;
      card.innerHTML=
        '<img src="'+img+'" loading="lazy" onerror="if(this.src!==\''+fallback+'\')this.src=\''+fallback+'\'" alt="'+esc(c._frName||c.name)+'" style="aspect-ratio:1;object-fit:cover">'+
        '<div class="dc-artwork-name">'+esc(c._frName||c.name)+'</div>'+
        '<button class="dc-card-rm" title="Retirer">✕</button>';
      card.querySelector('.dc-card-rm').addEventListener('click',e=>{e.stopPropagation();if(typeof ComboLines!=='undefined'&&ComboLines.isActive())return;A._rm(i,sk);});
      _appendBanBadge(card,c);
      _appendTagBadges(card,c);
      _appendMdRarityBadge(card,c);
      _appendGenesysDpBadge(card,c);
      _attachCardEvents(card,c,i,sec);
      if(typeof ComboLines!=='undefined') ComboLines.applyCardEffect(card,c.id);
      grid.appendChild(card);
    });
    zone.appendChild(grid);
  }

  function _renderListView(scroll){
    const totalDeckPrice=[...deck.main,...deck.extra,...deck.side].reduce((a,c)=>a+getPrice(c),0);
    const hdr=document.createElement('div');
    hdr.className='deck-list-hdr';
    hdr.innerHTML=
      '<span style="font-family:var(--title);font-size:14px;color:var(--tx)">DECKLIST</span>'+
      '<span style="flex:1"></span>'+
      '<span style="font-family:var(--title);font-size:13px;color:var(--green);margin-right:10px" id="dtot">'+(totalDeckPrice>0?totalDeckPrice.toFixed(2)+'€':'')+'</span>'+
      '<button class="tb" onclick="A.sortDeck()" style="font-size:10px;padding:3px 8px;margin-right:6px">⇅</button>'+
      '<div class="deck-view-btns">'+
      '<button class="deck-vb" onclick="A.setDeckView(\'normal\')" title="🃏">🃏</button>'+
      '<button class="deck-vb" onclick="A.setDeckView(\'artwork\')" title="Artworks">🎨</button>'+
      '<button class="deck-vb on" onclick="A.setDeckView(\'list\')" title="☰">☰</button>'+
      '</div>';
    scroll.appendChild(hdr);
    const cols=document.createElement('div');
    cols.className='deck-list-cols';
    scroll.appendChild(cols);

    SECS.forEach(sec=>{
      const cards=deck[sec.key];
      const col=document.createElement('div');
      col.className='deck-list-col';
      const secPrice=cards.reduce((a,c)=>a+getPrice(c),0);

      // Header section avec prix total catégorie
      col.innerHTML=
        '<div class="deck-list-col-hd">'+
        '<span class="sec-hd-icon">'+sec.icon+'</span>'+
        '<span style="font-family:var(--title);font-size:13px;color:'+sec.color+'">'+sec.label+'</span>'+
        '<span class="sec-hd-cnt" style="margin-left:auto">'+cards.length+'/'+sec.lim+'</span>'+
        (secPrice>0?'<span style="font-family:var(--title);font-size:12px;color:var(--gold);margin-left:6px">'+secPrice.toFixed(2)+'€</span>':'')+
        (cards.length?'<button title="Retirer tous les tags de cette section" onclick="event.stopPropagation();window.clearSectionTags(\''+sec.key+'\')" style="font-size:10px;padding:2px 7px;margin-left:6px;background:var(--sur2);border:1px solid var(--bor);border-radius:4px;color:var(--tx3);cursor:pointer;transition:.15s;white-space:nowrap" onmouseenter="this.style.borderColor=\'var(--red)\';this.style.color=\'var(--red)\'" onmouseleave="this.style.borderColor=\'var(--bor)\';this.style.color=\'var(--tx3)\'">🗑️ Tags</button>':'')+
        '</div>';

      const list=document.createElement('div');
      list.className='deck-list-items';
      list.id='zone-'+sec.key;
      list.dataset.sec=sec.key;

      if(!cards.length){
        list.innerHTML='<div class="sec-empty" style="height:32px">Vide</div>';
      } else {
        // Dédupliquer par id, garder l'ordre de première apparition
        const seen=new Map(); // id → {card, indices[]}
        cards.forEach((c,i)=>{
          if(!seen.has(c.id)) seen.set(c.id,{c,indices:[]});
          seen.get(c.id).indices.push(i);
        });
        // Limite par section
        const [,maxSec]={main:[40,60],extra:[0,15],side:[0,15]}[sec.key];

        seen.forEach(({c,indices})=>{
          const qty=indices.length;
          const maxCopies=3; // max légal standard (peut être 1 pour limited)
          const _cardAliasNm = getCardAliasName(c);
          const _totWithAlias = [...deck.main,...deck.extra,...deck.side].filter(x=>{
            if(x.name===c.name) return true;
            if(_cardAliasNm && x.name===_cardAliasNm) return true;
            if(_cardAliasNm && getCardAliasName(x)===_cardAliasNm) return true;
            if(!isX(c) && getCardAliasName(x)===c.name) return true;
            return false;
          }).length;
          const atMax=_totWithAlias>=maxCopies||(deck[sec.key].length>=maxSec);
          const col2=tc(c.type);
          const imgUrl=imgProxy(c.card_images?.[0]?.image_url_small||'');
          const tagBadges=(c._tags&&c._tags.length)
            ? c._tags.map(t=>{ const lbl=((window.TAG_LABELS||{})[t]||'').replace(/^[^\s]+\s/,''); return '<span title="'+lbl+'" style="background:rgba(0,0,0,.75);display:inline-flex;align-items:center;padding:1px 2px;border-radius:2px;border-left:2px solid '+((window.TAG_COLORS_HEX||{})[t]||'#666')+'"><img src="/assets/img/tags/'+t+'.png" style="width:11px;height:11px;object-fit:contain;display:block;background:transparent" onerror="this.style.display=\'none\'"></span>'; }).join('')
            : '';

          const mdR = window._activeFmt==='masterduel' ? (c.md_rarity||window._mdRarity?.[c.id]||'') : '';
          const _mdMapL = {'Normal':'N','Common':'N','Rare':'R','Super Rare':'SR','Ultra Rare':'UR'};
          const mdKey = mdR ? (_mdMapL[mdR]||mdR) : '';
          const mdBadge = mdKey ? `<img src="/assets/img/MD/${mdKey}.png" title="${mdR}" style="width:18px;height:18px;object-fit:contain;flex-shrink:0" onerror="this.style.display='none'">` : '';
          const dpVal = window._activeFmt==='genesys' ? (c.genesys_points ?? (typeof GenesysDP!=='undefined'?GenesysDP.getDP(c):0)) : 0;
          const dpBadge = dpVal ? `<span style="background:#7c3aed;color:#fff;font-size:8px;font-weight:800;padding:1px 5px;border-radius:8px;flex-shrink:0">${dpVal}</span>` : '';

          const row=document.createElement('div');
          row.className='deck-list-row';
          row.style.cssText='display:flex;align-items:center;gap:6px;padding:4px 6px;border-radius:5px;cursor:pointer;transition:.1s;min-height:34px';

          row.innerHTML=
            '<div style="width:3px;height:28px;border-radius:2px;flex-shrink:0;background:'+col2+'"></div>'+
            '<img src="'+imgUrl+'" style="width:24px;height:35px;object-fit:cover;border-radius:3px;flex-shrink:0" onerror="this.style.display=\'none\'">'+
            '<div style="flex:1;min-width:0">'+
              '<div style="font-size:12px;font-weight:600;color:var(--tx);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(c._frName||c.name)+'</div>'+
              (tagBadges?'<div style="display:flex;gap:2px;margin-top:1px">'+tagBadges+'</div>':'')+
            '</div>'+
            mdBadge + dpBadge +
            '<button class="dlv-btn-rm" style="width:22px;height:22px;border-radius:4px;border:1px solid var(--bor);background:var(--sur2);color:var(--tx2);font-size:13px;font-weight:700;cursor:pointer;flex-shrink:0;display:flex;align-items:center;justify-content:center;line-height:1">−</button>'+
            '<span style="font-family:var(--title);font-size:14px;font-weight:700;color:var(--tx);width:18px;text-align:center;flex-shrink:0">'+qty+'</span>'+
            '<button class="dlv-btn-add" style="width:22px;height:22px;border-radius:4px;border:1px solid '+(atMax?'var(--bor)':'var(--blue)')+';background:'+(atMax?'var(--sur2)':'var(--blue)')+';color:'+(atMax?'var(--tx3)':'#fff')+';font-size:13px;font-weight:700;cursor:'+(atMax?'default':'pointer')+';flex-shrink:0;display:flex;align-items:center;justify-content:center;line-height:1"'+(atMax?' disabled':'')+'>+</button>';

          // − : retire la dernière copie
          row.querySelector('.dlv-btn-rm').addEventListener('click',e=>{
            e.stopPropagation();
            const lastIdx=indices[indices.length-1];
            A._rm(lastIdx,sec.key);
          });
          // + : ajoute une copie si pas au max
          row.querySelector('.dlv-btn-add').addEventListener('click',e=>{
            e.stopPropagation();
            if(atMax) return;
            add(sec.key,c);
          });
          row.addEventListener('click',()=>pick(c,null,null));
          row.addEventListener('contextmenu',e=>{ e.preventDefault(); if(window._tagMode){ openTagMenu(c,e); } else { const lastIdx=indices[indices.length-1]; A._rm(lastIdx,sec.key); } });
          row.dataset.tt='1';
          row.addEventListener('mouseenter',e=>{row.style.background='var(--sur2)';showTooltip(c,e);});
          row.addEventListener('mouseleave',()=>{row.style.background='';hideTooltip();});
          row.addEventListener('mousemove',e=>posTooltip(e));
          list.appendChild(row);
        });
      }

      // Drop depuis la recherche
      col.addEventListener('dragover',ev=>{
        if(ev.dataTransfer&&ev.dataTransfer.types.includes('Files')) return;
        if(_dragDeckCard.sec!==null) return;
        if(!_isFromSearch(ev)) return;
        ev.preventDefault(); col.style.outline='2px dashed var(--blue)';
      });
      col.addEventListener('dragleave',ev=>{ if(!col.contains(ev.relatedTarget)) col.style.outline=''; });
      col.addEventListener('drop',ev=>{
        if(ev.dataTransfer&&ev.dataTransfer.types.includes('Files')) return;
        ev.preventDefault(); col.style.outline='';
        if(!_isFromSearch(ev)) return;
        const card=_cardFromTransfer(ev);
        if(card) add(sec.key,card);
      });
      col.appendChild(list);
      cols.appendChild(col);
    });
  }

  function render(){
    const scroll=document.getElementById('dscroll');
    if(!scroll)return;
    scroll.innerHTML='';
    const isEmpty = !deck.main.length && !deck.extra.length && !deck.side.length;
    document.querySelectorAll('.tb').forEach(btn => {
      const txt = btn.textContent.trim();
      if(txt.includes('Stats') || txt.includes('Simulateur')){
        btn.disabled = isEmpty;
        btn.style.opacity = isEmpty ? '0.35' : '';
        btn.style.cursor  = isEmpty ? 'not-allowed' : '';
        btn.title = isEmpty ? (window._lang==='en'?'Add cards to the deck':t('deck.addCards')) : '';
      }
    });
    
    // État grisé si pas de format choisi
    if(!window._activeFmt) {
      scroll.innerHTML = `
        <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:40px;text-align:center;opacity:0.5">
          <div style="font-size:48px;margin-bottom:16px">🎯</div>
          <div style="font-family:var(--title);font-size:20px;color:var(--tx);margin-bottom:8px">${t('deck.chooseFormat')}</div>
          <div style="font-size:13px;color:var(--tx3);max-width:360px">${t('deck.chooseFormatSub')}</div>
        </div>`;
      counts();
      return;
    }
    
    if(deckView==='list'){ _renderListView(scroll); counts(); return; }
    SECS.forEach(sec=>{
      // Master Duel : pas de side deck
      if(sec.key === 'side' && window._activeFmt === 'masterduel') return;
      const cards=deck[sec.key];
      const block=document.createElement('div');
      block.className='sec-block';
      block.dataset.sec=sec.key;
      const secPrice=cards.reduce((a,c)=>a+getPrice(c),0);
      const isMain=sec.key==='main';
      const totalDeckPrice=[...deck.main,...deck.extra,...deck.side].reduce((a,c2)=>a+getPrice(c2),0);
      const mainControls=isMain
        ? '<span style="flex:1"></span>'
        + '<button id="combo-link-btn" class="tb" onclick="openCombosModal()" style="font-size:10px;padding:3px 8px;margin-right:6px;transition:.2s">'+t('deck.defineCombo')+'</button>'
        + '<button class="tb" onclick="A.sortDeck()" style="font-size:10px;padding:3px 8px;margin-right:6px">⇅</button>'
        + '<div class="deck-view-btns">'
        + '<button class="deck-vb'+(deckView==='normal'?' on':'')+'" onclick="A.setDeckView(\'normal\')" title="🃏">🃏</button>'
        + '<button class="deck-vb'+(deckView==='artwork'?' on':'')+'" onclick="A.setDeckView(\'artwork\')" title="Artworks">🎨</button>'
        + '<button class="deck-vb'+(deckView==='list'?' on':'')+'" onclick="A.setDeckView(\'list\')" title="☰">☰</button>'
        + '</div>'
        : '';
      const mdCostInline = isMain ? _mdCostHtml() : '';
      const gpTotalInline = isMain ? _genesysTotalHtml() : '';
      block.innerHTML=
        '<div class="sec-hd" data-sec="'+sec.key+'">'
        +'<span class="sec-hd-icon">'+sec.icon+'</span>'
        +'<span class="sec-hd-name">'+sec.label+'</span>'
        + mdCostInline
        + gpTotalInline
        +mainControls
        +'<span class="sec-hd-cnt" style="margin-left:auto">'+cards.length+' / '+sec.lim+'</span>'
        +'<span class="sec-hd-price">'+(secPrice>0?secPrice.toFixed(2)+'€':'')+'</span>'
        +(cards.length?'<button title="Retirer tous les tags de cette section" onclick="event.stopPropagation();window.clearSectionTags(\''+sec.key+'\')" style="font-size:10px;padding:2px 7px;margin-left:4px;background:var(--sur2);border:1px solid var(--bor);border-radius:4px;color:var(--tx3);cursor:pointer;transition:.15s;white-space:nowrap" onmouseenter="this.style.borderColor=\'var(--red)\';this.style.color=\'var(--red)\'" onmouseleave="this.style.borderColor=\'var(--bor)\';this.style.color=\'var(--tx3)\'">🗑️ Tags</button>':'')
        +'</div>'
        +'<div class="sec-drop" id="zone-'+sec.key+'"></div>';
      const zone=block.querySelector('.sec-drop');
      zone.dataset.sec=sec.key;
      _attachSectionDrop(block,zone,sec);
      if(!cards.length){
        zone.innerHTML='<div class="sec-empty">'+t('deck.empty')+'</div>';
      } else if(deckView==='artwork'){
        _renderArtworkGrid(zone,cards,sec);
      } else {
        _renderNormalGrid(zone,cards,sec);
      }
      scroll.appendChild(block);
    });
    counts();
    if(typeof ComboLines!=='undefined'){
      const _dn=document.getElementById('dname')?.value||'default';
      ComboLines.init(_dn);
    }
  }

  function counts(){
    const t=[...deck.main,...deck.extra,...deck.side]
      .reduce((a,c)=>a+getPrice(c),0);
    const el=document.getElementById('dtot');
    if(el) el.textContent=t.toFixed(2)+' €';
  }

  function tab(){}  // kept for compat, no longer used
  function dropList(){}

  /* SAVE / EXPORT / LOAD / CLEAR */
  // ── Délégation vers exports.js ──
  function save()      { if(typeof window.save==='function')      window.save();      else status('⚠ exports.js non chargé','warn'); }
  function exportYDK() { if(typeof window.exportYDK==='function') window.exportYDK(); }
  function exportTXT() { if(typeof window.exportTXT==='function') window.exportTXT(); }
  function exportIMG() { if(typeof window.exportIMG==='function') window.exportIMG(); }
  function exportPDF() { if(typeof window.exportPDF==='function') window.exportPDF(); }


  function loadFile(){ if(typeof window.loadFile==='function') window.loadFile(); }
  function clearSearch(){
    document.getElementById('sin').value='';
    if(window._refilter) window._refilter();
    else { document.getElementById('res-g').innerHTML=''; document.getElementById('res').innerHTML=''; }
  }
  function clear(){
    if(typeof _confirmDialog === 'function'){
      _confirmDialog({
        icon: '/assets/img/favicon.png',
        title: 'Vider le deck ?',
        message: t('decks.cleared'),
        confirmLabel: '🗑 Vider',
        cancelLabel: t('decks.cancel'),
        danger: true,
        onConfirm: () => { _UR.record(); deck={main:[],extra:[],side:[]};render();refreshProba();status('Deck vidé','ok'); }
      });
    } else {
      if(!confirm('Vider le deck ?'))return;
      _UR.record(); deck={main:[],extra:[],side:[]};render();refreshProba();status('Deck vidé','ok');
    }
  }


  function _rehydrateDeckTags(){ if(typeof window._rehydrateDeckTags==='function') window._rehydrateDeckTags(); }
  function loadDeck(n){ if(typeof window.loadDeck==='function') window.loadDeck(n); }

  async function _parseAndLoadYDK(file){ if(typeof window._parseAndLoadYDK==='function') await window._parseAndLoadYDK(file); }
  function importYDK(){ if(typeof window.importYDK==='function') window.importYDK(); }

  /* KEYBOARD */
  document.getElementById('sin').addEventListener('keydown',e=>{if(e.key==='Enter')Search.search(smode);});
  document.getElementById('sin').addEventListener('input',()=>{if(window._refilter)window._refilter();});

  render();
  const _pr=document.getElementById('panel-results');if(_pr)_pr.style.display='flex';
  const _pf=document.getElementById('panel-filters');if(_pf)_pf.style.display='none';
  setView('grid');
  initChips();
  updateFilterVisibility();

  /* ─── RESIZABLE COLUMNS ─── */
  function savePanelWidths(){
    try{
      const search=document.getElementById('pnl-search');
      const det=document.getElementById('p-det');
      if(search&&det){
        localStorage.setItem('ygo_panel_search', search.getBoundingClientRect().width);
        localStorage.setItem('ygo_panel_det',    det.getBoundingClientRect().width);
      }
    }catch(e){}
  }
  function loadPanelWidths(){
    try{
      const sw=parseFloat(localStorage.getItem('ygo_panel_search'));
      const dw=parseFloat(localStorage.getItem('ygo_panel_det'));
      const search=document.getElementById('pnl-search');
      const det=document.getElementById('p-det');
      const layW=document.getElementById('lay')?.clientWidth||window.innerWidth;
      // Clamp to reasonable fraction of current viewport to survive zoom
      if(sw&&sw>160&&search){
        const clamped=Math.min(sw, layW*0.45);
        search.style.width=clamped+'px';search.style.flex='none';
      }
      if(dw&&dw>160&&det){
        const clamped=Math.min(dw, layW*0.35);
        det.style.width=clamped+'px';det.style.flex='none';
      }
    }catch(e){}
  }
  // Re-apply clamped widths on window resize / zoom
  window.addEventListener('resize',()=>{
    const lay=document.getElementById('lay');
    const search=document.getElementById('pnl-search');
    const det=document.getElementById('p-det');
    if(!lay||!search||!det) return;
    const layW=lay.clientWidth;
    const MIN=220;
    // If panels overflow total lay width, shrink proportionally
    const sw=search.getBoundingClientRect().width;
    const dw=det.getBoundingClientRect().width;
    const deckW=layW-sw-dw-10; // 10 = resizers
    if(deckW<MIN){
      // shrink search first, then det
      const avail=layW-MIN-10;
      const ratio=sw/(sw+dw);
      const ns=Math.max(MIN,Math.floor(avail*ratio));
      const nd=Math.max(MIN,avail-ns);
      search.style.width=ns+'px';
      det.style.width=nd+'px';
    }
  });
  function initResizers(){
    const lay=document.getElementById('lay');
    document.querySelectorAll('.resizer').forEach(rs=>{
      let startX,startW1,startW2,p1,p2;
      rs.addEventListener('mousedown',e=>{
        e.preventDefault();
        rs.classList.add('act');
        startX=e.clientX;
        p1=rs.previousElementSibling;
        p2=rs.nextElementSibling;
        startW1=p1.getBoundingClientRect().width;
        startW2=p2.getBoundingClientRect().width;
        document.body.style.cursor='col-resize';
        document.body.style.userSelect='none';
        function onMove(e){
          const dx=e.clientX-startX;
          const nw1=Math.max(160,startW1+dx);
          const nw2=Math.max(160,startW2-dx);
          if(nw1>160&&nw2>160){
            p1.style.width=nw1+'px';p1.style.flex='none';
            p2.style.width=nw2+'px';p2.style.flex='none';
          }
        }
        function onUp(){
          rs.classList.remove('act');
          document.body.style.cursor='';
          document.body.style.userSelect='';
          document.removeEventListener('mousemove',onMove);
          document.removeEventListener('mouseup',onUp);
          savePanelWidths();
        }
        document.addEventListener('mousemove',onMove);
        document.addEventListener('mouseup',onUp);
      });
    });
  }
  initResizers();
  loadPanelWidths();
  // initDeckFileDrop est dans exports.js — appelé via DOMContentLoaded

  return{
    search:(...a)=>Search.search(...a),
    changePage:(...a)=>Search.changePage(...a),
    goFirstPage:()=>Search.goFirstPage(),
    goLastPage:()=>Search.goLastPage(),
    renderPage:(...a)=>Search.renderPage(...a),
    applyAndRender:(...a)=>Search.applyAndRender(...a),
    setMode,setView,zoomSearch,clearSearch,sortDeck,unpin,render,add,tab,save,
    exportYDK,exportTXT,exportIMG,exportPDF,loadFile,importYDK,loadDeck,getDeck:()=>({main:(deck.main||[]).filter(Boolean),extra:(deck.extra||[]).filter(Boolean),side:(deck.side||[]).filter(Boolean)}), _setDeck:(d)=>{deck.main=(d.main||[]).filter(Boolean);deck.extra=(d.extra||[]).filter(Boolean);deck.side=(d.side||[]).filter(Boolean);setTimeout(()=>_UR.reset(),0);}, refreshProba,
    clear,_rm:rm,dropList,setDeckView,mv:moveCard,mvSec:moveToSec,_chart,undo:_UR.undo,redo:_UR.redo
  };
})();
window.A = A;