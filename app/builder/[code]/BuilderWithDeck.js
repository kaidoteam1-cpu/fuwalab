'use client'

import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'

const BuilderPage = dynamic(() => import('../page.js'), { ssr: false })

export default function BuilderWithDeck({ deckData }) {
  const [votes,  setVotes]  = useState(deckData.votes ?? 0)
  const [myVote, setMyVote] = useState(false)
  const [voting, setVoting] = useState(false)
  const [user,   setUser]   = useState(null)
  const [copied, setCopied] = useState(false)
  const [status,  setStatus]  = useState('⏳ Chargement des cartes…')
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    fetch('/api/auth?action=me', { credentials: 'include' })
      .then(r => r.json())
      .then(d => setUser(d.logged ? d : null))
      .catch(() => {})
  }, [])

  useEffect(() => {
    let injected = false

    function injectDeck() {
      if (injected) return
      const allCards = window._allCardsRef || []
      if (!window.A || allCards.length === 0) {
        return
      }
      injected = true

      // Résoudre les IDs en objets carte
      const cardMap = new Map(allCards.map(c => [c.id, c]))
      const resolve = (ids) => {
        const result = (ids || []).map(id => cardMap.get(Number(id))).filter(Boolean)
        return result
      }

      const main  = resolve(deckData.main)
      const extra = resolve(deckData.extra)
      const side  = resolve(deckData.side)

      // Tags créateur (sans écraser les tags locaux)
      const creatorTags = deckData.tags_snapshot || {}
      let userTags = {}
      try { userTags = JSON.parse(localStorage.getItem('ygo_card_tags') || '{}') } catch {}
      const applyTags = (cards) => cards.forEach(c => {
        if (!c || userTags[c.id] || userTags[String(c.id)]) return
        const ct = creatorTags[c.id] || creatorTags[String(c.id)]
        if (ct?.length) { c._tags = ct.slice(); c._tags_from_creator = true }
      })
      applyTags(main); applyTags(extra); applyTags(side)

      window.A._setDeck({ main, extra, side })

      const nameEl = document.getElementById('dname')
      if (nameEl && deckData.name) nameEl.value = deckData.name

      if (deckData.format) {
        window._activeFmt = deckData.format
        localStorage.setItem('ygo_active_fmt', deckData.format)
        document.querySelectorAll('.fmt-pill').forEach(b => b.classList.remove('on'))
        const pill = document.querySelector(`.fmt-pill[data-fmt="${deckData.format}"]`)
        if (pill) pill.classList.add('on')
        if (typeof window._updateBanlistVisibility === 'function') window._updateBanlistVisibility(deckData.format)
      }

      if (deckData.share_code) {
        try { window.history.replaceState({}, '', '/builder/' + deckData.share_code) } catch {}
        window._currentShareUrl  = deckData.share_url
        window._currentShareCode = deckData.share_code
      }

      // ── Initialiser le bouton visibilité selon le statut réel du deck ──
      const visBtn = document.getElementById('deck-visibility-btn')
      if (visBtn) {
        const pub = deckData.is_public ? '1' : '0'
        visBtn.setAttribute('data-public', pub)
        visBtn.textContent = pub === '1' ? '🌐 Public' : '🔒 Privé'
        visBtn.style.color = pub === '1' ? '#22c55e' : ''
        window._deckIsPublic = !!deckData.is_public
      }

      window.A.render()
      if (typeof window.refreshProba === 'function') window.refreshProba()
      const pc = document.getElementById('proba-content')
      if (pc) pc.innerHTML = ''

      setStatus(`✓ ${main.length + extra.length + side.length} cartes chargées`)
      setTimeout(() => setVisible(false), 3000)
    }

    // Écouter l'event dispatché par search.js quand _allCardsRef est prêt
    window.addEventListener('ygo:cards-ready', injectDeck)

    // Poll toutes les 300ms — vérifie A ET allCardsRef
    const poll = setInterval(() => {
      const allCards = window._allCardsRef || []
      if (allCards.length > 0 && window.A) {
        clearInterval(poll)
        injectDeck()
      }
    }, 300)

    // Arrêter après 2 minutes
    const timeout = setTimeout(() => {
      clearInterval(poll)
      setStatus('❌ Échec du chargement — rechargez la page')
    }, 120000)

    return () => {
      window.removeEventListener('ygo:cards-ready', injectDeck)
      clearInterval(poll)
      clearTimeout(timeout)
    }
  }, [deckData])

  const handleVote = async () => {
    if (!user || voting) return
    setVoting(true)
    try {
      const res  = await fetch(`/api/deck?action=${myVote ? 'unvote' : 'vote'}`, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deck_id: deckData.id }),
      })
      const data = await res.json()
      if (data.ok) { setVotes(data.votes); setMyVote(data.voted) }
    } catch {}
    setVoting(false)
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(deckData.share_url || window.location.href)
    setCopied(true); setTimeout(() => setCopied(false), 1500)
  }

  const fmtLabel = { tcg:'TCG', ocg:'OCG', masterduel:'Master Duel', goat:'GOAT', edison:'Edison', genesys:'Genesys' }
  const fmtColor = { tcg:'#7b9ff9', ocg:'#a78bfa', masterduel:'#f472b6', goat:'#fbbf24', edison:'#34d399', genesys:'#fb923c' }
  const fmt = deckData.format || ''

  const fc = fmtColor[fmt] || '#8b73f5'
  const isOwner = user && user.id === deckData.author_id

  return (
    <>
      <style>{`
        @keyframes slideUp {
          from { opacity:0; transform:translateX(-50%) translateY(16px) }
          to   { opacity:1; transform:translateX(-50%) translateY(0) }
        }
        @keyframes fadeOut {
          from { opacity:1; transform:translateX(-50%) translateY(0) }
          to   { opacity:0; transform:translateX(-50%) translateY(8px); pointer-events:none }
        }
        .deck-toast {
          position:fixed; bottom:64px; left:50%; z-index:99998;
          display:flex; align-items:center; gap:12px;
          background:rgba(7,7,15,.92);
          border:1px solid rgba(255,255,255,.08);
          border-radius:16px; padding:12px 16px;
          backdrop-filter:blur(24px);
          box-shadow:0 16px 48px rgba(0,0,0,.7), 0 0 0 1px rgba(123,159,249,.06);
          font-family:'Outfit',sans-serif;
          max-width:min(90vw,560px);
          animation: slideUp .35s cubic-bezier(.16,1,.3,1) forwards;
        }
        .deck-toast.hiding {
          animation: fadeOut .5s ease forwards;
        }
        .deck-toast-avatar {
          width:36px; height:36px; border-radius:50%; object-fit:cover; flex-shrink:0;
          border:2px solid rgba(255,255,255,.08);
        }
        .deck-toast-fmt {
          padding:2px 8px; border-radius:99px; font-size:10px; font-weight:800;
          letter-spacing:.5px; text-transform:uppercase;
        }
        .deck-toast-vote {
          display:flex; align-items:center; gap:5px;
          padding:6px 12px; border-radius:99px;
          font-size:12px; font-weight:700; cursor:pointer;
          font-family:inherit; transition:.15s;
          border:1px solid rgba(255,255,255,.1);
          background:rgba(255,255,255,.04); color:#6b6390;
        }
        .deck-toast-vote:hover { background:rgba(248,113,113,.1); border-color:rgba(248,113,113,.3); color:#f87171}
        .deck-toast-vote.on { background:rgba(248,113,113,.12); border-color:rgba(248,113,113,.4); color:#f87171}
        .deck-toast-link {
          display:flex; align-items:center; gap:5px;
          padding:6px 12px; border-radius:99px;
          font-size:11px; font-weight:700; cursor:pointer;
          font-family:inherit; transition:.15s;
          border:1px solid rgba(255,255,255,.08);
          background:rgba(255,255,255,.04); color:#6b6390;
          text-decoration:none;
        }
        .deck-toast-link:hover { background:rgba(123,159,249,.1); border-color:rgba(123,159,249,.3); color:#7b9ff9}
        .deck-toast-link.copied { color:#22c55e; border-color:rgba(34,197,94,.3) }
      `}</style>

      <div className={`deck-toast${!visible?' hiding':''}`}>
        {/* Avatar */}
        {deckData.author_avatar
          ? <img className="deck-toast-avatar" src={deckData.author_avatar} alt="" onError={e=>e.target.style.display='none'} />
          : <div className="deck-toast-avatar" style={{ background:'linear-gradient(135deg,#7b9ff9,#a78bfa)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'15px' }}>🃏</div>
        }

        {/* Infos deck */}
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ display:'flex', alignItems:'center', gap:'8px', marginBottom:'3px' }}>
            <span style={{ color:'#f0eeff', fontSize:'14px', fontWeight:800, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{deckData.name}</span>
            {fmt && (
              <span className="deck-toast-fmt" style={{ background:`${fc}18`, color:fc, border:`1px solid ${fc}35`, flexShrink:0 }}>
                {fmtLabel[fmt]||fmt}
              </span>
            )}
          </div>
          <div style={{ display:'flex', alignItems:'center', gap:'6px' }}>
            {status.startsWith('✓') ? (
              <span style={{ fontSize:'11px', color:'#22c55e', display:'flex', alignItems:'center', gap:'4px' }}>
                <span style={{ width:'6px', height:'6px', borderRadius:'50%', background:'#22c55e', display:'inline-block' }}/>
                {status.slice(2)}
              </span>
            ) : status.startsWith('❌') ? (
              <span style={{ fontSize:'11px', color:'#f87171' }}>{status}</span>
            ) : (
              <span style={{ fontSize:'11px', color:'#6b6390', display:'flex', alignItems:'center', gap:'5px' }}>
                <span style={{ width:'8px', height:'8px', borderRadius:'50%', border:'2px solid #7b9ff9', borderTopColor:'transparent', display:'inline-block', animation:'spin .7s linear infinite' }}/>
                {status.slice(2)}
              </span>
            )}
            {deckData.author_name && !isOwner && (
              <span style={{ fontSize:'11px', color:'#4b4870' }}>· par {deckData.author_name}</span>
            )}
            {isOwner && (
              <span style={{ fontSize:'11px', color:'#8b73f5' }}>· ton deck</span>
            )}
          </div>
        </div>

        {/* Actions */}
        <div style={{ display:'flex', gap:'6px', flexShrink:0, alignItems:'center' }}>
          {user && !isOwner && (
            <button onClick={handleVote} disabled={voting}
              className={`deck-toast-vote${myVote?' on':''}`}>
              {myVote ? '❤️' : '🤍'} {votes}
            </button>
          )}
          {isOwner && (
            <span style={{ fontSize:'11px', color:'#6b6390', display:'flex', alignItems:'center', gap:'4px' }}>❤️ {votes}</span>
          )}
          <button onClick={handleCopy} className={`deck-toast-link${copied?' copied':''}`}>
            {copied ? '✓ Copié' : '🔗 Lien'}
          </button>
        </div>
      </div>

      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      <BuilderPage />
    </>
  )
}
