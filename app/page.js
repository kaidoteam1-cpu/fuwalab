'use client'

import { useEffect, useState, useRef } from 'react'
import Link from 'next/link'

export default function LandingPage() {
  const [mounted, setMounted] = useState(false)
  const [theme, setTheme]     = useState(() => typeof document !== 'undefined' ? (document.documentElement.getAttribute('data-theme') || 'dark') : 'dark')
  const [lang, setLangState]  = useState('fr')
  const [navOpen, setNavOpen] = useState(false)
  const [noAnim, setNoAnim]   = useState(false)

  // ── Compte utilisateur ──
  const [user, setUser]         = useState(null)   // null=chargement, false=déconnecté, obj=connecté
  const [topBuilds, setTopBuilds] = useState([])
  const [buildsLoading, setBuildsLoading] = useState(true)
  const [authOpen, setAuthOpen] = useState(false)
  const authRef                 = useRef(null)

  useEffect(() => {
    setMounted(true)
    document.documentElement.style.overflow = 'auto'
    document.body.style.overflow = 'auto'
    const savedTheme  = localStorage.getItem('fuwa_theme') || localStorage.getItem('ygo_theme') || 'dark'
    const savedLang   = localStorage.getItem('fuwa_lang')  || 'fr'
    const savedNoAnim = localStorage.getItem('ygo_no_animations') === '1'
    setTheme(savedTheme)
    setLangState(savedLang)
    setNoAnim(savedNoAnim)
    if(savedNoAnim) document.documentElement.classList.add('no-animations')

    // Charger le profil utilisateur
    fetch('/api/auth?action=me')
      .then(r => r.json())
      .then(d => setUser(d.logged ? d : false))
      .catch(() => setUser(false))

    // Top builds dynamiques
    fetch('/api/deck?action=top_builds&limit=4', { credentials:'include' })
      .then(r => r.json())
      .then(d => { if (d.ok) setTopBuilds(d.decks) })
      .catch(() => {})
      .finally(() => setBuildsLoading(false))

    // Fermer le dropdown si clic ailleurs
    const onClickOut = (e) => {
      if (authRef.current && !authRef.current.contains(e.target)) setAuthOpen(false)
    }
    document.addEventListener('mousedown', onClickOut)

    // Shine — délégation sur document
    const onEnter = (e) => {
      if (!(e.target instanceof Element)) return
      const card = e.target.closest('.feature-card')
      if (!card) return
      card.classList.remove('shined')
      void card.offsetWidth
      card.classList.add('shined')
    }
    const onLeave = (e) => {
      if (!(e.target instanceof Element)) return
      const card = e.target.closest('.feature-card')
      if (!card) return
      card.classList.remove('shined')
    }
    document.addEventListener('mouseenter', onEnter, true)
    document.addEventListener('mouseleave', onLeave, true)

    // Scroll to top button
    const btn = document.getElementById('scroll-top-btn')
    const onScroll = () => {
      if (btn) btn.classList.toggle('visible', window.scrollY > 400)
    }
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      document.documentElement.style.overflow = ''
      document.body.style.overflow = ''
      document.removeEventListener('mousedown', onClickOut)
      document.removeEventListener('mouseenter', onEnter, true)
      document.removeEventListener('mouseleave', onLeave, true)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    localStorage.setItem('fuwa_theme', next)
    localStorage.setItem('ygo_theme', next)
    document.documentElement.setAttribute('data-theme', next)
  }

  const toggleAnim = () => {
    const next = !noAnim
    setNoAnim(next)
    localStorage.setItem('ygo_no_animations', next ? '1' : '0')
    document.documentElement.classList.toggle('no-animations', next)
  }

  const setLang = (l) => {
    setLangState(l)
    localStorage.setItem('fuwa_lang', l)
  }

  const handleLogout = async () => {
    await fetch('/api/auth?action=logout')
    setUser(false)
    setAuthOpen(false)
  }

  const t = {
    fr: {
      badge:'Le deck builder Yu-Gi-Oh! nouvelle génération',
      h1a:'Construis des decks', h1b:'légendaires.',
      sub:'Analyse, optimise et partage tes decks avec les meilleurs outils disponibles. Calculs de probabilités, synergies, stats — tout en un.',
      btnBuilder:'Ouvrir le Builder →', btnBuilds:'Voir les top builds',
      statCards:'14 000+', statFormats:'6', statFree:'∞',
      lblCards:'Cartes disponibles', lblFormats:'Formats supportés', lblFree:'Accès libre',
      featLabel:'✦ Fonctionnalités', featTitle:<>Tout ce qu&apos;il vous faut<br/>pour dominer le méta</>,
      featSub:'Des outils pensés pour les joueurs sérieux, accessibles à tous les niveaux.',
      f1tag:'🃏 Builder', f1title:'Builder complet', f1text:'Drag & drop intuitif, recherche avancée multi-filtres, tri automatique et gestion Main / Extra / Side en temps réel.',
      f2tag:'📊 Probas', f2title:'Calculs de probabilités', f2text:"Simule n'importe quelle main de départ. Calcule les chances d'avoir tes combos dès le premier tour.",
      f3tag:'⚡ Synergies', f3title:'Synergies automatiques', f3text:"L'engine analyse les co-occurrences communautaires pour suggérer les meilleures cartes complémentaires.",
      f4tag:'🌍 Formats', f4title:'6 formats supportés', f4text:'TCG, OCG, Master Duel, GOAT, Edison, Genesys. Banlists à jour, compatibilité vérifiée automatiquement.',
      buildsLabel:'✦ Communauté', buildsTitle:'Top Builds du moment', seeAll:'Voir tous →',
      premTitle:<>Passez à l&apos;étape <span className="gold-text">supérieure</span></>,
      premSub:"Débloquez des fonctionnalités avancées pour aller plus loin dans l'analyse et la construction de vos decks.",
      premBtn:'⭐ Découvrir Premium',
      perk1:'Analyses illimitées', perk2:'Historique complet', perk3:'Export avancé', perk4:'Synergies IA',
      footer:'© 2026 Fuwalab — Yu-Gi-Oh! Deck Builder', footerSub:'Non affilié à Konami',
      supportBtn:'Soutenir le projet',
      scrollFeat:'Fonctionnalités', scrollCom:'Communauté', scrollPrem:'Premium',
    },
    en: {
      badge:'The next-gen Yu-Gi-Oh! deck builder',
      h1a:'Build legendary', h1b:'decks.',
      sub:'Analyze, optimize and share your decks with the best tools available. Probability calculations, synergies, stats — all in one place.',
      btnBuilder:'Open the Builder →', btnBuilds:'See top builds',
      statCards:'14,000+', statFormats:'6', statFree:'∞',
      lblCards:'Cards available', lblFormats:'Formats supported', lblFree:'Free access',
      featLabel:'✦ Features', featTitle:<>Everything you need<br/>to dominate the meta</>,
      featSub:'Tools built for serious players, accessible at every level.',
      f1tag:'🃏 Builder', f1title:'Full Builder', f1text:'Intuitive drag & drop, advanced multi-filter search, auto-sort and real-time Main / Extra / Side management.',
      f2tag:'📊 Probas', f2title:'Probability Calculator', f2text:'Simulate any opening hand. Calculate the odds of hitting your combos on turn one.',
      f3tag:'⚡ Synergies', f3title:'Auto Synergies', f3text:'The engine analyzes community co-occurrences to suggest the best complementary cards.',
      f4tag:'🌍 Formats', f4title:'6 formats supported', f4text:'TCG, OCG, Master Duel, GOAT, Edison, Genesys. Up-to-date banlists, compatibility auto-checked.',
      buildsLabel:'✦ Community', buildsTitle:'Top Builds right now', seeAll:'See all →',
      premTitle:<>Take it to the <span className="gold-text">next level</span></>,
      premSub:'Unlock advanced features to go further in deck analysis and building.',
      premBtn:'⭐ Discover Premium',
      perk1:'Unlimited analyses', perk2:'Full history', perk3:'Advanced export', perk4:'AI Synergies',
      footer:'© 2026 Fuwalab — Yu-Gi-Oh! Deck Builder', footerSub:'Not affiliated with Konami',
      supportBtn:'Support the project',
      scrollFeat:'Features', scrollCom:'Community', scrollPrem:'Premium',
    }
  }[lang]

  if (!mounted) return null

  const D = theme === 'dark'

  // Toutes les variables CSS dans un seul bloc — simple et fiable
  const vars = {
    '--bg':      D?'#07070f':'#ffffff',
    '--bg2':     D?'#0d0d1a':'#f8f7ff',
    '--bg3':     D?'#12121f':'#f2f0ff',
    '--bor':     D?'rgba(255,255,255,0.07)':'rgba(120,100,200,0.1)',
    '--bor2':    D?'rgba(255,255,255,0.13)':'rgba(120,100,200,0.22)',
    '--tx':      D?'#f0eeff':'#1a1535',
    '--tx2':     D?'#a89ec4':'#6b5fa0',
    '--tx3':     D?'#6b6390':'#a89ec4',
    '--card-bg': D?'#12121f':'#ffffff',
    '--card-shadow': D?'0 2px 20px rgba(0,0,0,.35)':'0 2px 20px rgba(120,100,200,.08)',
    '--nav-bg':  D?'rgba(7,7,15,.8)':'rgba(255,255,255,.85)',
    '--orb1':    D?'#7b9ff9':'#c4b5fd',
    '--orb2':    D?'#a78bfa':'#f9a8d4',
    '--orb3':    D?'#f472b6':'#93c5fd',
    '--prem-c':  D?'#fff':'#92400e',
    '--prem-bg': D?'linear-gradient(135deg,rgba(251,191,36,.15),rgba(167,139,250,.15))':'linear-gradient(135deg,rgba(251,191,36,.12),rgba(251,191,36,.06))',
  }

  const scrollTo = (id) => {
    const el = document.querySelector(id)
    if (!el) return
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' })
  }

  return (
    <div style={vars} className="lr">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;700;800;900&display=swap');
        *{margin:0;padding:0;box-sizing:border-box}
        .lr{font-family:'Outfit',sans-serif;background:var(--bg);color:var(--tx);overflow-x:hidden;min-height:100vh}
        /* Orbs */
        .bg-orbs{position:fixed;inset:0;pointer-events:none;z-index:0;overflow:hidden}
        .orb{position:absolute;border-radius:50%;filter:blur(100px);opacity:.35;will-change:transform}
        .orb1{width:600px;height:600px;background:var(--orb1);top:-200px;left:-100px;animation:drift1 20s ease-in-out infinite}
        .orb2{width:500px;height:500px;background:var(--orb2);top:200px;right:-150px;animation:drift2 25s ease-in-out infinite}
        .orb3{width:400px;height:400px;background:var(--orb3);bottom:100px;left:30%;animation:drift3 18s ease-in-out infinite}
        @keyframes drift1{0%,100%{transform:translate(0,0)}50%{transform:translate(30px,40px)}}
        @keyframes drift2{0%,100%{transform:translate(0,0)}50%{transform:translate(-40px,30px)}}
        @keyframes drift3{0%,100%{transform:translate(0,0)}50%{transform:translate(20px,-30px)}}
        @media(prefers-reduced-motion:reduce){.orb,.hero-badge,.hero h1,.hero-sub,.hero-btns,.scroll-indicators,.hero-stats{animation:none!important}}
        @media(min-width:2200px){.orb{animation-duration:40s;opacity:.15;filter:blur(160px)}.orb1,.orb2,.orb3{width:300px;height:300px}}
        /* Nav */
        .l-nav{position:fixed;top:0;left:0;right:0;z-index:1000;padding:0 32px;height:72px;display:flex;align-items:center;justify-content:space-between;background:var(--nav-bg);backdrop-filter:blur(20px);border-bottom:1px solid var(--bor)}
        @-moz-document url-prefix(){.l-nav{backdrop-filter:none}.orb{animation:none;opacity:.25}}
        .nav-hamburger{display:none;background:none;border:1px solid var(--bor2);border-radius:8px;padding:7px 10px;cursor:pointer;color:var(--tx2);font-size:18px;line-height:1}
        .nav-hamburger:hover{background:rgba(120,100,200,.08)}
        @media(max-width:768px){.l-nav{padding:0 16px;height:60px}.nav-links{display:none}.nav-links.mob-open{display:flex!important;flex-direction:column;position:fixed;top:60px;left:0;right:0;background:var(--bg);border-bottom:1px solid var(--bor);padding:16px;gap:4px;z-index:999;box-shadow:0 8px 32px rgba(0,0,0,.35)}.nav-hamburger{display:flex!important}.nav-logo img{height:36px}.nav-cta{padding:8px 16px;font-size:13px}.nav-link,.nav-premium{padding:10px 14px;border-radius:10px;width:100%;justify-content:center}}
        @media(min-width:769px){.nav-hamburger{display:none!important}.nav-links{display:flex!important;flex-direction:row;position:static;background:none;border:none;padding:0;gap:8px}}
        .nav-logo img{height:44px;object-fit:contain}
        .nav-links{display:none;align-items:center;gap:8px}
        .nav-link{padding:8px 18px;border-radius:99px;font-size:14px;font-weight:500;color:var(--tx2);text-decoration:none;transition:.2s;border:1px solid transparent}
        .nav-link:hover{color:var(--tx);background:rgba(120,100,200,.08);border-color:var(--bor2)}
        .nav-premium{display:flex;align-items:center;gap:7px;padding:9px 20px;border-radius:99px;font-size:14px;font-weight:600;color:var(--prem-c);text-decoration:none;background:var(--prem-bg);border:1px solid rgba(251,191,36,.3);transition:.2s}
        .nav-premium:hover{transform:translateY(-1px);border-color:rgba(251,191,36,.5)}
        .nav-cta{padding:9px 22px;border-radius:99px;font-size:14px;font-weight:700;color:#fff;text-decoration:none;background:linear-gradient(135deg,#7b9ff9,#a78bfa,#f472b6);transition:.2s;box-shadow:0 0 24px rgba(123,159,249,.25)}
        .nav-cta:hover{transform:translateY(-1px);box-shadow:0 0 36px rgba(123,159,249,.4)}
        .nav-theme{width:36px;height:36px;border-radius:99px;border:1px solid var(--bor2);background:transparent;cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center;transition:.2s;color:var(--tx2)}
        .nav-theme:hover{background:rgba(120,100,200,.08)}
        .nav-lang{display:flex;align-items:center;gap:2px;background:rgba(120,100,200,.07);border:1px solid var(--bor);border-radius:99px;padding:4px}
        .lang-btn{padding:5px 12px;border-radius:99px;font-size:12px;font-weight:800;cursor:pointer;border:none;background:transparent;color:var(--tx3);transition:.2s;letter-spacing:1px}
        .lang-btn.active{background:linear-gradient(135deg,#7b9ff9,#a78bfa,#f472b6);color:#fff}
        .lang-btn:not(.active):hover{color:var(--tx);background:rgba(120,100,200,.1)}
        /* Hero */
        .hero{position:relative;z-index:2;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:120px 24px 80px}
        .hero-badge{display:inline-flex;align-items:center;gap:8px;padding:7px 18px;border-radius:99px;background:rgba(139,115,245,.08);border:1px solid rgba(139,115,245,.2);font-size:13px;font-weight:500;color:#8b73f5;margin-bottom:28px;animation:fadeUp .8s ease both}
        .badge-dot{width:6px;height:6px;border-radius:50%;background:#2dd4a0;animation:pulse 2s ease infinite;flex-shrink:0}
        @keyframes pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.5;transform:scale(.8)}}
        .hero h1{font-size:clamp(42px,8vw,88px);font-weight:900;line-height:1.05;letter-spacing:-2px;margin-bottom:24px;animation:fadeUp .8s .1s ease both}
        .grad-text{background:linear-gradient(135deg,#7b9ff9,#a78bfa,#f472b6);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
        .hero-sub{font-size:clamp(16px,2.5vw,20px);color:var(--tx2);max-width:560px;line-height:1.6;margin:0 auto 44px;animation:fadeUp .8s .2s ease both}
        .hero-btns{display:flex;gap:14px;flex-wrap:wrap;justify-content:center;animation:fadeUp .8s .3s ease both}
        .btn-primary{display:inline-flex;align-items:center;gap:10px;padding:16px 36px;border-radius:16px;font-size:17px;font-weight:700;color:#fff;text-decoration:none;background:linear-gradient(135deg,#7b9ff9,#a78bfa,#f472b6);transition:.25s;box-shadow:0 8px 32px rgba(123,159,249,.3)}
        .btn-primary:hover{transform:translateY(-3px);box-shadow:0 16px 48px rgba(123,159,249,.45)}
        .btn-secondary{display:inline-flex;align-items:center;gap:10px;padding:16px 36px;border-radius:16px;font-size:17px;font-weight:600;color:var(--tx);text-decoration:none;background:rgba(120,100,200,.07);border:1px solid var(--bor2);transition:.25s}
        .btn-secondary:hover{background:rgba(120,100,200,.12);transform:translateY(-2px)}
        /* Scroll indicators */
        .scroll-indicators{display:flex;gap:24px;margin-top:48px;animation:fadeUp .8s .35s ease both;align-items:center}
        .scroll-dot{display:flex;flex-direction:column;align-items:center;gap:8px;cursor:pointer;opacity:.55;transition:.2s;background:none;border:none;padding:0;font-family:inherit}
        .scroll-dot:hover{opacity:1;transform:translateY(-2px)}
        .scroll-dot-inner{width:8px;height:8px;border-radius:50%;border:2px solid #8b73f5;background:transparent;transition:.2s}
        .scroll-dot:hover .scroll-dot-inner{background:#8b73f5}
        .scroll-dot-label{font-size:11px;font-weight:600;color:var(--tx3);letter-spacing:.5px;white-space:nowrap}
        /* Hero stats */
        .hero-stats{display:flex;gap:48px;margin-top:32px;justify-content:center;animation:fadeUp .8s .4s ease both;flex-wrap:wrap}
        .hero-stat-val{font-size:32px;font-weight:800;background:linear-gradient(135deg,#7b9ff9,#a78bfa,#f472b6);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
        .hero-stat-lbl{font-size:13px;color:var(--tx3);font-weight:500;margin-top:4px}
        @keyframes fadeUp{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:translateY(0)}}
        @keyframes levitate{0%,100%{transform:translateY(0)}50%{transform:translateY(-12px)}}
        /* Sections */
        .l-section{position:relative;z-index:2;padding:100px 24px}
        .l-inner{max-width:1100px;margin:0 auto}
        .section-label{font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#8b73f5;margin-bottom:16px;opacity:.85;display:block}
        .section-title{font-size:clamp(28px,5vw,48px);font-weight:800;line-height:1.1;letter-spacing:-1px;margin-bottom:16px;color:var(--tx)}
        .section-sub{font-size:17px;color:var(--tx2);line-height:1.65;max-width:560px}
        /* Feature cards */
        .features-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:20px;margin-top:56px}
        .feature-card{background:var(--card-bg);border:1px solid var(--bor);box-shadow:var(--card-shadow);border-radius:24px;overflow:hidden;transition:.35s;position:relative;cursor:default;will-change:transform}
        .feature-card:hover{border-color:var(--bor2);transform:translateY(-6px);box-shadow:0 20px 60px rgba(120,100,200,.18)}
        .feature-art{height:240px;position:relative;overflow:hidden}
        .feature-art img{width:100%;height:100%;object-fit:cover;object-position:center center;transition:transform .5s ease;display:block}
        .feature-card:hover .feature-art img{transform:scale(1.07)}
        .fc1 .feature-art::after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(123,159,249,.1) 0%,rgba(123,159,249,.45) 100%)}
        .fc2 .feature-art::after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(167,139,250,.1) 0%,rgba(167,139,250,.45) 100%)}
        .fc3 .feature-art::after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(244,114,182,.1) 0%,rgba(244,114,182,.45) 100%)}
        .fc4 .feature-art::after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(103,232,200,.1) 0%,rgba(103,232,200,.45) 100%)}
        /* Shine */
        .feature-shine{position:absolute;inset:0;z-index:3;pointer-events:none;overflow:hidden;border-radius:24px}
        .feature-shine::before{content:'';position:absolute;top:0;left:-100%;width:60%;height:100%;background:linear-gradient(105deg,transparent 30%,rgba(255,255,255,.45) 50%,transparent 70%);transform:skewX(-15deg)}
        .feature-card.shined .feature-shine::before{animation:shine-sweep .55s ease forwards}
        @keyframes shine-sweep{0%{left:-100%}100%{left:160%}}
        .feature-body{padding:28px 32px 32px}
        .feature-tag{display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;padding:4px 10px;border-radius:99px;margin-bottom:12px}
        .ft1{background:rgba(123,159,249,.12);color:#7b9ff9}
        .ft2{background:rgba(167,139,250,.12);color:#a78bfa}
        .ft3{background:rgba(244,114,182,.12);color:#f472b6}
        .ft4{background:rgba(103,232,200,.12);color:#2dd4a0}
        .feature-card h3{font-size:20px;font-weight:700;margin-bottom:10px;color:var(--tx)}
        .feature-card p{font-size:15px;color:var(--tx2);line-height:1.7}
        /* Builds */
        .builds-section{background:var(--bg2);border-top:1px solid var(--bor);border-bottom:1px solid var(--bor)}
        .builds-header{display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:40px;flex-wrap:wrap;gap:16px}
        .builds-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px}
        .build-card{background:var(--card-bg);border:1px solid var(--bor);border-radius:18px;overflow:hidden;cursor:pointer;transition:.3s;box-shadow:var(--card-shadow)}
        .build-card:hover{border-color:var(--bor2);transform:translateY(-4px);box-shadow:0 16px 48px rgba(0,0,0,.15)}
        .build-cover{height:110px;position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center}
        .build-cover-img{width:60px;height:88px;border-radius:6px;object-fit:cover;box-shadow:0 4px 16px rgba(0,0,0,.5);transition:.3s;flex-shrink:0}
        .build-card:hover .build-cover-img{transform:translateY(-4px)}
        .build-cover-img:nth-child(2){margin-left:-18px;margin-right:-18px;z-index:1;width:68px;height:100px}
        .build-body{padding:16px}
        .build-archetype{font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#8b73f5;margin-bottom:6px}
        .build-name{font-size:16px;font-weight:700;color:var(--tx)}
        .build-meta{display:flex;align-items:center;gap:8px;margin-top:10px;flex-wrap:wrap}
        .build-tag{font-size:10px;font-weight:600;padding:3px 9px;border-radius:99px;background:rgba(123,159,249,.1);color:#7b9ff9;border:1px solid rgba(123,159,249,.2)}
        .build-rate{font-size:12px;color:var(--tx2);margin-left:auto;display:flex;align-items:center;gap:4px}
        .build-rate-dot{width:7px;height:7px;border-radius:50%;background:#2dd4a0;flex-shrink:0}
        /* Premium */
        .premium-glow{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:800px;height:400px;background:radial-gradient(ellipse,rgba(251,191,36,.07) 0%,transparent 70%);pointer-events:none}
        .premium-card{background:linear-gradient(135deg,rgba(251,191,36,.07),rgba(167,139,250,.07));border:1px solid rgba(251,191,36,.22);border-radius:28px;padding:64px;text-align:center;position:relative;max-width:700px;margin:0 auto}
        .premium-crown{font-size:48px;margin-bottom:20px;display:block;filter:drop-shadow(0 0 20px rgba(251,191,36,.4))}
        .premium-card h2{font-size:clamp(28px,5vw,42px);font-weight:800;letter-spacing:-1px;margin-bottom:16px;color:var(--tx)}
        .gold-text{background:linear-gradient(135deg,#fbbf24,#f59e0b);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
        .premium-card p{font-size:17px;color:var(--tx2);line-height:1.65;margin-bottom:36px;max-width:480px;margin-left:auto;margin-right:auto}
        .btn-gold{display:inline-flex;align-items:center;gap:10px;padding:16px 36px;border-radius:16px;font-size:17px;font-weight:700;color:#07070f;text-decoration:none;background:linear-gradient(135deg,#fbbf24,#f59e0b);transition:.25s;box-shadow:0 8px 32px rgba(251,191,36,.3)}
        .btn-gold:hover{transform:translateY(-3px);box-shadow:0 16px 48px rgba(251,191,36,.45)}
        .premium-perks{display:flex;gap:24px;justify-content:center;flex-wrap:wrap;margin-top:32px}
        .perk{display:flex;align-items:center;gap:8px;font-size:14px;color:var(--tx2)}
        .perk-dot{width:6px;height:6px;border-radius:50%;background:#f59e0b;flex-shrink:0}
        /* Footer */
        .l-footer{position:relative;z-index:2;border-top:1px solid var(--bor);padding:40px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:16px;background:var(--bg2)}
        .footer-logo img{height:32px;opacity:.8}
        .l-footer p{font-size:13px;color:var(--tx3)}
        /* Soutenir */
        .btn-support{display:inline-flex;align-items:center;gap:8px;padding:16px 28px;border-radius:16px;font-size:16px;font-weight:700;color:#fff;text-decoration:none;background:linear-gradient(135deg,#f97316,#ef4444);transition:.25s;box-shadow:0 8px 24px rgba(249,115,22,.25)}
        .btn-support:hover{transform:translateY(-3px);box-shadow:0 12px 32px rgba(249,115,22,.4)}
        .btn-support--sm{padding:8px 16px;font-size:13px;border-radius:99px}
        /* Scroll to top */
        .scroll-top{position:fixed;bottom:32px;right:32px;z-index:999;width:52px;height:52px;border-radius:50%;background:linear-gradient(135deg,#7b9ff9,#a78bfa,#f472b6);border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:22px;color:#fff;box-shadow:0 8px 24px rgba(123,159,249,.4);transition:.3s;opacity:0;transform:translateY(16px);pointer-events:none}
        .scroll-top.visible{opacity:1;transform:translateY(0);pointer-events:auto}
        .scroll-top:hover{transform:translateY(-3px) scale(1.08);box-shadow:0 12px 32px rgba(123,159,249,.55)}
      `}</style>

      {/* Orbs */}
      <div className="bg-orbs">
        <div className="orb orb1" />
        <div className="orb orb2" />
        <div className="orb orb3" />
      </div>

      {/* NAV */}
      <nav className="l-nav">
        <div className="nav-logo">
          <Link href="/"><img src="/assets/img/logo.png" alt="Fuwalab" /></Link>
        </div>
        <button className="nav-hamburger" onClick={()=>setNavOpen(o=>!o)} aria-label="Menu">{navOpen?'✕':'☰'}</button>
        <div className={`nav-links${navOpen?' mob-open':''}`} onClick={()=>setNavOpen(false)}>
          <a href="#features" className="nav-link">{lang==='fr'?'Fonctionnalités':'Features'}</a>
          <a href="#builds" className="nav-link">Top Builds</a>
          <Link href="/premium" className="nav-premium">⭐ Premium</Link>
          <div className="nav-lang">
            <button className={`lang-btn${lang==='fr'?' active':''}`} onClick={()=>setLang('fr')}>FR</button>
            <button className={`lang-btn${lang==='en'?' active':''}`} onClick={()=>setLang('en')}>EN</button>
          </div>
          <button className="nav-theme" onClick={toggleAnim} title={noAnim ? 'Réactiver les animations' : 'Désactiver les animations'} style={{fontSize:'14px'}}>{noAnim ? '⚡' : '✨'}</button>
          <button className="nav-theme" onClick={toggleTheme}>{D?'☀️':'🌙'}</button>

          {/* ── BOUTON COMPTE ── */}
          <div ref={authRef} style={{position:'relative'}}>
            {user === null ? (
              <div style={{width:'36px',height:'36px'}} />
            ) : user === false ? (
              <>
                <button
                  onClick={() => setAuthOpen(o => !o)}
                  style={{display:'flex',alignItems:'center',gap:'7px',padding:'8px 16px',borderRadius:'99px',border:'1px solid var(--bor2)',background:'rgba(120,100,200,.07)',color:'var(--tx)',cursor:'pointer',fontSize:'14px',fontWeight:600,fontFamily:'inherit',transition:'.2s'}}
                >
                  👤 {lang==='fr'?'Connexion':'Sign in'}
                </button>
                {authOpen && (
                  <div style={{position:'absolute',top:'calc(100% + 10px)',right:0,background:D?'#12121f':'#fff',border:'1px solid var(--bor2)',borderRadius:'16px',padding:'16px',minWidth:'220px',boxShadow:'0 20px 60px rgba(0,0,0,.4)',zIndex:9999}}>
                    <p style={{fontSize:'12px',color:'var(--tx3)',marginBottom:'12px',textAlign:'center'}}>{lang==='fr'?'Se connecter avec':'Sign in with'}</p>
                    <a href="/api/auth?action=login&provider=google" style={{display:'flex',alignItems:'center',gap:'10px',padding:'11px 16px',borderRadius:'12px',background:D?'rgba(255,255,255,.06)':'rgba(0,0,0,.04)',border:'1px solid var(--bor2)',color:'var(--tx)',textDecoration:'none',fontSize:'14px',fontWeight:600,marginBottom:'8px'}}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                      Google
                    </a>
                    <a href="/api/auth?action=login&provider=discord" style={{display:'flex',alignItems:'center',gap:'10px',padding:'11px 16px',borderRadius:'12px',background:'#5865F2',color:'#fff',textDecoration:'none',fontSize:'14px',fontWeight:600}}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="white"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057c.002.022.015.043.031.054a19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z"/></svg>
                      Discord
                    </a>
                  </div>
                )}
              </>
            ) : (
              <>
                <button
                  onClick={() => setAuthOpen(o => !o)}
                  style={{display:'flex',alignItems:'center',gap:'8px',padding:'5px 14px 5px 5px',borderRadius:'99px',border:'1px solid var(--bor2)',background:'rgba(120,100,200,.07)',color:'var(--tx)',cursor:'pointer',fontSize:'14px',fontWeight:600,fontFamily:'inherit',transition:'.2s'}}
                >
                  {(user.display_avatar||user.avatar)
                    ? <img src={user.display_avatar||user.avatar} alt="" style={{width:'28px',height:'28px',borderRadius:'50%',objectFit:'cover'}} />
                    : <span style={{width:'28px',height:'28px',borderRadius:'50%',background:'linear-gradient(135deg,#7b9ff9,#a78bfa)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:'13px',color:'#fff'}}>{(user.display_name||user.name)?.[0]?.toUpperCase()??'?'}</span>
                  }
                  <span style={{maxWidth:'90px',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{user.display_name||user.name}</span>
                </button>
                {authOpen && (
                  <div style={{position:'absolute',top:'calc(100% + 10px)',right:0,background:D?'#12121f':'#fff',border:'1px solid var(--bor2)',borderRadius:'16px',padding:'8px',minWidth:'200px',boxShadow:'0 20px 60px rgba(0,0,0,.4)',zIndex:9999}}>
                    <div style={{padding:'10px 12px 8px',borderBottom:'1px solid var(--bor)',marginBottom:'4px'}}>
                      <p style={{fontSize:'13px',fontWeight:700,color:'var(--tx)'}}>{user.display_name||user.name}</p>
                      <p style={{fontSize:'11px',color:'var(--tx3)',marginTop:'2px',textTransform:'capitalize'}}>{user.provider}</p>
                    </div>
                    <Link href="/compte" onClick={()=>setAuthOpen(false)} style={{display:'flex',alignItems:'center',gap:'9px',padding:'10px 12px',borderRadius:'10px',color:'var(--tx)',textDecoration:'none',fontSize:'14px'}}>📁 {lang==='fr'?'Mes decks':'My decks'}</Link>
                    <Link href="/builder" onClick={()=>setAuthOpen(false)} style={{display:'flex',alignItems:'center',gap:'9px',padding:'10px 12px',borderRadius:'10px',color:'var(--tx)',textDecoration:'none',fontSize:'14px'}}>🃏 Builder</Link>
                    <button onClick={handleLogout} style={{display:'flex',alignItems:'center',gap:'9px',padding:'10px 12px',borderRadius:'10px',width:'100%',color:'#f87171',background:'transparent',border:'none',fontSize:'14px',cursor:'pointer',fontFamily:'inherit',marginTop:'2px',borderTop:'1px solid var(--bor)'}}>🚪 {lang==='fr'?'Se déconnecter':'Sign out'}</button>
                  </div>
                )}
              </>
            )}
          </div>

          <Link href="/builder" className="nav-cta">{t.btnBuilder}</Link>
        </div>
      </nav>

      {/* HERO */}
      <section className="hero">
        <img src="/assets/img/favicon.png" alt="Fuwalab" style={{width:'190px',height:'190px',objectFit:'contain',marginBottom:'12px',animation:'fadeUp .8s ease both, levitate 3.5s ease-in-out 0.8s infinite',filter:'drop-shadow(0 8px 32px rgba(139,115,245,.45))'}} />
        <div className="hero-badge">
          <span className="badge-dot" />
          {t.badge}
        </div>
        <h1>
          <span style={{display:'block',color:'var(--tx)'}}>{t.h1a}</span>
          <span className="grad-text">{t.h1b}</span>
        </h1>
        <p className="hero-sub">{t.sub}</p>
        <div className="hero-btns">
          <Link href="/builder" className="btn-primary">{t.btnBuilder}</Link>
          <button className="btn-secondary" onClick={()=>scrollTo('#features')}>{t.btnBuilds}</button>
        </div>
        <div className="scroll-indicators">
          {[
            [t.scrollFeat,'#features'],
            [t.scrollCom, '#builds'],
            [t.scrollPrem,'#premium'],
          ].map(([label,target])=>(
            <button key={target} className="scroll-dot" onClick={()=>scrollTo(target)}>
              <span className="scroll-dot-inner"/>
              <span className="scroll-dot-label">{label}</span>
            </button>
          ))}
        </div>
        <div className="hero-stats">
          {[[t.statCards,t.lblCards],[t.statFormats,t.lblFormats],[t.statFree,t.lblFree]].map(([v,l])=>(
            <div key={l} style={{textAlign:'center'}}>
              <div className="hero-stat-val">{v}</div>
              <div className="hero-stat-lbl">{l}</div>
            </div>
          ))}
        </div>
      </section>

      {/* FEATURES */}
      <section className="l-section" id="features">
        <div className="l-inner">
          <span className="section-label">{t.featLabel}</span>
          <h2 className="section-title">{t.featTitle}</h2>
          <p className="section-sub">{t.featSub}</p>
          <div className="features-grid">
            {[
              {cls:'fc1',ft:'ft1',tag:t.f1tag,title:t.f1title,text:t.f1text,img:'/assets/img/cards_cropped/6351147.jpg',fb:'linear-gradient(135deg,#1a1060,#3730a3)'},
              {cls:'fc2',ft:'ft2',tag:t.f2tag,title:t.f2title,text:t.f2text,img:'/assets/img/cards_cropped/6636319.jpg',fb:'linear-gradient(135deg,#3b0764,#7c3aed)'},
              {cls:'fc3',ft:'ft3',tag:t.f3tag,title:t.f3title,text:t.f3text,img:'/assets/img/cards_cropped/30271097.jpg',fb:'linear-gradient(135deg,#500724,#be185d)'},
              {cls:'fc4',ft:'ft4',tag:t.f4tag,title:t.f4title,text:t.f4text,img:'/assets/img/cards_cropped/9748752.jpg',fb:'linear-gradient(135deg,#042f2e,#0f766e)'},
            ].map(({cls,ft,tag,title,text,img,fb})=>(
              <div key={cls} className={`feature-card ${cls}`}>
                <div className="feature-shine"/>
                <div className="feature-art">
                  <img src={img} alt={title} onError={e=>{e.target.style.display='none';e.target.parentElement.style.background=fb}}/>
                </div>
                <div className="feature-body">
                  <div className={`feature-tag ${ft}`}>{tag}</div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BUILDS */}
      <section className="l-section builds-section" id="builds">
        <div className="l-inner">
          <div className="builds-header">
            <div>
              <span className="section-label">{t.buildsLabel}</span>
              <h2 className="section-title">{t.buildsTitle}</h2>
            </div>
            <Link href="/community" className="btn-secondary" style={{fontSize:'14px',padding:'11px 22px'}}>{t.seeAll}</Link>
          </div>
          <div className="builds-grid">
            {buildsLoading ? (
              [0,1,2,3].map(i => (
                <div key={i} className="build-card" style={{opacity:.4}}>
                  <div className="build-cover" style={{background:'linear-gradient(135deg,#0d0d1a,#1a1a2e)',height:'100px'}} />
                  <div className="build-body">
                    <div style={{height:'10px',background:'rgba(255,255,255,.06)',borderRadius:'4px',width:'60%',marginBottom:'8px'}} />
                    <div style={{height:'14px',background:'rgba(255,255,255,.06)',borderRadius:'4px',width:'80%'}} />
                  </div>
                </div>
              ))
            ) : topBuilds.length > 0 ? (
              topBuilds.map(deck => {
                const fmtColors = {tcg:'#7b9ff9',ocg:'#a78bfa',masterduel:'#f472b6',goat:'#fbbf24',edison:'#34d399',genesys:'#fb923c'};
                const fmtLabels = {tcg:'TCG',ocg:'OCG',masterduel:'Master Duel',goat:'GOAT',edison:'Edison',genesys:'Genesys'};
                const fmtColor  = fmtColors[deck.format] || '#6b6390';
                const fmtLabel  = fmtLabels[deck.format] || deck.format || '';
                const imgBase   = 'https://images.ygoprodeck.com/images/cards_small/';
                return (
                  <div key={deck.id} className="build-card" onClick={()=>window.location.href='/deck/'+(deck.share_code||deck.share_url)} style={{cursor:'pointer'}}>
                    <div className="build-cover" style={{background:`linear-gradient(135deg,${fmtColor}18,#0d0d1a)`,position:'relative',overflow:'hidden'}}>
                      {deck.preview_ids.slice(0,3).map((id,i) => (
                        <img key={id} className="build-cover-img"
                          src={imgBase+id+'.jpg'} alt=""
                          onError={e=>e.target.style.opacity='.1'}
                          style={{marginTop:i===1?'8px':i===2?'4px':'0'}}
                        />
                      ))}
                      {deck.votes > 0 && (
                        <span style={{position:'absolute',top:'6px',right:'8px',background:'rgba(0,0,0,.7)',color:'#f87171',fontSize:'11px',fontWeight:800,padding:'2px 7px',borderRadius:'99px'}}>
                          &#10084; {deck.votes}
                        </span>
                      )}
                    </div>
                    <div className="build-body">
                      <div className="build-archetype" style={{color:fmtColor}}>{deck.archetype || fmtLabel}</div>
                      <div className="build-name">{deck.name}</div>
                      <div className="build-meta">
                        <span className="build-tag">{fmtLabel}</span>
                        {deck.author_name && <span className="build-tag">{deck.author_name}</span>}
                        <span className="build-rate"><span className="build-rate-dot" style={{background:fmtColor}}/>{lang==='fr'?'Top voté':'Top voted'}</span>
                      </div>
                    </div>
                  </div>
                )
              })
            ) : (
              <div style={{gridColumn:'1/-1',textAlign:'center',padding:'40px 0',color:'#4b4870'}}>
                <p style={{fontSize:'14px'}}>{lang==='fr'?'Aucun deck partagé pour le moment.':'No shared decks yet.'}</p>
                <a href="/builder" style={{display:'inline-block',marginTop:'12px',color:'#7b9ff9',fontSize:'13px'}}>
                  {lang==='fr'?'Être le premier →':'Be the first →'}
                </a>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* PREMIUM */}
      <section className="l-section" id="premium" style={{position:'relative',overflow:'hidden'}}>
        <div className="premium-glow"/>
        <div className="l-inner">
          <div className="premium-card">
            <span className="premium-crown">👑</span>
            <h2>{t.premTitle}</h2>
            <p>{t.premSub}</p>
            <div style={{display:'flex',gap:'12px',justifyContent:'center',flexWrap:'wrap'}}>
              <Link href="/premium" className="btn-gold">{t.premBtn}</Link>
              <a href="https://ko-fi.com/fuwalab" target="_blank" rel="noopener noreferrer" className="btn-support">
                {t.supportBtn}
              </a>
            </div>
            <div className="premium-perks">
              {[t.perk1,t.perk2,t.perk3,t.perk4].map(p=>(
                <div key={p} className="perk"><span className="perk-dot"/>{p}</div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="l-footer">
        <div className="footer-logo"><img src="/assets/img/logo.png" alt="Fuwalab"/></div>
        <p>{t.footer}</p>
        <div style={{display:'flex',alignItems:'center',gap:'12px',flexWrap:'wrap'}}>
          <a href="https://ko-fi.com/fuwalab" target="_blank" rel="noopener noreferrer" className="btn-support btn-support--sm">
            ☕ {t.supportBtn}
          </a>
          <p style={{fontSize:'12px'}}>{t.footerSub}</p>
        </div>
      </footer>

      {/* SCROLL TO TOP */}
      <button id="scroll-top-btn" className="scroll-top" onClick={()=>window.scrollTo({top:0,behavior:'smooth'})} title="Retour en haut">↑</button>

    </div>
  )
}
