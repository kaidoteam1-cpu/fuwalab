'use client'

import { useState, useEffect, useRef } from 'react'

const ADMIN_PASSWORD = 'fuwalab_admin_2026'

function Section({ icon, title, children }) {
  return (
    <div style={{ background:'#1a1a1a', border:'1px solid #2a2a2a', borderRadius:'12px', padding:'24px', marginBottom:'16px' }}>
      <h2 style={{ margin:'0 0 16px', fontSize:'15px', fontWeight:'700', display:'flex', alignItems:'center', gap:'8px' }}>
        <span>{icon}</span>{title}
      </h2>
      {children}
    </div>
  )
}

function Btn({ onClick, disabled, danger, children, small }) {
  return (
    <button onClick={onClick} disabled={disabled} style={{
      padding: small ? '6px 14px' : '9px 20px',
      background: disabled ? '#374151' : danger ? '#7f1d1d' : '#2563eb',
      border: danger && !disabled ? '1px solid #ef4444' : 'none',
      borderRadius:'8px', color: disabled ? '#9ca3af' : '#fff',
      fontSize: small ? '12px' : '13px', fontWeight:'600',
      cursor: disabled ? 'not-allowed' : 'pointer',
      display:'inline-flex', alignItems:'center', gap:'6px', flexShrink:0,
      marginRight:'8px',
    }}>{children}</button>
  )
}

function StatCard({ label, value, sub, color }) {
  return (
    <div style={{ background:'#111', border:'1px solid #2a2a2a', borderRadius:'8px', padding:'14px 18px', flex:1, minWidth:'120px' }}>
      <div style={{ fontSize:'22px', fontWeight:'800', color: color || '#fff' }}>{value ?? '—'}</div>
      <div style={{ fontSize:'11px', fontWeight:'600', color:'#9ca3af', marginTop:'2px' }}>{label}</div>
      {sub && <div style={{ fontSize:'10px', color:'#6b7280', marginTop:'2px' }}>{sub}</div>}
    </div>
  )
}

function LogBox({ logs, logsEndRef }) {
  if (!logs.length) return null
  return (
    <div style={{ background:'#111', border:'1px solid #2a2a2a', borderRadius:'8px', padding:'12px 14px', maxHeight:'280px', overflowY:'auto', fontFamily:'monospace', fontSize:'11px', lineHeight:'1.9', marginTop:'14px' }}>
      {logs.map((line, i) => (
        <div key={i} style={{ color: line.startsWith('❌') ? '#ef4444' : line.startsWith('✅') ? '#4ade80' : line.startsWith('⚠') ? '#fbbf24' : line.startsWith('⬇') || line.startsWith('🔍') ? '#60a5fa' : '#d1d5db' }}>{line}</div>
      ))}
      <div ref={logsEndRef} />
    </div>
  )
}

async function apiFetch(action, body) {
  const res = await fetch('/api/admin?' + new URLSearchParams({ action }), {
    method: body ? 'POST' : 'GET',
    headers: { 'x-admin-password': ADMIN_PASSWORD, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  return res.json()
}

async function streamFetch(action, params, onLine) {
  const res = await fetch('/api/admin/stream?' + new URLSearchParams({ action, ...params }), {
    headers: { 'x-admin-password': ADMIN_PASSWORD }
  })
  if (!res.ok) { onLine('❌ Erreur serveur : ' + res.status); return }
  const reader = res.body.getReader()
  const dec = new TextDecoder()
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    dec.decode(value).split('\n').filter(l => l.startsWith('data: ')).forEach(l => {
      const msg = l.replace('data: ', '').trim()
      if (msg) onLine(msg)
    })
  }
}

export default function AdminPage() {
  const [authed, setAuthed] = useState(false)
  const [pwd, setPwd]       = useState('')
  const [pwdErr, setPwdErr] = useState('')

  // Override le overflow:hidden du CSS global sur cette page
  useEffect(() => {
    document.documentElement.style.overflow = 'auto'
    document.body.style.overflow = 'auto'
    return () => {
      document.documentElement.style.overflow = ''
      document.body.style.overflow = ''
    }
  }, [])

  const login = e => {
    e.preventDefault()
    if (pwd === ADMIN_PASSWORD) setAuthed(true)
    else setPwdErr('Mot de passe incorrect')
  }

  if (!authed) return (
    <div style={{ height:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'#0a0a0a', fontFamily:'system-ui,sans-serif' }}>
      <form onSubmit={login} style={{ background:'#1a1a1a', border:'1px solid #2a2a2a', borderRadius:'14px', padding:'40px', minWidth:'320px', textAlign:'center' }}>
        <div style={{ fontSize:'32px', marginBottom:'6px' }}>⚙️</div>
        <h2 style={{ color:'#fff', margin:'0 0 4px', fontSize:'18px' }}>Fuwalab Admin</h2>
        <p style={{ color:'#6b7280', fontSize:'12px', margin:'0 0 24px' }}>Panneau d'administration</p>
        <input type="password" value={pwd} onChange={e => setPwd(e.target.value)} placeholder="Mot de passe"
          style={{ width:'100%', padding:'10px 14px', borderRadius:'8px', border:'1px solid #333', background:'#111', color:'#fff', fontSize:'14px', boxSizing:'border-box', marginBottom:'10px', outline:'none' }} />
        {pwdErr && <div style={{ color:'#ef4444', fontSize:'12px', marginBottom:'10px' }}>{pwdErr}</div>}
        <button type="submit" style={{ width:'100%', padding:'11px', background:'#2563eb', border:'none', borderRadius:'8px', color:'#fff', fontSize:'14px', fontWeight:'700', cursor:'pointer' }}>Connexion</button>
      </form>
    </div>
  )

  return (
    <div style={{ minHeight:'100vh', background:'#0a0a0a', fontFamily:'system-ui,sans-serif', color:'#fff', padding:'32px 20px' }}>
      <div style={{ maxWidth:'800px', margin:'0 auto' }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'28px' }}>
          <div style={{ display:'flex', alignItems:'center', gap:'12px' }}>
            <span style={{ fontSize:'26px' }}>⚙️</span>
            <div>
              <h1 style={{ margin:0, fontSize:'20px', fontWeight:'800' }}>Fuwalab Admin</h1>
              <p style={{ margin:0, color:'#6b7280', fontSize:'12px' }}>Panneau d'administration</p>
            </div>
          </div>
          <a href="/" style={{ color:'#6b7280', fontSize:'13px', textDecoration:'none' }}>← Deck Builder</a>
        </div>

        <SectionStats />
        <SectionUsers />
        <SectionSyncImages />
        <SectionUpdateCards />
        <SectionCacheImages />
        <SectionClearApiCache />
        <SectionPurgeDecks />
        <SectionLogs />
        <SectionServer />
      </div>
    </div>
  )
}

function SectionStats() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const load = async () => { setLoading(true); setData(await apiFetch('stats')); setLoading(false) }
  useEffect(() => { load() }, [])
  return (
    <Section icon="📈" title="Stats communauté">
      <div style={{ display:'flex', gap:'10px', flexWrap:'wrap', marginBottom:'12px' }}>
        <StatCard label="Decks soumis"   value={data?.total_decks} color="#60a5fa" />
        <StatCard label="Cartes uniques" value={data?.total_cards} color="#a78bfa" />
        <StatCard label="Utilisateurs"   value={data?.total_users} color="#34d399" />
        <StatCard label="Decks anonymes" value={data?.anon_decks}  color="#fbbf24" />
      </div>
      <Btn onClick={load} disabled={loading} small>{loading ? '⏳' : '🔄'} Rafraîchir</Btn>
    </Section>
  )
}

function SectionUsers() {
  const [users, setUsers]     = useState(null)
  const [loading, setLoading] = useState(false)
  const [page, setPage]       = useState(0)
  const PER = 20
  const load = async () => { setLoading(true); const d = await apiFetch('users'); setUsers(d.users || []); setLoading(false) }
  const visible = users ? users.slice(page * PER, (page + 1) * PER) : []
  const pages   = users ? Math.ceil(users.length / PER) : 0
  return (
    <Section icon="👥" title="Utilisateurs">
      {!users ? <Btn onClick={load} disabled={loading}>{loading ? '⏳ Chargement…' : '👁 Voir les utilisateurs'}</Btn> : <>
        <div style={{ fontSize:'12px', color:'#6b7280', marginBottom:'10px' }}>{users.length} utilisateur(s)</div>
        <div style={{ borderRadius:'8px', overflow:'hidden', border:'1px solid #2a2a2a' }}>
          <table style={{ width:'100%', borderCollapse:'collapse', fontSize:'12px' }}>
            <thead><tr style={{ background:'#111', color:'#9ca3af' }}>
              {['ID','Nom','Provider','Plan','Decks'].map(h => <th key={h} style={{ padding:'8px 12px', textAlign:'left', fontWeight:'600' }}>{h}</th>)}
            </tr></thead>
            <tbody>{visible.map((u, i) => (
              <tr key={u.id} style={{ background: i%2===0?'#111':'#161616', borderTop:'1px solid #2a2a2a' }}>
                <td style={{ padding:'7px 12px', color:'#6b7280' }}>{u.id}</td>
                <td style={{ padding:'7px 12px' }}><div style={{ display:'flex', alignItems:'center', gap:'6px' }}>{u.avatar && <img src={u.avatar} style={{ width:'18px', height:'18px', borderRadius:'50%' }} />}{u.name || <span style={{ color:'#6b7280' }}>Anonyme</span>}</div></td>
                <td style={{ padding:'7px 12px' }}><span style={{ background: u.provider==='google'?'#1e3a5f':u.provider==='discord'?'#2d2b5e':'#1f2937', color: u.provider==='google'?'#60a5fa':u.provider==='discord'?'#818cf8':'#9ca3af', padding:'2px 7px', borderRadius:'4px', fontSize:'10px', fontWeight:'600' }}>{u.provider}</span></td>
                <td style={{ padding:'7px 12px', color: u.plan==='pro'?'#fbbf24':'#9ca3af' }}>{u.plan||'free'}</td>
                <td style={{ padding:'7px 12px', color:'#d1d5db' }}>{u.deck_count||0}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        {pages > 1 && <div style={{ display:'flex', gap:'6px', marginTop:'10px', alignItems:'center' }}>
          <Btn small onClick={() => setPage(p => Math.max(0,p-1))} disabled={page===0}>‹</Btn>
          <span style={{ fontSize:'12px', color:'#9ca3af' }}>Page {page+1}/{pages}</span>
          <Btn small onClick={() => setPage(p => Math.min(pages-1,p+1))} disabled={page>=pages-1}>›</Btn>
        </div>}
        <div style={{ marginTop:'10px' }}><Btn onClick={load} disabled={loading} small>🔄 Rafraîchir</Btn></div>
      </>}
    </Section>
  )
}

function SectionSyncImages() {
  const [logs, setLogs]       = useState([])
  const [running, setRunning] = useState(false)
  const logsEndRef = useRef(null)
  const addLog = msg => { setLogs(p => [...p, msg]); setTimeout(() => logsEndRef.current?.scrollIntoView({ behavior:'smooth' }), 50) }
  const run = async () => { setRunning(true); setLogs([]); await streamFetch('sync_images', {}, addLog); setRunning(false) }
  return (
    <Section icon="🖼" title="Synchronisation des images">
      <p style={{ margin:'0 0 14px', color:'#9ca3af', fontSize:'13px' }}>Télécharge les images d'arts alternatifs manquantes depuis YGOPRODeck (cards, small, cropped).</p>
      <Btn onClick={run} disabled={running}>{running ? '⏳ En cours…' : '▶ Lancer la sync'}</Btn>
      <LogBox logs={logs} logsEndRef={logsEndRef} />
    </Section>
  )
}

function SectionUpdateCards() {
  const [logs, setLogs]       = useState([])
  const [running, setRunning] = useState(false)
  const [mode, setMode]       = useState('banlist')
  const logsEndRef = useRef(null)
  const addLog = msg => { setLogs(p => [...p, msg]); setTimeout(() => logsEndRef.current?.scrollIntoView({ behavior:'smooth' }), 50) }
  const run = async () => { setRunning(true); setLogs([]); await streamFetch(mode==='full'?'update_cards_full':'update_banlist', {}, addLog); setRunning(false) }
  return (
    <Section icon="🔄" title="Mise à jour de la base de cartes">
      <p style={{ margin:'0 0 12px', color:'#9ca3af', fontSize:'13px' }}>
        <b style={{ color:'#fff' }}>Banlists</b> — met à jour TCG/OCG/MD rapidement.&nbsp;
        <b style={{ color:'#fff' }}>Base complète</b> — re-fetch toutes les cartes (~5 min).
      </p>
      <div style={{ display:'flex', gap:'8px', marginBottom:'14px' }}>
        {[['banlist','🚫 Banlists uniquement'],['full','🔄 Base complète']].map(([m,lbl]) => (
          <button key={m} onClick={() => setMode(m)} style={{ padding:'7px 16px', borderRadius:'7px', border:'1px solid', borderColor:mode===m?'#2563eb':'#333', background:mode===m?'#1e3a5f':'transparent', color:mode===m?'#60a5fa':'#9ca3af', fontSize:'12px', fontWeight:'600', cursor:'pointer' }}>{lbl}</button>
        ))}
      </div>
      <Btn onClick={run} disabled={running}>{running ? '⏳ En cours…' : '▶ Lancer'}</Btn>
      <LogBox logs={logs} logsEndRef={logsEndRef} />
    </Section>
  )
}

function SectionCacheImages() {
  const [data, setData]       = useState(null)
  const [loading, setLoading] = useState(false)
  const load = async () => { setLoading(true); setData(await apiFetch('cache_stats')); setLoading(false) }
  return (
    <Section icon="📊" title="Stats du cache images">
      {data && <>
        <div style={{ display:'flex', gap:'10px', flexWrap:'wrap', marginBottom:'10px' }}>
          {data.folders?.map(f => <StatCard key={f.name} label={f.name} value={f.count+' fichiers'} sub={f.size} color="#60a5fa" />)}
        </div>
        <div style={{ fontSize:'11px', color:'#6b7280', marginBottom:'10px' }}>Vérifié à {data.checked_at}</div>
      </>}
      <Btn onClick={load} disabled={loading} small>{loading ? '⏳' : '📊'} {data?'Rafraîchir':'Voir les stats'}</Btn>
    </Section>
  )
}

function SectionClearApiCache() {
  const [status, setStatus]   = useState('')
  const [loading, setLoading] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const run = async () => {
    if (!confirm) { setConfirm(true); return }
    setLoading(true); setConfirm(false)
    const d = await apiFetch('clear_api_cache')
    setStatus(d.ok ? `✅ ${d.deleted} fichiers supprimés` : '❌ '+d.error)
    setLoading(false)
  }
  return (
    <Section icon="🗑" title="Vider le cache API">
      <p style={{ margin:'0 0 14px', color:'#9ca3af', fontSize:'13px' }}>Supprime les fichiers dans <code style={{ color:'#a78bfa' }}>cache/api/</code> pour forcer un re-fetch JSON.</p>
      {status && <div style={{ fontSize:'13px', marginBottom:'10px', color:status.startsWith('✅')?'#4ade80':'#ef4444' }}>{status}</div>}
      <Btn onClick={run} disabled={loading} danger={confirm}>{loading?'⏳ Suppression…':confirm?'⚠ Confirmer ?':'🗑 Vider le cache'}</Btn>
      {confirm && <Btn small onClick={() => setConfirm(false)}>Annuler</Btn>}
    </Section>
  )
}

function SectionPurgeDecks() {
  const [days, setDays]       = useState(30)
  const [preview, setPreview] = useState(null)
  const [status, setStatus]   = useState('')
  const [loading, setLoading] = useState(false)
  const doPreview = async () => { setLoading(true); setPreview(await apiFetch('purge_decks_preview', { days })); setLoading(false) }
  const doPurge   = async () => { setLoading(true); const d = await apiFetch('purge_decks', { days }); setStatus(d.ok?`✅ ${d.deleted} decks supprimés`:'❌ '+d.error); setPreview(null); setLoading(false) }
  return (
    <Section icon="🗑" title="Purger les vieux decks anonymes">
      <p style={{ margin:'0 0 12px', color:'#9ca3af', fontSize:'13px' }}>Supprime les decks des utilisateurs anonymes plus vieux que X jours.</p>
      <div style={{ display:'flex', alignItems:'center', gap:'10px', marginBottom:'14px', flexWrap:'wrap' }}>
        <span style={{ fontSize:'13px', color:'#d1d5db' }}>Supprimer les decks de plus de</span>
        <input type="number" value={days} onChange={e => setDays(Number(e.target.value))} min={1} max={365}
          style={{ width:'64px', padding:'6px 10px', borderRadius:'6px', border:'1px solid #333', background:'#111', color:'#fff', fontSize:'13px', textAlign:'center' }} />
        <span style={{ fontSize:'13px', color:'#d1d5db' }}>jours</span>
      </div>
      {status && <div style={{ fontSize:'13px', marginBottom:'10px', color:status.startsWith('✅')?'#4ade80':'#ef4444' }}>{status}</div>}
      {preview && <div style={{ background:'#111', border:'1px solid #fbbf2440', borderRadius:'8px', padding:'12px 14px', marginBottom:'12px', fontSize:'12px' }}>
        <div style={{ color:'#fbbf24', fontWeight:'700', marginBottom:'4px' }}>⚠ Aperçu</div>
        <div style={{ color:'#d1d5db' }}>{preview.deck_count} decks anonymes ({preview.card_count} entrées de cartes) seraient supprimés.</div>
      </div>}
      <Btn onClick={doPreview} disabled={loading} small>🔍 Aperçu</Btn>
      {preview?.deck_count > 0 && <Btn onClick={doPurge} disabled={loading} danger small>🗑 Supprimer {preview.deck_count} decks</Btn>}
    </Section>
  )
}

function SectionLogs() {
  const [logs, setLogs]       = useState(null)
  const [loading, setLoading] = useState(false)
  const load = async () => { setLoading(true); const d = await apiFetch('error_logs'); setLogs(d.logs||[]); setLoading(false) }
  return (
    <Section icon="📋" title="Logs d'erreurs récents">
      {!logs ? <Btn onClick={load} disabled={loading}>{loading?'⏳ Chargement…':'📋 Voir les logs'}</Btn> : <>
        <Btn onClick={load} disabled={loading} small>🔄 Rafraîchir</Btn>
        {logs.length === 0
          ? <div style={{ color:'#4ade80', fontSize:'13px', marginTop:'12px' }}>✅ Aucune erreur récente</div>
          : <div style={{ background:'#111', border:'1px solid #2a2a2a', borderRadius:'8px', padding:'12px', maxHeight:'300px', overflowY:'auto', fontFamily:'monospace', fontSize:'11px', lineHeight:'1.8', marginTop:'12px' }}>
              {logs.map((l,i) => <div key={i} style={{ borderBottom:'1px solid #1a1a1a', paddingBottom:'4px', marginBottom:'4px' }}>
                <span style={{ color:'#6b7280' }}>{l.time} </span>
                <span style={{ color:l.level==='error'?'#ef4444':'#fbbf24' }}>[{l.level}] </span>
                <span style={{ color:'#d1d5db' }}>{l.message}</span>
              </div>)}
            </div>}
      </>}
    </Section>
  )
}

function SectionServer() {
  const [data, setData]       = useState(null)
  const [loading, setLoading] = useState(false)
  const load = async () => { setLoading(true); setData(await apiFetch('server_info')); setLoading(false) }
  useEffect(() => { load() }, [])
  const fmt = b => !b ? '—' : b>1e9 ? (b/1e9).toFixed(1)+' Go' : (b/1e6).toFixed(0)+' Mo'
  const fmtUp = s => { if(!s) return '—'; const h=Math.floor(s/3600),m=Math.floor((s%3600)/60); return `${h}h ${m}m` }
  return (
    <Section icon="💾" title="Infos serveur">
      {data && <div style={{ display:'flex', gap:'10px', flexWrap:'wrap', marginBottom:'12px' }}>
        <StatCard label="Mémoire utilisée" value={fmt(data.mem_used)}    sub={'/ '+fmt(data.mem_total)} color="#60a5fa" />
        <StatCard label="Mémoire libre"    value={fmt(data.mem_free)}    color="#4ade80" />
        <StatCard label="Uptime Node"      value={fmtUp(data.uptime)}    color="#a78bfa" />
        <StatCard label="Version Node"     value={data.node_version}     color="#fbbf24" />
        <StatCard label="Disque libre"     value={fmt(data.disk_free)}   sub="libre" color="#34d399" />
      </div>}
      <Btn onClick={load} disabled={loading} small>{loading?'⏳':'🔄'} {data?'Rafraîchir':'Charger'}</Btn>
    </Section>
  )
}
