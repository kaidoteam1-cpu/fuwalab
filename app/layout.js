import ScriptLoader from './ScriptLoader'

export const metadata = {
  title: 'Fuwalab - Yu-Gi-Oh! Deck Builder',
  description: 'Yu-Gi-Oh! Deck Builder by Fuwalab',
  icons: {
    icon: '/assets/img/favicon.png',
  },
}

/* ─── CSS critique injecté inline ───────────────────────────────────────────
   Ces styles couvrent uniquement le "above the fold" visible avant que
   styles.css soit parsé : fond, couleurs de base, layout shell.
   Ils reproduisent exactement les variables :root et [data-theme="light"]
   de styles.css — pas de duplication fonctionnelle, juste une avance
   sur le premier paint pour éliminer le FOUC.
   ─────────────────────────────────────────────────────────────────────────── */
const CRITICAL_CSS = `
  :root{
    --sans:'DM Sans',sans-serif;
    --title:'Bebas Neue',sans-serif;
    --mono:'DM Mono',monospace;
    --bg:#09090f;--sur:#111119;--sur2:#16161f;--sur3:#1d1d28;
    --bor:#1e1e2e;--bor2:#2a2a3e;
    --tx:#eeeef5;--tx2:#8888aa;--tx3:#44445a;
    --blue:#7b9ff9;--blue2:#a78bfa;
    --gold:#f59e0b;--gold2:#fbbf24;
    --green:#4ade80;--red:#f87171;
    --orange:#fb923c;--purple:#c084fc;
    --r:10px;--r2:6px;
  }
  [data-theme="light"]{
    --bg:#f4f4f6;--sur:#ffffff;--sur2:#f0f0f3;--sur3:#e8e8ed;
    --bor:#e0e0e6;--bor2:#cacad2;
    --tx:#0a0a10;--tx2:#44445a;--tx3:#8888a0;
    --blue:#2563eb;--blue2:#1d4ed8;
    --gold:#b8860b;--gold2:#d4a017;
    --green:#16a34a;--red:#dc2626;
    --orange:#ea580c;--purple:#7c3aed;
  }
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
  html,body{height:100%;width:100%}
  body.builder-page{overflow:hidden}
  body{
    background:var(--bg);
    color:var(--tx);
    font-family:var(--sans);
    -webkit-font-smoothing:antialiased;
  }
  /* Shell de base — évite le layout shift */
  body.builder-page #app{display:flex;flex-direction:column;height:100vh;background:var(--bg)}
  #bar{
    height:48px;min-height:48px;
    background:rgba(9,9,15,.95);
    border-bottom:1px solid var(--bor);
    display:flex;align-items:center;
  }
  [data-theme="light"] #bar{background:rgba(255,255,255,.95)}
  body.builder-page #lay{display:flex;flex:1;min-height:0;overflow:hidden}
  #pnl-search{background:var(--sur);border-right:1px solid var(--bor)}
  #pnl-deck{background:var(--sur2)}
  #p-det{background:var(--sur);border-left:1px solid var(--bor)}
`;

export default function RootLayout({ children }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        {/* 1. THÈME — synchrone, avant tout paint, pas de flash dark/light */}
        <script dangerouslySetInnerHTML={{
          __html: `(function(){try{var t=localStorage.getItem('ygo_theme')||localStorage.getItem('fuwa_theme')||'dark';document.documentElement.setAttribute('data-theme',t);localStorage.setItem('ygo_theme',t);localStorage.setItem('fuwa_theme',t);}catch(e){}})()`
        }} />

        {/* 2. CSS CRITIQUE inline — zéro latence réseau, élimine le FOUC */}
        <style dangerouslySetInnerHTML={{ __html: CRITICAL_CSS }} />

        {/* 3. FONTS — preconnect pour réduire la latence DNS/TLS */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@300;400;500;600&family=DM+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />

        {/* 4. CSS COMPLET — non-bloquant grâce au CSS critique déjà présent */}
        <link rel="stylesheet" href="/assets/css/styles.css" />

        {/* 5. Chart.js */}
        <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js" />
      </head>
      <body>
        {children}
        <ScriptLoader />
        <script dangerouslySetInnerHTML={{
          __html: `
            if ('serviceWorker' in navigator) {
              navigator.serviceWorker.register('/sw.js')
                .then(reg => {
                  reg.addEventListener('updatefound', () => {
                    const nw = reg.installing;
                    nw.addEventListener('statechange', () => {
                      if (nw.state === 'installed' && navigator.serviceWorker.controller) {
                        nw.postMessage('SKIP_WAITING');
                      }
                    });
                  });
                })
                .catch(err => console.warn('[SW] Enregistrement échoué:', err));
              navigator.serviceWorker.addEventListener('message', e => {
                if (e.data?.type === 'CACHE_CLEARED' && typeof showToast === 'function') {
                  showToast('Cache images vidé');
                }
              });
            }
          `
        }} />
      </body>
    </html>
  )
}
