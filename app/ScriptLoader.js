'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'

const SCRIPTS = [
  '/js/i18n.js',
  '/js/data.js',
  '/js/genesys.js',
  '/js/utils.js',
  '/js/engine_proba.js',
  '/js/scenario_proba.js',
  '/js/ui.js',
  '/js/deck.js',
  '/js/exports.js',
  '/js/app.js',
  '/js/tags.js',
  '/js/search.js',
  '/js/synergy_engine.js',
  '/js/contribute.js',
  '/js/combo_lines.js',
]

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) { resolve(); return }
    const s = document.createElement('script')
    s.src = src
    s.onload = resolve
    s.onerror = reject
    document.body.appendChild(s)
  })
}

export default function ScriptLoader() {
  const pathname = usePathname()

  useEffect(() => {
    if (!pathname.startsWith('/builder')) return

    // Vérifier si les scripts sont déjà chargés (navigation client depuis /compte etc.)
    const alreadyLoaded = document.querySelector(`script[src="${SCRIPTS[SCRIPTS.length - 1]}"]`)

    if (alreadyLoaded) {
      // Scripts déjà en place — relancer seulement l'init de la recherche
      // On attend que le DOM du builder soit prêt (dynamic import peut être lent)
      const retry = (attempts = 0) => {
        const resG = document.getElementById('res-g')
        if (resG && window.Search) {
          // Réinitialiser le flag _loadingAll pour forcer le rechargement
          if (window._allCardsRef && window._allCardsRef.length > 0) {
            // Cartes déjà en mémoire — juste redéclencher l'affichage
            window.dispatchEvent(new CustomEvent('ygo:cards-ready', { detail: { count: window._allCardsRef.length } }))
          } else {
            window.Search.init()
          }
        } else if (attempts < 30) {
          setTimeout(() => retry(attempts + 1), 200)
        }
      }
      retry()
      return
    }

    // Premier chargement — charger les scripts en séquence
    SCRIPTS.reduce(
      (chain, src) => chain.then(() => loadScript(src)),
      Promise.resolve()
    ).catch(err => console.error('[ScriptLoader]', err))
  }, [pathname])

  return null
}
