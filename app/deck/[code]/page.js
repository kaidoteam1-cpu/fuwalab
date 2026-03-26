'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import SharedNav from '../../components/SharedNav.js'

const FMT_LABEL = { tcg:'TCG', ocg:'OCG', masterduel:'Master Duel', goat:'GOAT', edison:'Edison', genesys:'Genesys' }
const FMT_COLOR = { tcg:'#7b9ff9', ocg:'#a78bfa', masterduel:'#f472b6', goat:'#fbbf24', edison:'#34d399', genesys:'#fb923c' }

function fmtDate(ts) {
  if (!ts) return ''
  return new Date(ts * 1000).toLocaleDateString('fr-FR', { day:'2-digit', month:'long', year:'numeric' })
}

function totalPrice(cards) {
  let sum = 0
  cards.forEach(c => {
    const p = parseFloat(c.card_prices?.[0]?.cardmarket_price || 0)
    sum += p
  })
  return sum.toFixed(2)
}

export default function DeckPage({ params }) {
  const [mounted,  setMounted]  = useState(false)
  const [deck,     setDeck]     = useState(null)
  const [cards,    setCards]    = useState({ main:[], extra:[], side:[] })
  const [votes,    setVotes]    = useState(0)
  const [myVote,   setMyVote]   = useState(false)
  const [voting,   setVoting]   = useState(false)
  const [user,     setUser]     = useState(null)
  const [copied,   setCopied]   = useState(false)
  const [loading,  setLoading]  = useState(true)
  const [error,    setError]    = useState(null)
  const [theme,    setTheme]    = useState('dark')
  const [tooltip,  setTooltip]  = useState(null)
  const [tPos,     setTPos]     = useState({ x:0, y:0 })

  useEffect(() => {
    setMounted(true)
    const savedTheme  = localStorage.getItem('fuwa_theme') || localStorage.getItem('ygo_theme') || 'dark'
    setTheme(savedTheme)
    // ✅ Appliquer le thème sur documentElement dès le mount
    document.documentElement.setAttribute('data-theme', savedTheme)
    const savedNoAnim = localStorage.getItem('ygo_no_animations') === '1'
    if (savedNoAnim) document.documentElement.classList.add('no-animations')
    fetch('/api/auth?action=me', { credentials:'include' })
      .then(r => r.json()).then(d => setUser(d.logged ? d : false)).catch(() => setUser(false))
  }, [])

  // ✅ Sync thème depuis SharedNav
  useEffect(() => {
    const sync = () => setTheme(localStorage.getItem('fuwa_theme') || 'dark')
    window.addEventListener('fuwa:theme', sync)
    return () => window.removeEventListener('fuwa:theme', sync)
  }, [])

  useEffect(() => {
    const code = params?.code
    if (!code) return
    fetch('/api/deck?action=load&code=' + code, { credentials:'include' })
      .then(r => r.json())
      .then(async data => {
        if (!data.ok) { setError('Deck introuvable'); setLoading(false); return }
        const d = data.deck; setDeck(d); setVotes(d.votes || 0)
        await resolveCards(d)
      })
      .catch(() => { setError('Erreur'); setLoading(false) })
  }, [params?.code])

  async function resolveCards(d) {
    const allIds = [...new Set([...(d.main||[]), ...(d.extra||[]), ...(d.side||[])])]
    if (!allIds.length) { setLoading(false); return }
    const cardMap = new Map()
    const batches = []
    for (let i = 0; i < allIds.length; i += 100) batches.push(allIds.slice(i, i+100))
    await Promise.all(batches.map(async batch => {
      try {
        const r = await fetch('/api/proxy?url=' + encodeURIComponent('https://db.ygoprodeck.com/api/v7/cardinfo.php?id=' + batch.join(',') + '&misc=yes'))
        const data = await r.json()
        ;(data.data||[]).forEach(c => cardMap.set(c.id, c))
      } catch {}
    }))
    const resolve = ids => (ids||[]).map(id => cardMap.get(Number(id))).filter(Boolean)
    setCards({ main: resolve(d.main), extra: resolve(d.extra), side: resolve(d.side) })
    setLoading(false)
  }

  const handleVote = async () => {
    if (!user || voting || !deck) return
    setVoting(true)
    try {
      const res = await fetch('/api/deck?action=' + (myVote ? 'unvote' : 'vote'), {
        method:'POST', credentials:'include',
        headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ deck_id: deck.id }),
      })
      const data = await res.json()
      if (data.ok) { setVotes(data.votes); setMyVote(data.voted) }
    } catch {}
    setVoting(false)
  }

  if (!mounted) return null
  const D  = theme === 'dark'
  const fc = deck ? (FMT_COLOR[deck.format] || '#8b73f5') : '#8b73f5'
  const cropUrl = cards.main[0]?.card_images?.[0]?.image_url_cropped || cards.main[0]?.card_images?.[0]?.image_url || ''
  const allCards = [...cards.main, ...cards.extra, ...cards.side]
  const price = allCards.length ? totalPrice(allCards) : null

  // ✅ Variables CSS pour orbes thémées
  const vars = {
    '--orb1': D?'#7b9ff9':'#c4b5fd',
    '--orb2': D?'#a78bfa':'#f9a8d4',
    '--orb3': D?'#f472b6':'#93c5fd',
  }

  if (error) return (
    <div style={{ minHeight:'100vh', background: D?'#07070f':'#f8f7ff', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:'16px', color: D?'#f0eeff':'#1a1535', fontFamily:"'Outfit',sans-serif" }}>
      <div style={{ fontSize:'64px' }}>🃏</div>
      <h2 style={{ fontWeight:900 }}>Deck introuvable</h2>
      <Link href="/community" style={{ color:'#7b9ff9', textDecoration:'none' }}>← Communauté</Link>
    </div>
  )

  const shareUrl = deck?.share_url || (typeof window !== 'undefined' ? window.location.href : '')

  return (
    <div style={{ ...vars, background: D?'#07070f':'#f8f7ff', color: D?'#f0eeff':'#1a1535', fontFamily:"'Outfit',sans-serif", minHeight:'100vh' }}>
      <style suppressHydrationWarning>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800;900&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        @keyframes fadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}

        /* ── Orbes thémées ── */
        .bg-orbs{position:fixed;inset:0;pointer-events:none;z-index:0;overflow:hidden}
        .orb{position:absolute;border-radius:50%;filter:blur(110px);opacity:.28;will-change:transform}
        .orb1{width:560px;height:560px;background:var(--orb1);top:-180px;left:-80px;animation:drift1 22s ease-in-out infinite}
        .orb2{width:420px;height:420px;background:var(--orb2);top:300px;right:-120px;animation:drift2 28s ease-in-out infinite}
        .orb3{width:350px;height:350px;background:var(--orb3);bottom:60px;left:40%;animation:drift3 19s ease-in-out infinite}
        @keyframes drift1{0%,100%{transform:translate(0,0)}50%{transform:translate(28px,38px)}}
        @keyframes drift2{0%,100%{transform:translate(0,0)}50%{transform:translate(-36px,28px)}}
        @keyframes drift3{0%,100%{transform:translate(0,0)}50%{transform:translate(18px,-26px)}}
        .no-animations .orb{animation:none!important}

        .crd{aspect-ratio:59/86;object-fit:cover;border-radius:5px;cursor:pointer;display:block;transition:transform .15s,box-shadow .15s;outline:2px solid transparent;outline-offset:1px;width:100%}
        .crd:hover{transform:translateY(-5px) scale(1.06);box-shadow:0 12px 32px rgba(0,0,0,.75);outline-color:rgba(123,159,249,.6);position:relative;z-index:10}
        .card-grid{display:grid;grid-template-columns:repeat(10,1fr);gap:6px}
        .breadcrumb-link{color:${D?'#6b6390':'#a89ec4'};text-decoration:none;font-size:13px;transition:.15s}
        .breadcrumb-link:hover{color:${D?'#f0eeff':'#1a1535'}}
        .action-btn{display:inline-flex;align-items:center;gap:6px;padding:9px 16px;border-radius:11px;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;transition:.2s;border:none;text-decoration:none}
        ::-webkit-scrollbar{width:4px}
        ::-webkit-scrollbar-thumb{background:rgba(123,159,249,.2);border-radius:2px}
      `}</style>

      {/* ✅ Orbes en fond thémées */}
      <div className="bg-orbs">
        <div className="orb orb1" />
        <div className="orb orb2" />
        <div className="orb orb3" />
      </div>

      <SharedNav currentPage="community" />

      {/* Breadcrumb */}
      <div style={{ maxWidth:'1100px', margin:'0 auto', padding:'14px 24px 0', display:'flex', alignItems:'center', gap:'6px', fontSize:'13px', position:'relative', zIndex:1 }}>
        <Link href="/" className="breadcrumb-link">Accueil</Link>
        <span style={{ opacity:.3 }}>/</span>
        <Link href="/community" className="breadcrumb-link">Tous les decks</Link>
        <span style={{ opacity:.3 }}>/</span>
        <span style={{ color: D?'#f0eeff':'#1a1535', fontWeight:600 }}>{deck?.name || '…'}</span>
      </div>

      {/* LAYOUT centré */}
      <div style={{ maxWidth:'1100px', margin:'0 auto', padding:'20px 24px 80px', display:'flex', alignItems:'flex-start', gap:'20px', position:'relative', zIndex:1 }}>

        {/* COLONNE GAUCHE */}
        <div style={{ width:'200px', flexShrink:0, display:'flex', flexDirection:'column', gap:'12px' }}>
          <div style={{ position:'sticky', top:'90px' }}>
            <div style={{ width:'200px', height:'500px', borderRadius:'16px', overflow:'hidden', position:'relative', boxShadow:'0 16px 48px rgba(0,0,0,.5)' }}>
              {cropUrl ? <>
                <div style={{ position:'absolute', inset:'-20px', backgroundImage:'url('+cropUrl+')', backgroundSize:'cover', backgroundPosition:'center top', filter:'blur(28px) saturate(1.6) brightness(.4)', transform:'scale(1.15)' }}/>
                <img src={cropUrl} alt="" style={{ position:'absolute', inset:0, width:'100%', height:'100%', objectFit:'cover', objectPosition:'center top' }} onError={e=>e.target.style.opacity='.1'}/>
                <div style={{ position:'absolute', inset:0, background:'linear-gradient(to top, rgba(0,0,0,.7) 0%, transparent 50%)' }}/>
                {deck?.archetype && (
                  <div style={{ position:'absolute', left:'14px', bottom:'16px', writingMode:'vertical-rl', textOrientation:'mixed', transform:'rotate(180deg)', fontSize:'13px', fontWeight:900, letterSpacing:'3px', textTransform:'uppercase', color:'rgba(255,255,255,.9)', textShadow:'0 2px 12px rgba(0,0,0,.8)', fontFamily:"'Outfit',sans-serif" }}>
                    {deck.archetype}
                  </div>
                )}
              </> : (
                <div style={{ position:'absolute', inset:0, background:D?'#0d0d1a':'#e8e4f8', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'48px', opacity:.1 }}>🃏</div>
              )}
            </div>

            <div style={{ marginTop:'12px', background:D?'rgba(255,255,255,.04)':'rgba(0,0,0,.04)', border:`1px solid ${D?'rgba(255,255,255,.07)':'rgba(0,0,0,.08)'}`, borderRadius:'14px', padding:'16px', display:'flex', flexDirection:'column', gap:'10px' }}>
              <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
                <span style={{ fontSize:'11px', color:D?'#6b6390':'#a89ec4', fontWeight:600 }}>Format</span>
                <span style={{ padding:'2px 9px', borderRadius:'99px', fontSize:'11px', fontWeight:700, background:fc+'20', color:fc, border:'1px solid '+fc+'40' }}>{FMT_LABEL[deck?.format]||deck?.format||'—'}</span>
              </div>
              <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
                <span style={{ fontSize:'11px', color:D?'#6b6390':'#a89ec4', fontWeight:600 }}>Cartes</span>
                <span style={{ fontSize:'13px', fontWeight:800, color:D?'#f0eeff':'#1a1535' }}>{cards.main.length + cards.extra.length + cards.side.length}</span>
              </div>
              {price && parseFloat(price) > 0 && (
                <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
                  <span style={{ fontSize:'11px', color:D?'#6b6390':'#a89ec4', fontWeight:600 }}>Prix</span>
                  <span style={{ fontSize:'13px', fontWeight:800, color:'#fbbf24' }}>{price}€</span>
                </div>
              )}
              <div style={{ display:'flex', alignItems:'center', gap:'6px', paddingTop:'6px', borderTop:`1px solid ${D?'rgba(255,255,255,.06)':'rgba(0,0,0,.06)'}` }}>
                {deck?.author_avatar && <img src={deck.author_avatar} alt="" style={{ width:'20px', height:'20px', borderRadius:'50%' }} onError={e=>e.target.style.display='none'}/>}
                <div>
                  <p style={{ fontSize:'11px', fontWeight:700, color:D?'#a89ec4':'#6b5fa0' }}>{deck?.author_name||'Anonyme'}</p>
                  <p style={{ fontSize:'10px', color:D?'#6b6390':'#a89ec4' }}>{fmtDate(deck?.submitted_at)}</p>
                </div>
              </div>
              <div style={{ display:'flex', gap:'6px', paddingTop:'4px' }}>
                {user && deck && user.id !== deck.author_id ? (
                  <button onClick={handleVote} disabled={voting}
                    style={{ flex:1, padding:'8px', borderRadius:'10px', background:myVote?'rgba(248,113,113,.15)':'rgba(255,255,255,.05)', border:'1px solid '+(myVote?'rgba(248,113,113,.4)':'rgba(255,255,255,.1)'), color:myVote?'#f87171':'rgba(255,255,255,.4)', fontSize:'12px', fontWeight:700, cursor:'pointer', fontFamily:'inherit', display:'flex', alignItems:'center', justifyContent:'center', gap:'4px' }}>
                    {myVote?'❤️':'🤍'} {votes}
                  </button>
                ) : (
                  <span style={{ flex:1, padding:'8px', textAlign:'center', fontSize:'12px', color:'rgba(255,255,255,.3)' }}>❤️ {votes}</span>
                )}
                <button onClick={() => { navigator.clipboard.writeText(shareUrl); setCopied(true); setTimeout(()=>setCopied(false),1400) }}
                  style={{ flex:1, padding:'8px', borderRadius:'10px', background:'rgba(255,255,255,.05)', border:'1px solid rgba(255,255,255,.1)', color:copied?'#22c55e':'rgba(255,255,255,.4)', fontSize:'11px', cursor:'pointer', fontFamily:'inherit', fontWeight:700 }}>
                  {copied?'✓ Copié':'📋 Lien'}
                </button>
              </div>
              {deck && (
                <Link href={'/builder/'+deck.share_code}
                  style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:'6px', padding:'9px', borderRadius:'10px', background:'linear-gradient(135deg,#7b9ff9,#a78bfa)', color:'#fff', textDecoration:'none', fontSize:'12px', fontWeight:700 }}>
                  🃏 Ouvrir dans le builder
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* COLONNE DROITE */}
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ marginBottom:'28px', paddingBottom:'20px', borderBottom:`1px solid ${D?'rgba(255,255,255,.06)':'rgba(0,0,0,.07)'}`, animation:'fadeUp .4s ease' }}>
            {deck?.archetype && <p style={{ fontSize:'11px', fontWeight:800, letterSpacing:'2px', textTransform:'uppercase', color:fc, marginBottom:'6px' }}>{deck.archetype}</p>}
            <div style={{ display:'flex', alignItems:'center', gap:'16px', marginBottom:'10px' }}>
              <h1 style={{ fontSize:'clamp(22px,3vw,36px)', fontWeight:900, letterSpacing:'-1px' }}>{deck?.name || '…'}</h1>
              <button
                onClick={user === false ? () => window.location.href='/api/auth?action=login&provider=google' : handleVote}
                disabled={voting || user === null}
                style={{ display:'flex', alignItems:'center', gap:'8px', padding:'10px 20px', borderRadius:'99px', background: myVote ? 'rgba(248,113,113,.15)' : D?'rgba(255,255,255,.06)':'rgba(0,0,0,.05)', border: '1px solid '+(myVote?'rgba(248,113,113,.5)':D?'rgba(255,255,255,.15)':'rgba(0,0,0,.12)'), color: myVote?'#f87171':D?'rgba(255,255,255,.5)':'rgba(0,0,0,.4)', fontSize:'16px', fontWeight:800, cursor:'pointer', fontFamily:'inherit', transition:'.2s', flexShrink:0, boxShadow: myVote?'0 0 20px rgba(248,113,113,.25)':'none' }}>
                <span style={{ fontSize:'20px' }}>{myVote?'❤️':'🤍'}</span>
                {votes}
              </button>
            </div>
            {deck?.description && <p style={{ fontSize:'14px', color:D?'#a89ec4':'#6b5fa0', lineHeight:1.65, marginBottom:'12px', maxWidth:'600px' }}>{deck.description}</p>}
            <div style={{ display:'flex', flexWrap:'wrap', gap:'8px', alignItems:'center' }}>
              <span style={{ padding:'4px 12px', borderRadius:'99px', fontSize:'12px', fontWeight:700, background:fc+'18', color:fc, border:'1px solid '+fc+'35' }}>{FMT_LABEL[deck?.format]||deck?.format}</span>
              <span style={{ fontSize:'13px', color:D?'#6b6390':'#a89ec4' }}>{cards.main.length+cards.extra.length+cards.side.length} cartes</span>
              {price && parseFloat(price) > 0 && <>
                <span style={{ opacity:.3 }}>·</span>
                <span style={{ fontSize:'13px', color:'#fbbf24', fontWeight:700 }}>💰 {price}€</span>
              </>}
              <span style={{ opacity:.3 }}>·</span>
              <div style={{ display:'flex', alignItems:'center', gap:'5px' }}>
                {deck?.author_avatar && <img src={deck.author_avatar} alt="" style={{ width:'18px', height:'18px', borderRadius:'50%' }} onError={e=>e.target.style.display='none'}/>}
                <span style={{ fontSize:'13px', color:D?'#a89ec4':'#6b5fa0' }}>{deck?.author_name||'Anonyme'}</span>
              </div>
              <span style={{ opacity:.3 }}>·</span>
              <span style={{ fontSize:'13px', color:D?'#6b6390':'#a89ec4' }}>{fmtDate(deck?.submitted_at)}</span>
            </div>
          </div>

          {loading ? (
            <div className="card-grid" style={{ maxWidth:'700px' }}>
              {[...Array(40)].map((_,i) => <div key={i} style={{ aspectRatio:'59/86', borderRadius:'5px', background:D?'rgba(255,255,255,.05)':'rgba(0,0,0,.05)' }}/>)}
            </div>
          ) : (
            [
              { key:'main',  label:'Main Deck',  color:'#7b9ff9', icon:'⚔️' },
              { key:'extra', label:'Extra Deck', color:'#a78bfa', icon:'🌟' },
              { key:'side',  label:'Side Deck',  color:D?'rgba(255,255,255,.35)':'rgba(0,0,0,.35)', icon:'🔄' },
            ].filter(s => cards[s.key]?.length > 0).map(sec => (
              <div key={sec.key} style={{ marginBottom:'40px', animation:'fadeUp .4s ease' }}>
                <div style={{ display:'flex', alignItems:'center', gap:'10px', marginBottom:'14px', paddingBottom:'10px', borderBottom:`1px solid ${D?'rgba(255,255,255,.06)':'rgba(0,0,0,.07)'}` }}>
                  <span>{sec.icon}</span>
                  <span style={{ fontSize:'11px', fontWeight:800, letterSpacing:'2.5px', textTransform:'uppercase', color:sec.color }}>{sec.label}</span>
                  <span style={{ marginLeft:'auto', fontSize:'26px', fontWeight:900, color:sec.color, lineHeight:1 }}>{cards[sec.key].length}</span>
                </div>
                <div className="card-grid" style={{ maxWidth:'700px' }}>
                  {cards[sec.key].map((card, idx) => (
                    <img key={card.id+'-'+idx} className="crd"
                      src={card.card_images?.[0]?.image_url_small||''}
                      alt={card.name}
                      onClick={() => window.open('/card/'+card.id, '_blank')}
                      onMouseEnter={e => { setTooltip(card); const r=e.currentTarget.getBoundingClientRect(); setTPos({x:r.right+12,y:r.top-20}) }}
                      onMouseLeave={() => setTooltip(null)}
                      onError={e => { e.currentTarget.src=card.card_images?.[0]?.image_url||''; e.currentTarget.onerror=null }}
                    />
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {tooltip && (
        <div style={{ position:'fixed', zIndex:9999, pointerEvents:'none', left:Math.min(tPos.x, window.innerWidth-200), top:Math.max(8, Math.min(tPos.y, window.innerHeight-300)), filter:'drop-shadow(0 20px 60px rgba(0,0,0,.9))' }}>
          <img src={tooltip.card_images?.[0]?.image_url||''} alt="" style={{ width:'185px', borderRadius:'10px', display:'block' }} onError={e=>e.target.style.display='none'}/>
        </div>
      )}
    </div>
  )
}
