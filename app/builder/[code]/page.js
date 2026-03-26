/**
 * app/builder/[code]/page.js
 *
 * Route : fuwalab.fr/builder/XXXXXX
 * Charge le deck depuis le serveur et l'injecte dans le builder.
 *
 * ⚠️  Ce fichier est un Server Component pour le SEO (title, meta).
 *     Il pré-charge les données et les passe en props au Client Component.
 */

import { db_row, db_all } from '../../../lib/db.js'
import BuilderWithDeck from './BuilderWithDeck.js'

export async function generateMetadata({ params }) {
  const { code } = await params
  const deck = await db_row(
    `SELECT name, format FROM decks WHERE share_code = ?`,
    [code]
  )
  if (!deck) return { title: 'Deck introuvable — Fuwalab' }
  return {
    title: `${deck.name} — Fuwalab Builder`,
    description: `Consulte et modifie le deck "${deck.name}" (${deck.format?.toUpperCase() || 'YGO'}) sur Fuwalab.`,
    openGraph: {
      title: `${deck.name} — Fuwalab`,
      description: `Deck ${deck.format?.toUpperCase() || 'YGO'} partagé sur fuwalab.fr`,
    },
  }
}

export default async function SharedBuilderPage({ params }) {
  const { code } = await params

  // Charger le deck côté serveur
  const deck = await db_row(`
    SELECT d.id, d.name, d.format, d.share_code, d.submitted_at,
           d.is_public, d.description, d.archetype, d.cover_url, d.tags_snapshot,
           u.id AS author_id, u.name as author_name, u.provider as author_provider,
           u.avatar as author_avatar, u.custom_name as author_custom_name,
           u.custom_avatar as author_custom_avatar,
           COUNT(dv.id) AS votes
    FROM decks d
    JOIN users u ON d.user_id = u.id
    LEFT JOIN deck_votes dv ON dv.deck_id = d.id
    WHERE d.share_code = ?
    GROUP BY d.id, u.id
  `, [code])

  if (!deck) {
    return (
      <div style={{minHeight:'100vh',background:'#07070f',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:'16px',fontFamily:'sans-serif',color:'#f0eeff',textAlign:'center',padding:'24px'}}>
        <span style={{fontSize:'48px'}}>🃏</span>
        <h1 style={{fontSize:'22px',fontWeight:700}}>Deck introuvable</h1>
        <p style={{color:'#a89ec4'}}>Le code <code style={{background:'rgba(255,255,255,.08)',padding:'2px 8px',borderRadius:'6px'}}>{code}</code> ne correspond à aucun deck.</p>
        <a href="/builder" style={{marginTop:'8px',padding:'12px 28px',borderRadius:'12px',background:'linear-gradient(135deg,#7b9ff9,#a78bfa,#f472b6)',color:'#fff',textDecoration:'none',fontSize:'15px',fontWeight:700}}>
          Ouvrir le Builder
        </a>
      </div>
    )
  }

  // Charger les cartes
  const cards = await db_all(`
    SELECT card_id, section, copies, position
    FROM deck_cards
    WHERE deck_id = ?
    ORDER BY section, position, card_id
  `, [deck.id])

  const main  = []
  const extra = []
  const side  = []

  for (const c of cards) {
    const arr = c.section === 'main' ? main : c.section === 'extra' ? extra : side
    arr.push(c.card_id) // 1 ligne = 1 carte depuis la nouvelle logique d'insertion
  }

  const isAnon = deck.author_provider === 'anonymous'

  // Sérialiser tags_snapshot prudemment
  let tagsSnapshot = null
  try {
    if (deck.tags_snapshot) tagsSnapshot = JSON.parse(deck.tags_snapshot)
  } catch {}

  // S'assurer que main/extra/side sont bien des tableaux de nombres
  const mainIds  = main.map(Number).filter(Boolean)
  const extraIds = extra.map(Number).filter(Boolean)
  const sideIds  = side.map(Number).filter(Boolean)


  const deckData = {
    id:            Number(deck.id),
    name:          String(deck.name || ''),
    format:        String(deck.format || ''),
    share_code:    String(deck.share_code || ''),
    share_url:     `${process.env.NEXT_PUBLIC_URL ?? 'https://fuwalab.fr'}/builder/${deck.share_code}`,
    submitted_at:  Number(deck.submitted_at || 0),
    is_public:     !!deck.is_public,
    description:   String(deck.description || ''),
    archetype:     String(deck.archetype   || ''),
    cover_url:     String(deck.cover_url   || ''),
    votes:         Number(deck.votes ?? 0),
    tags_snapshot: tagsSnapshot,
    author_id:     isAnon ? null : Number(deck.author_id),
    author_name:   isAnon ? null : String(deck.author_custom_name || deck.author_name || ''),
    author_avatar: isAnon ? null : String(deck.author_custom_avatar || deck.author_avatar || ''),
    main:  mainIds,
    extra: extraIds,
    side:  sideIds,
  }

  return <BuilderWithDeck deckData={deckData} />
}
