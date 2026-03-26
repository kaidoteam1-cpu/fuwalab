/* ═══════════════════════════════════════════════════════════════════════════
   contribute.js — Soumission automatique des decks (opt-in)
   YGO Deck Manager

   Fonctionnement :
     - À chaque save(), si l'utilisateur a activé "Contribuer mes decks"
       dans les options, le deck est envoyé silencieusement à api.php
     - Le résultat enrichit la base de co-occurrence pour tout le monde
     - L'UI de connexion OAuth est gérée ici
   ═══════════════════════════════════════════════════════════════════════════ */

;(function (global) {
  'use strict';

  const API = '/api/api';
  const AUTH = '/api/auth';
  const OPT_KEY = 'ygo_contribute';    // localStorage : '1' ou '0'
  const USER_KEY = 'ygo_user_cache';   // cache session utilisateur

  /* ══════════════════════════════════════════════════════════════════════════
     §1 — ÉTAT UTILISATEUR
  ══════════════════════════════════════════════════════════════════════════ */

  let _user = null;  // { id, name, avatar, plan, logged } ou null

  /**
   * Récupère l'utilisateur connecté (avec cache sessionStorage 5 min).
   */
  async function getUser() {
    // Cache court pour éviter un appel à chaque hover de carte
    try {
      const raw = sessionStorage.getItem(USER_KEY);
      if (raw) {
        const { ts, data } = JSON.parse(raw);
        if (Date.now() - ts < 5 * 60 * 1000) return (_user = data);
      }
    } catch (_) {}

    try {
      const res  = await fetch(`${AUTH}?action=me`, { credentials: 'include' });
      const data = await res.json();
      _user = data;
      sessionStorage.setItem(USER_KEY, JSON.stringify({ ts: Date.now(), data }));
      _updateAuthUI();
      return _user;
    } catch (e) {
      console.warn('[Contribute] getUser error:', e);
      return null;
    }
  }

  /**
   * Démarre le flux OAuth.
   * @param {'google'|'discord'} provider
   */
  function login(provider) {
    // Ouvrir dans la même fenêtre (redirect flow)
    window.location.href = `${AUTH}?action=login&provider=${provider}`;
  }

  async function logout() {
    await fetch(`${AUTH}?action=logout`, { credentials: 'include' });
    _user = null;
    sessionStorage.removeItem(USER_KEY);
    _updateAuthUI();
    if (typeof showToast === 'function') showToast('👋 Déconnecté');
  }

  /* ══════════════════════════════════════════════════════════════════════════
     §2 — OPT-IN CONTRIBUTION
  ══════════════════════════════════════════════════════════════════════════ */

  function isOptIn() {
    return localStorage.getItem(OPT_KEY) === '1';
  }

  function setOptIn(val) {
    localStorage.setItem(OPT_KEY, val ? '1' : '0');
    _updateContributeToggle();
  }

  /**
   * Soumet un deck à l'API.
   * Appelé automatiquement par exports.js::save() si opt-in activé.
   *
   * @param {{ name, format, main, extra, side }} deckData
   */
  async function submitDeck(deckData) {
    if (!isOptIn()) return;
    if (!deckData?.main?.length) return;

    // Préparer le payload : on n'envoie que les IDs (pas les objets complets)
    const payload = {
      name:   deckData.name   || 'Deck sans nom',
      format: deckData.format || '',
      main:   (deckData.main  || []).map(c => c.id),
      extra:  (deckData.extra || []).map(c => c.id),
      side:   (deckData.side  || []).map(c => c.id),
    };

    try {
      const res = await fetch(`${API}?action=submit_deck`, {
        method:      'POST',
        credentials: 'include',
        headers:     { 'Content-Type': 'application/json' },
        body:        JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.ok) {
        console.log('[Contribute] Deck soumis ✓', data.deck_id);
        // Invalider le cache lift local pour forcer un refresh
        if (typeof SynergyEngine !== 'undefined') SynergyEngine.clearCache();
      } else {
        console.warn('[Contribute] Soumission refusée:', data.error);
      }
    } catch (e) {
      // Silencieux — ne jamais bloquer le save local
      console.info('[Contribute] API indisponible, soumission ignorée');
    }
  }

  /* ══════════════════════════════════════════════════════════════════════════
     §3 — UI
  ══════════════════════════════════════════════════════════════════════════ */

  /**
   * Met à jour la section "Compte" dans la modal options.
   * Injecte le HTML si le conteneur #opt-account existe.
   */
  function _updateAuthUI() {
    const el = document.getElementById('opt-account-inner');
    if (!el) return;

    if (_user?.logged) {
      el.innerHTML = `
        <div style="display:flex;align-items:center;gap:10px">
          ${_user.avatar ? `<img src="${_user.avatar}" style="width:36px;height:36px;border-radius:50%;object-fit:cover">` : ''}
          <div>
            <div style="font-weight:600;font-size:13px">${_esc(_user.name)}</div>
            <div style="font-size:11px;color:var(--tx3)">${_user.plan === 'pro' ? '⭐ Pro' : 'Gratuit'}</div>
          </div>
          <div style="flex:1"></div>
          <button class="opt-btn" onclick="Contribute.logout()" style="color:var(--red);border-color:var(--red)">Déconnexion</button>
        </div>`;
    } else {
      el.innerHTML = `
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="opt-btn" onclick="Contribute.login('google')" style="display:flex;align-items:center;gap:6px">
            <svg width="16" height="16" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.29-8.16 2.29-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
            Connexion Google
          </button>
          <button class="opt-btn" onclick="Contribute.login('discord')" style="display:flex;align-items:center;gap:6px;background:#5865F2;border-color:#5865F2;color:#fff">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="white"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z"/></svg>
            Connexion Discord
          </button>
        </div>`;
    }
  }

  function _updateContributeToggle() {
    const btn = document.getElementById('opt-contribute-toggle');
    if (btn) btn.classList.toggle('on', isOptIn());
  }

  /**
   * Retourne le HTML complet de la section "Communauté" pour la modal options.
   * À insérer dans index.html > modal-options > modal-body.
   */
  function optionsSectionHTML() {
    return `
      <div class="opt-section" id="opt-section-account">
        <div class="opt-section-title">Compte</div>
        <div id="opt-account-inner" style="padding:4px 0">
          <div style="font-size:12px;color:var(--tx3)">Chargement…</div>
        </div>
      </div>

      <div class="opt-section" id="opt-section-contribute">
        <div class="opt-section-title">Communauté &amp; Synergies</div>
        <div class="opt-row">
          <div>
            <div class="opt-lbl">Contribuer mes decks</div>
            <div class="opt-sublbl">Active la soumission anonyme à chaque sauvegarde.<br>
              Améliore les suggestions de synergies pour tous les joueurs.
            </div>
          </div>
          <button class="opt-toggle" id="opt-contribute-toggle" onclick="Contribute.toggleOptIn(this)"></button>
        </div>
        <div class="opt-row" id="opt-stats-row" style="margin-top:4px">
          <div>
            <div class="opt-lbl" id="opt-stats-label" style="font-size:11px;color:var(--tx3)">
              Chargement des stats…
            </div>
          </div>
        </div>
      </div>`;
  }

  /**
   * Charge les stats globales et met à jour le label.
   */
  async function loadStats() {
    try {
      const res  = await fetch(`${API}?action=stats`);
      const data = await res.json();
      const el   = document.getElementById('opt-stats-label');
      if (el && data.ok) {
        el.textContent = `📊 ${data.total_decks.toLocaleString()} decks · ${data.total_cards.toLocaleString()} cartes uniques dans la base communautaire`;
      }
    } catch (_) {}
  }

  function _esc(str) {
    return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  /* ══════════════════════════════════════════════════════════════════════════
     §4 — INIT
  ══════════════════════════════════════════════════════════════════════════ */

  function init() {
    // Récupérer l'utilisateur au chargement
    getUser();

    // Détecter le retour OAuth (redirect depuis auth.php)
    if (location.search.includes('login=success')) {
      sessionStorage.removeItem(USER_KEY);
      getUser().then(() => {
        if (typeof showToast === 'function') showToast('✅ Connecté !');
        history.replaceState({}, '', location.pathname);
      });
    }

    // Mettre à jour le toggle opt-in
    _updateContributeToggle();

    // Hooker la modal options pour injecter la section compte si absente
    const origOpenModal = window.openModal;
    window.openModal = function(id) {
      origOpenModal?.(id);
      if (id === 'modal-options') {
        _injectOptionsSection();
        loadStats();
        getUser().then(_updateAuthUI);
      }
    };
  }

  function _injectOptionsSection() {
    const body = document.querySelector('#modal-options-inner .modal-body');
    if (!body || document.getElementById('opt-section-account')) return;
    body.insertAdjacentHTML('afterbegin', optionsSectionHTML());
    _updateContributeToggle();
    _updateAuthUI();
  }

  /* ── Export global ── */
  global.Contribute = {
    init,
    login,
    logout,
    getUser,
    submitDeck,
    isOptIn,
    setOptIn,
    toggleOptIn: (btn) => {
      const next = !isOptIn();
      setOptIn(next);
      if (next && typeof showToast === 'function') showToast('✅ Contribution activée — merci !');
    },
    loadStats,
    optionsSectionHTML,
  };

  // Auto-init au chargement DOM
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    setTimeout(init, 0);
  }

  console.log('[Contribute] Module de contribution communautaire chargé ✓');

}(window));
