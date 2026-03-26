'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'

export default function OnboardingPage() {
  const router = useRouter()

  const [step, setStep]           = useState(1)
  const [pseudo, setPseudo]       = useState('')
  const [pseudoErr, setPseudoErr] = useState('')
  const [query, setQuery]         = useState('')
  const [cards, setCards]         = useState([])
  const [searching, setSearching] = useState(false)
  const [selectedCard, setSelectedCard] = useState(null)
  const [saving, setSaving]       = useState(false)
  const [user, setUser]           = useState(null)
  const searchTimeout             = useRef(null)

  useEffect(() => {
    fetch('/api/auth?action=me')
      .then(r => r.json())
      .then(d => {
        if (!d.logged) router.replace('/')
        else setUser(d)
      })
      .catch(() => router.replace('/'))
  }, [])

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

  const validatePseudo = () => {
    const p = pseudo.trim()
    if (p.length < 2)  return 'Minimum 2 caractères'
    if (p.length > 24) return 'Maximum 24 caractères'
    if (!/^[\p{L}\p{N}_\- .]+$/u.test(p)) return 'Lettres, chiffres, tirets et espaces uniquement'
    return ''
  }

  const goToStep2 = () => {
    const err = validatePseudo()
    if (err) { setPseudoErr(err); return }
    setPseudoErr('')
    setStep(2)
  }

  const handleSave = async () => {
    const err = validatePseudo()
    if (err) { setStep(1); setPseudoErr(err); return }
    setSaving(true)
    try {
      const res  = await fetch('/api/profile?action=update', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          custom_name:   pseudo.trim(),
          custom_avatar: selectedCard?.id?.toString() ?? '',
        }),
      })
      const data = await res.json()
      if (data.ok) {
        router.replace('/?welcome=1')
      } else {
        alert(data.error || 'Erreur lors de la sauvegarde')
        setSaving(false)
      }
    } catch {
      alert('Erreur réseau')
      setSaving(false)
    }
  }

  if (!user) {
    return (
      <div style={{minHeight:'100vh',background:'#07070f',display:'flex',alignItems:'center',justifyContent:'center',color:'#a89ec4',fontFamily:'sans-serif'}}>
        Chargement…
      </div>
    )
  }

  return (
    <div style={{minHeight:'100vh',background:'#07070f',color:'#f0eeff',fontFamily:"'Outfit',sans-serif",display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'flex-start',padding:'16px 16px 40px'}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800;900&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }

        .ob-card {
          background: #0d0d1a;
          border: 1px solid rgba(123,159,249,.15);
          border-radius: 24px;
          padding: 24px 16px;
          width: 100%;
          max-width: 520px;
        }
        @media (min-width: 480px) { .ob-card { padding: 32px; } }

        .ob-input { width: 100%; padding: 14px 18px; border-radius: 12px; border: 1px solid rgba(255,255,255,.12); background: rgba(255,255,255,.05); color: #f0eeff; font-size: 17px; font-family: inherit; outline: none; transition: .2s; }
        .ob-input:focus { border-color: rgba(123,159,249,.5); background: rgba(123,159,249,.06); }
        .ob-input.err { border-color: rgba(248,113,113,.5); }

        .ob-btn { width: 100%; padding: 13px; border-radius: 14px; border: none; font-size: 15px; font-weight: 700; cursor: pointer; font-family: inherit; transition: .2s; }
        .ob-btn-primary { background: linear-gradient(135deg,#7b9ff9,#a78bfa,#f472b6); color: #fff; }
        .ob-btn-primary:hover { opacity: .9; transform: translateY(-2px); }
        .ob-btn-primary:disabled { opacity: .5; cursor: not-allowed; transform: none; }
        .ob-btn-secondary { background: rgba(255,255,255,.06); color: #a89ec4; border: 1px solid rgba(255,255,255,.1); margin-top: 8px; }
        .ob-btn-secondary:hover { background: rgba(255,255,255,.1); }

        .selected-preview {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 10px 12px;
          background: rgba(123,159,249,.07);
          border: 1px solid rgba(123,159,249,.2);
          border-radius: 12px;
          margin-bottom: 10px;
          height: 62px;
        }
        .selected-preview-empty {
          height: 62px;
          margin-bottom: 10px;
        }

        .card-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(68px, 1fr));
          gap: 7px;
          margin-top: 10px;
          max-height: 200px;
          overflow-y: auto;
          padding-right: 4px;
        }
        @media (min-width: 480px) {
          .card-grid { grid-template-columns: repeat(auto-fill, minmax(78px, 1fr)); max-height: 230px; }
        }
        .card-grid::-webkit-scrollbar { width: 4px; }
        .card-grid::-webkit-scrollbar-track { background: transparent; }
        .card-grid::-webkit-scrollbar-thumb { background: rgba(123,159,249,.3); border-radius: 2px; }

        .card-item { border-radius: 8px; overflow: hidden; cursor: pointer; border: 2px solid transparent; transition: .2s; position: relative; aspect-ratio: 59/86; }
        .card-item:hover { border-color: rgba(123,159,249,.5); transform: scale(1.04); }
        .card-item.selected { border-color: #7b9ff9; box-shadow: 0 0 14px rgba(123,159,249,.4); }
        .card-item img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .card-item .check { position: absolute; top: 3px; right: 3px; width: 18px; height: 18px; border-radius: 50%; background: #7b9ff9; display: flex; align-items: center; justify-content: center; font-size: 10px; color: #fff; font-weight: 700; }

        .search-input { width: 100%; padding: 11px 16px; border-radius: 12px; border: 1px solid rgba(255,255,255,.12); background: rgba(255,255,255,.05); color: #f0eeff; font-size: 14px; font-family: inherit; outline: none; transition: .2s; }
        .search-input:focus { border-color: rgba(123,159,249,.4); }

        .steps { display: flex; gap: 8px; margin-bottom: 22px; }
        .step-dot { height: 4px; border-radius: 2px; flex: 1; transition: .3s; }
        .step-dot.active { background: linear-gradient(90deg,#7b9ff9,#a78bfa); }
        .step-dot.done { background: #a78bfa; }
        .step-dot.pending { background: rgba(255,255,255,.12); }
      `}</style>

      {/* Logo */}
      <img src="/assets/img/logo.png" alt="Fuwalab" style={{height:'30px',objectFit:'contain',margin:'20px 0 20px',opacity:.8}} />

      <div className="ob-card">
        <div className="steps">
          <div className={`step-dot ${step >= 1 ? (step > 1 ? 'done' : 'active') : 'pending'}`} />
          <div className={`step-dot ${step >= 2 ? 'active' : 'pending'}`} />
        </div>

        {/* ── ÉTAPE 1 : Pseudo ── */}
        {step === 1 && (
          <>
            <div style={{textAlign:'center',marginBottom:'24px'}}>
              <div style={{fontSize:'32px',marginBottom:'8px'}}>👋</div>
              <h1 style={{fontSize:'21px',fontWeight:800,marginBottom:'6px'}}>Bienvenue sur Fuwalab !</h1>
              <p style={{color:'#6b6390',fontSize:'13px',lineHeight:1.6}}>
                Choisis un pseudo pour ton profil.<br/>Tu pourras le modifier plus tard.
              </p>
            </div>

            <div style={{marginBottom:'8px'}}>
              <input
                className={`ob-input${pseudoErr ? ' err' : ''}`}
                type="text"
                placeholder="Ton pseudo (2-24 caractères)"
                value={pseudo}
                onChange={e => { setPseudo(e.target.value); if(pseudoErr) setPseudoErr('') }}
                onKeyDown={e => e.key === 'Enter' && goToStep2()}
                maxLength={24}
                autoFocus
              />
              {pseudoErr && (
                <p style={{color:'#f87171',fontSize:'12px',marginTop:'6px',paddingLeft:'4px'}}>{pseudoErr}</p>
              )}
              <p style={{color:'#4b4870',fontSize:'12px',marginTop:'6px',paddingLeft:'4px',textAlign:'right'}}>
                {pseudo.length}/24
              </p>
            </div>

            <button className="ob-btn ob-btn-primary" onClick={goToStep2} style={{marginTop:'8px'}}>
              Continuer →
            </button>
          </>
        )}

        {/* ── ÉTAPE 2 : Avatar ── */}
        {step === 2 && (
          <>
            <div style={{textAlign:'center',marginBottom:'16px'}}>
              <h1 style={{fontSize:'19px',fontWeight:800,marginBottom:'4px'}}>Choisis ton avatar</h1>
              <p style={{color:'#6b6390',fontSize:'12px',lineHeight:1.5}}>
                Recherche une carte Yu-Gi-Oh! et utilise son artwork comme avatar.
              </p>
            </div>

            {/* Aperçu sélection — hauteur fixe pour éviter layout shift */}
            <div className={selectedCard ? 'selected-preview' : 'selected-preview-empty'}>
              {selectedCard && (
                <>
                  <img
                    src={selectedCard.img}
                    alt={selectedCard.name}
                    style={{width:'32px',height:'46px',objectFit:'cover',borderRadius:'5px',border:'2px solid rgba(123,159,249,.4)',flexShrink:0}}
                    onError={e => e.target.style.opacity='.3'}
                  />
                  <div style={{flex:1,minWidth:0}}>
                    <p style={{fontSize:'12px',fontWeight:700,color:'#f0eeff',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{selectedCard.name}</p>
                    <p style={{fontSize:'11px',color:'#6b6390',marginTop:'2px'}}>Sélectionné comme avatar</p>
                  </div>
                  <button
                    onClick={() => setSelectedCard(null)}
                    style={{background:'none',border:'none',color:'#6b6390',cursor:'pointer',fontSize:'15px',padding:'4px',flexShrink:0}}
                  >✕</button>
                </>
              )}
            </div>

            {/* Recherche */}
            <input
              className="search-input"
              type="text"
              placeholder="🔍 Recherche une carte… (ex: Dark Magician)"
              value={query}
              onChange={e => setQuery(e.target.value)}
              autoFocus
            />

            {searching && (
              <p style={{textAlign:'center',color:'#6b6390',fontSize:'13px',marginTop:'10px'}}>Recherche…</p>
            )}
            {!searching && cards.length > 0 && (
              <div className="card-grid">
                {cards.map(card => (
                  <div
                    key={card.id}
                    className={`card-item${selectedCard?.id === card.id ? ' selected' : ''}`}
                    onClick={() => setSelectedCard(card)}
                    title={card.name}
                  >
                    <img
                      src={card.img}
                      alt={card.name}
                      onError={e => { e.target.src = `/assets/img/cards/${card.id}.jpg`; e.target.onerror = () => e.target.style.opacity='.2'; }}
                    />
                    {selectedCard?.id === card.id && <div className="check">✓</div>}
                  </div>
                ))}
              </div>
            )}
            {!searching && query.length >= 2 && cards.length === 0 && (
              <p style={{textAlign:'center',color:'#4b4870',fontSize:'13px',marginTop:'10px'}}>Aucune carte trouvée</p>
            )}
            {!searching && query.length < 2 && cards.length === 0 && (
              <p style={{textAlign:'center',color:'#4b4870',fontSize:'12px',marginTop:'10px'}}>Tape au moins 2 lettres pour rechercher</p>
            )}

            <div style={{marginTop:'16px',display:'flex',flexDirection:'column'}}>
              <button className="ob-btn ob-btn-primary" onClick={handleSave} disabled={saving}>
                {saving ? 'Sauvegarde…' : selectedCard ? '✓ Terminer' : 'Terminer sans avatar'}
              </button>
              <button className="ob-btn ob-btn-secondary" onClick={() => setStep(1)}>
                ← Retour
              </button>
            </div>
          </>
        )}
      </div>

      <p style={{marginTop:'14px',fontSize:'11px',color:'#3a3660',textAlign:'center'}}>
        En continuant, tu acceptes les conditions d'utilisation de Fuwalab.
      </p>
    </div>
  )
}
