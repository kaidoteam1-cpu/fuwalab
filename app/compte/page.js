'use client'

import { useEffect, useState, useRef } from 'react'
import Link from 'next/link'

export default function ComptePage() {
  const [user, setUser]           = useState(null)
  const [decks, setDecks]         = useState([])
  const [loading, setLoading]     = useState(true)
  const [activeTab, setActiveTab] = useState('decks')  // 'decks' | 'profil'

  // Édition profil
  const [pseudo, setPseudo]           = useState('')
  const [pseudoErr, setPseudoErr]     = useState('')
  const [query, setQuery]             = useState('')
  const [cards, setCards]             = useState([])
  const [searching, setSearching]     = useState(false)
  const [selectedCard, setSelectedCard] = useState(null)
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileMsg, setProfileMsg]   = useState(null)
  const searchTimeout                 = useRef(null)

  // Decks
  const [copied,   setCopied]   = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [toggling, setToggling] = useState(null)

  useEffect(() => {
    fetch('/api/auth?action=me')
      .then(r => r.json())
      .then(async u => {
        if (!u.logged) { setLoading(false); return }
        setUser(u)
        setPseudo(u.custom_name || '')
        const res  = await fetch('/api/deck?action=my_decks')
        const data = await res.json()
        setDecks(data.ok ? data.decks : [])
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  // Recherche avatar avec debounce
  useEffect(() => {
    if (query.length < 2) { setCards([]); return }
    clearTimeout(searchTimeout.current)
    searchTimeout.current = setTimeout(async () => {
      setSearching(true)
      try {
        const res  = await fetch(`/api/profile?action=search&q=${encodeURIComponent(query)}`)
        const data = await res.json()
        setCards(data.ok ? data.cards : [])
      } catch { setCards([]) }
      setSearching(false)
    }, 400)
  }, [query])

  const handleSaveProfile = async () => {
    const p = pseudo.trim()
    if (p.length < 2 || p.length > 24) { setPseudoErr('Entre 2 et 24 caractères'); return }
    if (!/^[\p{L}\p{N}_\- .]+$/u.test(p)) { setPseudoErr('Caractères invalides'); return }
    setPseudoErr('')
    setSavingProfile(true)
    try {
      const res  = await fetch('/api/profile?action=update', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          custom_name:   p,
          custom_avatar: selectedCard?.id?.toString() ?? (user.custom_avatar ? '' : ''),
        }),
      })
      const data = await res.json()
      if (data.ok) {
        setUser(prev => ({ ...prev, display_name: data.display_name, display_avatar: data.display_avatar, custom_name: p }))
        setProfileMsg({ type: 'ok', text: 'Profil mis à jour !' })
        setTimeout(() => setProfileMsg(null), 3000)
      } else {
        setProfileMsg({ type: 'err', text: data.error || 'Erreur' })
      }
    } catch {
      setProfileMsg({ type: 'err', text: 'Erreur réseau' })
    }
    setSavingProfile(false)
  }

  const handleCopy = async (url, code) => {
    try { await navigator.clipboard.writeText(url); setCopied(code); setTimeout(() => setCopied(null), 2000) } catch {}
  }

  const handleDelete = async (deck) => {
    if (!window.confirm(`Supprimer "${deck.name}" ?`)) return
    setDeleting(deck.id)
    try {
      const res = await fetch(`/api/deck?action=delete&id=${deck.id}`, { method: 'POST' })
      if ((await res.json()).ok) setDecks(prev => prev.filter(d => d.id !== deck.id))
    } catch {}
    setDeleting(null)
  }

  const handleTogglePublic = async (deck) => {
    setToggling(deck.id)
    try {
      const res  = await fetch(`/api/deck?action=toggle_public&id=${deck.id}`, {
        method: 'POST', credentials: 'include',
      })
      const data = await res.json()
      if (data.ok) {
        setDecks(prev => prev.map(d => d.id === deck.id ? { ...d, is_public: data.is_public } : d))
      }
    } catch {}
    setToggling(null)
  }

  const formatDate = ts => ts ? new Date(ts * 1000).toLocaleDateString('fr-FR', { day:'2-digit', month:'short', year:'numeric' }) : ''
  const fmtLabel   = { tcg:'TCG', ocg:'OCG', masterduel:'Master Duel', goat:'GOAT', edison:'Edison', genesys:'Genesys' }
  const appUrl     = typeof window !== 'undefined' ? window.location.origin : 'https://fuwalab.fr'

  // Stats
  const stats = {
    total: decks.length,
    formats: decks.reduce((acc, d) => { if(d.format) acc[d.format] = (acc[d.format]||0)+1; return acc }, {}),
    totalCards: decks.reduce((acc, d) => acc + (d.card_count||0), 0),
  }
  const topFormat = Object.entries(stats.formats).sort((a,b)=>b[1]-a[1])[0]

  if (loading) return (
    <div style={{minHeight:'100vh',background:'#07070f',display:'flex',alignItems:'center',justifyContent:'center',color:'#a89ec4',fontFamily:'sans-serif'}}>Chargement…</div>
  )

  if (!user) return (
    <div style={{minHeight:'100vh',background:'#07070f',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:'20px',fontFamily:'sans-serif',color:'#f0eeff',padding:'24px'}}>
      <span style={{fontSize:'48px'}}>🔒</span>
      <h1 style={{fontSize:'22px',fontWeight:700}}>Connexion requise</h1>
      <div style={{display:'flex',flexDirection:'column',gap:'10px',width:'240px'}}>
        <a href="/api/auth?action=login&provider=google" style={{display:'flex',alignItems:'center',justifyContent:'center',gap:'10px',padding:'12px',borderRadius:'12px',background:'rgba(255,255,255,.07)',border:'1px solid rgba(255,255,255,.15)',color:'#f0eeff',textDecoration:'none',fontSize:'14px',fontWeight:600}}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
          Google
        </a>
        <a href="/api/auth?action=login&provider=discord" style={{display:'flex',alignItems:'center',justifyContent:'center',gap:'10px',padding:'12px',borderRadius:'12px',background:'#5865F2',color:'#fff',textDecoration:'none',fontSize:'14px',fontWeight:600}}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="white"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057c.002.022.015.043.031.054a19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z"/></svg>
          Discord
        </a>
      </div>
      <Link href="/" style={{color:'#7b9ff9',textDecoration:'none',fontSize:'14px'}}>← Accueil</Link>
    </div>
  )

  const avatar = user.display_avatar || user.avatar
  const displayName = user.display_name || user.name

  return (
    <div style={{minHeight:'100vh',background:'#07070f',color:'#f0eeff',fontFamily:"'Outfit',sans-serif"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800;900&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        .tab{padding:10px 20px;border-radius:99px;font-size:14px;font-weight:600;cursor:pointer;border:none;background:transparent;color:#6b6390;font-family:inherit;transition:.2s}
        .tab.on{background:rgba(123,159,249,.1);color:#7b9ff9;border:1px solid rgba(123,159,249,.2)}
        .tab:not(.on):hover{color:#a89ec4;background:rgba(255,255,255,.04)}
        .ob-input{width:100%;padding:12px 16px;border-radius:12px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:#f0eeff;font-size:15px;font-family:inherit;outline:none;transition:.2s}
        .ob-input:focus{border-color:rgba(123,159,249,.4);background:rgba(123,159,249,.05)}
        .ob-input.err{border-color:rgba(248,113,113,.4)}
        .card-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;max-height:300px;overflow-y:auto;margin-top:12px;padding-right:4px}
        .card-grid::-webkit-scrollbar{width:4px}
        .card-grid::-webkit-scrollbar-thumb{background:rgba(123,159,249,.3);border-radius:2px}
        .card-item{border-radius:8px;overflow:hidden;cursor:pointer;border:2px solid transparent;transition:.2s;position:relative;aspect-ratio:59/86}
        .card-item:hover{border-color:rgba(123,159,249,.5);transform:scale(1.04)}
        .card-item.selected{border-color:#7b9ff9;box-shadow:0 0 12px rgba(123,159,249,.4)}
        .card-item img{width:100%;height:100%;object-fit:cover;display:block}
        .card-item .check{position:absolute;top:3px;right:3px;width:18px;height:18px;border-radius:50%;background:#7b9ff9;display:flex;align-items:center;justify-content:center;font-size:10px;color:#fff;font-weight:700}
        .deck-card{background:#0d0d1a;border:1px solid rgba(255,255,255,.07);border-radius:16px;overflow:hidden;transition:.2s}
        .deck-card:hover{border-color:rgba(123,159,249,.2)}
        .stat-card{background:#0d0d1a;border:1px solid rgba(255,255,255,.06);border-radius:16px;padding:20px;text-align:center}
      `}</style>

      {/* NAV */}
      <nav style={{position:'sticky',top:0,zIndex:100,background:'rgba(7,7,15,.9)',backdropFilter:'blur(20px)',borderBottom:'1px solid rgba(255,255,255,.07)',padding:'0 32px',height:'64px',display:'flex',alignItems:'center',gap:'16px'}}>
        <Link href="/"><img src="/assets/img/logo.png" alt="Fuwalab" style={{height:'28px',objectFit:'contain'}} /></Link>
        <div style={{flex:1}}/>
        <Link href="/builder" style={{padding:'8px 18px',borderRadius:'99px',background:'linear-gradient(135deg,#7b9ff9,#a78bfa,#f472b6)',color:'#fff',textDecoration:'none',fontSize:'14px',fontWeight:700}}>🃏 Builder</Link>
        <a href="/api/auth?action=logout" style={{padding:'8px 16px',borderRadius:'99px',border:'1px solid rgba(255,255,255,.1)',color:'#6b6390',textDecoration:'none',fontSize:'13px'}}>Déconnexion</a>
      </nav>

      <div style={{maxWidth:'960px',margin:'0 auto',padding:'40px 24px 80px'}}>

        {/* HEADER PROFIL */}
        <div style={{display:'flex',alignItems:'center',gap:'20px',marginBottom:'32px',padding:'28px',background:'#0d0d1a',border:'1px solid rgba(255,255,255,.07)',borderRadius:'20px'}}>
          <div style={{position:'relative',flexShrink:0}}>
            {avatar
              ? <img src={avatar} alt="" style={{width:'72px',height:'72px',borderRadius:'50%',objectFit:'cover',border:'3px solid rgba(123,159,249,.3)'}}
                     onError={e=>{e.target.style.display='none';e.target.nextSibling.style.display='flex'}} />
              : null
            }
            <div style={{width:'72px',height:'72px',borderRadius:'50%',background:'linear-gradient(135deg,#7b9ff9,#a78bfa)',display:avatar?'none':'flex',alignItems:'center',justifyContent:'center',fontSize:'28px',color:'#fff',border:'3px solid rgba(123,159,249,.3)',flexShrink:0}}>
              {displayName?.[0]?.toUpperCase()}
            </div>
          </div>
          <div style={{flex:1,minWidth:0}}>
            <h1 style={{fontSize:'24px',fontWeight:800,margin:'0 0 4px'}}>{displayName}</h1>
            <p style={{fontSize:'13px',color:'#6b6390',textTransform:'capitalize'}}>
              Connecté via {user.provider} · {stats.total} deck{stats.total!==1?'s':''} sauvegardé{stats.total!==1?'s':''}
            </p>
          </div>
          <button
            onClick={() => setActiveTab('profil')}
            style={{flexShrink:0,padding:'9px 18px',borderRadius:'12px',background:'rgba(123,159,249,.08)',border:'1px solid rgba(123,159,249,.18)',color:'#7b9ff9',fontSize:'13px',fontWeight:600,cursor:'pointer',fontFamily:'inherit'}}
          >
            ✏️ Modifier
          </button>
        </div>

        {/* STATS */}
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))',gap:'12px',marginBottom:'32px'}}>
          <div className="stat-card">
            <p style={{fontSize:'32px',fontWeight:800,background:'linear-gradient(135deg,#7b9ff9,#a78bfa)',WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent'}}>{stats.total}</p>
            <p style={{fontSize:'13px',color:'#6b6390',marginTop:'4px'}}>Decks sauvegardés</p>
          </div>
          <div className="stat-card">
            <p style={{fontSize:'32px',fontWeight:800,background:'linear-gradient(135deg,#a78bfa,#f472b6)',WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent'}}>{stats.totalCards}</p>
            <p style={{fontSize:'13px',color:'#6b6390',marginTop:'4px'}}>Cartes au total</p>
          </div>
          <div className="stat-card">
            <p style={{fontSize:'28px',fontWeight:800,background:'linear-gradient(135deg,#f472b6,#fb923c)',WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent'}}>{topFormat ? fmtLabel[topFormat[0]]||topFormat[0] : '—'}</p>
            <p style={{fontSize:'13px',color:'#6b6390',marginTop:'4px'}}>Format favori</p>
          </div>
          <div className="stat-card">
            <p style={{fontSize:'32px',fontWeight:800,background:'linear-gradient(135deg,#2dd4a0,#7b9ff9)',WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent'}}>{Object.keys(stats.formats).length}</p>
            <p style={{fontSize:'13px',color:'#6b6390',marginTop:'4px'}}>Formats joués</p>
          </div>
        </div>

        {/* ONGLETS */}
        <div style={{display:'flex',gap:'8px',marginBottom:'24px',borderBottom:'1px solid rgba(255,255,255,.07)',paddingBottom:'16px'}}>
          <button className={`tab${activeTab==='decks'?' on':''}`} onClick={()=>setActiveTab('decks')}>📁 Mes decks</button>
          <button className={`tab${activeTab==='profil'?' on':''}`} onClick={()=>setActiveTab('profil')}>👤 Mon profil</button>
        </div>

        {/* ── ONGLET DECKS ── */}
        {activeTab === 'decks' && (
          <>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:'16px'}}>
              <h2 style={{fontSize:'17px',fontWeight:700}}>Mes decks ({decks.length})</h2>
              <Link href="/builder" style={{display:'flex',alignItems:'center',gap:'8px',padding:'8px 16px',borderRadius:'10px',background:'rgba(123,159,249,.08)',border:'1px solid rgba(123,159,249,.15)',color:'#7b9ff9',textDecoration:'none',fontSize:'13px',fontWeight:600}}>✚ Nouveau</Link>
            </div>

            {decks.length === 0 ? (
              <div style={{textAlign:'center',padding:'60px 24px',background:'rgba(255,255,255,.02)',border:'1px solid rgba(255,255,255,.06)',borderRadius:'16px'}}>
                <p style={{fontSize:'40px',marginBottom:'12px'}}>🃏</p>
                <p style={{color:'#a89ec4',marginBottom:'20px'}}>Aucun deck sauvegardé</p>
                <Link href="/builder" style={{padding:'10px 24px',borderRadius:'12px',background:'linear-gradient(135deg,#7b9ff9,#a78bfa,#f472b6)',color:'#fff',textDecoration:'none',fontSize:'14px',fontWeight:700}}>Créer mon premier deck →</Link>
              </div>
            ) : (
              <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(280px,1fr))',gap:'14px'}}>
                {decks.map(deck => {
                  const shareUrl = `${appUrl}/builder/${deck.share_code}`
                  return (
                    <div key={deck.id} className="deck-card">
                      <div style={{height:'72px',background:'linear-gradient(135deg,#1a1060,#2d1a6e)',position:'relative',overflow:'hidden',display:'flex',alignItems:'center',justifyContent:'center'}}>
                        {deck.cover_card_id && (
                          <img src={`/assets/img/cards_small/${deck.cover_card_id}.jpg`} alt="" style={{height:'90px',width:'auto',objectFit:'cover',opacity:.5,filter:'blur(1px) saturate(1.4)'}} onError={e=>e.target.style.display='none'} />
                        )}
                        <div style={{position:'absolute',inset:0,background:'rgba(13,13,26,.4)'}}/>
                        <span style={{position:'absolute',bottom:'6px',left:'10px',fontSize:'10px',fontWeight:700,letterSpacing:'1px',textTransform:'uppercase',color:'rgba(123,159,249,.8)',background:'rgba(0,0,0,.5)',padding:'2px 7px',borderRadius:'5px'}}>
                          {fmtLabel[deck.format||'']||deck.format||'—'}
                        </span>
                      </div>
                      <div style={{padding:'12px 14px'}}>
                        <p style={{fontSize:'14px',fontWeight:700,marginBottom:'3px',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{deck.name}</p>
                        <p style={{fontSize:'11px',color:'#4b4870',marginBottom:'10px'}}>{deck.card_count} cartes · {formatDate(deck.submitted_at)}</p>
                        {deck.share_code && (
                          <div style={{display:'flex',alignItems:'center',gap:'6px',marginBottom:'10px',background:'rgba(123,159,249,.04)',border:'1px solid rgba(123,159,249,.1)',borderRadius:'8px',padding:'5px 8px'}}>
                            <span style={{fontSize:'10px',color:'#4b4870',fontFamily:'monospace',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',flex:1}}>/builder/{deck.share_code}</span>
                            <button onClick={()=>handleCopy(shareUrl,deck.share_code)} style={{flexShrink:0,padding:'2px 7px',borderRadius:'5px',background:'rgba(123,159,249,.1)',border:'1px solid rgba(123,159,249,.2)',color:'#7b9ff9',fontSize:'10px',cursor:'pointer',fontFamily:'inherit'}}>
                              {copied===deck.share_code?'✓':'📋'}
                            </button>
                          </div>
                        )}
                        {/* Votes + public badge */}
                        <div style={{display:'flex',alignItems:'center',gap:'6px',marginBottom:'8px'}}>
                          {deck.votes > 0 && (
                            <span style={{fontSize:'11px',color:'#f87171',fontWeight:700}}>❤️ {deck.votes} vote{deck.votes!==1?'s':''}</span>
                          )}
                          <div style={{flex:1}}/>
                          <button
                            onClick={()=>handleTogglePublic(deck)}
                            disabled={toggling===deck.id}
                            title={deck.is_public?'Retirer de la communauté':'Partager avec la communauté'}
                            style={{padding:'3px 9px',borderRadius:'99px',fontSize:'10px',fontWeight:700,cursor:'pointer',fontFamily:'inherit',
                              background:deck.is_public?'rgba(34,197,94,.1)':'rgba(255,255,255,.05)',
                              border:`1px solid ${deck.is_public?'rgba(34,197,94,.3)':'rgba(255,255,255,.1)'}`,
                              color:deck.is_public?'#22c55e':'#6b6390',
                              opacity:toggling===deck.id?.5:1}}
                          >
                            {toggling===deck.id?'…':deck.is_public?'🌐 Public':'🔒 Privé'}
                          </button>
                        </div>
                        <div style={{display:'flex',gap:'6px'}}>
                          <Link href={`/builder/${deck.share_code}`} style={{flex:1,padding:'7px',borderRadius:'8px',background:'rgba(123,159,249,.08)',border:'1px solid rgba(123,159,249,.12)',color:'#7b9ff9',textDecoration:'none',fontSize:'12px',fontWeight:600,textAlign:'center'}}>✏️ Modifier</Link>
                          {deck.is_public && (
                            <Link href="/community" style={{padding:'7px 8px',borderRadius:'8px',background:'rgba(34,197,94,.05)',border:'1px solid rgba(34,197,94,.15)',color:'#22c55e',textDecoration:'none',fontSize:'11px',fontWeight:600}}>🌐</Link>
                          )}
                          <button onClick={()=>handleDelete(deck)} disabled={deleting===deck.id} style={{padding:'7px 10px',borderRadius:'8px',background:'rgba(248,113,113,.05)',border:'1px solid rgba(248,113,113,.12)',color:'#f87171',fontSize:'12px',cursor:'pointer',fontFamily:'inherit',opacity:deleting===deck.id?.5:1}}>
                            {deleting===deck.id?'…':'🗑'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}

        {/* ── ONGLET PROFIL ── */}
        {activeTab === 'profil' && (
          <div style={{maxWidth:'520px'}}>
            <h2 style={{fontSize:'17px',fontWeight:700,marginBottom:'24px'}}>Modifier mon profil</h2>

            {/* Pseudo */}
            <div style={{marginBottom:'24px'}}>
              <label style={{display:'block',fontSize:'13px',fontWeight:600,color:'#a89ec4',marginBottom:'8px'}}>Pseudo affiché</label>
              <input
                className={`ob-input${pseudoErr?' err':''}`}
                type="text"
                placeholder="Ton pseudo (2-24 caractères)"
                value={pseudo}
                onChange={e=>{setPseudo(e.target.value);if(pseudoErr)setPseudoErr('')}}
                maxLength={24}
              />
              {pseudoErr && <p style={{color:'#f87171',fontSize:'12px',marginTop:'6px'}}>{pseudoErr}</p>}
              <p style={{color:'#4b4870',fontSize:'11px',marginTop:'4px',textAlign:'right'}}>{pseudo.length}/24</p>
            </div>

            {/* Avatar actuel */}
            <div style={{marginBottom:'20px'}}>
              <label style={{display:'block',fontSize:'13px',fontWeight:600,color:'#a89ec4',marginBottom:'10px'}}>Avatar actuel</label>
              <div style={{display:'flex',alignItems:'center',gap:'14px'}}>
                {(user.display_avatar||user.avatar)
                  ? <img src={user.display_avatar||user.avatar} alt="" style={{width:'56px',height:'56px',borderRadius:'50%',objectFit:'cover',border:'2px solid rgba(123,159,249,.3)'}} onError={e=>e.target.style.opacity='.3'} />
                  : <div style={{width:'56px',height:'56px',borderRadius:'50%',background:'linear-gradient(135deg,#7b9ff9,#a78bfa)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:'22px',color:'#fff'}}>{displayName?.[0]?.toUpperCase()}</div>
                }
                <div>
                  <p style={{fontSize:'13px',color:'#a89ec4'}}>
                    {user.custom_avatar ? 'Artwork YGO personnalisé' : 'Avatar ' + user.provider}
                  </p>
                  {user.custom_avatar && (
                    <button onClick={()=>{ setSelectedCard(null); setUser(prev=>({...prev,custom_avatar:null,display_avatar:prev.avatar})) }} style={{fontSize:'11px',color:'#f87171',background:'none',border:'none',cursor:'pointer',fontFamily:'inherit',padding:0,marginTop:'4px'}}>
                      Supprimer l'avatar YGO
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Sélection nouvel avatar */}
            <div style={{marginBottom:'28px'}}>
              <label style={{display:'block',fontSize:'13px',fontWeight:600,color:'#a89ec4',marginBottom:'10px'}}>Changer l'avatar — artwork YGO</label>

              {selectedCard && (
                <div style={{display:'flex',alignItems:'center',gap:'10px',padding:'10px 12px',background:'rgba(123,159,249,.07)',border:'1px solid rgba(123,159,249,.2)',borderRadius:'10px',marginBottom:'10px'}}>
                  <img src={selectedCard.img} alt={selectedCard.name} style={{width:'32px',height:'46px',objectFit:'cover',borderRadius:'5px'}} onError={e=>e.target.style.opacity='.3'} />
                  <div style={{flex:1}}>
                    <p style={{fontSize:'12px',fontWeight:700}}>{selectedCard.name}</p>
                    <p style={{fontSize:'10px',color:'#6b6390'}}>Nouvel avatar sélectionné</p>
                  </div>
                  <button onClick={()=>setSelectedCard(null)} style={{background:'none',border:'none',color:'#6b6390',cursor:'pointer',fontSize:'14px'}}>✕</button>
                </div>
              )}

              <input
                className="ob-input"
                type="text"
                placeholder="🔍 Recherche une carte… (ex: Blue-Eyes)"
                value={query}
                onChange={e=>setQuery(e.target.value)}
              />

              {searching && <p style={{textAlign:'center',color:'#6b6390',fontSize:'12px',marginTop:'10px'}}>Recherche…</p>}
              {!searching && cards.length > 0 && (
                <div className="card-grid">
                  {cards.map(card => (
                    <div key={card.id} className={`card-item${selectedCard?.id===card.id?' selected':''}`} onClick={()=>setSelectedCard(card)} title={card.name}>
                      <img src={card.img} alt={card.name} onError={e=>{e.target.src=`/assets/img/cards/${card.id}.jpg`;e.target.onerror=()=>e.target.style.opacity='.2'}} />
                      {selectedCard?.id===card.id && <div className="check">✓</div>}
                    </div>
                  ))}
                </div>
              )}
              {!searching && query.length >= 2 && cards.length === 0 && (
                <p style={{textAlign:'center',color:'#4b4870',fontSize:'12px',marginTop:'10px'}}>Aucune carte trouvée</p>
              )}
            </div>

            {/* Bouton sauvegarder */}
            <button
              onClick={handleSaveProfile}
              disabled={savingProfile}
              style={{width:'100%',padding:'13px',borderRadius:'12px',border:'none',background:'linear-gradient(135deg,#7b9ff9,#a78bfa,#f472b6)',color:'#fff',fontSize:'15px',fontWeight:700,cursor:'pointer',fontFamily:'inherit',opacity:savingProfile?.7:1,transition:'.2s'}}
            >
              {savingProfile ? 'Sauvegarde…' : '💾 Sauvegarder le profil'}
            </button>

            {profileMsg && (
              <div style={{marginTop:'12px',padding:'12px 16px',borderRadius:'10px',background:profileMsg.type==='ok'?'rgba(45,212,160,.08)':'rgba(248,113,113,.08)',border:`1px solid ${profileMsg.type==='ok'?'rgba(45,212,160,.25)':'rgba(248,113,113,.25)'}`,fontSize:'13px',color:profileMsg.type==='ok'?'#2dd4a0':'#f87171',textAlign:'center'}}>
                {profileMsg.type==='ok'?'✓':''} {profileMsg.text}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
