'use client'

import { useEffect, useState, useRef } from 'react'
import Link from 'next/link'

export default function SharedNav({ currentPage }) {
  const [user,     setUser]     = useState(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [navOpen,  setNavOpen]  = useState(false)
  const [theme,    setTheme]    = useState('dark')
  const [lang,     setLang]     = useState('fr')
  const [noAnim,   setNoAnim]   = useState(false)
  const authRef = useRef(null)

  useEffect(() => {
    const savedTheme  = localStorage.getItem('fuwa_theme') || localStorage.getItem('ygo_theme') || 'dark'
    const savedNoAnim = localStorage.getItem('ygo_no_animations') === '1'
    setTheme(savedTheme)
    setNoAnim(savedNoAnim)
    // Appliquer le thème sur le documentElement dès le mount
    document.documentElement.setAttribute('data-theme', savedTheme)
    if (savedNoAnim) document.documentElement.classList.add('no-animations')
    setLang(localStorage.getItem('fuwa_lang') || 'fr')
    fetch('/api/auth?action=me', { credentials:'include' })
      .then(r => r.json())
      .then(d => setUser(d.logged ? d : false))
      .catch(() => setUser(false))
  }, [])

  useEffect(() => {
    const handler = (e) => { if (authRef.current && !authRef.current.contains(e.target)) setAuthOpen(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    localStorage.setItem('fuwa_theme', next)
    localStorage.setItem('ygo_theme', next)
    document.documentElement.setAttribute('data-theme', next)
    window.dispatchEvent(new Event('fuwa:theme'))
  }

  const toggleAnim = () => {
    const next = !noAnim
    setNoAnim(next)
    localStorage.setItem('ygo_no_animations', next ? '1' : '0')
    document.documentElement.classList.toggle('no-animations', next)
  }

  const handleLogout = async () => {
    await fetch('/api/auth?action=logout')
    setUser(false)
    setAuthOpen(false)
  }

  const D = theme === 'dark'

  return (
    <>
      <style>{`
        .sn-nav{position:sticky;top:0;z-index:1000;padding:0 32px;height:72px;display:flex;align-items:center;justify-content:space-between;background:${D?'rgba(7,7,15,.85)':'rgba(255,255,255,.85)'};backdrop-filter:blur(20px);border-bottom:1px solid ${D?'rgba(255,255,255,.07)':'rgba(120,100,200,.1)'};font-family:'Outfit',sans-serif}
        .sn-link{padding:8px 18px;border-radius:99px;font-size:14px;font-weight:500;color:${D?'#a89ec4':'#6b5fa0'};text-decoration:none;transition:.2s;border:1px solid transparent}
        .sn-link:hover{color:${D?'#f0eeff':'#1a1535'};background:rgba(120,100,200,.08);border-color:${D?'rgba(255,255,255,.13)':'rgba(120,100,200,.22)'}}
        .sn-link.active{color:${D?'#f0eeff':'#1a1535'};background:rgba(120,100,200,.08)}
        .sn-premium{display:flex;align-items:center;gap:7px;padding:9px 20px;border-radius:99px;font-size:14px;font-weight:600;color:${D?'#fff':'#92400e'};text-decoration:none;background:${D?'linear-gradient(135deg,rgba(251,191,36,.15),rgba(167,139,250,.15))':'linear-gradient(135deg,rgba(251,191,36,.12),rgba(251,191,36,.06))'};border:1px solid rgba(251,191,36,.3);transition:.2s}
        .sn-cta{padding:9px 22px;border-radius:99px;font-size:14px;font-weight:700;color:#fff;text-decoration:none;background:linear-gradient(135deg,#7b9ff9,#a78bfa,#f472b6);transition:.2s;box-shadow:0 0 24px rgba(123,159,249,.25)}
        .sn-cta:hover{transform:translateY(-1px);box-shadow:0 0 36px rgba(123,159,249,.4)}
        .sn-theme{width:36px;height:36px;border-radius:99px;border:1px solid ${D?'rgba(255,255,255,.13)':'rgba(120,100,200,.22)'};background:transparent;cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center;transition:.2s;color:${D?'#a89ec4':'#6b5fa0'}}
        .sn-theme:hover{background:rgba(120,100,200,.08)}
        .sn-lang{display:flex;align-items:center;gap:2px;background:rgba(120,100,200,.07);border:1px solid ${D?'rgba(255,255,255,.07)':'rgba(120,100,200,.1)'};border-radius:99px;padding:4px}
        .sn-lang-btn{padding:5px 12px;border-radius:99px;font-size:12px;font-weight:800;cursor:pointer;border:none;background:transparent;color:${D?'#6b6390':'#a89ec4'};transition:.2s;letter-spacing:1px;font-family:inherit}
        .sn-lang-btn.on{background:linear-gradient(135deg,#7b9ff9,#a78bfa,#f472b6);color:#fff}
        .sn-hamburger{display:none;background:none;border:1px solid ${D?'rgba(255,255,255,.13)':'rgba(120,100,200,.22)'};border-radius:8px;padding:7px 10px;cursor:pointer;color:${D?'#a89ec4':'#6b5fa0'};font-size:18px;line-height:1}
        @media(max-width:768px){
          .sn-links{display:none!important}
          .sn-hamburger{display:flex!important}
          .sn-links.open{display:flex!important;flex-direction:column;position:fixed;top:72px;left:0;right:0;background:${D?'#07070f':'#fff'};border-bottom:1px solid ${D?'rgba(255,255,255,.07)':'rgba(120,100,200,.1)'};padding:16px;gap:4px;z-index:999}
          .sn-nav{padding:0 16px;height:60px}
        }
        @media(min-width:769px){.sn-hamburger{display:none!important}.sn-links{display:flex!important;flex-direction:row}}
      `}</style>

      <nav className="sn-nav">
        <div style={{ display:'flex', alignItems:'center', gap:'16px' }}>
          <Link href="/"><img src="/assets/img/logo.png" alt="Fuwalab" style={{ height:'40px', objectFit:'contain' }} /></Link>
        </div>

        <button className="sn-hamburger" onClick={() => setNavOpen(o => !o)}>{navOpen ? '✕' : '☰'}</button>

        <div className={`sn-links${navOpen ? ' open' : ''}`} style={{ display:'flex', alignItems:'center', gap:'8px' }} onClick={() => setNavOpen(false)}>
          <Link href="/community"   className={`sn-link${currentPage==='community'?' active':''}`}>{lang==='fr'?'Tous les decks':'All decks'}</Link>
          <Link href="/premium"     className="sn-premium">⭐ Premium</Link>

          <div className="sn-lang">
            <button className={`sn-lang-btn${lang==='fr'?' on':''}`} onClick={() => { setLang('fr'); localStorage.setItem('fuwa_lang','fr') }}>FR</button>
            <button className={`sn-lang-btn${lang==='en'?' on':''}`} onClick={() => { setLang('en'); localStorage.setItem('fuwa_lang','en') }}>EN</button>
          </div>

          <button className="sn-theme" onClick={toggleAnim} title={noAnim ? (lang==='fr' ? 'Réactiver les effets' : 'Enable effects') : (lang==='fr' ? 'Désactiver les effets' : 'Disable effects')} style={{fontSize:'14px'}}>{noAnim ? '⚡' : '✨'}</button>
          <button className="sn-theme" onClick={toggleTheme}>{D ? '☀️' : '🌙'}</button>

          {/* Compte */}
          <div ref={authRef} style={{ position:'relative' }}>
            {user === null ? (
              <div style={{ width:'36px', height:'36px' }} />
            ) : user === false ? (
              <>
                <button onClick={() => setAuthOpen(o => !o)}
                  style={{ display:'flex', alignItems:'center', gap:'7px', padding:'8px 16px', borderRadius:'99px', border:`1px solid ${D?'rgba(255,255,255,.13)':'rgba(120,100,200,.22)'}`, background:'rgba(120,100,200,.07)', color:D?'#f0eeff':'#1a1535', cursor:'pointer', fontSize:'14px', fontWeight:600, fontFamily:'inherit' }}>
                  👤 {lang==='fr'?'Connexion':'Sign in'}
                </button>
                {authOpen && (
                  <div style={{ position:'absolute', top:'calc(100% + 10px)', right:0, background:D?'#12121f':'#fff', border:`1px solid ${D?'rgba(255,255,255,.13)':'rgba(120,100,200,.22)'}`, borderRadius:'16px', padding:'16px', minWidth:'220px', boxShadow:'0 20px 60px rgba(0,0,0,.4)', zIndex:9999 }}>
                    <p style={{ fontSize:'12px', color:D?'#6b6390':'#a89ec4', marginBottom:'12px', textAlign:'center' }}>{lang==='fr'?'Se connecter avec':'Sign in with'}</p>
                    <a href="/api/auth?action=login&provider=google" style={{ display:'flex', alignItems:'center', gap:'10px', padding:'11px 16px', borderRadius:'12px', background:D?'rgba(255,255,255,.06)':'rgba(0,0,0,.04)', border:`1px solid ${D?'rgba(255,255,255,.13)':'rgba(120,100,200,.22)'}`, color:D?'#f0eeff':'#1a1535', textDecoration:'none', fontSize:'14px', fontWeight:600, marginBottom:'8px' }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                      Google
                    </a>
                    <a href="/api/auth?action=login&provider=discord" style={{ display:'flex', alignItems:'center', gap:'10px', padding:'11px 16px', borderRadius:'12px', background:'#5865F2', color:'#fff', textDecoration:'none', fontSize:'14px', fontWeight:600 }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="white"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057c.002.022.015.043.031.054a19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z"/></svg>
                      Discord
                    </a>
                  </div>
                )}
              </>
            ) : (
              <>
                <button onClick={() => setAuthOpen(o => !o)}
                  style={{ display:'flex', alignItems:'center', gap:'8px', padding:'5px 14px 5px 5px', borderRadius:'99px', border:`1px solid ${D?'rgba(255,255,255,.13)':'rgba(120,100,200,.22)'}`, background:'rgba(120,100,200,.07)', color:D?'#f0eeff':'#1a1535', cursor:'pointer', fontSize:'14px', fontWeight:600, fontFamily:'inherit' }}>
                  {(user.display_avatar||user.avatar)
                    ? <img src={user.display_avatar||user.avatar} alt="" style={{ width:'28px', height:'28px', borderRadius:'50%', objectFit:'cover' }} />
                    : <span style={{ width:'28px', height:'28px', borderRadius:'50%', background:'linear-gradient(135deg,#7b9ff9,#a78bfa)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'13px', color:'#fff' }}>{(user.display_name||user.name)?.[0]?.toUpperCase()??'?'}</span>
                  }
                  <span style={{ maxWidth:'90px', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{user.display_name||user.name}</span>
                </button>
                {authOpen && (
                  <div style={{ position:'absolute', top:'calc(100% + 10px)', right:0, background:D?'#12121f':'#fff', border:`1px solid ${D?'rgba(255,255,255,.13)':'rgba(120,100,200,.22)'}`, borderRadius:'16px', padding:'8px', minWidth:'200px', boxShadow:'0 20px 60px rgba(0,0,0,.4)', zIndex:9999 }}>
                    <div style={{ padding:'10px 12px 8px', borderBottom:`1px solid ${D?'rgba(255,255,255,.07)':'rgba(120,100,200,.1)'}`, marginBottom:'4px' }}>
                      <p style={{ fontSize:'13px', fontWeight:700, color:D?'#f0eeff':'#1a1535' }}>{user.display_name||user.name}</p>
                      <p style={{ fontSize:'11px', color:D?'#6b6390':'#a89ec4', marginTop:'2px', textTransform:'capitalize' }}>{user.provider}</p>
                    </div>
                    <Link href="/compte" onClick={() => setAuthOpen(false)} style={{ display:'flex', alignItems:'center', gap:'9px', padding:'10px 12px', borderRadius:'10px', color:D?'#f0eeff':'#1a1535', textDecoration:'none', fontSize:'14px' }}>📁 {lang==='fr'?'Mes decks':'My decks'}</Link>
                    <Link href="/builder" onClick={() => setAuthOpen(false)} style={{ display:'flex', alignItems:'center', gap:'9px', padding:'10px 12px', borderRadius:'10px', color:D?'#f0eeff':'#1a1535', textDecoration:'none', fontSize:'14px' }}>🃏 Builder</Link>
                    <button onClick={handleLogout} style={{ display:'flex', alignItems:'center', gap:'9px', padding:'10px 12px', borderRadius:'10px', width:'100%', color:'#f87171', background:'transparent', border:'none', fontSize:'14px', cursor:'pointer', fontFamily:'inherit', marginTop:'2px', borderTop:`1px solid ${D?'rgba(255,255,255,.07)':'rgba(120,100,200,.1)'}` }}>🚪 {lang==='fr'?'Se déconnecter':'Sign out'}</button>
                  </div>
                )}
              </>
            )}
          </div>

          <Link href="/builder" className="sn-cta">{lang==='fr'?'Ouvrir le Builder →':'Open Builder →'}</Link>
        </div>
      </nav>
    </>
  )
}
