'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import SharedNav from '../components/SharedNav.js'

const IMG = (id) => id ? `https://images.ygoprodeck.com/images/cards_small/${id}.jpg` : ''
const FMT_LABEL = { tcg:'TCG', ocg:'OCG', masterduel:'Master Duel', goat:'GOAT', edison:'Edison', genesys:'Genesys' }
const FMT_COLOR = { tcg:'#7b9ff9', ocg:'#a78bfa', masterduel:'#f472b6', goat:'#fbbf24', edison:'#34d399', genesys:'#fb923c' }

function timeAgo(ts) {
  if (!ts) return ''
  const s = Math.floor((Date.now() / 1000) - ts)
  if (s < 60) return "à l'instant"
  if (s < 3600) return `il y a ${Math.floor(s/60)}min`
  if (s < 86400) return `il y a ${Math.floor(s/3600)}h`
  return new Date(ts * 1000).toLocaleDateString('fr-FR', { day:'2-digit', month:'short' })
}

export default function CommunityPage() {
  const [user,    setUser]    = useState(null)
  const [decks,   setDecks]   = useState([])
  const [total,   setTotal]   = useState(0)
  const [page,    setPage]    = useState(0)
  const [loading, setLoading] = useState(true)
  const [voting,  setVoting]  = useState({})
  const [theme,   setTheme]   = useState('dark')
  const [q,       setQ]       = useState('')
  const [sort,    setSort]    = useState('votes')
  const [format,  setFormat]  = useState('')
  const LIMIT = 12

  useEffect(() => {
    const savedTheme  = localStorage.getItem('fuwa_theme') || localStorage.getItem('ygo_theme') || 'dark'
    setTheme(savedTheme)
    // ✅ Appliquer le thème sur documentElement dès le mount
    document.documentElement.setAttribute('data-theme', savedTheme)
    const savedNoAnim = localStorage.getItem('ygo_no_animations') === '1'
    if (savedNoAnim) document.documentElement.classList.add('no-animations')
    fetch('/api/auth?action=me').then(r=>r.json()).then(d=>setUser(d.logged?d:false)).catch(()=>setUser(false))
  }, [])

  // ✅ Écouter les changements de thème depuis SharedNav (même onglet via custom event)
  useEffect(() => {
    const sync = () => {
      const t = localStorage.getItem('fuwa_theme') || 'dark'
      setTheme(t)
    }
    window.addEventListener('fuwa:theme', sync)
    return () => window.removeEventListener('fuwa:theme', sync)
  }, [])

  const D = theme === 'dark'
  const vars = {
    '--bg':      D?'#07070f':'#ffffff',
    '--bg2':     D?'#0d0d1a':'#f8f7ff',
    '--bor':     D?'rgba(255,255,255,0.07)':'rgba(120,100,200,0.1)',
    '--bor2':    D?'rgba(255,255,255,0.13)':'rgba(120,100,200,0.22)',
    '--tx':      D?'#f0eeff':'#1a1535',
    '--tx2':     D?'#a89ec4':'#6b5fa0',
    '--tx3':     D?'#6b6390':'#a89ec4',
    '--card-bg': D?'#12121f':'#ffffff',
    // ✅ Orbes thémées (claires en light mode)
    '--orb1':    D?'#7b9ff9':'#c4b5fd',
    '--orb2':    D?'#a78bfa':'#f9a8d4',
    '--orb3':    D?'#f472b6':'#93c5fd',
  }

  const load = useCallback(async (pg = 0, reset = false) => {
    setLoading(true)
    try {
      const p = new URLSearchParams({ action:'community', page:pg, limit:LIMIT, sort })
      if (format) p.set('format', format)
      if (q.trim()) p.set('q', q.trim())
      const res  = await fetch(`/api/deck?${p}`, { credentials:'include' })
      const data = await res.json()
      if (data.ok) {
        setDecks(prev => reset || pg===0 ? data.decks : [...prev, ...data.decks])
        setTotal(data.total)
        setPage(pg)
      }
    } catch {}
    setLoading(false)
  }, [sort, format, q])

  useEffect(() => { load(0, true) }, [sort, format])
  useEffect(() => { const t = setTimeout(() => load(0, true), 400); return () => clearTimeout(t) }, [q])

  const handleVote = async (deck) => {
    if (!user) return
    setVoting(v => ({ ...v, [deck.id]: true }))
    try {
      const res  = await fetch(`/api/deck?action=${deck.my_vote?'unvote':'vote'}`, {
        method:'POST', credentials:'include',
        headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ deck_id: deck.id }),
      })
      const data = await res.json()
      if (data.ok) setDecks(prev => prev.map(d => d.id===deck.id ? {...d, votes:data.votes, my_vote:data.voted} : d))
    } catch {}
    setVoting(v => ({ ...v, [deck.id]: false }))
  }

  return (
    <div style={{ ...vars, minHeight:'100vh', background:'var(--bg)', color:'var(--tx)', fontFamily:"'Outfit',sans-serif", overflowX:'hidden' }}>
      <style suppressHydrationWarning>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800;900&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}

        /* ── Orbes thémées ── */
        .bg-orbs{position:fixed;inset:0;pointer-events:none;z-index:0;overflow:hidden}
        .orb{position:absolute;border-radius:50%;filter:blur(100px);opacity:.32;will-change:transform}
        .orb1{width:620px;height:620px;background:var(--orb1);top:-200px;left:-100px;animation:drift1 20s ease-in-out infinite}
        .orb2{width:450px;height:450px;background:var(--orb2);top:250px;right:-150px;animation:drift2 26s ease-in-out infinite}
        .orb3{width:380px;height:380px;background:var(--orb3);bottom:80px;left:35%;animation:drift3 18s ease-in-out infinite}
        @keyframes drift1{0%,100%{transform:translate(0,0)}50%{transform:translate(30px,40px)}}
        @keyframes drift2{0%,100%{transform:translate(0,0)}50%{transform:translate(-40px,30px)}}
        @keyframes drift3{0%,100%{transform:translate(0,0)}50%{transform:translate(20px,-30px)}}
        .no-animations .orb,.no-animations .orb1,.no-animations .orb2,.no-animations .orb3{animation:none!important}

        @keyframes fadeUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}

        .comm-search{background:var(--card-bg);border:1px solid var(--bor2);border-radius:14px;color:var(--tx);font-size:15px;font-family:inherit;padding:12px 18px 12px 44px;outline:none;transition:.2s;width:100%}
        .comm-search:focus{border-color:#7b9ff9;box-shadow:0 0 0 3px rgba(123,159,249,.15)}
        .comm-search::placeholder{color:var(--tx3)}

        .filter-pill{padding:8px 18px;border-radius:99px;font-size:13px;font-weight:600;cursor:pointer;border:1px solid var(--bor2);background:transparent;color:var(--tx3);font-family:inherit;transition:.2s}
        .filter-pill:hover{color:var(--tx);border-color:var(--bor2);background:rgba(120,100,200,.08)}
        .filter-pill.on{background:rgba(123,159,249,.12);color:#7b9ff9;border-color:rgba(123,159,249,.3)}

        .sort-btn{padding:7px 16px;border-radius:99px;font-size:12px;font-weight:700;cursor:pointer;border:none;background:transparent;color:var(--tx3);font-family:inherit;transition:.2s;letter-spacing:.3px}
        .sort-btn.on{background:rgba(123,159,249,.12);color:#7b9ff9}
        .sort-btn:not(.on):hover{color:var(--tx);background:rgba(120,100,200,.06)}

        .deck-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px}
        .deck-card{background:var(--card-bg);border:1px solid var(--bor);border-radius:20px;overflow:hidden;transition:.3s;position:relative;display:flex;flex-direction:column}
        .deck-card:hover{border-color:var(--bor2);transform:translateY(-5px);box-shadow:0 20px 60px rgba(0,0,0,.3)}

        .deck-cover{height:130px;position:relative;overflow:hidden;display:flex;align-items:flex-end;justify-content:center;padding-bottom:8px;gap:6px}
        .deck-cover::after{content:'';position:absolute;inset:0;background:linear-gradient(to top,var(--card-bg) 0%,transparent 60%);z-index:1}
        .deck-cover-img{height:100px;width:auto;border-radius:6px;object-fit:cover;box-shadow:0 4px 20px rgba(0,0,0,.6);transition:.3s;position:relative;z-index:0;flex-shrink:0}
        .deck-card:hover .deck-cover-img{transform:translateY(-6px)}
        .deck-cover-img:nth-child(2){height:116px;z-index:1;margin:0 -10px}
        .deck-cover-img:nth-child(1),.deck-cover-img:nth-child(3){margin-top:16px}

        .deck-body{padding:14px 16px 12px;flex:1;display:flex;flex-direction:column;gap:6px}
        .deck-arch{font-size:10px;font-weight:800;letter-spacing:2px;text-transform:uppercase;opacity:.8}
        .deck-name{font-size:16px;font-weight:800;color:var(--tx);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .deck-desc{font-size:12px;color:var(--tx3);line-height:1.5;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}

        .deck-meta{display:flex;align-items:center;gap:6px;margin-top:auto;padding-top:8px;border-top:1px solid var(--bor)}
        .deck-avatar{width:20px;height:20px;border-radius:50%;object-fit:cover;flex-shrink:0}
        .deck-author{font-size:11px;color:var(--tx3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .deck-time{font-size:10px;color:var(--tx3);margin-left:auto;flex-shrink:0}

        .deck-actions{padding:10px 16px 14px;display:flex;align-items:center;gap:8px}
        .vote-btn{display:flex;align-items:center;gap:5px;padding:6px 12px;border-radius:99px;border:1px solid;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;transition:.2s}
        .vote-btn.on{background:rgba(248,113,113,.12);border-color:rgba(248,113,113,.35);color:#f87171}
        .vote-btn.off{background:rgba(255,255,255,.04);border-color:var(--bor2);color:var(--tx3)}
        .vote-btn.off:hover{background:rgba(248,113,113,.08);border-color:rgba(248,113,113,.25);color:#f87171}

        .open-btn{flex:1;padding:7px;border-radius:10px;background:linear-gradient(135deg,#7b9ff9,#a78bfa);color:#fff;text-decoration:none;font-size:12px;font-weight:700;text-align:center;transition:.2s}
        .open-btn:hover{opacity:.85;transform:translateY(-1px)}
        .link-btn{padding:7px 10px;border-radius:10px;background:var(--card-bg);border:1px solid var(--bor2);color:var(--tx3);font-size:11px;cursor:pointer;font-family:inherit;transition:.2s}
        .link-btn:hover{border-color:var(--bor2);color:var(--tx)}

        .fmt-badge{padding:2px 8px;border-radius:99px;font-size:10px;font-weight:700;flex-shrink:0}
        .skeleton{background:linear-gradient(90deg,var(--bor) 25%,var(--bor2) 50%,var(--bor) 75%);background-size:200% 100%;animation:shimmer 1.5s infinite;border-radius:8px}
        @keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}
        .no-animations .skeleton{animation:none!important}

        ::-webkit-scrollbar{width:4px}
        ::-webkit-scrollbar-thumb{background:rgba(123,159,249,.3);border-radius:2px}
      `}</style>

      {/* ✅ Orbes en fond thémées */}
      <div className="bg-orbs">
        <div className="orb orb1" />
        <div className="orb orb2" />
        <div className="orb orb3" />
      </div>

      <SharedNav currentPage="community" />

      <div style={{ maxWidth:'1200px', margin:'0 auto', padding:'48px 24px 80px', position:'relative', zIndex:1 }}>

        {/* HEADER */}
        <div style={{ marginBottom:'48px', animation:'fadeUp .6s ease' }}>
          <span style={{ fontSize:'12px', fontWeight:700, letterSpacing:'2px', textTransform:'uppercase', color:'#8b73f5', display:'block', marginBottom:'10px' }}>✦ COMMUNAUTÉ</span>
          <h1 style={{ fontSize:'clamp(32px,5vw,52px)', fontWeight:900, letterSpacing:'-1.5px', marginBottom:'8px' }}>Tous les Decks</h1>
          <p style={{ fontSize:'16px', color:'var(--tx2)' }}>
            <span style={{ color:'var(--tx)', fontWeight:700 }}>{total}</span> deck{total!==1?'s':''} partagé{total!==1?'s':''} par la communauté
          </p>
        </div>

        {/* BARRE FILTRES */}
        <div style={{ display:'flex', flexWrap:'wrap', gap:'12px', alignItems:'center', marginBottom:'16px' }}>
          <div style={{ position:'relative', flex:'1', minWidth:'200px', maxWidth:'400px' }}>
            <span style={{ position:'absolute', left:'14px', top:'50%', transform:'translateY(-50%)', color:'var(--tx3)', fontSize:'16px', pointerEvents:'none' }}>🔍</span>
            <input className="comm-search" placeholder="Deck, archétype, auteur…" value={q} onChange={e=>setQ(e.target.value)} />
          </div>
          <div style={{ display:'flex', gap:'6px', flexWrap:'wrap' }}>
            {[['','Tous'], ...Object.entries(FMT_LABEL)].map(([val, lbl]) => (
              <button key={val} className={`filter-pill${format===val?' on':''}`}
                onClick={()=>setFormat(val)}
                style={format===val&&val ? { background:`${FMT_COLOR[val]}18`, color:FMT_COLOR[val], borderColor:`${FMT_COLOR[val]}40` } : {}}>
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {/* TRI */}
        <div style={{ display:'flex', alignItems:'center', gap:'4px', marginBottom:'28px' }}>
          <span style={{ fontSize:'12px', color:'var(--tx3)', marginRight:'8px', fontWeight:600 }}>Trier :</span>
          {[['votes','🏆 Votes'], ['recent','🕐 Récents'], ['name','🔤 Nom']].map(([val,lbl]) => (
            <button key={val} className={`sort-btn${sort===val?' on':''}`} onClick={()=>setSort(val)}>{lbl}</button>
          ))}
          <div style={{ flex:1 }} />
          {!loading && <span style={{ fontSize:'12px', color:'var(--tx3)' }}>{decks.length} / {total}</span>}
        </div>

        {/* GRILLE */}
        {loading && decks.length === 0 ? (
          <div className="deck-grid">
            {[...Array(8)].map((_,i) => (
              <div key={i} style={{ background:'var(--card-bg)', border:'1px solid var(--bor)', borderRadius:'20px', overflow:'hidden' }}>
                <div className="skeleton" style={{ height:'130px' }} />
                <div style={{ padding:'14px 16px' }}>
                  <div className="skeleton" style={{ height:'10px', width:'40%', marginBottom:'8px' }} />
                  <div className="skeleton" style={{ height:'16px', width:'80%', marginBottom:'6px' }} />
                  <div className="skeleton" style={{ height:'12px', width:'60%' }} />
                </div>
              </div>
            ))}
          </div>
        ) : decks.length === 0 ? (
          <div style={{ textAlign:'center', padding:'100px 0' }}>
            <div style={{ fontSize:'64px', marginBottom:'20px' }}>🃏</div>
            <h2 style={{ fontSize:'24px', fontWeight:800, marginBottom:'10px' }}>Aucun deck trouvé</h2>
            <p style={{ color:'var(--tx3)', marginBottom:'28px' }}>Sois le premier à partager un deck !</p>
            <Link href="/builder" style={{ padding:'12px 28px', borderRadius:'14px', background:'linear-gradient(135deg,#7b9ff9,#a78bfa,#f472b6)', color:'#fff', textDecoration:'none', fontSize:'15px', fontWeight:700 }}>
              Ouvrir le Builder →
            </Link>
          </div>
        ) : (
          <div className="deck-grid">
            {decks.map(deck => <DeckCard key={deck.id} deck={deck} user={user} onVote={handleVote} voting={!!voting[deck.id]} D={D} />)}
          </div>
        )}

        {decks.length < total && (
          <div style={{ textAlign:'center', marginTop:'40px' }}>
            <button onClick={() => load(page+1, false)} disabled={loading}
              style={{ padding:'13px 36px', borderRadius:'14px', background:'rgba(123,159,249,.1)', border:'1px solid rgba(123,159,249,.25)', color:'#7b9ff9', fontSize:'14px', fontWeight:700, cursor:'pointer', fontFamily:'inherit', transition:'.2s' }}>
              {loading ? 'Chargement…' : `Charger plus (${total - decks.length} restants)`}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function DeckCard({ deck, user, onVote, voting, D }) {
  const [copied, setCopied] = useState(false)
  const fc = FMT_COLOR[deck.format] || '#8b73f5'
  const fl = FMT_LABEL[deck.format] || deck.format || ''
  const copy = () => { navigator.clipboard.writeText(deck.share_url); setCopied(true); setTimeout(() => setCopied(false), 1400) }

  return (
    <div className="deck-card" style={{ '--fc': fc }}>
      <Link href={`/deck/${deck.share_code}`} style={{ textDecoration:'none' }}>
        <div className="deck-cover" style={{ background:`linear-gradient(135deg, ${fc}22 0%, ${D?'#0d0d1a':'#f0eeff'} 100%)` }}>
          {deck.preview_ids.slice(0,3).map((id) => (
            <img key={id} className="deck-cover-img" src={IMG(id)} alt="" onError={e => e.target.style.opacity='.1'} />
          ))}
          {!deck.preview_ids.length && <div style={{ fontSize:'40px', opacity:.2 }}>🃏</div>}
          <span className="fmt-badge" style={{ position:'absolute', top:'10px', right:'10px', background:`${fc}20`, color:fc, border:`1px solid ${fc}40`, zIndex:2 }}>{fl}</span>
        </div>
      </Link>
      <div className="deck-body">
        {deck.archetype && <div className="deck-arch" style={{ color:fc }}>{deck.archetype}</div>}
        <Link href={`/deck/${deck.share_code}`} style={{ textDecoration:'none' }}>
          <div className="deck-name">{deck.name}</div>
        </Link>
        {deck.description && <div className="deck-desc">{deck.description}</div>}
        <div className="deck-meta">
          {deck.author_avatar
            ? <img className="deck-avatar" src={deck.author_avatar} alt="" onError={e=>e.target.style.display='none'} />
            : <div style={{ width:'20px', height:'20px', borderRadius:'50%', background:'linear-gradient(135deg,#7b9ff9,#a78bfa)', flexShrink:0 }} />
          }
          <span className="deck-author">{deck.author_name || 'Anonyme'}</span>
          <span className="deck-time">{timeAgo(deck.submitted_at)}</span>
          <span style={{ fontSize:'10px', color:'var(--tx3)', marginLeft:'4px' }}>{deck.card_count}c</span>
        </div>
      </div>
      <div className="deck-actions">
        {user && user.id !== deck.author_id ? (
          <button className={`vote-btn ${deck.my_vote?'on':'off'}`} onClick={()=>onVote(deck)} disabled={voting}>
            {deck.my_vote ? '❤️' : '🤍'} {deck.votes}
          </button>
        ) : (
          <span style={{ fontSize:'12px', color:'var(--tx3)', display:'flex', alignItems:'center', gap:'4px' }}>❤️ {deck.votes}</span>
        )}
        <button className="link-btn" onClick={copy} title={deck.share_url}>{copied ? '✓' : '📋'}</button>
        <Link href={`/deck/${deck.share_code}`} className="open-btn">Voir le deck →</Link>
      </div>
    </div>
  )
}
