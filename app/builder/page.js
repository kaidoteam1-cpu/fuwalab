'use client'

import { useEffect, useState } from 'react'

export default function Home() {
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
    document.body.classList.add('builder-page')
    return () => document.body.classList.remove('builder-page')
  }, [])
  if (!mounted) return null
  return (
    <>
    <div id="app">

      {/* ── TOPBAR ── */}
      <div id="bar">
        <a href="/" style={{display:'flex',alignItems:'center'}}><img src="/assets/img/logo.png" alt="Fuwalab" className="logo" style={{height:'32px',objectFit:'contain',cursor:'pointer'}} /></a>
        <div className="vr"></div>
        <input id="dname" className="dname" type="text" defaultValue="Nouveau Deck" placeholder="Nom du deck…" />
        <button
          id="deck-visibility-btn"
          className="tb"
          title="Visibilité du deck"
          onClick={() => {
            const btn = document.getElementById('deck-visibility-btn')
            const isPublic = btn.getAttribute('data-public') === '1'
            const next = isPublic ? '0' : '1'
            btn.setAttribute('data-public', next)
            btn.textContent = next === '1' ? '🌐 Public' : '🔒 Privé'
            btn.style.color = next === '1' ? '#22c55e' : ''
            window._deckIsPublic = next === '1'
          }}
          data-public="0"
          style={{fontSize:'12px', padding:'5px 12px'}}
        >🔒 Privé</button>
        <button id="undo-btn" className="tb" onClick={() => window.A?.undo()} title="Annuler (Ctrl+Z)" style={{opacity:.3,pointerEvents:'none',padding:'6px 9px',fontSize:'13px'}}>↩</button>
        <button id="redo-btn" className="tb" onClick={() => window.A?.redo()} title="Rétablir (Ctrl+Y)" style={{opacity:.3,pointerEvents:'none',padding:'6px 9px',fontSize:'13px'}}>↪</button>
        <div>
          <button id="ver-btn" className="tb" onClick={() => window.DeckHistory?.toggleMenu()} title="Historique des versions" style={{display:'flex',alignItems:'center',gap:'4px',fontSize:'11px',padding:'5px 9px'}}>
            🕐 <span id="ver-label" style={{fontWeight:700}}>—</span> ▾
          </button>
        </div>
        <div className="sp"></div>
        <button className="tb prim" onClick={() => window.A?.save()}>💾 Sauvegarder</button>
        <button className="tb dng" onClick={() => window.A?.clear()} title="Vider le deck">🗑 Vider le Deck</button>
        <button className="tb" onClick={() => window.openModal?.('modal-decks')}>📁 Mes decks</button>
        <div id="dl-wrap">
          <button className="tb" onClick={(e) => window.toggleDlMenu?.(e)}>⬇ Télécharger le Deck ▾</button>
        </div>
        <button className="tb" onClick={() => window.A?.importYDK()}>📥 Import .ydk</button>
        <button className="tb" onClick={() => window.openModal?.('modal-stats')}>📊 Stats</button>
        <button className="tb" onClick={() => window.openSim?.()}>🎲 Simulateur</button>
        <button className="tb" onClick={() => window.openModal?.('modal-options')} title="Options" style={{fontSize:'14px',padding:'6px 10px'}}>⚙</button>
      </div>

      {/* ── MAIN ── */}
      <div id="lay">

        {/* SEARCH */}
        <div className="pnl" id="pnl-search" style={{width:'390px',position:'relative',overflow:'hidden',zIndex:10}}>
          <div className="sh-searchbar">
            <div className="sh-input-wrap">
              <span className="sh-icon">🔍</span>
              <input id="sin" className="sh-input" type="text" placeholder="Nom, archétype, texte d'effet…" autoComplete="off" />
              <button className="sh-clear-btn" onClick={() => window.A?.clearSearch()}>✕</button>
            </div>
            <div className="sh-meta">
              <span className="sh-count" id="phc">0</span>
              <span className="sh-count-lbl"> cartes</span>
              <div style={{flex:1}}></div>
              <div className="sh-view-btns">
                <button className="sh-vb on" id="vb-grid"    onClick={() => window.A?.setView('grid')}    title="Images">⊞</button>
                <button className="sh-vb"    id="vb-list"    onClick={() => window.A?.setView('list')}    title="Liste">≡</button>
                <button className="sh-vb"    id="vb-minimal" onClick={() => window.A?.setView('minimal')} title="Minimal">▤</button>
              </div>
            </div>
            {/* FORMAT PILLS */}
            <div className="sh-format-bar" id="sh-format-bar">
              <button className="fmt-pill" data-fmt="tcg"     onClick={(e) => window.setFormatPill?.(e.currentTarget,'tcg')}>TCG</button>
              <button className="fmt-pill" data-fmt="ocg"     onClick={(e) => window.setFormatPill?.(e.currentTarget,'ocg')}>OCG</button>
              <button className="fmt-pill fmt-retro" data-fmt="goat"    onClick={(e) => window.setFormatPill?.(e.currentTarget,'goat')}>Goat</button>
              <button className="fmt-pill fmt-retro" data-fmt="edison"  onClick={(e) => window.setFormatPill?.(e.currentTarget,'edison')}>Edison</button>
              <button className="fmt-pill fmt-retro" data-fmt="genesys" onClick={(e) => window.setFormatPill?.(e.currentTarget,'genesys')}>Genesys</button>
              <button className="fmt-pill" data-fmt="masterduel" onClick={(e) => window.setFormatPill?.(e.currentTarget,'masterduel')}>🎮 Master Duel</button>
              {/* TAG MODE TOGGLE */}
              <label id="tag-mode-toggle" title="Clic droit = ouvrir menu tag (sinon : ajouter au deck)" style={{display:'flex',alignItems:'center',gap:'5px',marginLeft:'auto',padding:'0 8px',cursor:'pointer',userSelect:'none',fontSize:'12px',fontWeight:600,color:'var(--tx2)',whiteSpace:'nowrap'}}>
                <input type="checkbox" id="tag-mode-checkbox" style={{accentColor:'var(--blue)',width:'14px',height:'14px',cursor:'pointer'}} onChange={(e) => window.optToggleTagMode?.(e.target.checked)} />
                🏷️ Mode tag (clic droit)
              </label>
            </div>
          </div>

          {/* FILTRES ACTIFS */}
          <div id="active-pills-bar" style={{display:'none',flexWrap:'wrap',gap:'4px',padding:'4px 10px 0',flexShrink:0}}></div>

          {/* ONGLETS */}
          <div className="sh-tabs">
            <button className="sh-tab on" id="tab-results" onClick={() => window.showTab?.('results')}>🃏 Résultats</button>
            <button className="sh-tab"    id="tab-filters" onClick={() => window.toggleFilterDrawer?.()}>⚙ Filtres</button>
          </div>

          {/* PANNEAU RÉSULTATS */}
          <div className="sh-panel" id="panel-results" style={{display:'flex',flexDirection:'column',flex:1,minHeight:0}}>
            <div id="res" style={{display:'none',flex:1,overflowY:'auto',padding:'4px'}}></div>
            <div id="res-m" style={{display:"none",flex:1,overflowY:"auto",padding:"4px",flexDirection:"column"}}></div>
            <div id="res-g" style={{flex:1,overflowY:'auto',display:'grid',gridTemplateColumns:'repeat(5,1fr)',gap:'5px',padding:'6px',alignContent:'start'}}></div>
            <div id="res-g-loader" className="sh-loader"><span className="load-spinner"></span> Chargement…</div>
            <div className="sh-pagination" id="sh-pagination" style={{display:'none'}}>
              <button className="pg-btn" id="pg-first" onClick={() => window.A?.goFirstPage()} title="Première page">⏮</button>
              <button className="pg-btn" id="pg-prev"  onClick={() => window.A?.changePage(-1)}>◀</button>
              <span id="pg-info">Page 1 / 1</span>
              <button className="pg-btn" id="pg-next"  onClick={() => window.A?.changePage(1)}>▶</button>
              <button className="pg-btn" id="pg-last"  onClick={() => window.A?.goLastPage()} title="Dernière page">⏭</button>
              <div style={{width:'1px',height:'16px',background:'var(--bor)',margin:'0 4px',flexShrink:0}}></div>
              <button className="pg-zoom" onClick={() => window.A?.zoomSearch(-1)} title="Dézoomer">−</button>
              <span className="pg-zoom-val" id="zoom-val">100%</span>
              <button className="pg-zoom" onClick={() => window.A?.zoomSearch(1)} title="Zoomer">+</button>
            </div>
          </div>

          {/* FILTER DRAWER */}
          <div id="filter-drawer">
            <div id="filter-drawer-hd">
              <span className="fd-title">⚙ FILTRES</span>
              <span id="fd-badge">0</span>
              <button className="sf-reset-inline" onClick={() => window.clearFilters?.()} title="Effacer les filtres">🗑</button>
              <button id="fd-close" onClick={() => window.closeFilterDrawer?.()}>✕</button>
            </div>
            <div className="sf-scroll">
              <div className="sf-group" id="fg-md-rarity" style={{display:'none'}}>
                <div className="sf-lbl">Rareté Master Duel</div>
                <div className="fchips fchips-wrap" id="f-md-rarity">
                  <button className="fchip" data-v="N" title="N — Commun">
                    <img src="/assets/img/MD/N.png" style={{width:'22px',height:'22px',display:'block'}} alt="N" />
                  </button>
                  <button className="fchip" data-v="R" title="R — Rare">
                    <img src="/assets/img/MD/R.png" style={{width:'22px',height:'22px',display:'block'}} alt="R" />
                  </button>
                  <button className="fchip" data-v="SR" title="SR — Super Rare">
                    <img src="/assets/img/MD/SR.png" style={{width:'22px',height:'22px',display:'block'}} alt="SR" />
                  </button>
                  <button className="fchip" data-v="UR" title="UR — Ultra Rare">
                    <img src="/assets/img/MD/UR.png" style={{width:'22px',height:'22px',display:'block'}} alt="UR" />
                  </button>
                </div>
              </div>

              <div className="sf-group">
                <div className="sf-lbl">Catégorie</div>
                <div className="fchips fchips-wrap" id="f-cat">
                  <button className="fchip fchip-attr-img" data-v="monster" style={{borderColor:'transparent'}}><img className="attr-icon" src="/assets/img/Monster.png" onError={(e)=>e.target.style.display='none'} alt="Monstre" /><span style={{fontSize:'9px',fontWeight:700,color:'#b8860b'}}>MONSTRE</span></button>
                  <button className="fchip fchip-attr-img" data-v="spell"   style={{borderColor:'transparent'}}><img className="attr-icon" src="/assets/img/Spell.png"   onError={(e)=>e.target.style.display='none'} alt="Magie" /><span style={{fontSize:'9px',fontWeight:700,color:'#16a34a'}}>MAGIE</span></button>
                  <button className="fchip fchip-attr-img" data-v="trap"    style={{borderColor:'transparent'}}><img className="attr-icon" src="/assets/img/Trap.png"    onError={(e)=>e.target.style.display='none'} alt="Piège" /><span style={{fontSize:'9px',fontWeight:700,color:'#dc2626'}}>PIÈGE</span></button>
                  <button className="fchip fchip-attr-img" data-v="token"   style={{borderColor:'transparent'}}><img className="attr-icon" src="/assets/img/Token.png"   onError={(e)=>e.target.style.display='none'} alt="Token" /><span style={{fontSize:'9px',fontWeight:700,color:'#6b7280'}}>TOKEN</span></button>
                </div>
              </div>

              <div className="sf-group" id="fg-mtype">
                <div className="sf-lbl">Type de carte</div>
                <div className="fchips fchips-wrap" id="f-mtype">
                  <button className="fchip" data-v="Normal Monster">Normal</button>
                  <button className="fchip" data-v="Effect Monster">Effet</button>
                  <button className="fchip" data-v="Ritual Monster">Rituel</button>
                  <button className="fchip" data-v="Toon Monster">Toon</button>
                  <button className="fchip" data-v="Spirit Monster">Spirit</button>
                  <button className="fchip" data-v="Union Monster">Union</button>
                  <button className="fchip" data-v="Gemini Monster">Gémeau</button>
                  <button className="fchip" data-v="Tuner Monster">Syntoniseur</button>
                  <button className="fchip" data-v="Non-Tuner Monster">Non-Syntoniseur</button>
                  <button className="fchip" data-v="Flip Monster">Flip</button>
                  <button className="fchip" data-v="Pendulum">Pendule</button>
                  <div style={{width:'100%',height:'1px',background:'var(--bor)',margin:'2px 0'}}></div>
                  <button className="fchip" data-v="Fusion Monster">Fusion</button>
                  <button className="fchip" data-v="Synchro Monster">Synchro</button>
                  <button className="fchip" data-v="XYZ Monster">Xyz</button>
                  <button className="fchip" data-v="Link Monster">Lien</button>
                </div>
              </div>

              <div className="sf-group" id="fg-stype" style={{display:'none'}}>
                <div className="sf-lbl">Sous-type Magie</div>
                <div className="fchips fchips-wrap" id="f-stype">
                  <button className="fchip" data-v="Normal">Normal</button>
                  <button className="fchip" data-v="Continuous">♾ Continue</button>
                  <button className="fchip" data-v="Equip">⚔ Équip.</button>
                  <button className="fchip" data-v="Quick-Play">⚡ Rapide</button>
                  <button className="fchip" data-v="Field">🗺 Terrain</button>
                  <button className="fchip" data-v="Ritual">🔮 Rituel</button>
                </div>
              </div>

              <div className="sf-group" id="fg-ttype" style={{display:'none'}}>
                <div className="sf-lbl">Sous-type Piège</div>
                <div className="fchips fchips-wrap" id="f-ttype">
                  <button className="fchip" data-v="Normal">Normal</button>
                  <button className="fchip" data-v="Continuous">🔁 Continu</button>
                  <button className="fchip" data-v="Counter">🛡 Contre</button>
                </div>
              </div>

              <div className="sf-group" id="fg-attr">
                <div className="sf-lbl">Attribut</div>
                <div className="fchips fchips-wrap" id="f-attr">
                  <button className="fchip fchip-attr-img" data-v="DARK"   title="DARK"   style={{borderColor:'transparent'}}><img className="attr-icon" src="/assets/img/Dark.png"   onError={(e)=>e.target.style.display='none'} alt="DARK" /><span style={{fontSize:'9px',fontWeight:700,color:'#6d28d9'}}>TÉNÈBRES</span></button>
                  <button className="fchip fchip-attr-img" data-v="LIGHT"  title="LIGHT"  style={{borderColor:'transparent'}}><img className="attr-icon" src="/assets/img/Light.png"  onError={(e)=>e.target.style.display='none'} alt="LIGHT" /><span style={{fontSize:'9px',fontWeight:700,color:'#d97706'}}>LUMIÈRE</span></button>
                  <button className="fchip fchip-attr-img" data-v="WATER"  title="WATER"  style={{borderColor:'transparent'}}><img className="attr-icon" src="/assets/img/Water.png"  onError={(e)=>e.target.style.display='none'} alt="WATER" /><span style={{fontSize:'9px',fontWeight:700,color:'#2563eb'}}>EAU</span></button>
                  <button className="fchip fchip-attr-img" data-v="FIRE"   title="FIRE"   style={{borderColor:'transparent'}}><img className="attr-icon" src="/assets/img/Fire.png"   onError={(e)=>e.target.style.display='none'} alt="FIRE" /><span style={{fontSize:'9px',fontWeight:700,color:'#dc2626'}}>FEU</span></button>
                  <button className="fchip fchip-attr-img" data-v="EARTH"  title="EARTH"  style={{borderColor:'transparent'}}><img className="attr-icon" src="/assets/img/Earth.png"  onError={(e)=>e.target.style.display='none'} alt="EARTH" /><span style={{fontSize:'9px',fontWeight:700,color:'#92400e'}}>TERRE</span></button>
                  <button className="fchip fchip-attr-img" data-v="WIND"   title="WIND"   style={{borderColor:'transparent'}}><img className="attr-icon" src="/assets/img/Wind.png"   onError={(e)=>e.target.style.display='none'} alt="WIND" /><span style={{fontSize:'9px',fontWeight:700,color:'#059669'}}>VENT</span></button>
                  <button className="fchip fchip-attr-img" data-v="DIVINE" title="DIVINE" style={{borderColor:'transparent'}}><img className="attr-icon" src="/assets/img/Divine.png" onError={(e)=>e.target.style.display='none'} alt="DIVINE" /><span style={{fontSize:'9px',fontWeight:700,color:'#b45309'}}>DIVIN</span></button>
                </div>
              </div>

              <div className="sf-group" id="fg-race">
                <div className="sf-lbl">Type de Monstre</div>
                <div className="fchips fchips-wrap" id="f-race">
                  <button className="fchip" data-v="Spellcaster">Magicien</button>
                  <button className="fchip" data-v="Dragon">Dragon</button>
                  <button className="fchip" data-v="Zombie">Zombie</button>
                  <button className="fchip" data-v="Warrior">Guerrier</button>
                  <button className="fchip" data-v="Beast-Warrior">Bête-Guerrier</button>
                  <button className="fchip" data-v="Beast">Bête</button>
                  <button className="fchip" data-v="Winged Beast">Bête Ailée</button>
                  <button className="fchip" data-v="Fiend">Démon</button>
                  <button className="fchip" data-v="Fairy">Elfe</button>
                  <button className="fchip" data-v="Insect">Insecte</button>
                  <button className="fchip" data-v="Dinosaur">Dinosaure</button>
                  <button className="fchip" data-v="Reptile">Reptile</button>
                  <button className="fchip" data-v="Fish">Poisson</button>
                  <button className="fchip" data-v="Sea Serpent">Serpent de Mer</button>
                  <button className="fchip" data-v="Aqua">Aqua</button>
                  <button className="fchip" data-v="Pyro">Pyro</button>
                  <button className="fchip" data-v="Thunder">Tonnerre</button>
                  <button className="fchip" data-v="Rock">Rocher</button>
                  <button className="fchip" data-v="Plant">Plante</button>
                  <button className="fchip" data-v="Machine">Machine</button>
                  <button className="fchip" data-v="Psychic">Psychique</button>
                  <button className="fchip" data-v="Divine-Beast">Bête Divine</button>
                  <button className="fchip" data-v="Wyrm">Wyrm</button>
                  <button className="fchip" data-v="Cyberse">Cyberse</button>
                  <button className="fchip" data-v="Illusion">Illusion</button>
                </div>
              </div>

              <div className="sf-group" id="fg-level">
                <div className="sf-lbl">Niveau / Rang / Lien</div>
                <div className="fchips fchips-wrap" id="f-level-chips">
                  {[0,1,2,3,4,5,6,7,8,9,10,11,12,13].map(n => (
                    <button key={n} className="fchip" data-v={String(n)}>{n}</button>
                  ))}
                </div>
              </div>

              <div className="sf-group" id="fg-link" style={{display:'none'}}>
                <div className="sf-lbl">Valeur LINK</div>
                <div className="fchips fchips-wrap" id="f-link-val">
                  {[1,2,3,4,5,6,7,8].map(n => (
                    <button key={n} className="fchip" data-v={String(n)}>{n}</button>
                  ))}
                </div>
              </div>

              <div className="sf-group" id="fg-scale" style={{display:'none'}}>
                <div className="sf-lbl">Échelle Pendule</div>
                <div className="fchips fchips-wrap" id="f-scale">
                  {[0,1,2,3,4,5,6,7,8,9,10,11,12,13].map(n => (
                    <button key={n} className="fchip" data-v={String(n)}>{n}</button>
                  ))}
                </div>
              </div>

              <div className="sf-group" id="fg-atk">
                <div className="sf-lbl">ATK</div>
                <div style={{display:'flex',gap:'6px',alignItems:'center'}}>
                  <input className="sf-input" type="number" id="f-atk-min" placeholder="min" />
                  <span style={{color:'var(--tx3)'}}>–</span>
                  <input className="sf-input" type="number" id="f-atk-max" placeholder="max" />
                </div>
              </div>

              <div className="sf-group" id="fg-def">
                <div className="sf-lbl">DEF</div>
                <div style={{display:'flex',gap:'6px',alignItems:'center'}}>
                  <input className="sf-input" type="number" id="f-def-min" placeholder="min" />
                  <span style={{color:'var(--tx3)'}}>–</span>
                  <input className="sf-input" type="number" id="f-def-max" placeholder="max" />
                </div>
              </div>

              <div className="sf-group">
                <div className="sf-lbl">Extension / Set</div>
                <select className="sf-input" id="f-set" onChange={() => window._refilter?.()} style={{width:'100%'}}>
                  <option value="">— Toutes —</option>
                </select>
              </div>

              <div className="sf-group">
                <div className="sf-lbl">Prix Cardmarket (€)</div>
                <div style={{display:'flex',gap:'6px',alignItems:'center'}}>
                  <input className="sf-input" type="number" id="f-price-min" placeholder="min" min="0" step="0.01" />
                  <span style={{color:'var(--tx3)'}}>–</span>
                  <input className="sf-input" type="number" id="f-price-max" placeholder="max" min="0" step="0.01" />
                </div>
              </div>

              <div className="sf-group">
                <div className="sf-lbl">Banlist</div>
                <div className="ban-select-row" id="ban-row-tcg">
                  <span style={{fontSize:'10px',fontWeight:700,color:'var(--tx3)',width:'36px',flexShrink:0}}>TCG</span>
                  <select id="f-ban-tcg" onChange={() => window._refilter?.()} style={{flex:1,background:'var(--sur2)',border:'1px solid var(--bor)',color:'var(--tx)',fontSize:'11px',padding:'5px 7px',borderRadius:'6px'}}>
                    <option value="">— Tous —</option>
                    <option value="Forbidden">🚫 Interdite</option>
                    <option value="Limited">⚠ Limitée (×1)</option>
                    <option value="Semi-Limited">⚡ Semi-Limitée (×2)</option>
                  </select>
                </div>
                <div className="ban-select-row" id="ban-row-ocg" style={{marginTop:'4px'}}>
                  <span style={{fontSize:'10px',fontWeight:700,color:'var(--tx3)',width:'36px',flexShrink:0}}>OCG</span>
                  <select id="f-ban-ocg" onChange={() => window._refilter?.()} style={{flex:1,background:'var(--sur2)',border:'1px solid var(--bor)',color:'var(--tx)',fontSize:'11px',padding:'5px 7px',borderRadius:'6px'}}>
                    <option value="">— Tous —</option>
                    <option value="Forbidden">🚫 Interdite</option>
                    <option value="Limited">⚠ Limitée (×1)</option>
                    <option value="Semi-Limited">⚡ Semi-Limitée (×2)</option>
                  </select>
                </div>
                <div className="ban-select-row" id="ban-row-goat" style={{marginTop:'4px',display:'none'}}>
                  <span style={{fontSize:'10px',fontWeight:700,color:'var(--gold)',width:'36px',flexShrink:0}}>GOAT</span>
                  <select id="f-ban-goat" onChange={() => window._refilter?.()} style={{flex:1,background:'var(--sur2)',border:'1px solid var(--gold)',color:'var(--tx)',fontSize:'11px',padding:'5px 7px',borderRadius:'6px'}}>
                    <option value="">— Tous —</option>
                    <option value="Forbidden">🚫 Interdite</option>
                    <option value="Limited">⚠ Limitée (×1)</option>
                    <option value="Semi-Limited">⚡ Semi-Limitée (×2)</option>
                  </select>
                </div>
                <div className="ban-select-row" id="ban-row-edison" style={{marginTop:'4px',display:'none'}}>
                  <span style={{fontSize:'10px',fontWeight:700,color:'#38bdf8',width:'52px',flexShrink:0}}>EDISON</span>
                  <select id="f-ban-edison" onChange={() => window._refilter?.()} style={{flex:1,background:'var(--sur2)',border:'1px solid #38bdf8',color:'var(--tx)',fontSize:'11px',padding:'5px 7px',borderRadius:'6px'}}>
                    <option value="">— Tous —</option>
                    <option value="Forbidden">🚫 Interdite</option>
                    <option value="Limited">⚠ Limitée (×1)</option>
                    <option value="Semi-Limited">⚡ Semi-Limitée (×2)</option>
                  </select>
                </div>
                <div className="ban-select-row" id="ban-row-md" style={{marginTop:'4px',display:'none'}}>
                  <span style={{fontSize:'10px',fontWeight:700,color:'#8b5cf6',width:'52px',flexShrink:0}}>MD</span>
                  <select id="f-ban-md" onChange={() => window._refilter?.()} style={{flex:1,background:'var(--sur2)',border:'1px solid #8b5cf6',color:'var(--tx)',fontSize:'11px',padding:'5px 7px',borderRadius:'6px'}}>
                    <option value="">— Tous —</option>
                    <option value="Forbidden">🚫 Interdite</option>
                    <option value="Limited">⚠ Limitée (×1)</option>
                    <option value="Semi-Limited">⚡ Semi-Limitée (×2)</option>
                  </select>
                </div>
                <div className="ban-select-row" id="ban-row-genesys" style={{marginTop:'4px',display:'none'}}>
                  <span style={{fontSize:'10px',fontWeight:700,color:'#8b5cf6',width:'52px',flexShrink:0}}>DP</span>
                  <input type="number" id="f-dp-min" min="0" max="100" placeholder="min" onChange={() => window._refilter?.()} style={{width:'52px',fontSize:'11px',padding:'4px 6px',background:'var(--sur2)',border:'1px solid #8b5cf6',borderRadius:'6px',color:'var(--tx)',textAlign:'center'}} />
                  <span style={{fontSize:'10px',color:'var(--tx3)',padding:'0 3px'}}>–</span>
                  <input type="number" id="f-dp-max" min="0" max="100" placeholder="max" onChange={() => window._refilter?.()} style={{width:'52px',fontSize:'11px',padding:'4px 6px',background:'var(--sur2)',border:'1px solid #8b5cf6',borderRadius:'6px',color:'var(--tx)',textAlign:'center'}} />
                  <button onClick={() => { document.getElementById('f-dp-min').value=''; document.getElementById('f-dp-max').value=''; window._refilter?.(); }} style={{marginLeft:'4px',background:'none',border:'none',color:'var(--tx3)',cursor:'pointer',fontSize:'11px',padding:'2px 5px',borderRadius:'4px'}} title="Réinitialiser">✕</button>
                </div>
              </div>

              <div className="sf-group">
                <div className="sf-lbl">Trier par</div>
                <select className="sf-input" id="f-sort" onChange={() => window._refilter?.()} style={{width:'100%'}}>
                  <option value="name-asc">Nom A→Z</option>
                  <option value="name-desc">Nom Z→A</option>
                  <option value="price-asc">Prix ↑ croissant</option>
                  <option value="price-desc">Prix ↓ décroissant</option>
                  <option value="atk-desc">ATK ↓ décroissant</option>
                  <option value="atk-asc">ATK ↑ croissant</option>
                  <option value="def-desc">DEF ↓ décroissant</option>
                  <option value="def-asc">DEF ↑ croissant</option>
                  <option value="level-desc">Niveau ↓ décroissant</option>
                  <option value="level-asc">Niveau ↑ croissant</option>
                  <option value="date-desc">📅 Date de sortie — plus récent</option>
                  <option value="date-asc">📅 Date de sortie — plus ancien</option>
                  <option value="dp-asc" id="sort-dp-asc" style={{display:'none'}}>Genesys DP ↑ croissant</option>
                  <option value="dp-desc" id="sort-dp-desc" style={{display:'none'}}>Genesys DP ↓ décroissant</option>
                </select>
              </div>

              <div className="sf-group">
                <div className="sf-lbl">Tags</div>
                <div className="fchips fchips-wrap" id="f-tags">
                  <button className="fchip" data-v="starter">🟢 Starter</button>
                  <button className="fchip" data-v="brick">🔴 Brick</button>
                  <button className="fchip" data-v="handtrap">🔵 Hand Trap</button>
                  <button className="fchip" data-v="breakboard">💥 Break Board</button>
                  <button className="fchip" data-v="extender">🟡 Extender</button>
                  <button className="fchip" data-v="staple">⭐ Staple générique</button>
                  <button className="fchip" data-v="consistance">🔵 Consistance</button>
                  <button className="fchip" data-v="favorite">❤️ Favori</button>
                </div>
              </div>

            </div>
          </div>
        </div>
        {/* /pnl-search */}

        <div className="resizer" id="rs1"></div>

        {/* DECK */}
        <div className="pnl" id="pnl-deck" style={{flex:1,overflow:'visible'}}>
          <div className="dscroll" id="dscroll" style={{padding:0}}></div>
        </div>

        <div className="resizer" id="rs2"></div>

        {/* DETAIL */}
        <div className="pnl" id="p-det" style={{width:'340px'}}>
          <div style={{flex:1,overflowY:'auto',display:'flex',flexDirection:'column'}} id="det-scroll" onContextMenu={(e) => { e.preventDefault(); window.A?.unpin(); }}>
            <div className="empty" id="emp">
              <div className="empty-ico">🃏</div>
              <div className="empty-txt">SURVOLEZ<br />UNE CARTE</div>
            </div>
            <div id="det"></div>
          </div>
        </div>
      </div>

      {/* TOOLTIP */}
      <div id="tag-menu">
        <div className="tag-menu-item" data-tag="starter" style={{display:"flex",alignItems:"center",gap:"6px"}}><img src="/assets/img/tags/starter.png" style={{width:"14px",height:"14px",objectFit:"contain"}} onError={e=>e.target.style.display="none"} />Starter</div>
        <div className="tag-menu-item" data-tag="brick" style={{display:"flex",alignItems:"center",gap:"6px"}}><img src="/assets/img/tags/brick.png" style={{width:"14px",height:"14px",objectFit:"contain"}} onError={e=>e.target.style.display="none"} />Brick</div>
        <div className="tag-menu-item" data-tag="handtrap" style={{display:"flex",alignItems:"center",gap:"6px"}}><img src="/assets/img/tags/handtrap.png" style={{width:"14px",height:"14px",objectFit:"contain"}} onError={e=>e.target.style.display="none"} />Hand Trap</div>
        <div className="tag-menu-item" data-tag="breakboard" style={{display:"flex",alignItems:"center",gap:"6px"}}><img src="/assets/img/tags/breakboard.png" style={{width:"14px",height:"14px",objectFit:"contain"}} onError={e=>e.target.style.display="none"} />Break Board</div>
        <div className="tag-menu-item" data-tag="extender" style={{display:"flex",alignItems:"center",gap:"6px"}}><img src="/assets/img/tags/extender.png" style={{width:"14px",height:"14px",objectFit:"contain"}} onError={e=>e.target.style.display="none"} />Extender</div>
        <div className="tag-menu-item" data-tag="staple" style={{display:"flex",alignItems:"center",gap:"6px"}}><img src="/assets/img/tags/staple.png" style={{width:"14px",height:"14px",objectFit:"contain"}} onError={e=>e.target.style.display="none"} />Staple générique</div>
        <div className="tag-menu-item" data-tag="consistance" style={{display:"flex",alignItems:"center",gap:"6px"}}><img src="/assets/img/tags/consistance.png" style={{width:"14px",height:"14px",objectFit:"contain"}} onError={e=>e.target.style.display="none"} />Consistance</div>
        <div className="tag-menu-item" data-tag="favorite">❤️ Favori</div>
        <div className="tag-menu-item" data-clear="1" style={{borderTop:'1px solid var(--bor)',marginTop:'3px',paddingTop:'6px',color:'var(--tx3)',fontSize:'11px'}}>✕ Retirer tous les tags</div>
      </div>

      <div id="card-tooltip"><img id="tt-img" src="" alt="" /></div>

      {/* MODAL DECKS */}
      <div className="modal-bg" id="modal-decks" onClick={(e) => { if(e.target===e.currentTarget) window.closeModal?.('modal-decks'); }}>
        <div className="modal">
          <div className="modal-hd">
            <span className="modal-title">MES DECKS</span>
            <button className="modal-close" onClick={() => window.closeModal?.('modal-decks')}>✕</button>
          </div>
          <div className="modal-body">
            <div className="deck-filters" id="deck-filters">
              <button className="deck-filter-btn on" data-f="all"        onClick={() => window.setDeckFilter?.('all')}>Tous</button>
              <button className="deck-filter-btn"    data-f="fav"        onClick={() => window.setDeckFilter?.('fav')}>❤️ Favoris</button>
              <button className="deck-filter-btn"    data-f="az"         onClick={() => window.setDeckFilter?.('az')}>A–Z</button>
              <button className="deck-filter-btn"    data-f="price-desc" onClick={() => window.setDeckFilter?.('price-desc')}>+ cher</button>
              <button className="deck-filter-btn"    data-f="price-asc"  onClick={() => window.setDeckFilter?.('price-asc')}>- cher</button>
              <div className="deck-filter-sep"></div>
              <button className="deck-filter-btn"    data-f="tcg"        onClick={() => window.setDeckFilter?.('tcg')}>TCG</button>
              <button className="deck-filter-btn"    data-f="ocg"        onClick={() => window.setDeckFilter?.('ocg')}>OCG</button>
              <button className="deck-filter-btn"    data-f="goat"       onClick={() => window.setDeckFilter?.('goat')}>Goat</button>
              <button className="deck-filter-btn"    data-f="edison"     onClick={() => window.setDeckFilter?.('edison')}>Edison</button>
              <button className="deck-filter-btn"    data-f="genesys"    onClick={() => window.setDeckFilter?.('genesys')}>Genesys</button>
              <button className="deck-filter-btn"    data-f="masterduel" onClick={() => window.setDeckFilter?.('masterduel')}>Master Duel</button>
            </div>
            <div className="deck-grid" id="decks-grid"></div>
            <div style={{display:'flex',justifyContent:'center',gap:'10px',paddingTop:'4px'}}>
              <button className="tb" onClick={() => { window.newDeck?.(); window.closeModal?.('modal-decks'); }} style={{padding:'8px 28px',background:'var(--green)',color:'#fff',border:'none'}}>✚ Nouveau deck</button>
              <button className="tb prim" onClick={() => { window.A?.save(); window.renderSavedDecks?.(); }} style={{padding:'8px 28px'}}>💾 Sauvegarder le deck actuel</button>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL STATS */}
      <div className="modal-bg" id="modal-stats" onClick={(e) => { if(e.target===e.currentTarget) window.closeModal?.('modal-stats'); }}>
        <div className="modal" style={{width:'min(96vw,1360px)',maxHeight:'92vh'}}>
          <div className="modal-hd">
            <span className="modal-title">STATISTIQUES DU DECK</span>
            <button className="modal-close" onClick={() => window.closeModal?.('modal-stats')}>✕</button>
          </div>
          <div className="modal-body" id="stats-body" style={{display:'flex',flexDirection:'column',overflow:'hidden',padding:0}}></div>
        </div>
      </div>

      {/* MODAL COMBOS */}
      <div className="modal-bg" id="modal-combos" onClick={(e) => { if(e.target===e.currentTarget) window.closeModal?.('modal-combos'); }}>
        <div className="modal" style={{maxWidth:'520px'}}>
          <div className="modal-hd">
            <span className="modal-title">🔗 LIGNES DE COMBO</span>
            <button className="modal-close" onClick={() => window.closeModal?.('modal-combos')}>✕</button>
          </div>
          <div className="modal-body" id="combos-body" style={{padding:'16px'}}></div>
        </div>
      </div>

      {/* MODAL SIMULATEUR */}
      <div className="modal-bg" id="modal-sim" onClick={(e) => { if(e.target===e.currentTarget) window.closeModal?.('modal-sim'); }}>
        <div className="modal">
          <div className="modal-hd">
            <span className="modal-title">SIMULATEUR DE MAIN</span>
            <button className="modal-close" onClick={() => window.closeModal?.('modal-sim')}>✕</button>
          </div>
          <div className="modal-body" id="sim-body"></div>
        </div>
      </div>

      {/* MODAL OPTIONS */}
      <div className="modal-bg" id="modal-options" onClick={(e) => { if(e.target===e.currentTarget) window.closeModal?.('modal-options'); }}>
        <div className="modal" id="modal-options-inner">
          <div className="modal-hd">
            <span className="modal-title">OPTIONS</span>
            <button className="modal-close" onClick={() => window.closeModal?.('modal-options')}>✕</button>
          </div>
          <div className="modal-body">
            <div className="opt-section">
              <div className="opt-section-title">Apparence</div>
              <div className="opt-row">
                <div><div className="opt-lbl">Thème sombre</div></div>
                <button className="opt-toggle" id="opt-dark" onClick={(e) => window.optToggleDark?.(e.currentTarget)}></button>
              </div>
              <div className="opt-row">
                <div>
                  <div className="opt-lbl">Désactiver les animations</div>
                </div>
                <button className="opt-toggle" id="opt-no-anim" onClick={(e) => window.optToggleAnimations?.(e.currentTarget)}></button>
              </div>
            </div>
            <div className="opt-section">
              <div className="opt-section-title">Cache &amp; Performances</div>
              <div className="opt-row">
                <div>
                  <div className="opt-lbl">Cache images</div>
                  <div className="opt-sublbl" id="sw-cache-info">Images mises en cache localement (30 jours)</div>
                </div>
                <button className="opt-btn" onClick={() => window.clearImageCache?.()} style={{color:'var(--red)',borderColor:'var(--red)'}}>🗑</button>
              </div>
            </div>
            <div className="opt-section">
              <div className="opt-section-title">Langue des cartes</div>
              <div className="opt-row">
                <div><div className="opt-lbl">Affichage des noms et effets</div><div className="opt-sublbl">Relance le chargement si changé</div></div>
                <div className="opt-ctrl">
                  <button className="opt-btn on" id="opt-lang-fr" onClick={(e) => { if(window.optSetLang) window.optSetLang('fr',e.currentTarget); }}>🇫🇷 FR</button>
                  <button className="opt-btn"    id="opt-lang-en" onClick={(e) => { if(window.optSetLang) window.optSetLang('en',e.currentTarget); }}>🇬🇧 EN</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* STATUS BAR */}
      <div id="sbar-wrap"><span id="sb">Bienvenue · Recherchez une carte pour commencer</span></div>

    </div>

    {/* VER MENU — hors du bar pour éviter le stacking context backdrop-filter */}
    <div id="ver-menu" style={{display:'none',position:'fixed',minWidth:'280px',background:'var(--sur)',border:'1px solid rgba(123,159,249,.2)',borderRadius:'12px',padding:'6px',boxShadow:'0 16px 48px rgba(0,0,0,.6),0 0 0 1px rgba(123,159,249,.08) inset',zIndex:99999,maxHeight:'360px',overflowY:'auto',backdropFilter:'blur(16px)'}}></div>

    {/* DL MENU — hors du bar pour éviter le stacking context backdrop-filter */}
    <div id="dl-menu" style={{display:'none',position:'fixed',background:'var(--sur)',border:'1px solid rgba(123,159,249,.2)',borderRadius:'12px',padding:'6px',minWidth:'210px',boxShadow:'0 12px 40px rgba(0,0,0,.5)',zIndex:99999,backdropFilter:'blur(16px)'}}>
      <button className="dl-item" onClick={() => { window.A?.exportYDK(); window.closeDlMenu?.(); }}>🃏 Fichier .ydk</button>
      <button className="dl-item" onClick={() => { window.A?.exportTXT(); window.closeDlMenu?.(); }}>📄 Liste .txt (bloc-notes)</button>
      <button className="dl-item" onClick={() => { window.A?.exportIMG(); window.closeDlMenu?.(); }}>🖼 Image .png</button>
      <button className="dl-item" onClick={() => { window.A?.exportPDF(); window.closeDlMenu?.(); }}>📋 Decklist PDF tournoi</button>
      <div style={{height:'1px',background:'rgba(255,255,255,.07)',margin:'4px 0'}}/>
      <button className="dl-item" onClick={() => { window._exportShareLink?.(); window.closeDlMenu?.(); }} style={{color:'var(--blue)'}}>🔗 Lien Fuwalab (partager)</button>
    </div>
    </>
  )
}
