/**
 * exports.js — Import / Export du Deck Builder
 * YGO Deck Manager
 *
 * Fonctions :
 *   save()             — Sauvegarde localStorage (avec cover auto)
 *   exportYDK()        — Télécharge le deck en .ydk
 *   exportTXT()        — Télécharge la liste en .txt
 *   exportIMG()        — Génère une image .png (artworks + noms)
 *   exportPDF()        — Ouvre la decklist format tournoi KDE (imprimable → PDF)
 *   importYDK()        — Ouvre un sélecteur fichier .ydk / .json
 *   loadFile()         — Ouvre un sélecteur fichier .json
 *   loadDeck(n)        — Charge un deck depuis localStorage
 *   _parseAndLoadYDK() — Parse et charge un File .ydk / .json
 *   _rehydrateDeckTags() — Réapplique les tags depuis _allCardsRef
 *   initDeckFileDrop() — Drag & drop fichier .ydk sur le panneau deck
 *
 * Dépendances globales :
 *   window.A           — App deck (render, getDeck, etc.)  [injecté après init]
 *   window.S           — Storage helpers (sdeck, ldeck)
 *   status(), esc(), imgProxy(), getPrice()
 *   window._activeFmt, window._allCardsRef
 */

/* ═══════════════════════════════════════════════════════
   HELPERS INTERNES
═══════════════════════════════════════════════════════ */

/** Récupère le deck courant via A */
function _getDeck(){ return window.A?.getDeck?.() || {main:[],extra:[],side:[]}; }

/** Grouper les cartes par nom avec quantité */
function _groupCards(arr){
  const m={};
  arr.forEach(c=>{const k=c.name;if(!m[k])m[k]={c,qty:0};m[k].qty++;});
  return Object.values(m);
}

/* ═══════════════════════════════════════════════════════
   SAUVEGARDE
═══════════════════════════════════════════════════════ */

function save(){
  const fmt=window._activeFmt||'';
  if(!fmt){
    status("⚠ Veuillez sélectionner un format avant d'enregistrer",'warn');
    return;
  }
  const deck=_getDeck();
  const n=document.getElementById('dname').value.trim()||'deck';
  const existing=S.ldeck(n)||{};
  // Préserver _cover existante ; si absente, générer depuis la carte de l'archétype principal
  let cover=existing._cover||'';
  if(!cover){
    const mainCards=deck.main||[];
    if(mainCards.length){
      const freq={};
      mainCards.forEach(c=>{const a=c.archetype||'';if(a)freq[a]=(freq[a]||0)+1;});
      const topArch=Object.entries(freq).sort((a,b)=>b[1]-a[1])[0]?.[0]||'';
      const hero=(topArch?mainCards.find(c=>c.archetype===topArch):null)||mainCards[0];
      cover=hero?.card_images?.[0]?.image_url_cropped||'';
    }
  }
  S.sdeck(n,{
    ...existing,
    n, date:new Date().toISOString(), format:fmt,
    main:deck.main, extra:deck.extra, side:deck.side,
    _cover:cover,
  });
  status(`✓ Deck "${n}" sauvegardé`,'ok');
  const _allBtns = document.querySelectorAll('.tb');
  let _deckBtn = null;
  _allBtns.forEach(b => { if(b.textContent.includes('Mes decks')) _deckBtn = b; });
  if(_deckBtn) {
    _deckBtn.style.transition = 'background .2s,color .2s,box-shadow .2s,transform .2s';
    _deckBtn.style.background = '#16a34a';
    _deckBtn.style.color = '#fff';
    _deckBtn.style.boxShadow = '0 0 0 4px rgba(22,163,74,.35)';
    _deckBtn.style.transform = 'scale(1.08)';
    setTimeout(() => { _deckBtn.style.background=''; _deckBtn.style.color=''; _deckBtn.style.boxShadow=''; _deckBtn.style.transform=''; }, 700);
  }
  // Animation pulse sur le bouton "Mes decks"
  
  // Animation pulse sur le bouton "Mes decks"
  const deckBtn = document.querySelector('.tb[onclick*="modal-decks"], .tb[data-action="decks"]');
  const allBtns = document.querySelectorAll('.tb');
  let btn = null;
  allBtns.forEach(b => { if(b.textContent.includes('Mes decks')) btn = b; });
  if(btn) {
    btn.style.transition = 'background .2s, color .2s, box-shadow .2s, transform .2s';
    btn.style.background = '#16a34a';
    btn.style.color = '#fff';
    btn.style.boxShadow = '0 0 0 4px rgba(22,163,74,.35)';
    btn.style.transform = 'scale(1.08)';
    setTimeout(() => {
      btn.style.background = '';
      btn.style.color = '';
      btn.style.boxShadow = '';
      btn.style.transform = '';
    }, 700);
  }
  if(typeof showBanToast==='function') showBanToast('💾 Deck <b>' + n + '</b> sauvegardé avec succès');

  // ── Sauvegarde serveur (si connecté) ──
  _saveDeckToServer(n, fmt, deck);

  // ── Contribution communautaire (opt-in) ──
  if (typeof Contribute !== 'undefined') {
    Contribute.submitDeck({ name: n, format: fmt, main: deck.main, extra: deck.extra, side: deck.side });
  }

  // ── Versionning ──
  if (typeof DeckHistory !== 'undefined') {
    DeckHistory.push(n, { main: deck.main, extra: deck.extra, side: deck.side });
  }
}

/**
 * Sauvegarde le deck sur le serveur si l'utilisateur est connecté.
 * Construit un snapshot des tags depuis _allCardsRef.
 * Met à jour l'affichage du lien de partage sans bloquer l'UI.
 */
async function _saveDeckToServer(name, format, deck) {
  try {
    // Vérifier si connecté
    const me = await fetch('/api/auth?action=me', { credentials: 'include' }).then(r => r.json()).catch(() => null);
    if (!me || !me.logged) return;

    // Snapshot des tags : { cardId: ['starter', 'handtrap', ...] }
    const tagsSnapshot = {};
    const allCards = window._allCardsRef || [];
    const allDeckCards = [...(deck.main || []), ...(deck.extra || []), ...(deck.side || [])];
    allDeckCards.forEach(c => {
      if (c && c._tags && c._tags.length && c.id) {
        tagsSnapshot[c.id] = c._tags.slice();
      }
    });
    // Aussi depuis _allCardsRef pour les cartes qui peuvent avoir des tags là
    const deckIds = new Set(allDeckCards.map(c => c?.id).filter(Boolean));
    allCards.forEach(c => {
      if (c && deckIds.has(c.id) && c._tags && c._tags.length) {
        if (!tagsSnapshot[c.id]) tagsSnapshot[c.id] = c._tags.slice();
      }
    });

    // Cover : première carte du main deck
    const coverCard = (deck.main || [])[0];
    const coverUrl  = coverCard?.card_images?.[0]?.image_url_cropped
                    || coverCard?.card_images?.[0]?.image_url
                    || '';

    // Archétype principal
    const freq = {};
    (deck.main || []).forEach(c => { const a = c?.archetype || ''; if (a) freq[a] = (freq[a] || 0) + 1; });
    const archetype = Object.entries(freq).sort((a, b) => b[1] - a[1])[0]?.[0] || '';

    const payload = {
      name,
      format,
      main:          (deck.main  || []).map(c => c.id),
      extra:         (deck.extra || []).map(c => c.id),
      side:          (deck.side  || []).map(c => c.id),
      tags_snapshot: Object.keys(tagsSnapshot).length ? tagsSnapshot : null,
      cover_url:     coverUrl,
      archetype,
      is_public:     window._deckIsPublic ? 1 : 0, // contrôlé par le bouton 🔒/🌐 dans la topbar
      // ── Envoi du share_code courant pour permettre l'UPDATE au lieu de créer un nouveau deck ──
      share_code:    window._currentShareCode || null,
    };

    console.log('[save] Payload envoyé:', { name: payload.name, share_code: payload.share_code, _currentShareCode: window._currentShareCode });

    const res  = await fetch('/api/deck?action=save_deck', {
      method:      'POST',
      credentials: 'include',
      headers:     { 'Content-Type': 'application/json' },
      body:        JSON.stringify(payload),
    });
    const data = await res.json();

    console.log('[save] Réponse API:', { ok: data.ok, share_code: data.share_code, deck_id: data.deck_id, error: data.error });

    if (data.ok && data.share_url) {
      _updateShareLink(data.share_url, data.share_code);
    }
  } catch (e) {
    console.info('[save] Sauvegarde serveur ignorée:', e.message);
  }
}

/**
 * Met à jour l'URL de la page avec le share_code du deck sauvegardé
 * et stocke l'URL pour pouvoir la copier depuis le menu export.
 */
function _updateShareLink(shareUrl, shareCode) {
  // Changer l'URL de la page sans recharger (history.replaceState)
  try {
    window.history.replaceState({}, '', '/builder/' + shareCode);
  } catch(e) {}
  // Stocker pour _exportShareLink
  window._currentShareUrl  = shareUrl;
  window._currentShareCode = shareCode;
}

/**
 * Copie le lien de partage dans le presse-papier (appelé depuis le menu export).
 */
function _exportShareLink() {
  const url = window._currentShareUrl;
  if (!url) {
    // Pas encore sauvegardé sur le serveur — sauvegarder d'abord
    if (typeof window.save === 'function') {
      window.save();
      setTimeout(() => {
        if (window._currentShareUrl) {
          navigator.clipboard.writeText(window._currentShareUrl);
          if (typeof showBanToast === 'function') showBanToast('🔗 Lien copié : <b>' + window._currentShareUrl + '</b>');
        }
      }, 1500);
    } else {
      if (typeof status === 'function') status("⚠ Sauvegarde le deck d'abord", 'warn');
    }
    return;
  }
  navigator.clipboard.writeText(url).then(() => {
    if (typeof showBanToast === 'function') showBanToast('🔗 Lien copié : <b>' + url + '</b>');
    else if (typeof status === 'function') status('🔗 Lien copié !', 'ok');
  });
}

window._saveDeckToServer  = _saveDeckToServer;
window._updateShareLink   = _updateShareLink;
window._exportShareLink   = _exportShareLink;

/* ═══════════════════════════════════════════════════════
   EXPORT YDK
═══════════════════════════════════════════════════════ */

function exportYDK(){
  const deck=_getDeck();
  const n=document.getElementById('dname').value.trim()||'deck';
  let t=`#created by YGO Deck Manager\n#main\n`;
  deck.main.forEach(c=>t+=`${c.id}\n`);
  t+=`#extra\n`;deck.extra.forEach(c=>t+=`${c.id}\n`);
  t+=`!side\n`;deck.side.forEach(c=>t+=`${c.id}\n`);
  const a=document.createElement('a');
  a.href='data:text/plain;charset=utf-8,'+encodeURIComponent(t);
  a.download=n+'.ydk';a.click();
  status(`✓ "${n}.ydk" téléchargé`,'ok');
}

/* ═══════════════════════════════════════════════════════
   EXPORT TXT (bloc-notes)
═══════════════════════════════════════════════════════ */

function exportTXT(){
  const deck=_getDeck();
  const n=document.getElementById('dname').value.trim()||'deck';
  const fmt=(arr)=>_groupCards(arr).map(({c,qty})=>`${qty}x ${c._frName||c.name}`).join('\n');
  let t='';
  t+=`MAIN DECK (${deck.main.length})\n${'─'.repeat(30)}\n${fmt(deck.main)}\n`;
  if(deck.extra.length) t+=`\nEXTRA DECK (${deck.extra.length})\n${'─'.repeat(30)}\n${fmt(deck.extra)}\n`;
  if(deck.side.length)  t+=`\nSIDE DECK (${deck.side.length})\n${'─'.repeat(30)}\n${fmt(deck.side)}\n`;
  const a=document.createElement('a');
  a.href='data:text/plain;charset=utf-8,'+encodeURIComponent(t.trim());
  a.download=n+'.txt';a.click();
  status(`✓ "${n}.txt" téléchargé`,'ok');
}

/* ═══════════════════════════════════════════════════════
   EXPORT IMAGE PNG (artworks + noms)
═══════════════════════════════════════════════════════ */

async function exportIMG(){
  const deck=_getDeck();
  const n=document.getElementById('dname').value.trim()||'deck';
  const SCALE=2;
  const COLS=10, ART_W=72*SCALE, ART_H=72*SCALE, NAME_H=38*SCALE, CELL_H=ART_H+NAME_H;
  const PAD=18*SCALE, GAP=6*SCALE, SEC_HDR=32*SCALE;
  const HEADER_H=100*SCALE; // Header grand pour logo bien visible
  const sections=[
    {label:'MAIN DECK',  cards:deck.main,  color:'#7b9ff9', colorDark:'#1a2040'},
    {label:'EXTRA DECK', cards:deck.extra, color:'#c084fc', colorDark:'#22103a'},
    {label:'SIDE DECK',  cards:deck.side,  color:'#34d399', colorDark:'#0a2520'},
  ].filter(s=>s.cards.length);

  let totalH=HEADER_H+PAD;
  sections.forEach(s=>{
    totalH+=SEC_HDR+Math.ceil(s.cards.length/COLS)*(CELL_H+GAP)+PAD;
  });
  const W=PAD*2+COLS*(ART_W+GAP)-GAP;

  const canvas=document.createElement('canvas');
  canvas.width=W; canvas.height=totalH;
  const ctx=canvas.getContext('2d');

  // ── Fond dégradé sombre premium ──
  const bgGrad=ctx.createLinearGradient(0,0,W,totalH);
  bgGrad.addColorStop(0,'#0d0b18');
  bgGrad.addColorStop(1,'#090710');
  ctx.fillStyle=bgGrad;
  ctx.fillRect(0,0,W,totalH);

  // ── Micro grille de points (texture) ──
  ctx.fillStyle='rgba(123,159,249,0.04)';
  const DOT=24*SCALE;
  for(let dx=0;dx<W;dx+=DOT) for(let dy=0;dy<totalH;dy+=DOT){
    ctx.beginPath(); ctx.arc(dx,dy,SCALE*.6,0,Math.PI*2); ctx.fill();
  }

  // ── HEADER — logo texte + deck name + URL ──
  // Fond header
  const hGrad=ctx.createLinearGradient(0,0,W,HEADER_H);
  hGrad.addColorStop(0,'rgba(123,159,249,0.12)');
  hGrad.addColorStop(1,'rgba(123,159,249,0.03)');
  ctx.fillStyle=hGrad;
  ctx.fillRect(0,0,W,HEADER_H);
  // Ligne de séparation
  const lineGrad=ctx.createLinearGradient(0,0,W,0);
  lineGrad.addColorStop(0,'transparent');
  lineGrad.addColorStop(0.3,'rgba(123,159,249,0.4)');
  lineGrad.addColorStop(0.7,'rgba(167,139,250,0.4)');
  lineGrad.addColorStop(1,'transparent');
  ctx.fillStyle=lineGrad;
  ctx.fillRect(0,HEADER_H-SCALE,W,SCALE);

  // ── Logo centré + nom du deck en dessous ──
  const _logoImg = new Image();
  _logoImg.crossOrigin = 'anonymous';
  await new Promise(res => {
    _logoImg.onload = () => {
      const logoH = HEADER_H * 0.52;
      const logoW = logoH * (_logoImg.naturalWidth / _logoImg.naturalHeight);
      ctx.drawImage(_logoImg, (W - logoW) / 2, HEADER_H * 0.06, logoW, logoH);
      res();
    };
    _logoImg.onerror = () => {
      ctx.font=`900 ${20*SCALE}px Arial,sans-serif`;
      ctx.textAlign='center';
      const g=ctx.createLinearGradient(W/2-120*SCALE,0,W/2+120*SCALE,0);
      g.addColorStop(0,'#7b9ff9'); g.addColorStop(1,'#c084fc');
      ctx.fillStyle=g;
      ctx.fillText('FUWALAB', W/2, HEADER_H*0.5);
      res();
    };
    _logoImg.src = '/assets/img/logo.png';
  });
  // Nom du deck sous le logo
  ctx.font=`bold ${12*SCALE}px Arial,sans-serif`;
  ctx.textAlign='center';
  ctx.fillStyle='rgba(255,255,255,0.85)';
  ctx.fillText(n.toUpperCase(), W/2, HEADER_H*0.82);
  // URL à droite
  ctx.font=`500 ${9*SCALE}px Arial,sans-serif`;
  ctx.textAlign='right';
  ctx.fillStyle='rgba(123,159,249,0.6)';
  ctx.fillText('fuwalab.fr', W-PAD, HEADER_H*0.82);

  // Format actif (sous le nom)
  const fmt=(window._activeFmt||'').toUpperCase();
  if(fmt){
    ctx.font=`700 ${8*SCALE}px Arial,sans-serif`;
    ctx.textAlign='center';
    ctx.fillStyle='rgba(167,139,250,0.6)';
    ctx.fillText(fmt,W/2,HEADER_H*0.94);
  }
  ctx.textAlign='left';

  const loadImg=(url)=>new Promise(res=>{
    if(!url){res(null);return;}
    const img=new Image(); img.crossOrigin='anonymous';
    img.onload=()=>res(img); img.onerror=()=>res(null);
    img.src=url;
  });

  (async()=>{
    status('⏳ Génération de l\'image…');
    let y=HEADER_H+PAD;
    for(const sec of sections){
      // Header section — fond coloré avec coins arrondis
      const R=8*SCALE;
      ctx.fillStyle=sec.colorDark;
      ctx.beginPath();
      ctx.roundRect(PAD,y,W-PAD*2,SEC_HDR-4,R);
      ctx.fill();
      // Bordure gauche colorée
      ctx.fillStyle=sec.color;
      ctx.beginPath();
      ctx.roundRect(PAD,y,4*SCALE,SEC_HDR-4,[R,0,0,R]);
      ctx.fill();
      // Texte section (gauche)
      ctx.fillStyle=sec.color;
      ctx.font=`900 ${11*SCALE}px Arial,sans-serif`;
      ctx.letterSpacing=`${2*SCALE}px`;
      ctx.fillText(sec.label,PAD+12*SCALE,y+SEC_HDR-10*SCALE);
      ctx.letterSpacing='0px';
      // Compteur à droite — grand et bien visible
      const countStr=String(sec.cards.length);
      ctx.font=`900 ${16*SCALE}px Arial,sans-serif`;
      ctx.textAlign='right';
      ctx.fillStyle=sec.color;
      ctx.globalAlpha=0.9;
      ctx.fillText(countStr,W-PAD-12*SCALE,y+SEC_HDR-8*SCALE);
      ctx.globalAlpha=1;
      ctx.textAlign='left';
      y+=SEC_HDR;

      for(let i=0;i<sec.cards.length;i++){
        const c=sec.cards[i];
        const col=i%COLS, row=Math.floor(i/COLS);
        const x=PAD+col*(ART_W+GAP), cy=y+row*(CELL_H+GAP);

        // Fond cellule sombre
        ctx.fillStyle='rgba(20,18,32,0.8)';
        ctx.beginPath();
        if(ctx.roundRect) ctx.roundRect(x,cy,ART_W,CELL_H,4*SCALE);
        else ctx.rect(x,cy,ART_W,CELL_H);
        ctx.fill();

        // Artwork croppé avec fallback
        const croppedUrl=imgProxy(c.card_images?.[0]?.image_url_cropped||'');
        const fallbackUrl=imgProxy(c.card_images?.[0]?.image_url_small||'');
        let img=null;
        if(croppedUrl) img=await loadImg(croppedUrl);
        if(!img&&fallbackUrl) img=await loadImg(fallbackUrl);

        if(img){
          ctx.drawImage(img,x,cy,ART_W,ART_H);
        } else {
          ctx.fillStyle='#ccc'; ctx.fillRect(x,cy,ART_W,ART_H);
          ctx.fillStyle='#888'; ctx.font=`${9*SCALE}px Arial`; ctx.textAlign='center';
          ctx.fillText('?',x+ART_W/2,cy+ART_H/2+3*SCALE); ctx.textAlign='left';
        }

        // Nom : wrapping intelligent sur plusieurs lignes, jamais croppé
        const cardName=c._frName||c.name||'';
        ctx.fillStyle='rgba(220,220,240,0.9)';
        ctx.textAlign='center';

        // Découper en mots
        const words=cardName.split(' ');
        const maxW=ART_W-6*SCALE;

        // Trouver la meilleure combinaison taille/lignes
        let bestFontSize=13*SCALE, bestLines=[cardName];
        outer: for(let fs=13*SCALE; fs>=7*SCALE; fs-=SCALE){
          ctx.font=`bold ${fs}px Arial,sans-serif`;
          const lineH=fs*1.25;
          // Essayer 1 ligne
          if(ctx.measureText(cardName).width<=maxW){
            bestFontSize=fs; bestLines=[cardName]; break outer;
          }
          // Essayer 2 lignes - trouver la meilleure coupure
          for(let cut=1;cut<words.length;cut++){
            const l1=words.slice(0,cut).join(' ');
            const l2=words.slice(cut).join(' ');
            if(ctx.measureText(l1).width<=maxW && ctx.measureText(l2).width<=maxW && lineH*2<=NAME_H-4*SCALE){
              bestFontSize=fs; bestLines=[l1,l2]; break outer;
            }
          }
          // Essayer 3 lignes
          for(let c1=1;c1<words.length-1;c1++){
            for(let c2=c1+1;c2<words.length;c2++){
              const l1=words.slice(0,c1).join(' ');
              const l2=words.slice(c1,c2).join(' ');
              const l3=words.slice(c2).join(' ');
              if(ctx.measureText(l1).width<=maxW && ctx.measureText(l2).width<=maxW && ctx.measureText(l3).width<=maxW && lineH*3<=NAME_H-4*SCALE){
                bestFontSize=fs; bestLines=[l1,l2,l3]; break outer;
              }
            }
          }
        }
        // Fallback : forcer sur 2 lignes même si légèrement large
        if(bestLines.length===1 && ctx.measureText(cardName).width>maxW){
          const mid=Math.ceil(words.length/2);
          bestLines=[words.slice(0,mid).join(' '), words.slice(mid).join(' ')];
        }

        ctx.font=`bold ${bestFontSize}px Arial,sans-serif`;
        const lineH=bestFontSize*1.3;
        const totalTextH=lineH*bestLines.length;
        const startY=cy+ART_H+(NAME_H-totalTextH)/2+lineH*0.85;
        bestLines.forEach((line,idx)=>{
          ctx.fillText(line, x+ART_W/2, startY+idx*lineH);
        });
        ctx.textAlign='left';

        // Bordure subtile
        ctx.strokeStyle='rgba(123,159,249,0.15)'; ctx.lineWidth=SCALE*.5;
        if(ctx.roundRect){
          ctx.beginPath(); ctx.roundRect(x,cy,ART_W,CELL_H,4*SCALE); ctx.stroke();
        } else { ctx.strokeRect(x,cy,ART_W,CELL_H); }
      }
      y+=Math.ceil(sec.cards.length/COLS)*(CELL_H+GAP)+PAD;
    }
    // ── Footer watermark ──
    const footY=totalH-16*SCALE;
    ctx.font=`${7*SCALE}px Arial,sans-serif`;
    ctx.textAlign='center';
    ctx.fillStyle='rgba(123,159,249,0.2)';
    ctx.fillText('Généré par FUWALAB · fuwalab.fr',W/2,footY);
    ctx.textAlign='left';

    const a=document.createElement('a');
    a.href=canvas.toDataURL('image/png');
    a.download=n+'.png'; a.click();
    status(`✓ "${n}.png" téléchargé`,'ok');
  })();
}

/* ═══════════════════════════════════════════════════════
   EXPORT PDF TOURNOI (format KDE)
═══════════════════════════════════════════════════════ */

function exportPDF(){
  const deck=_getDeck();
  const monsters=_groupCards(deck.main.filter(c=>!c.type?.toLowerCase().includes('spell')&&!c.type?.toLowerCase().includes('trap')));
  const spells  =_groupCards(deck.main.filter(c=>c.type?.toLowerCase().includes('spell')));
  const traps   =_groupCards(deck.main.filter(c=>c.type?.toLowerCase().includes('trap')));
  const extra   =_groupCards(deck.extra);
  const side    =_groupCards(deck.side);
  const ROW=18;

  const html=`<!DOCTYPE html><html><head><meta charset="utf-8">
<title>Decklist</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
@page{size:A4;margin:10mm}
body{font-family:Arial,sans-serif;font-size:7pt;background:#fff;color:#000;padding:8mm}
.header-box{border:1.5px solid #000;padding:2mm;margin-bottom:2mm;display:flex;gap:3mm;align-items:flex-start}
.header-left{flex:1;font-size:7pt;font-weight:bold;text-align:center;border-right:1px solid #aaa;padding-right:3mm}
.main-table{width:100%;border-collapse:collapse;margin-bottom:2mm}
.main-table th{background:#9aa0b0;color:#000;font-size:7.5pt;font-weight:bold;text-align:center;padding:1.5mm;border:1px solid #666}
.main-table td{border:1px solid #aaa;padding:.8mm 1.5mm;height:${ROW}px;font-size:7pt}
.main-table td.qty{width:18px;text-align:center;background:#dde0e8;border-right:1px solid #aaa}
.main-table td.name{background:#e8eaf0}
.main-table tr.total-row td{background:#9aa0b0;font-weight:bold;font-size:7pt;padding:1mm 2mm}
.bottom-wrap{display:grid;grid-template-columns:1fr 1fr 1fr;gap:2mm;margin-top:2mm}
.bottom-section{border:1px solid #aaa}
.bottom-section .sec-th{background:#9aa0b0;font-size:7.5pt;font-weight:bold;text-align:center;padding:1.5mm;border-bottom:1px solid #666;display:block}
.bottom-section table{width:100%;border-collapse:collapse}
.bottom-section td{border-bottom:1px solid #ddd;padding:.8mm 1.5mm;height:${ROW}px;font-size:7pt}
.bottom-section td.qty{width:18px;text-align:center;background:#dde0e8;border-right:1px solid #aaa}
.bottom-section td.name{background:#e8eaf0}
.judge-box{border:1px solid #aaa;padding:2mm;font-size:7pt}
.jlbl{font-weight:bold;font-size:7pt;background:#9aa0b0;padding:1mm 2mm;display:block;margin-bottom:1mm}
.judge-field{border:1px solid #aaa;min-height:8mm;margin-bottom:1mm;padding:1mm;background:#f0f0f0;font-size:7pt}
.judge-row{display:flex;gap:2mm;margin-bottom:1mm}
.jf{flex:1;border:1px solid #aaa;min-height:6mm;padding:1mm;background:#f0f0f0;font-size:6.5pt}
.jlbl2{font-size:6pt;font-weight:bold}
.konami{text-align:right;font-size:20pt;font-weight:900;color:#cc0000;font-family:Arial Black,sans-serif;margin-top:2mm}
.no-print{text-align:center;padding:8px;margin-top:8px}
@media print{.no-print{display:none}body{padding:0}}
</style></head><body>

<!-- HEADER -->
<div class="header-box">
  <div class="header-left">
    Please write all card names completely and legibly.<br>
    Please include the quantity for each card.
  </div>
  <div style="flex:2;font-size:7pt">
    <table style="width:100%;border-collapse:collapse">
      <tr>
        <td style="border:1px solid #aaa;padding:1mm 2mm;background:#e8e8e8;font-weight:bold;width:28%">First &amp; Middle Name(s):</td>
        <td style="border:1px solid #aaa;padding:1mm 2mm" colspan="3"></td>
        <td style="border:1px solid #aaa;padding:1mm 2mm;background:#e8e8e8;font-weight:bold;white-space:nowrap">Judge Use Only:</td>
        <td style="border:1px solid #aaa;padding:1mm 2mm;text-align:center;font-weight:bold;width:8mm">M</td>
        <td style="border:1px solid #aaa;padding:1mm 2mm;width:8mm"></td>
        <td style="border:1px solid #aaa;padding:1mm 2mm;text-align:center;font-weight:bold;width:8mm">S</td>
        <td style="border:1px solid #aaa;padding:1mm 2mm;width:8mm"></td>
        <td style="border:1px solid #aaa;padding:1mm 2mm;text-align:center;font-weight:bold;width:8mm">E</td>
        <td style="border:1px solid #aaa;padding:1mm 2mm;width:8mm"></td>
        <td rowspan="3" style="border:1px solid #aaa;padding:1mm 2mm;text-align:center;font-size:6pt;vertical-align:top;width:18mm">Last Name Initial</td>
      </tr>
      <tr>
        <td style="border:1px solid #aaa;padding:1mm 2mm;background:#e8e8e8;font-weight:bold">Last Name(s):</td>
        <td style="border:1px solid #aaa;padding:1mm 2mm" colspan="3"></td>
        <td style="border:1px solid #aaa;padding:1mm 2mm;font-size:6.5pt">Event Date:</td>
        <td style="border:1px solid #aaa;padding:1mm 2mm;text-align:center">MM</td>
        <td style="border:1px solid #aaa;padding:1mm 2mm;text-align:center">/</td>
        <td style="border:1px solid #aaa;padding:1mm 2mm;text-align:center">DD</td>
        <td style="border:1px solid #aaa;padding:1mm 2mm;text-align:center">/</td>
        <td style="border:1px solid #aaa;padding:1mm 2mm;text-align:center" colspan="2">YYYY</td>
      </tr>
      <tr>
        <td style="border:1px solid #aaa;padding:1mm 2mm;font-size:6.5pt" colspan="4">CARD GAME ID:</td>
        <td style="border:1px solid #aaa;padding:1mm 2mm;font-size:6.5pt">Country of Residency:</td>
        <td style="border:1px solid #aaa;padding:1mm 2mm" colspan="4"></td>
        <td style="border:1px solid #aaa;padding:1mm 2mm;font-size:6.5pt" colspan="2">Main Deck Total: ${deck.main.length}</td>
      </tr>
      <tr>
        <td style="border:1px solid #aaa;padding:1mm 2mm;font-size:6.5pt" colspan="4"></td>
        <td style="border:1px solid #aaa;padding:1mm 2mm;font-size:6.5pt">Event Name:</td>
        <td style="border:1px solid #aaa;padding:1mm 2mm" colspan="7"></td>
      </tr>
    </table>
  </div>
</div>

<!-- MAIN : Monsters / Spells / Traps -->
<table class="main-table">
  <thead><tr>
    <th colspan="2">MONSTER CARDS</th>
    <th colspan="2">SPELL CARDS</th>
    <th colspan="2">TRAP CARDS</th>
  </tr></thead>
  <tbody>
    ${(()=>{
      const max=Math.max(monsters.length,spells.length,traps.length,12);
      let rows='';
      for(let i=0;i<max;i++){
        const m=monsters[i],s=spells[i],t=traps[i];
        rows+=`<tr>
          <td class="qty">${m?m.qty:''}</td><td class="name">${m?esc(m.c.name):''}</td>
          <td class="qty">${s?s.qty:''}</td><td class="name">${s?esc(s.c.name):''}</td>
          <td class="qty">${t?t.qty:''}</td><td class="name">${t?esc(t.c.name):''}</td>
        </tr>`;
      }
      return rows;
    })()}
    <tr class="total-row">
      <td colspan="2">&lt;&lt;&lt; TOTAL MONSTER CARDS: ${monsters.reduce((a,x)=>a+x.qty,0)}</td>
      <td colspan="2">&lt;&lt;&lt; TOTAL SPELL CARDS: ${spells.reduce((a,x)=>a+x.qty,0)}</td>
      <td colspan="2">&lt;&lt;&lt; TOTAL TRAP CARDS: ${traps.reduce((a,x)=>a+x.qty,0)}</td>
    </tr>
  </tbody>
</table>

<!-- BOTTOM : Side / Extra / Judge -->
<div class="bottom-wrap">
  <div class="bottom-section">
    <span class="sec-th">SIDE DECK</span>
    <table>
      ${(()=>{let r='';for(let i=0;i<15;i++){const x=side[i];r+=`<tr><td class="qty">${x?x.qty:''}</td><td class="name">${x?esc(x.c.name):''}</td></tr>`;}return r;})()}
      <tr><td colspan="2" style="background:#9aa0b0;font-weight:bold;padding:1mm 2mm">&lt;&lt;&lt; TOTAL SIDE DECK: ${side.reduce((a,x)=>a+x.qty,0)}</td></tr>
    </table>
  </div>
  <div class="bottom-section">
    <span class="sec-th">EXTRA DECK</span>
    <table>
      ${(()=>{let r='';for(let i=0;i<15;i++){const x=extra[i];r+=`<tr><td class="qty">${x?x.qty:''}</td><td class="name">${x?esc(x.c.name):''}</td></tr>`;}return r;})()}
      <tr><td colspan="2" style="background:#9aa0b0;font-weight:bold;padding:1mm 2mm">&lt;&lt;&lt; TOTAL EXTRA DECK: ${extra.reduce((a,x)=>a+x.qty,0)}</td></tr>
    </table>
  </div>
  <div>
    <div class="judge-box">
      <span class="jlbl">For Judge Use Only</span>
      <div class="judge-row"><div class="jf"><div class="jlbl2">Deck List Checked?</div></div></div>
      <div class="judge-row">
        <div class="jf"><div class="jlbl2">Judge Initials:</div></div>
        <div class="jf"><div class="jlbl2">Infraction:</div></div>
      </div>
      <div class="judge-field"><span style="font-size:6pt;font-weight:bold">Description:</span></div>
      <div class="judge-row"><div class="jf"><div class="jlbl2">Deck Check Round:</div></div></div>
      <div class="judge-row">
        <div class="jf"><div class="jlbl2">Judge Initials:</div></div>
        <div class="jf"><div class="jlbl2">Infraction:</div></div>
      </div>
      <div class="judge-field"><span style="font-size:6pt;font-weight:bold">Description:</span></div>
      <div class="judge-row"><div class="jf"><div class="jlbl2">Deck Check Round:</div></div></div>
      <div class="judge-row">
        <div class="jf"><div class="jlbl2">Judge Initials:</div></div>
        <div class="jf"><div class="jlbl2">Infraction:</div></div>
      </div>
      <div class="judge-field"><span style="font-size:6pt;font-weight:bold">Description:</span></div>
    </div>
    <div class="konami">KONAMI</div>
  </div>
</div>

<div class="no-print">
  <button onclick="window.print()" style="padding:8px 24px;background:#cc0000;color:#fff;border:none;border-radius:6px;font-size:13px;cursor:pointer;font-weight:bold">🖨 Imprimer / Enregistrer en PDF</button>
</div>
</body></html>`;

  const w=window.open('','_blank');
  if(w){ w.document.write(html); w.document.close(); }
  status('✓ Decklist KDE ouverte — Imprimer → Enregistrer en PDF','ok');
}

/* ═══════════════════════════════════════════════════════
   IMPORT JSON
═══════════════════════════════════════════════════════ */

function loadFile(){
  const inp=document.createElement('input');inp.type='file';inp.accept='.json';
  inp.onchange=async e=>{
    try{
      const d=JSON.parse(await e.target.files[0].text());
      window.A._setDeck({main:d.main||[],extra:d.extra||[],side:d.side||[]});
      if(d.n)document.getElementById('dname').value=d.n;
      window.A.render();
      status(`✓ Deck "${d.n||'?'}" chargé`,'ok');
    }catch{status('❌ Fichier invalide','err');}
  };inp.click();
}

/* ═══════════════════════════════════════════════════════
   RÉHYDRATATION TAGS
═══════════════════════════════════════════════════════ */

function _rehydrateDeckTags(){
  const deck=_getDeck();
  // Lire les tags directement depuis localStorage — indépendant de _allCardsRef
  let savedTags = {};
  try { savedTags = JSON.parse(localStorage.getItem('ygo_card_tags') || '{}'); } catch(_){}

  const all=window._allCardsRef||[];
  const idMap=new Map(all.map(c=>[c.id,c]));

  ['main','extra','side'].forEach(sec=>{
    deck[sec].forEach(c=>{
      const ref=idMap.get(c.id);
      // 1) Tags depuis _allCardsRef si disponible
      if(ref){
        if(ref._tags&&ref._tags.length){ c._tags=ref._tags.slice(); c._staple=ref._staple||false; }
        if(ref._consistanceCoeff) c._consistanceCoeff=ref._consistanceCoeff;
        if(!c.md_rarity) c.md_rarity = ref.md_rarity || window._mdRarity?.[c.id] || '';
        if(!c.genesys_points) c.genesys_points = ref.genesys_points || 0;
      } else {
        if(!c.md_rarity) c.md_rarity = window._mdRarity?.[c.id] || '';
      }
      // 2) Fallback : si toujours pas de tags, lire le localStorage directement
      if(!c._tags||!c._tags.length){
        const saved = savedTags[String(c.id)] || savedTags[c.id];
        if(saved){
          const tags = Array.isArray(saved) ? saved : (saved.tags || []);
          if(tags.length){ c._tags=tags.slice(); if(tags.includes('staple')) c._staple=true; }
          if(saved.consistanceCoeff) c._consistanceCoeff=saved.consistanceCoeff;
        }
      }
    });
  });
}

/* ═══════════════════════════════════════════════════════
   CHARGEMENT DECK SAUVEGARDÉ
═══════════════════════════════════════════════════════ */

function loadDeck(n){
  const d=S.ldeck(n);
  if(!d){status('❌ Deck introuvable','err');return;}
  // Charger les combos du bon deck AVANT render (qui appellera init())
  if(typeof ComboLines !== 'undefined') ComboLines.load(n);
  window.A._setDeck({main:d.main||[],extra:d.extra||[],side:d.side||[]});
  document.getElementById('dname').value=d.n||n;
  
  // Restaurer le format du deck
  if(d.format) {
    window._activeFmt = d.format;
    localStorage.setItem('ygo_active_fmt', d.format);
    // Next.js : sélectionner via data-fmt au lieu de onclick
    const pillBtn = document.querySelector(`.fmt-pill[data-fmt="${d.format}"]`);
    if(pillBtn) {
      document.querySelectorAll('.fmt-pill').forEach(b=>b.classList.remove('on'));
      pillBtn.classList.add('on');
    }
    if(typeof _updateBanlistVisibility === 'function') _updateBanlistVisibility(d.format);
    if(typeof renderActivePills === 'function') renderActivePills();
  } else {
    if(typeof showFormatChoiceModal === 'function') {
      showFormatChoiceModal().then(fmt => {
        if(fmt) {
          window._activeFmt = fmt;
          localStorage.setItem('ygo_active_fmt', fmt);
          const pillBtn = document.querySelector(`.fmt-pill[data-fmt="${fmt}"]`);
          if(pillBtn) {
            document.querySelectorAll('.fmt-pill').forEach(b=>b.classList.remove('on'));
            pillBtn.classList.add('on');
          }
          window.A.render();
        }
      });
    }
  }
  
  _rehydrateDeckTags();
  window.A.render();
  if(typeof refreshProba==='function') refreshProba();
  const pc = document.getElementById('proba-content');
  if(pc) pc.innerHTML = '';
  const cp = document.getElementById('stats-tab-combos');
  if(cp) cp.innerHTML = '';

  status('✓ Deck "'+n+'" chargé','ok');
  if(typeof DeckHistory!=='undefined') DeckHistory.initForDeck(n);
}


/* ═══════════════════════════════════════════════════════
   CHARGER UN DECK PARTAGÉ (depuis BuilderWithDeck)
   Les tags du créateur sont appliqués sur les cartes
   UNIQUEMENT si l'utilisateur n'a pas déjà ses propres tags.
   Les tags de l'utilisateur local ont toujours la priorité.
═══════════════════════════════════════════════════════ */
function loadDeckFromData(deckData) {
  if (!deckData) return;
  // Attendre que window.A ET _allCardsRef soient prêts
  if (!window.A || !window._allCardsRef || !window._allCardsRef.length) {
    setTimeout(() => loadDeckFromData(deckData), 400);
    return;
  }

  const cardIds = {
    main:  (deckData.main  || []),
    extra: (deckData.extra || []),
    side:  (deckData.side  || []),
  };

  // Résoudre les IDs en objets carte depuis _allCardsRef
  function resolveIds(ids) {
    const ref = window._allCardsRef || [];
    const map = new Map(ref.map(c => [c.id, c]));
    const out = [];
    for (const id of ids) {
      const c = map.get(Number(id));
      if (c) out.push(c);
    }
    return out;
  }

  // Tags snapshot du créateur : { cardId: ['starter', ...] }
  const creatorTags = deckData.tags_snapshot || {};

  // Tags locaux de l'utilisateur (localStorage)
  let userTags = {};
  try {
    const saved = JSON.parse(localStorage.getItem('ygo_card_tags') || '{}');
    userTags = saved;
  } catch {}

  // Appliquer les tags créateur sur les cartes uniquement si l'utilisateur
  // n'a pas déjà ses propres tags pour cette carte
  function applyCreatorTags(cards) {
    cards.forEach(c => {
      if (!c) return;
      const hasUserTags = userTags[c.id] || userTags[String(c.id)];
      if (hasUserTags) return; // priorité aux tags utilisateur
      const creatorCardTags = creatorTags[c.id] || creatorTags[String(c.id)];
      if (creatorCardTags && Array.isArray(creatorCardTags) && creatorCardTags.length) {
        // Appliquer temporairement SANS sauvegarder en localStorage
        c._tags_from_creator = true; // marker pour ne pas sauvegarder
        c._tags = creatorCardTags.slice();
      }
    });
  }

  const mainCards  = resolveIds(cardIds.main);
  const extraCards = resolveIds(cardIds.extra);
  const sideCards  = resolveIds(cardIds.side);

  applyCreatorTags(mainCards);
  applyCreatorTags(extraCards);
  applyCreatorTags(sideCards);

  window.A._setDeck({ main: mainCards, extra: extraCards, side: sideCards });

  // Nom du deck
  const nameEl = document.getElementById('dname');
  if (nameEl && deckData.name) nameEl.value = deckData.name;

  // Format
  if (deckData.format) {
    window._activeFmt = deckData.format;
    localStorage.setItem('ygo_active_fmt', deckData.format);
    document.querySelectorAll('.fmt-pill').forEach(b => b.classList.remove('on'));
    const pill = document.querySelector(`.fmt-pill[data-fmt="${deckData.format}"]`);
    if (pill) pill.classList.add('on');
    if (typeof _updateBanlistVisibility === 'function') _updateBanlistVisibility(deckData.format);
  }

  // Afficher le lien de partage si disponible
  if (deckData.share_url && typeof _updateShareLink === 'function') {
    _updateShareLink(deckData.share_url, deckData.share_code);
  }

  window.A.render();
  if (typeof refreshProba === 'function') refreshProba();
  const pc = document.getElementById('proba-content');
  if (pc) pc.innerHTML = '';

  status(`✓ Deck "${deckData.name}" chargé`, 'ok');
}
window.loadDeckFromData = loadDeckFromData;


/* ═══════════════════════════════════════════════════════
   IMPORT YDK (sélecteur fichier)
═══════════════════════════════════════════════════════ */

async function _parseAndLoadYDK(file){
  const deck=_getDeck();
  // Lire le contenu IMMÉDIATEMENT avant tout await
  const text=await file.text();
  const fileName=file.name;

  // JSON
  if(fileName.endsWith('.json')){
    try{
      const d=JSON.parse(text);
      
      // Si le JSON a déjà un format, le restaurer directement
      if(d.format) {
        window.A._setDeck({main:d.main||[],extra:d.extra||[],side:d.side||[]});
        if(d.n)document.getElementById('dname').value=d.n;
        window._activeFmt = d.format;
        localStorage.setItem('ygo_active_fmt', d.format);
        const pillBtn = document.querySelector(`.fmt-pill[data-fmt="${d.format}"]`);
        if(pillBtn) {
          document.querySelectorAll('.fmt-pill').forEach(b=>b.classList.remove('on'));
          pillBtn.classList.add('on');
        }
        window.A.render();
        status('✓ Deck JSON chargé','ok');
        return;
      }
      
      // Sinon, vérifier la compatibilité comme pour YDK
      const allCards = [...(d.main||[]), ...(d.extra||[]), ...(d.side||[])];
      
      const compatibility = {
        tcg: { ok: true },
        ocg: { ok: true },
        goat: { ok: true },
        edison: { ok: true },
        genesys: { ok: true },
        masterduel: { ok: true }
      };

      // Genesys : vérifier Link/Pendulum
      const hasLinkOrPendulum = allCards.some(c => {
        const t = (c.type || '').toLowerCase();
        return t.includes('link') || t.includes('pendulum');
      });
      if(hasLinkOrPendulum) {
        compatibility.genesys = { ok: false, reason: 'Contient des cartes Link ou Pendulum' };
      }

      // GOAT : vérifier si cartes dans la pool
      if(window._fmtIds.goat && window._fmtIds.goat.size > 0) {
        const incompatibleGoat = allCards.filter(c => !window._fmtIds.goat.has(c.id));
        if(incompatibleGoat.length > 0) {
          compatibility.goat = { ok: false, reason: `${incompatibleGoat.length} carte(s) non disponible(s) en GOAT` };
        }
      } else {
        compatibility.goat = { ok: false, reason: 'Chargement du format en cours...' };
      }

      // Edison : vérifier si cartes dans la pool
      if(window._fmtIds.edison && window._fmtIds.edison.size > 0) {
        const incompatibleEdison = allCards.filter(c => !window._fmtIds.edison.has(c.id));
        if(incompatibleEdison.length > 0) {
          compatibility.edison = { ok: false, reason: `${incompatibleEdison.length} carte(s) non disponible(s) en Edison` };
        }
      } else {
        compatibility.edison = { ok: false, reason: 'Chargement du format en cours...' };
      }

      // Demander le format avec les infos de compatibilité
      if(typeof showFormatChoiceModal === 'function') {
        const fmt = await showFormatChoiceModal(compatibility);
        if(fmt) {
          // Vider le deck AVANT d'appliquer le format
          window.A._setDeck({main:[], extra:[], side:[]});
          
          // Appliquer le format
          const pillBtn = document.querySelector(`.fmt-pill[data-fmt="${fmt}"]`);
          if(pillBtn && typeof _applyFormatPill === 'function') {
            _applyFormatPill(pillBtn, fmt);
          } else {
            window._activeFmt = fmt;
            localStorage.setItem('ygo_active_fmt', fmt);
            window._deckBanFmt = fmt || 'tcg';
            document.querySelectorAll('.fmt-pill').forEach(b=>b.classList.remove('on'));
            if(pillBtn) pillBtn.classList.add('on');
            const sel = document.getElementById('f-format');
            if(sel) sel.value = fmt;
            if(typeof _updateBanlistVisibility === 'function') _updateBanlistVisibility(fmt);
          }
        } else {
          const _prev = window._activeFmt || localStorage.getItem('ygo_active_fmt') || 'tcg';
          const _pb = document.querySelector(`.fmt-pill[data-fmt="${_prev}"]`);
          if(_pb){ document.querySelectorAll('.fmt-pill').forEach(b=>b.classList.remove('on')); _pb.classList.add('on'); }
        }
      }
      
      // Charger le deck
      window.A._setDeck({main:d.main||[],extra:d.extra||[],side:d.side||[]});
      if(d.n)document.getElementById('dname').value=d.n;
      window.A.render();
      status('✓ Deck JSON chargé','ok');
    }catch{status('❌ JSON invalide','err');}
    return;
  }

  // YDK - Charger d'abord les cartes
  const ids={main:[],extra:[],side:[]};
  let section='main';
  text.split('\n').forEach(line=>{
    line=line.trim();
    if(line==='#main')          section='main';
    else if(line==='#extra')    section='extra';
    else if(line==='!side')     section='side';
    else if(/^\d+$/.test(line)) ids[section].push(parseInt(line));
  });
  const allIds=[...new Set([...ids.main,...ids.extra,...ids.side])];
  if(!allIds.length){status('❌ Fichier YDK vide','err');return;}

  // Overlay chargement
  const pnl=document.getElementById('pnl-deck');
  let ov=null;
  if(pnl){
    ov=document.createElement('div');
    ov.className='deck-panel-spinner';
    ov.innerHTML='<div class="import-spinner"></div><div class="import-spinner-label">Chargement…</div>';
    pnl.style.position='relative';
    pnl.appendChild(ov);
  }

  status('⏳ Chargement des cartes…');
  const cardMap={};
  for(let i=0;i<allIds.length;i+=10){
    const batch=allIds.slice(i,i+10);
    try{
      const r=await fetch('/api/proxy?url='+encodeURIComponent('https://db.ygoprodeck.com/api/v7/cardinfo.php?id='+batch.join(',')));
      const d=await r.json();
      (d.data||[]).forEach(c=>{
        cardMap[c.id]=c;
        // Indexer aussi les IDs d'arts alternatifs → carte avec cet art en [0]
        (c.card_images||[]).forEach((img,i)=>{
          if(i>0 && img.id && img.id!==c.id){
            cardMap[img.id]=Object.assign(Object.create(Object.getPrototypeOf(c)),c,{
              id: img.id,
              card_images:[c.card_images[i],...c.card_images.filter((_,j)=>j!==i)]
            });
          }
        });
      });
    }catch(_){}
  }
  if(ov) ov.remove();

  const allCards = allIds.map(id=>cardMap[id]).filter(Boolean);
  
  // Vérifier la compatibilité avec chaque format
  const compatibility = {
    tcg: { ok: true },
    ocg: { ok: true },
    goat: { ok: true },
    edison: { ok: true },
    genesys: { ok: true },
    masterduel: { ok: true }
  };
  const hasLinkOrPendulum = allCards.some(c => {
    const t = (c.type || '').toLowerCase();
    return t.includes('link') || t.includes('pendulum');
  });
  if(hasLinkOrPendulum) {
    compatibility.genesys = { ok: false, reason: 'Contient des cartes Link ou Pendulum' };
  }

  // GOAT : vérifier si cartes dans la pool
  if(window._fmtIds.goat && window._fmtIds.goat.size > 0) {
    const incompatibleGoat = allCards.filter(c => !window._fmtIds.goat.has(c.id));
    if(incompatibleGoat.length > 0) {
      compatibility.goat = { ok: false, reason: `${incompatibleGoat.length} carte(s) non disponible(s) en GOAT` };
    }
  } else {
    // Format pas encore chargé
    compatibility.goat = { ok: false, reason: 'Chargement du format en cours...' };
  }

  // Edison : vérifier si cartes dans la pool
  if(window._fmtIds.edison && window._fmtIds.edison.size > 0) {
    const incompatibleEdison = allCards.filter(c => !window._fmtIds.edison.has(c.id));
    if(incompatibleEdison.length > 0) {
      compatibility.edison = { ok: false, reason: `${incompatibleEdison.length} carte(s) non disponible(s) en Edison` };
    }
  } else {
    // Format pas encore chargé
    compatibility.edison = { ok: false, reason: 'Chargement du format en cours...' };
  }

  // Demander le format avec les infos de compatibilité
  if(typeof showFormatChoiceModal === 'function') {
    const fmt = await showFormatChoiceModal(compatibility);
    if(!fmt) {
      status('⚠ Import annulé — aucun format sélectionné', 'warn');
      return;
    }
    // Vider le deck AVANT d'appliquer le format (pour éviter la vérification)
    window.A._setDeck({main:[], extra:[], side:[]});
    // Appliquer le format via _applyFormatPill (qui fait tout le nécessaire)
    const pillBtn = document.querySelector(`.fmt-pill[data-fmt="${fmt}"]`);
    if(pillBtn && typeof _applyFormatPill === 'function') {
      _applyFormatPill(pillBtn, fmt);
    } else {
      window._activeFmt = fmt;
      localStorage.setItem('ygo_active_fmt', fmt);
      window._deckBanFmt = fmt || 'tcg';
      document.querySelectorAll('.fmt-pill').forEach(b=>b.classList.remove('on'));
      if(pillBtn) pillBtn.classList.add('on');
      const sel = document.getElementById('f-format');
      if(sel) sel.value = fmt;
      if(typeof _updateBanlistVisibility === 'function') _updateBanlistVisibility(fmt);
    }
  }

  // MAINTENANT charger le deck (le format est déjà appliqué)
  const newDeck={
    main:  ids.main.map(id=>cardMap[id]).filter(Boolean),
    extra: ids.extra.map(id=>cardMap[id]).filter(Boolean),
    side:  ids.side.map(id=>cardMap[id]).filter(Boolean),
  };
  window.A._setDeck(newDeck);
  _rehydrateDeckTags();
  const nom=fileName.replace(/\.ydk$|\.json$/,'');
  document.getElementById('dname').value=nom;
  window.A.render();

  // Fade-in cascade
  document.querySelectorAll('#dscroll .dc-card').forEach((el,i)=>{
    el.style.opacity='0';
    el.style.transform='translateY(8px) scale(.96)';
    el.style.transition='none';
    requestAnimationFrame(()=>{
      setTimeout(()=>{
        el.style.transition='opacity .3s ease, transform .3s cubic-bezier(.22,1,.36,1)';
        el.style.opacity='1';
        el.style.transform='translateY(0) scale(1)';
      },i*18);
    });
  });
  status('✓ Deck "'+nom+'" importé ('+allIds.length+' cartes)','ok');
}

function importYDK(){
  const inp=document.createElement('input');
  inp.type='file'; inp.accept='.ydk,.json';
  inp.onchange=async e=>{const file=e.target.files[0];if(file)await _parseAndLoadYDK(file);};
  inp.click();
}

/* ═══════════════════════════════════════════════════════
   DRAG & DROP FICHIER .YDK SUR LE PANNEAU DECK
═══════════════════════════════════════════════════════ */

function initDeckFileDrop(){
  // Empêcher le navigateur d'ouvrir le fichier — enregistré AVANT le check zone
  document.addEventListener('dragover', e => e.preventDefault(), false);
  document.addEventListener('drop',     e => e.preventDefault(), false);

  const zone=document.getElementById('pnl-deck');
  if(!zone) return;

  let _overlay=null, _locked=false, _enterCount=0;

  // Vérifie que c'est bien un fichier extérieur et PAS un drag interne de carte
  // Chrome/Opera : _isDraggingInternal est setté au dragstart AVANT que dragenter se déclenche
  const _isExternalFile = e => {
    if (!e.dataTransfer) return false;
    // Flag setté par deck.js et search.js au dragstart — méthode la plus fiable sous Chrome
    if (window._isDraggingInternal) return false;
    // Fallback : vérifier les types dataTransfer
    const types = e.dataTransfer.types;
    if (!types.includes('Files')) return false;
    if (types.includes('text/plain') || types.includes('text/x-deck')) return false;
    return true;
  };

  const _show=()=>{
    if(_overlay||_locked) return;
    _overlay=document.createElement('div');
    _overlay.id='ydk-drop-overlay';
    _overlay.textContent='Déposer le .ydk ici';
    zone.style.position='relative';
    zone.appendChild(_overlay);
  };
  const _hide=()=>{
    _enterCount=0;
    if(_overlay){_overlay.remove();_overlay=null;}
  };

  zone.addEventListener('dragenter',e=>{
    if(!_isExternalFile(e)) return;
    e.preventDefault();
    _enterCount++;
    if(_enterCount===1) _show();
  });
  zone.addEventListener('dragleave',e=>{
    if(!_isExternalFile(e)) return;
    _enterCount--;
    if(_enterCount<=0) _hide();
  });
  zone.addEventListener('dragover',e=>{
    if(!_isExternalFile(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect='copy';
  });
  zone.addEventListener('drop',async e=>{
    if(!_isExternalFile(e)) return;
    e.preventDefault(); e.stopPropagation();
    _hide(); _locked=true;
    const file=[...e.dataTransfer.files].find(f=>f.name.endsWith('.ydk')||f.name.endsWith('.json'));
    if(!file){status('⚠ Déposez un fichier .ydk ou .json','warn');_locked=false;return;}
    await new Promise(r=>setTimeout(r,80));
    await _parseAndLoadYDK(file);
    _locked=false;
  });
}

/* ═══════════════════════════════════════════════════════
   INITIALISATION — appelé après le chargement du DOM
═══════════════════════════════════════════════════════ */

/* ═══════════════════════════════════════════════════════
   VERSIONNING — Historique des sauvegardes
═══════════════════════════════════════════════════════ */
const DeckHistory = (() => {
  const MAX_VERSIONS = 50;
  const KEY     = n => 'ydh_' + n;
  const OPT_KEY = 'ygo_ver_disabled';
  let _deckName = '';
  let _currentIdx = -1;

  function _get(n)       { try { return JSON.parse(localStorage.getItem(KEY(n)) || '[]'); } catch { return []; } }
  function _save(n, arr) { localStorage.setItem(KEY(n), JSON.stringify(arr)); }
  function isDisabled()  { return localStorage.getItem(OPT_KEY) === '1'; }
  function setDisabled(v){ localStorage.setItem(OPT_KEY, v ? '1' : '0'); _renderMenu(); }

  /* ── Image helper ── */
  function _pickImg(card) {
    return card?.card_images?.[0]?.image_url_cropped
      || card?.card_images?.[0]?.image_url
      || '';
  }

  /* ── Push : cover = dernière carte réellement ajoutée ── */
  function push(deckName, snapshot) {
    _deckName = deckName;
    if (isDisabled()) return;
    const versions = _get(deckName);
    const lastAdded = window._lastAddedCard;
    const fallback  = (snapshot.main || [])[0];
    const coverCard = lastAdded || fallback;
    const coverImg  = coverCard ? _pickImg(coverCard) : '';

    const entry = {
      label:    'v' + (versions.length + 1),
      ts:       Date.now(),
      date:     new Date().toISOString(),
      coverImg,
      main:  (snapshot.main  || []).map(c => ({ id: c.id, name: c.name, imgUrl: c.card_images?.[0]?.image_url || '', altId: c.card_images?.[0]?.id ?? null })),
      extra: (snapshot.extra || []).map(c => ({ id: c.id, name: c.name, imgUrl: c.card_images?.[0]?.image_url || '', altId: c.card_images?.[0]?.id ?? null })),
      side:  (snapshot.side  || []).map(c => ({ id: c.id, name: c.name, imgUrl: c.card_images?.[0]?.image_url || '', altId: c.card_images?.[0]?.id ?? null })),
    };
    versions.push(entry);
    if (versions.length > MAX_VERSIONS) versions.splice(0, versions.length - MAX_VERSIONS);
    _save(deckName, versions);
    _currentIdx = versions.length - 1;
    _updateLabel();
  }

  /* ── Restore ── */
  function restore(deckName, idx) {
    const versions = _get(deckName);
    const entry = versions[idx];
    if (!entry) return;
    _loadSnapshot(entry);
    _currentIdx = idx;
    _renderMenu();
    if(typeof showBanToast==='function') showBanToast('Version <b>' + entry.label + '</b> restaurée');
  }

  /* ── Remove ── */
  function remove(deckName, idx, e) {
    e && e.stopPropagation();
    const versions = _get(deckName);
    if (!versions[idx]) return;
    versions.splice(idx, 1);
    _save(deckName, versions);
    _renderMenu();
    _updateLabel();
    _closeCtxMenu();
  }

  /* ── Rename inline ── */
  function startRename(deckName, idx) {
    // Ne PAS fermer le ver-menu, juste le ctx-menu
    _closeCtxMenu();
    const versions = _get(deckName);
    if (!versions[idx]) return;
    _renderMenu(); // s'assure que la row est dans le DOM
    requestAnimationFrame(() => {
      const row = document.querySelector(`.dh-row[data-idx="${idx}"]`);
      if (!row) return;
      const span = row.querySelector('.dh-row-label');
      if (!span || span.dataset.renaming) return;
      span.dataset.renaming = '1';
      const input = document.createElement('input');
      input.value = versions[idx].label;
      input.className = 'dh-rename-input';
      span.replaceWith(input);
      input.focus(); input.select();
      function commit() {
        const val = input.value.trim() || versions[idx].label;
        versions[idx].label = val;
        _save(deckName, versions);
        _renderMenu(); _updateLabel();
      }
      input.addEventListener('blur', commit);
      input.addEventListener('keydown', e2 => { if(e2.key==='Enter'||e2.key==='Escape') input.blur(); });
      // Empêcher le _outside de fermer le ver-menu pendant l'édition
      input.addEventListener('click', e2 => e2.stopPropagation());
    });
  }

  /* ══════════════════════════════════════════════
     Menu contextuel clic droit
     Le menu est injecté dans le body (z-index élevé).
     On NE ferme PAS le ver-menu quand on clique dans le ctx-menu.
  ══════════════════════════════════════════════ */
  let _ctxTarget = null;

  function _openCtxMenu(deckName, idx, e) {
    e.preventDefault();
    e.stopPropagation();
    _ctxTarget = { deckName, idx };
    _ensureCtxMenu();
    const menu = document.getElementById('dh-ctx-menu');
    if (!menu) return;
    menu.classList.add('open');

    // Position — rester dans la fenêtre
    const x = Math.min(e.clientX, window.innerWidth  - 230);
    const y = Math.min(e.clientY, window.innerHeight - menu.offsetHeight - 8);
    menu.style.left = Math.max(4, x) + 'px';
    menu.style.top  = Math.max(4, y) + 'px';

    // Fermer seulement si on clique EN DEHORS du ctx-menu ET du ver-menu
    setTimeout(() => {
      document.addEventListener('click', _ctxOutside);
    }, 10);
  }

  function _closeCtxMenu() {
    const menu = document.getElementById('dh-ctx-menu');
    if (menu) menu.classList.remove('open');
    document.removeEventListener('click', _ctxOutside);
    _ctxTarget = null;
  }

  function _ctxOutside(e) {
    const ctx = document.getElementById('dh-ctx-menu');
    const ver = document.getElementById('ver-menu');
    // Garder ouvert si le clic est dans le ctx-menu ou le ver-menu
    if (ctx?.contains(e.target) || ver?.contains(e.target)) return;
    _closeCtxMenu();
  }

  /* Actions du menu contextuel — ne ferment PAS le ver-menu */
  function ctxFork() {
    if (!_ctxTarget) return;
    const { deckName, idx } = _ctxTarget;
    _closeCtxMenu();
    forkToNewDeck(deckName, idx, null);
  }
  function ctxRename() {
    if (!_ctxTarget) return;
    const { deckName, idx } = _ctxTarget;
    // startRename gère le _closeCtxMenu lui-même
    startRename(deckName, idx);
  }
  function ctxImg() {
    if (!_ctxTarget) return;
    const { deckName, idx } = _ctxTarget;
    _closeCtxMenu();
    openImagePicker(deckName, idx, null);
  }
  function ctxDelete() {
    if (!_ctxTarget) return;
    const { deckName, idx } = _ctxTarget;
    _closeCtxMenu();
    remove(deckName, idx, null);
  }

  /* ── Image picker (dans le ver-menu, sous la row) ── */
  function openImagePicker(deckName, idx, e) {
    e && e.stopPropagation();
    const existing = document.getElementById('dh-img-picker');
    if (existing) { existing.remove(); return; }

    const versions = _get(deckName);
    const v = versions[idx];
    if (!v) return;

    const allCards = window._allCardsRef || [];
    const vCards = [...(v.main||[]), ...(v.extra||[]), ...(v.side||[])]
      .map(e => allCards.find(c => c.id === (e.id||e)) || e)
      .filter(c => c && c.id);

    const seen = new Set();
    const uniq = vCards.filter(c => { if(seen.has(c.id)) return false; seen.add(c.id); return true; });

    // Toutes les images (arts alternatifs inclus)
    const allImgs = [];
    uniq.forEach(c => {
      (c.card_images || []).forEach(img => {
        if (img.image_url) allImgs.push({ cardName: c.name, url: img.image_url, cropped: img.image_url_cropped || img.image_url });
      });
    });

    const picker = document.createElement('div');
    picker.id = 'dh-img-picker';
    picker.className = 'dh-img-picker';
    const nEsc = deckName.replace(/'/g, "\\'");
    picker.innerHTML = `
      <div class="dh-img-picker-hd">
        <span>🖼 Image de la version</span>
        <button class="dh-img-picker-close" onclick="document.getElementById('dh-img-picker')?.remove()">✕</button>
      </div>
      <div class="dh-img-picker-grid">
        ${allImgs.map(img => {
          const proxy = typeof imgProxy==='function' ? imgProxy(img.cropped) : img.cropped;
          const active = (v.coverImg || '') === img.cropped || (v.coverImg || '') === img.url;
          const safeUrl = img.cropped.replace(/'/g, "\\'");
          return `<button class="dh-img-card${active?' dh-img-card--active':''}"
            onclick="DeckHistory._setImg('${nEsc}',${idx},'${safeUrl}')"
            title="${(img.cardName||'').replace(/"/g,'&quot;')}">
            <img src="${proxy}" onerror="this.style.opacity='.2'">
          </button>`;
        }).join('')}
        ${!allImgs.length ? '<div class="dh-img-empty">Aucune carte dans cette version</div>' : ''}
      </div>`;

    const row = document.querySelector(`.dh-row[data-idx="${idx}"]`);
    if (row) row.after(picker);
    else document.getElementById('ver-menu')?.appendChild(picker);
  }

  function _setImg(deckName, idx, imgUrl) {
    const versions = _get(deckName);
    if (!versions[idx]) return;
    versions[idx].coverImg = imgUrl;
    _save(deckName, versions);
    document.getElementById('dh-img-picker')?.remove();
    // Bloquer _outside le temps du rebuild pour éviter la fermeture accidentelle
    document.removeEventListener('click', _outside);
    _renderMenu();
    setTimeout(() => document.addEventListener('click', _outside), 100);
  }

  /* ── Fork vers nouvelle decklist ── */
  function forkToNewDeck(deckName, idx, e) {
    e && e.stopPropagation();
    document.querySelector('.dh-fork-modal-bg')?.remove();

    const versions = _get(deckName);
    const v = versions[idx];
    if (!v) return;

    const suggestedName = deckName + ' — ' + v.label;
    const d = new Date(v.date);
    const dateStr = d.toLocaleDateString('fr-FR',{day:'2-digit',month:'short',year:'numeric'});
    const total = (v.main||[]).length + (v.extra||[]).length + (v.side||[]).length;
    const nEsc = deckName.replace(/'/g, "\\'");

    const modal = document.createElement('div');
    modal.className = 'dh-fork-modal-bg';
    modal.innerHTML = `
      <div class="dh-fork-modal">
        <div class="dh-fork-modal-hd">💾 Sauvegarder comme nouveau deck</div>
        <div class="dh-fork-modal-meta">
          <span class="dh-fork-badge">${v.label}</span>
          <span class="dh-fork-meta-txt">${dateStr} · ${total} cartes</span>
        </div>
        <input id="dh-fork-name" class="dh-fork-input" type="text"
          value="${suggestedName.replace(/"/g,'&quot;')}"
          placeholder="Nom du nouveau deck…" />
        <div class="dh-fork-actions">
          <button class="dh-fork-btn dh-fork-btn--cancel"
            onclick="document.querySelector('.dh-fork-modal-bg')?.remove()">Annuler</button>
          <button class="dh-fork-btn dh-fork-btn--ok"
            onclick="DeckHistory._confirmFork('${nEsc}',${idx})">✔ Créer le deck</button>
        </div>
      </div>`;
    document.body.appendChild(modal);

    const inp = document.getElementById('dh-fork-name');
    inp?.focus(); inp?.select();
    inp?.addEventListener('keydown', ke => {
      if (ke.key === 'Enter')  DeckHistory._confirmFork(deckName, idx);
      if (ke.key === 'Escape') modal.remove();
    });
    modal.addEventListener('click', me => {
      me.stopPropagation(); // empêche _outside de fermer le ver-menu
      if(me.target === modal) modal.remove();
    });
  }

  function _confirmFork(deckName, idx) {
    const versions = _get(deckName);
    const v = versions[idx];
    if (!v) return;

    const inp  = document.getElementById('dh-fork-name');
    const name = inp?.value?.trim() || (deckName + ' — ' + v.label);

    const allCards = window._allCardsRef || [];
    const hydrate = ids => ids.map(e => {
      const base = allCards.find(c => c.id === (e.id||e)) || e;
      if (!base || !e.imgUrl || !base.card_images?.length) return base;
      const artIdx = base.card_images.findIndex(img => img.image_url === e.imgUrl);
      if (artIdx <= 0) return base;
      return Object.assign(Object.create(Object.getPrototypeOf(base)), base, {
        card_images: [base.card_images[artIdx], ...base.card_images.filter((_, i) => i !== artIdx)]
      });
    }).filter(c => c && c.id);

    const newDeck = {
      n:      name,
      date:   new Date().toISOString(),
      format: localStorage.getItem('ygo_active_fmt') || 'tcg',
      main:   hydrate(v.main  || []),
      extra:  hydrate(v.extra || []),
      side:   hydrate(v.side  || []),
      _cover: v.coverImg || '',
    };

    if (typeof S !== 'undefined') S.sdeck(name, newDeck);
    else localStorage.setItem('yd_' + name, JSON.stringify(newDeck));

    document.querySelector('.dh-fork-modal-bg')?.remove();
    closeMenu();
    if(typeof showBanToast==='function') showBanToast('💾 Deck <b>' + name + '</b> créé');
    if(typeof renderSavedDecks === 'function') renderSavedDecks();
  }

  /* ── Load snapshot (restaure l'art alternatif) ── */
  async function _loadSnapshot(snapshot) {
    const allCards = window._allCardsRef || [];

    // Collecter les IDs absents de _allCardsRef (cas des decks importés via .ydk)
    const allEntries = [...(snapshot.main||[]), ...(snapshot.extra||[]), ...(snapshot.side||[])];
    const missingIds = [...new Set(
      allEntries.map(e => e.id||e).filter(id => id && !allCards.find(c => c.id === id))
    )];

    // Fetcher les cartes manquantes par lots de 10
    const fetchedMap = {};
    for (let i = 0; i < missingIds.length; i += 10) {
      const batch = missingIds.slice(i, i + 10);
      try {
        const url = '/api/proxy?url=' + encodeURIComponent('https://db.ygoprodeck.com/api/v7/cardinfo.php?id=' + batch.join(','));
        const r = await fetch(url);
        const d = await r.json();
        (d.data || []).forEach(c => { fetchedMap[c.id] = c; });
      } catch(_) {}
    }

    const hydrate = ids => ids.map(e => {
      const id = e.id || e;
      // Chercher dans _allCardsRef d'abord, puis dans les cartes fetchées
      const base = allCards.find(c => c.id === id) || fetchedMap[id] || e;
      if (!base || !base.card_images?.length) return base;
      // Trouver l'art alternatif : par altId en priorité, sinon par imgUrl
      let artIdx = -1;
      if (e.altId != null) artIdx = base.card_images.findIndex(img => img.id === e.altId);
      if (artIdx < 0 && e.imgUrl) artIdx = base.card_images.findIndex(img => img.image_url === e.imgUrl);
      if (artIdx <= 0) return base;
      const reordered = [base.card_images[artIdx], ...base.card_images.filter((_, i) => i !== artIdx)];
      return Object.assign({}, base, { card_images: reordered });
    }).filter(Boolean);

    if (typeof A !== 'undefined' && A._setDeck) {
      A._setDeck({
        main:  hydrate(snapshot.main  || []),
        extra: hydrate(snapshot.extra || []),
        side:  hydrate(snapshot.side  || []),
      });
      A.render();
      if (typeof window._rehydrateDeckTags === 'function') window._rehydrateDeckTags();
    }
  }

  /* ── Label navbar ── */
  function _updateLabel() {
    const n = document.getElementById('dname')?.value?.trim() || _deckName;
    const versions = _get(n);
    const lbl = document.getElementById('ver-label');
    if (lbl) lbl.textContent = versions.length ? versions[versions.length - 1].label : '—';
  }

  /* ── Injecter le ctx-menu dans le body (une seule fois) ── */
  function _ensureCtxMenu() {
    if (document.getElementById('dh-ctx-menu')) return;
    const el = document.createElement('div');
    el.id = 'dh-ctx-menu';
    el.className = 'dh-ctx-menu';
    el.innerHTML = `
      <div class="dh-ctx-item" onclick="DeckHistory.ctxFork()">💾 Sauvegarder dans un nouveau deck</div>
      <div class="dh-ctx-item" onclick="DeckHistory.ctxRename()">✏️ Changer le nom</div>
      <div class="dh-ctx-item" onclick="DeckHistory.ctxImg()">🖼 Changer l'image</div>
      <div class="dh-ctx-sep"></div>
      <div class="dh-ctx-item dh-ctx-item--danger" onclick="DeckHistory.ctxDelete()">🗑 Supprimer</div>`;
    document.body.appendChild(el);
  }

  /* ── Toggle ver-menu ── */
  function toggleMenu() {
    const menu = document.getElementById('ver-menu');
    const btn  = document.getElementById('ver-btn');
    if (!menu) return;
    if (menu.style.display !== 'none') { closeMenu(); return; }
    _ensureCtxMenu();
    _renderMenu();
    if (btn) {
      const r = btn.getBoundingClientRect();
      menu.style.top   = (r.bottom + 4) + 'px';
      menu.style.left  = r.left + 'px';
      menu.style.right = 'auto';
    }
    menu.style.display = 'block';
    // _outside ferme le ver-menu — mais seulement si le clic n'est ni dans ver-menu ni dans ctx-menu
    setTimeout(() => document.addEventListener('click', _outside), 50);
  }

  function closeMenu() {
    const m = document.getElementById('ver-menu');
    if (m) m.style.display = 'none';
    document.removeEventListener('click', _outside);
    document.getElementById('dh-img-picker')?.remove();
    document.querySelector('.dh-fork-modal-bg')?.remove();
    _closeCtxMenu();
  }

  function _outside(e) {
    const ver = document.getElementById('ver-menu');
    const btn = document.getElementById('ver-btn');
    const ctx = document.getElementById('dh-ctx-menu');
    // Garder ouvert si clic dans ver-menu, ver-btn ou ctx-menu
    if (ver?.contains(e.target) || btn?.contains(e.target) || ctx?.contains(e.target)) return;
    closeMenu();
  }

  /* ── Render ── */
  function _renderMenu() {
    const menu = document.getElementById('ver-menu');
    if (!menu) return;
    const n = document.getElementById('dname')?.value?.trim() || _deckName;
    const versions = _get(n);
    const disabled = isDisabled();
    const nEsc = n.replace(/'/g, "\\'");

    const toggleCheck = `<label class="dh-toggle-label">
      <input type="checkbox" ${disabled?'checked':''} onchange="DeckHistory.setDisabled(this.checked)" style="cursor:pointer">
      Ne pas versionner ce deck
    </label>`;

    if (!versions.length) {
      menu.innerHTML = `<div class="dh-empty">Aucune version sauvegardée</div>${toggleCheck}`;
      return;
    }

    const rows = [...versions].reverse().map((v, ri) => {
      const i     = versions.length - 1 - ri;
      const d     = new Date(v.date);
      const ds    = d.toLocaleDateString('fr-FR',{day:'2-digit',month:'short',year:'numeric'}) + ' '
                  + d.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
      const cur   = (_currentIdx >= 0) ? (i === _currentIdx) : (ri === 0);
      const total = (v.main||[]).length + (v.extra||[]).length;

      const rawImg = v.coverImg || v.lastImg || '';
      const imgSrc = rawImg ? (typeof imgProxy==='function' ? imgProxy(rawImg) : rawImg) : '';

      const thumbHtml = imgSrc
        ? `<img src="${imgSrc}" class="dh-row-thumb" onerror="this.style.opacity='.2'">`
        : `<div class="dh-row-thumb--empty"></div>`;

      return `<div class="dh-row${cur?' dh-row--cur':''}" data-idx="${i}"
          onclick="DeckHistory.restore('${nEsc}',${i})"
          oncontextmenu="DeckHistory._openCtxMenu('${nEsc}',${i},event)">
          ${thumbHtml}
          <div class="dh-row-info">
            <div class="dh-row-top">
              <span class="dh-row-label${cur?' dh-row-label--cur':''}">${v.label}</span>
              ${cur?'<span class="dh-row-badge">actuelle</span>':''}
            </div>
            <div class="dh-row-date">${ds} · <b>${total}</b> cartes</div>
          </div>
          <div class="dh-row-del-wrap">
            <button class="dh-row-del" onclick="DeckHistory.remove('${nEsc}',${i},event)" title="Supprimer">✕</button>
          </div>
        </div>`;
    }).join('');

    menu.innerHTML = `
      <div class="dh-header">
        <span>Historique — ${n}</span>
        <span>${versions.length} version${versions.length>1?'s':''}</span>
      </div>
      <div class="dh-separator"></div>
      ${rows}
      <div class="dh-separator--top">${toggleCheck}</div>`;
  }

  function initForDeck(deckName) { _deckName = deckName; _updateLabel(); }

  return {
    push, restore, remove, startRename,
    openImagePicker, _setImg,
    forkToNewDeck, _confirmFork,
    toggleMenu, closeMenu, initForDeck,
    setDisabled, isDisabled,
    _openCtxMenu, ctxFork, ctxRename, ctxImg, ctxDelete,
  };
})();
window.DeckHistory = DeckHistory;



(function _initDrop() {
  initDeckFileDrop();
})();