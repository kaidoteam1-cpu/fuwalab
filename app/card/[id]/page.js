'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import SharedNav from '../../components/SharedNav.js'

const TYPE_COLOR = (type = '') => {
  const t = type.toLowerCase()
  if (t.includes('fusion'))    return '#a855f7'
  if (t.includes('synchro'))   return '#e5e7eb'
  if (t.includes('xyz'))       return '#1f2937'
  if (t.includes('link'))      return '#3b82f6'
  if (t.includes('ritual'))    return '#60a5fa'
  if (t.includes('pendulum'))  return '#10b981'
  if (t.includes('effect'))    return '#f97316'
  if (t.includes('normal'))    return '#fbbf24'
  if (t.includes('spell'))     return '#22c55e'
  if (t.includes('trap'))      return '#ec4899'
  return '#6b7280'
}

const ATTR_COLOR = { DARK:'#7c3aed', LIGHT:'#fbbf24', EARTH:'#92400e', WATER:'#3b82f6', FIRE:'#ef4444', WIND:'#10b981', DIVINE:'#f59e0b' }
const ATTR_ICON  = { DARK:'🌑', LIGHT:'✨', EARTH:'🌍', WATER:'💧', FIRE:'🔥', WIND:'🌪️', DIVINE:'☀️' }
const RARITY_COLOR = { 'Common':'#9ca3af', 'Rare':'#60a5fa', 'Super Rare':'#fbbf24', 'Ultra Rare':'#f97316', 'Secret Rare':'#ec4899', 'Starlight Rare':'#a78bfa' }

export default function CardPage({ params }) {
  const [card,        setCard]        = useState(null)
  const [loading,     setLoading]     = useState(true)
  const [error,       setError]       = useState(null)
  const [theme,       setTheme]       = useState('dark')
  const [artIdx,      setArtIdx]      = useState(0)
  const [price,       setPrice]       = useState(null)
  const [sets,        setSets]        = useState([])
  const [mounted,     setMounted]     = useState(false)
  // Nouvelles sections
  const [similar,     setSimilar]     = useState([])
  const [cardNames,   setCardNames]   = useState({})
  const [decks,       setDecks]       = useState([])
  const [banlistHist, setBanlistHist] = useState([])
  const [deckFilter,  setDeckFilter]  = useState('all') // 'all' | 'tournament'

  useEffect(() => {
    setMounted(true)
    const savedTheme  = localStorage.getItem('fuwa_theme') || localStorage.getItem('ygo_theme') || 'dark'
    setTheme(savedTheme)
    document.documentElement.setAttribute('data-theme', savedTheme)
    const savedNoAnim = localStorage.getItem('ygo_no_animations') === '1'
    if (savedNoAnim) document.documentElement.classList.add('no-animations')
  }, [])

  useEffect(() => {
    const sync = () => setTheme(localStorage.getItem('fuwa_theme') || 'dark')
    window.addEventListener('fuwa:theme', sync)
    return () => window.removeEventListener('fuwa:theme', sync)
  }, [])

  useEffect(() => {
    const id = params?.id
    if (!id) return

    // Fetch données de la carte (YGOProDeck)
    fetch(`/api/proxy?url=${encodeURIComponent(`https://db.ygoprodeck.com/api/v7/cardinfo.php?id=${id}&misc=yes`)}`)
      .then(r => r.json())
      .then(data => {
        const c = data.data?.[0]
        if (!c) { setError('Carte introuvable'); setLoading(false); return }
        setCard(c)
        setSets(c.card_sets || [])
        const p = c.card_prices?.[0]
        if (p) setPrice(p)
        setLoading(false)
      })
      .catch(() => { setError('Erreur de chargement'); setLoading(false) })

    // Fetch cartes similaires (lift/cooccurrence)
    fetch(`/api/api?action=lift&card_id=${id}&limit=8`)
      .then(r => r.json())
      .then(data => {
        if (data.ok && data.results?.length) {
          setSimilar(data.results)
          // Fetch les noms des cartes similaires
          const ids = data.results.map(r => r.card_id).join(',')
          fetch(`/api/proxy?url=${encodeURIComponent(`https://db.ygoprodeck.com/api/v7/cardinfo.php?id=${ids}`)}`)
            .then(r => r.json())
            .then(d => {
              const map = {}
              d.data?.forEach(c => {
                map[c.id] = { name: c.name, img: c.card_images?.[0]?.image_url_small }
              })
              setCardNames(map)
            })
            .catch(() => {})
        }
      })
      .catch(() => {})

    // Fetch decks contenant cette carte
    fetch(`/api/deck?action=by_card&card_id=${id}&limit=6`)
      .then(r => r.json())
      .then(data => { if (data.ok) setDecks(data.decks || []) })
      .catch(() => {})

    // Fetch banlist history (YGOProDeck)
    fetch(`/api/proxy?url=${encodeURIComponent(`https://db.ygoprodeck.com/api/v7/cardinfo.php?id=${id}&banlist_info=yes`)}`)
      .then(r => r.json())
      .then(data => {
        const hist = data.data?.[0]?.misc_info?.[0]?.ban_history
        if (hist) setBanlistHist(hist)
      })
      .catch(() => {})

  }, [params?.id])

  if (!mounted) return null

  const D = theme === 'dark'
  const bg     = D ? '#07070f' : '#f8f7ff'
  const cardBg = D ? '#0d0d1a' : '#ffffff'
  const bor    = D ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.08)'
  const tx     = D ? '#f0eeff' : '#1a1535'
  const tx2    = D ? '#a89ec4' : '#6b5fa0'
  const tx3    = D ? '#6b6390' : '#a89ec4'

  const vars = {
    '--orb1': D?'#7b9ff9':'#c4b5fd',
    '--orb2': D?'#a78bfa':'#f9a8d4',
    '--orb3': D?'#f472b6':'#93c5fd',
  }

  const tc = TYPE_COLOR(card?.type)
  const ac = ATTR_COLOR[card?.attribute?.toUpperCase?.()] || '#6b7280'
  const imgUrl = card?.card_images?.[artIdx]?.image_url || ''
  const cmUrl  = card ? `https://www.cardmarket.com/en/YuGiOh/Products/Search?searchString=${encodeURIComponent(card.name)}` : '#'
  const isMonster = card?.type?.toLowerCase().includes('monster') || card?.type?.toLowerCase().includes('fusion') || card?.type?.toLowerCase().includes('synchro') || card?.type?.toLowerCase().includes('xyz') || card?.type?.toLowerCase().includes('link')

  const filteredDecks = deckFilter === 'tournament'
    ? decks.filter(d => d.format && d.format.toLowerCase().includes('tournament'))
    : decks

  const STATUS_COLOR = { Forbidden:'#ef4444', Limited:'#f97316', 'Semi-Limited':'#fbbf24', Unlimited:'#22c55e' }

  if (error) return (
    <div style={{ minHeight:'100vh', background:bg, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:'16px', color:tx, fontFamily:"'Outfit',sans-serif" }}>
      <span style={{ fontSize:'64px' }}>🃏</span>
      <h1 style={{ fontSize:'24px', fontWeight:800 }}>{error}</h1>
      <Link href="/" style={{ color:'#7b9ff9', textDecoration:'none' }}>← Accueil</Link>
    </div>
  )

  return (
    <div style={{ ...vars, minHeight:'100vh', background:bg, color:tx, fontFamily:"'Outfit',sans-serif" }}>
      <style suppressHydrationWarning>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800;900&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        @keyframes fadeUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
        @keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}

        .bg-orbs{position:fixed;inset:0;pointer-events:none;z-index:0;overflow:hidden}
        .orb{position:absolute;border-radius:50%;filter:blur(110px);opacity:.26;will-change:transform}
        .orb1{width:500px;height:500px;background:var(--orb1);top:-160px;left:-80px;animation:drift1 22s ease-in-out infinite}
        .orb2{width:400px;height:400px;background:var(--orb2);top:350px;right:-100px;animation:drift2 28s ease-in-out infinite}
        .orb3{width:320px;height:320px;background:var(--orb3);bottom:60px;left:50%;animation:drift3 19s ease-in-out infinite}
        @keyframes drift1{0%,100%{transform:translate(0,0)}50%{transform:translate(26px,36px)}}
        @keyframes drift2{0%,100%{transform:translate(0,0)}50%{transform:translate(-34px,26px)}}
        @keyframes drift3{0%,100%{transform:translate(0,0)}50%{transform:translate(16px,-24px)}}
        .no-animations .orb{animation:none!important}

        .info-row{display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid ${bor}}
        .info-label{font-size:12px;font-weight:700;letter-spacing:.5px;color:${tx3};text-transform:uppercase}
        .info-val{font-size:14px;font-weight:600;color:${tx};text-align:right;max-width:65%}
        .set-row{display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:10px;background:${D?'rgba(255,255,255,.03)':'rgba(0,0,0,.03)'};border:1px solid ${bor};transition:.15s}
        .set-row:hover{border-color:rgba(123,159,249,.25);background:rgba(123,159,249,.05)}
        .art-thumb{width:52px;height:76px;border-radius:6px;object-fit:cover;cursor:pointer;border:2px solid transparent;transition:.2s;flex-shrink:0}
        .art-thumb.on{border-color:#7b9ff9;box-shadow:0 0 12px rgba(123,159,249,.4)}
        .art-thumb:not(.on):hover{border-color:rgba(123,159,249,.4);transform:scale(1.05)}
        .price-box{background:linear-gradient(135deg,rgba(123,159,249,.08),rgba(167,139,250,.08));border:1px solid rgba(123,159,249,.2);border-radius:14px;padding:16px}
        .sim-card{display:flex;flex-direction:column;align-items:center;gap:6px;cursor:pointer;text-decoration:none;transition:.18s}
        .sim-card:hover{transform:translateY(-4px)}
        .sim-card img{width:56px;height:80px;border-radius:6px;object-fit:cover;border:2px solid ${bor};transition:.18s}
        .sim-card:hover img{border-color:rgba(123,159,249,.5)}
        .deck-card{display:flex;align-items:center;gap:12px;padding:10px 14px;border-radius:12px;background:${D?'rgba(255,255,255,.03)':'rgba(0,0,0,.03)'};border:1px solid ${bor};text-decoration:none;color:${tx};transition:.15s}
        .deck-card:hover{border-color:rgba(123,159,249,.3);background:rgba(123,159,249,.05)}
        .filter-btn{padding:6px 14px;border-radius:99px;font-size:12px;font-weight:700;cursor:pointer;border:1px solid ${bor};transition:.15s;background:transparent;color:${tx3}}
        .filter-btn.active{background:rgba(123,159,249,.15);border-color:rgba(123,159,249,.4);color:#7b9ff9}
        ::-webkit-scrollbar{width:4px}
        ::-webkit-scrollbar-thumb{background:rgba(123,159,249,.3);border-radius:2px}
      `}</style>

      <div className="bg-orbs">
        <div className="orb orb1" />
        <div className="orb orb2" />
        <div className="orb orb3" />
      </div>

      <SharedNav currentPage="" />

      {loading ? (
        <div style={{ display:'grid', gridTemplateColumns:'320px 1fr', gap:'32px', padding:'40px 32px', maxWidth:'1100px', margin:'0 auto', position:'relative', zIndex:1 }}>
          <div style={{ height:'460px', borderRadius:'16px', background:D?'rgba(255,255,255,.04)':'rgba(0,0,0,.04)', animation:'shimmer 1.5s infinite', backgroundSize:'200% 100%' }} />
          <div style={{ display:'flex', flexDirection:'column', gap:'16px' }}>
            {[...Array(8)].map((_,i) => <div key={i} style={{ height:'40px', borderRadius:'8px', background:D?'rgba(255,255,255,.04)':'rgba(0,0,0,.04)', animation:'shimmer 1.5s infinite', backgroundSize:'200% 100%', width:`${60+i*5}%` }} />)}
          </div>
        </div>
      ) : card && (
        <div style={{ maxWidth:'1100px', margin:'0 auto', padding:'40px 28px 80px', animation:'fadeUp .4s ease', position:'relative', zIndex:1 }}>
          <div style={{ display:'grid', gridTemplateColumns:'minmax(240px,320px) 1fr', gap:'40px', alignItems:'start' }}>

            {/* ── COLONNE GAUCHE : image ── */}
            <div style={{ position:'sticky', top:'72px' }}>
              <div style={{ position:'relative', borderRadius:'16px', overflow:'hidden', boxShadow:'0 32px 80px rgba(0,0,0,.6)', marginBottom:'16px', background:`${tc}10` }}>
                <img src={imgUrl} alt={card.name}
                  style={{ width:'100%', display:'block', borderRadius:'16px' }}
                  onError={e => e.target.style.opacity='.2'}
                />
                <div style={{ position:'absolute', inset:0, background:`radial-gradient(ellipse at bottom, ${tc}20, transparent 70%)`, pointerEvents:'none', borderRadius:'16px' }} />
              </div>

              {card.card_images?.length > 1 && (
                <div>
                  <p style={{ fontSize:'11px', fontWeight:700, letterSpacing:'1px', textTransform:'uppercase', color:tx3, marginBottom:'8px' }}>Artworks alternatifs</p>
                  <div style={{ display:'flex', gap:'6px', flexWrap:'wrap' }}>
                    {card.card_images.map((img, i) => (
                      <img key={i} src={img.image_url_small} alt=""
                        className={`art-thumb${artIdx===i?' on':''}`}
                        onClick={() => setArtIdx(i)}
                        onError={e => e.target.style.display='none'}
                      />
                    ))}
                  </div>
                </div>
              )}

              {price && (
                <div className="price-box" style={{ marginTop:'16px' }}>
                  <p style={{ fontSize:'11px', fontWeight:700, letterSpacing:'1px', textTransform:'uppercase', color:'#7b9ff9', marginBottom:'12px' }}>💰 Prix du marché</p>
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'8px', marginBottom:'12px' }}>
                    {[
                      ['Cardmarket', price.cardmarket_price],
                      ['TCGPlayer',  price.tcgplayer_price],
                      ['eBay',       price.ebay_price],
                      ['Amazon',     price.amazon_price],
                    ].filter(([,v]) => v && v !== '0.00').map(([lbl, val]) => (
                      <div key={lbl} style={{ textAlign:'center', background:D?'rgba(255,255,255,.04)':'rgba(0,0,0,.04)', borderRadius:'8px', padding:'8px' }}>
                        <div style={{ fontSize:'16px', fontWeight:800, color:'#fbbf24' }}>{parseFloat(val).toFixed(2)}€</div>
                        <div style={{ fontSize:'10px', color:tx3, marginTop:'2px' }}>{lbl}</div>
                      </div>
                    ))}
                  </div>
                  <a href={cmUrl} target="_blank" rel="noopener noreferrer"
                    style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:'7px', padding:'10px', borderRadius:'10px', background:'linear-gradient(135deg,#7b9ff9,#a78bfa)', color:'#fff', textDecoration:'none', fontSize:'13px', fontWeight:700 }}>
                    🛒 Voir sur Cardmarket
                  </a>
                </div>
              )}
            </div>

            {/* ── COLONNE DROITE : infos ── */}
            <div style={{ display:'flex', flexDirection:'column', gap:'24px' }}>
              <div>
                <div style={{ display:'flex', alignItems:'center', gap:'10px', marginBottom:'10px', flexWrap:'wrap' }}>
                  {card.attribute && (
                    <span style={{ padding:'4px 12px', borderRadius:'99px', fontSize:'12px', fontWeight:700, background:`${ac}20`, color:ac, border:`1px solid ${ac}40` }}>
                      {ATTR_ICON[card.attribute?.toUpperCase()] || ''} {card.attribute}
                    </span>
                  )}
                  <span style={{ padding:'4px 12px', borderRadius:'99px', fontSize:'12px', fontWeight:700, background:`${tc}20`, color:tc, border:`1px solid ${tc}40` }}>
                    {card.type}
                  </span>
                  {card.race && <span style={{ padding:'4px 10px', borderRadius:'99px', fontSize:'11px', fontWeight:600, background:D?'rgba(255,255,255,.05)':'rgba(0,0,0,.05)', color:tx3, border:`1px solid ${bor}` }}>{card.race}</span>}
                </div>
                <h1 style={{ fontSize:'clamp(20px,3vw,32px)', fontWeight:900, letterSpacing:'-0.5px', lineHeight:1.15, marginBottom:'6px' }}>{card.name}</h1>
                {card.archetype && <p style={{ fontSize:'13px', color:'#8b73f5', fontWeight:600 }}>Archétype : {card.archetype}</p>}
              </div>

              {isMonster && (
                <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(100px,1fr))', gap:'10px' }}>
                  {card.level != null && (
                    <div style={{ background:cardBg, border:`1px solid ${bor}`, borderRadius:'12px', padding:'12px 16px', textAlign:'center' }}>
                      <div style={{ fontSize:'22px', fontWeight:900, color:'#fbbf24' }}>{'⭐'.repeat(Math.min(card.level,12))}</div>
                      <div style={{ fontSize:'10px', color:tx3, marginTop:'4px', fontWeight:700, letterSpacing:'1px', textTransform:'uppercase' }}>{card.level > 0 ? (card.type?.toLowerCase().includes('xyz') ? 'Rang' : 'Niveau') : 'Link'} {card.level||card.linkval}</div>
                    </div>
                  )}
                  {card.atk != null && (
                    <div style={{ background:cardBg, border:`1px solid ${bor}`, borderRadius:'12px', padding:'12px 16px', textAlign:'center' }}>
                      <div style={{ fontSize:'24px', fontWeight:900, color:'#ef4444' }}>{card.atk === -1 ? '?' : card.atk}</div>
                      <div style={{ fontSize:'10px', color:tx3, marginTop:'4px', fontWeight:700, letterSpacing:'1px', textTransform:'uppercase' }}>ATK</div>
                    </div>
                  )}
                  {card.def != null && !card.linkval && (
                    <div style={{ background:cardBg, border:`1px solid ${bor}`, borderRadius:'12px', padding:'12px 16px', textAlign:'center' }}>
                      <div style={{ fontSize:'24px', fontWeight:900, color:'#3b82f6' }}>{card.def === -1 ? '?' : card.def}</div>
                      <div style={{ fontSize:'10px', color:tx3, marginTop:'4px', fontWeight:700, letterSpacing:'1px', textTransform:'uppercase' }}>DEF</div>
                    </div>
                  )}
                  {card.linkval && (
                    <div style={{ background:cardBg, border:`1px solid ${bor}`, borderRadius:'12px', padding:'12px 16px', textAlign:'center' }}>
                      <div style={{ fontSize:'24px', fontWeight:900, color:'#3b82f6' }}>{card.linkval}</div>
                      <div style={{ fontSize:'10px', color:tx3, marginTop:'4px', fontWeight:700, letterSpacing:'1px', textTransform:'uppercase' }}>LINK</div>
                    </div>
                  )}
                </div>
              )}

              <div style={{ background:cardBg, border:`1px solid ${bor}`, borderRadius:'14px', padding:'18px 20px' }}>
                <p style={{ fontSize:'11px', fontWeight:700, letterSpacing:'1.5px', textTransform:'uppercase', color:tx3, marginBottom:'10px' }}>
                  {isMonster ? (card.desc?.includes('●') ? '⚡ Effets' : '📖 Effet') : card.type?.toLowerCase().includes('spell') ? '🟢 Effet du Sort' : '🔴 Effet du Piège'}
                </p>
                <p style={{ fontSize:'14px', lineHeight:1.75, color:tx2, whiteSpace:'pre-wrap' }}>{card.desc}</p>
              </div>

              {card.banlist_info && Object.values(card.banlist_info).some(v => v && v !== 'Unlimited') && (
                <div>
                  <p style={{ fontSize:'11px', fontWeight:700, letterSpacing:'1.5px', textTransform:'uppercase', color:tx3, marginBottom:'10px' }}>⚖️ Statut Banlist</p>
                  <div style={{ display:'flex', gap:'8px', flexWrap:'wrap' }}>
                    {Object.entries(card.banlist_info).map(([fmt, status]) => {
                      if (!status || status === 'Unlimited') return null
                      const col = status === 'Forbidden' ? '#ef4444' : status === 'Limited' ? '#f97316' : '#fbbf24'
                      const fmtLabel = { ban_tcg:'TCG', ban_ocg:'OCG', ban_goat:'GOAT' }[fmt] || fmt
                      return (
                        <span key={fmt} style={{ padding:'4px 12px', borderRadius:'99px', fontSize:'12px', fontWeight:700, background:`${col}18`, color:col, border:`1px solid ${col}40` }}>
                          {fmtLabel} · {status}
                        </span>
                      )
                    })}
                  </div>
                </div>
              )}

              <div style={{ background:cardBg, border:`1px solid ${bor}`, borderRadius:'14px', overflow:'hidden' }}>
                <p style={{ fontSize:'11px', fontWeight:700, letterSpacing:'1.5px', textTransform:'uppercase', color:tx3, padding:'14px 18px 10px' }}>📋 Informations</p>
                {[
                  ['ID', card.id],
                  card.scale != null && ['Échelle Pendule', card.scale],
                  card.linkmarkers?.length && ['Flèches Link', card.linkmarkers?.join(' ')],
                  card.misc_info?.[0]?.tcg_date && ['Date sortie TCG', card.misc_info[0].tcg_date],
                  card.misc_info?.[0]?.ocg_date && ['Date sortie OCG', card.misc_info[0].ocg_date],
                  card.misc_info?.[0]?.md_rarity && ['Rareté Master Duel', card.misc_info[0].md_rarity],
                ].filter(Boolean).map(([lbl, val]) => (
                  <div key={lbl} className="info-row" style={{ padding:'10px 18px' }}>
                    <span className="info-label">{lbl}</span>
                    <span className="info-val">{val}</span>
                  </div>
                ))}
              </div>

              {sets.length > 0 && (
                <div>
                  <p style={{ fontSize:'11px', fontWeight:700, letterSpacing:'1.5px', textTransform:'uppercase', color:tx3, marginBottom:'10px' }}>
                    📦 Extensions ({sets.length})
                  </p>
                  <div style={{ display:'flex', flexDirection:'column', gap:'6px', maxHeight:'300px', overflowY:'auto', paddingRight:'4px' }}>
                    {sets.map((s, i) => {
                      const rarCol = RARITY_COLOR[s.set_rarity] || '#6b7280'
                      return (
                        <div key={i} className="set-row">
                          <div style={{ flex:1, minWidth:0 }}>
                            <div style={{ fontSize:'13px', fontWeight:700, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{s.set_name}</div>
                            <div style={{ fontSize:'11px', color:tx3, marginTop:'2px' }}>{s.set_code}</div>
                          </div>
                          <span style={{ fontSize:'11px', fontWeight:700, color:rarCol, background:`${rarCol}15`, padding:'2px 8px', borderRadius:'99px', flexShrink:0 }}>{s.set_rarity}</span>
                          {s.set_price && s.set_price !== '0.00' && (
                            <span style={{ fontSize:'12px', fontWeight:700, color:'#fbbf24', marginLeft:'8px', flexShrink:0 }}>{parseFloat(s.set_price).toFixed(2)}€</span>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* ── SECTION : Artworks variants (grande vue) ── */}
              {card.card_images?.length > 1 && (
                <div>
                  <p style={{ fontSize:'11px', fontWeight:700, letterSpacing:'1.5px', textTransform:'uppercase', color:tx3, marginBottom:'14px' }}>
                    🎨 {card.name} Variant Artwork
                  </p>
                  <div style={{ display:'flex', gap:'12px', flexWrap:'wrap' }}>
                    {card.card_images.map((img, i) => (
                      <div key={i} style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:'6px' }}>
                        <img
                          src={img.image_url}
                          alt={`${card.name} art ${i+1}`}
                          style={{ width:'110px', borderRadius:'10px', boxShadow:'0 8px 24px rgba(0,0,0,.4)', cursor:'pointer', border: artIdx===i ? '2px solid #7b9ff9' : '2px solid transparent', transition:'.2s' }}
                          onClick={() => setArtIdx(i)}
                          onError={e => e.target.style.display='none'}
                        />
                        <span style={{ fontSize:'10px', color:tx3, fontWeight:600 }}>Art {i+1}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ── SECTION : Cartes similaires ── */}
              {similar.length > 0 && (
                <div>
                  <p style={{ fontSize:'11px', fontWeight:700, letterSpacing:'1.5px', textTransform:'uppercase', color:tx3, marginBottom:'14px' }}>
                    ⭐ Cards similar to {card.name}
                  </p>
                  <div style={{ display:'flex', gap:'10px', flexWrap:'wrap' }}>
                    {similar.map(s => {
                      const info = cardNames[s.card_id]
                      return (
                        <Link key={s.card_id} href={`/card/${s.card_id}`} className="sim-card" title={info?.name || s.card_id}>
                          {info?.img
                            ? <img src={info.img} alt={info.name} onError={e => e.target.style.opacity='.3'} />
                            : <div style={{ width:'56px', height:'80px', borderRadius:'6px', background:D?'rgba(255,255,255,.06)':'rgba(0,0,0,.06)', border:`1px solid ${bor}` }} />
                          }
                          <span style={{ fontSize:'10px', color:tx3, fontWeight:600, maxWidth:'64px', textAlign:'center', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                            {info?.name || '…'}
                          </span>
                          <span style={{ fontSize:'9px', color:'#7b9ff9', fontWeight:700 }}>×{s.lift} lift</span>
                        </Link>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* ── SECTION : Decks contenant cette carte ── */}
              {decks.length > 0 && (
                <div>
                  <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'12px', flexWrap:'wrap', gap:'8px' }}>
                    <p style={{ fontSize:'11px', fontWeight:700, letterSpacing:'1.5px', textTransform:'uppercase', color:tx3 }}>
                      🗂 Decks with {card.name}
                    </p>
                    <div style={{ display:'flex', gap:'6px' }}>
                      <button className={`filter-btn${deckFilter==='all'?' active':''}`} onClick={() => setDeckFilter('all')}>All Decks 🔍</button>
                      <button className={`filter-btn${deckFilter==='tournament'?' active':''}`} onClick={() => setDeckFilter('tournament')}>Tournament Decks 🏆</button>
                    </div>
                  </div>
                  <div style={{ display:'flex', flexDirection:'column', gap:'8px' }}>
                    {(filteredDecks.length ? filteredDecks : decks).map(d => {
                      const coverImg = d.preview_ids?.[0] ? `https://images.ygoprodeck.com/images/cards_small/${d.preview_ids[0]}.jpg` : null
                      const timeAgo = (() => {
                        const diff = Math.floor(Date.now()/1000) - d.submitted_at
                        if (diff < 60) return `${diff}s ago`
                        if (diff < 3600) return `${Math.floor(diff/60)} minutes ago`
                        if (diff < 86400) return `${Math.floor(diff/3600)} hours ago`
                        return `${Math.floor(diff/86400)} days ago`
                      })()
                      const formatLabel = d.format ? d.format.replace(/_/g,' ') : 'Non-Meta Decks'
                      return (
                        <Link key={d.id} href={`/builder/${d.share_code}`} className="deck-card">
                          {coverImg && (
                            <img src={coverImg} alt="" style={{ width:'44px', height:'62px', borderRadius:'6px', objectFit:'cover', flexShrink:0 }}
                              onError={e => e.target.style.display='none'} />
                          )}
                          <div style={{ flex:1, minWidth:0 }}>
                            <div style={{ display:'flex', alignItems:'center', gap:'8px', marginBottom:'4px' }}>
                              <span style={{ fontSize:'10px', fontWeight:700, padding:'2px 8px', borderRadius:'99px', background:'rgba(123,159,249,.12)', color:'#7b9ff9' }}>{formatLabel}</span>
                            </div>
                            <div style={{ fontSize:'14px', fontWeight:700, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{d.name}</div>
                            <div style={{ fontSize:'11px', color:tx3, marginTop:'3px' }}>
                              {d.author_name || 'Joueur'} · {timeAgo}
                            </div>
                          </div>
                          <div style={{ display:'flex', flexDirection:'column', alignItems:'flex-end', gap:'4px', flexShrink:0 }}>
                            <span style={{ fontSize:'12px', color:tx3 }}>👁 {d.votes ?? 0}</span>
                          </div>
                        </Link>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* ── SECTION : Banlist History ── */}
              {banlistHist.length > 0 && (
                <div>
                  <p style={{ fontSize:'11px', fontWeight:700, letterSpacing:'1.5px', textTransform:'uppercase', color:tx3, marginBottom:'14px' }}>
                    📜 Banlist History for {card.name}
                  </p>
                  <div style={{ background:cardBg, border:`1px solid ${bor}`, borderRadius:'14px', overflow:'hidden' }}>
                    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', background:D?'rgba(255,255,255,.04)':'rgba(0,0,0,.04)', padding:'10px 16px' }}>
                      {['Banlist Date', 'Status', 'Type'].map(h => (
                        <span key={h} style={{ fontSize:'11px', fontWeight:700, letterSpacing:'.5px', textTransform:'uppercase', color:tx3 }}>{h}</span>
                      ))}
                    </div>
                    {banlistHist.slice(0,20).map((row, i) => {
                      const col = STATUS_COLOR[row.ban_status] || '#6b7280'
                      return (
                        <div key={i} style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', padding:'10px 16px', borderTop:`1px solid ${bor}`, background: i%2===0 ? 'transparent' : D?'rgba(255,255,255,.015)':'rgba(0,0,0,.015)' }}>
                          <span style={{ fontSize:'13px', color:'#7b9ff9', fontWeight:600 }}>{row.ban_date ?? row.date ?? '—'}</span>
                          <span style={{ fontSize:'13px', fontWeight:700, color:col }}>⬤ {row.ban_status ?? row.status ?? '—'}</span>
                          <span style={{ fontSize:'13px', color:tx2 }}>{row.ban_format ?? row.format ?? '—'}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>
      )}
    </div>
  )
}
