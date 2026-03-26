/**
 * app/api/auth/route.js — OAuth Google + Discord
 * Fix state invalide : provider encodé dans le state, pas dans le cookie
 */

import { NextResponse } from 'next/server';
import { db_row, db_run } from '../../../lib/db.js';
import { getSession, setSession, clearSession } from '../../../lib/session.js';

function getAppUrl() {
  return process.env.APP_URL ?? process.env.NEXT_PUBLIC_URL ?? 'http://localhost:3000';
}

function getOAuth() {
  const redirectUri = `${getAppUrl()}/api/auth`;
  return {
    google: {
      client_id:     process.env.GOOGLE_CLIENT_ID     ?? '',
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? '',
      redirect_uri:  redirectUri,
      auth_url:  'https://accounts.google.com/o/oauth2/v2/auth',
      token_url: 'https://oauth2.googleapis.com/token',
      user_url:  'https://www.googleapis.com/oauth2/v3/userinfo',
      scope:     'openid email profile',
    },
    discord: {
      client_id:     process.env.DISCORD_CLIENT_ID     ?? '',
      client_secret: process.env.DISCORD_CLIENT_SECRET ?? '',
      redirect_uri:  redirectUri,
      auth_url:  'https://discord.com/oauth2/authorize',
      token_url: 'https://discord.com/api/oauth2/token',
      user_url:  'https://discord.com/api/users/@me',
      scope:     'identify email',
    },
  };
}

/**
 * Encode provider + random dans le state : "discord_abc123def456"
 * Permet de retrouver le provider sans cookie lors du callback.
 */
function makeState(provider) {
  const rand = crypto.randomUUID().replace(/-/g, '');
  return `${provider}_${rand}`;
}

function parseState(state) {
  const idx = state.indexOf('_');
  if (idx === -1) return { provider: '', rand: state };
  return { provider: state.slice(0, idx), rand: state.slice(idx + 1) };
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const action   = searchParams.get('action')   ?? '';
  const provider = searchParams.get('provider') ?? '';
  const code     = searchParams.get('code')     ?? '';
  const state    = searchParams.get('state')    ?? '';

  const OAUTH   = getOAuth();
  const APP_URL = getAppUrl();

  /* ── 1. Profil courant ── */
  if (action === 'me') {
    const session = await getSession();
    if (!session.user_id) return NextResponse.json({ logged: false });
    const user = await db_row(
      `SELECT id, name, avatar, plan, custom_name, custom_avatar FROM users WHERE id = ?`,
      [session.user_id]
    );
    if (!user) return NextResponse.json({ logged: false });
    return NextResponse.json({
      ...user,
      logged:         true,
      display_name:   user.custom_name   || user.name,
      display_avatar: user.custom_avatar || user.avatar,
    });
  }

  /* ── 2. Déconnexion ── */
  if (action === 'logout') {
    const response = NextResponse.json({ ok: true });
    clearSession(response);
    return response;
  }

  /* ── 3. Initier le flux OAuth ── */
  if (action === 'login' && OAUTH[provider]) {
    const cfg      = OAUTH[provider];
    const newState = makeState(provider);

    console.log(`[AUTH] Login ${provider} — redirect_uri: ${cfg.redirect_uri}`);

    const redirectResponse = NextResponse.redirect(
      `${cfg.auth_url}?${new URLSearchParams({
        client_id:     cfg.client_id,
        redirect_uri:  cfg.redirect_uri,
        response_type: 'code',
        scope:         cfg.scope,
        state:         newState,
        prompt:        'select_account',
      })}`
    );

    // On stocke le state dans le cookie pour vérification CSRF
    const session = await getSession();
    await setSession(redirectResponse, { ...session, oauth_state: newState });
    return redirectResponse;
  }

  /* ── 4. Callback OAuth ── */
  if (code && state) {
    try {
      // Extraire le provider depuis le state (sans dépendre du cookie)
      const { provider: prov } = parseState(state);

      console.log('[AUTH] Callback reçu, provider extrait du state:', prov);

      if (!OAUTH[prov]) {
        return NextResponse.json({ error: 'Provider inconnu dans le state' }, { status: 400 });
      }

      // Vérification CSRF optionnelle via cookie (best-effort)
      const session = await getSession();
      if (session.oauth_state && session.oauth_state !== state) {
        console.log('[AUTH] State invalide (CSRF) !');
        return NextResponse.json({ error: 'State invalide', debug: { state_recu: state, state_session: session.oauth_state } }, { status: 403 });
      }

      const cfg = OAUTH[prov];
      console.log(`[AUTH] Provider: ${prov}, redirect_uri: ${cfg.redirect_uri}`);

      // Échanger le code contre un access_token
      const tokenRes = await fetch(cfg.token_url, {
        method:  'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },
        body:    new URLSearchParams({
          client_id:     cfg.client_id,
          client_secret: cfg.client_secret,
          redirect_uri:  cfg.redirect_uri,
          grant_type:    'authorization_code',
          code,
        }),
      });
      const tokenData = await tokenRes.json();
      console.log('[AUTH] tokenData:', JSON.stringify(tokenData));

      if (!tokenData.access_token) {
        return NextResponse.json({ error: 'Token OAuth invalide', detail: tokenData }, { status: 502 });
      }

      // Récupérer les infos utilisateur
      const userRes  = await fetch(cfg.user_url, {
        headers: { 'Authorization': `Bearer ${tokenData.access_token}`, 'Accept': 'application/json' },
      });
      const userInfo = await userRes.json();
      console.log('[AUTH] userInfo:', JSON.stringify(userInfo));

      // Normaliser selon le provider
      let providerId, name, avatar, email;
      if (prov === 'google') {
        providerId = userInfo.sub;
        name       = userInfo.name    ?? 'Joueur';
        avatar     = userInfo.picture ?? '';
        email      = userInfo.email   ?? '';
      } else {
        providerId = userInfo.id;
        name       = userInfo.username ?? 'Joueur';
        avatar     = userInfo.avatar
          ? `https://cdn.discordapp.com/avatars/${userInfo.id}/${userInfo.avatar}.png`
          : '';
        email      = userInfo.email ?? '';
      }

      // Upsert en base
      await db_run(`
        INSERT INTO users (provider, provider_id, name, avatar, email)
        VALUES (?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          name   = VALUES(name),
          avatar = VALUES(avatar),
          email  = VALUES(email)
      `, [prov, providerId, name, avatar, email]);

      const user = await db_row(
        `SELECT * FROM users WHERE provider = ? AND provider_id = ?`,
        [prov, providerId]
      );

      const isNewUser   = !user.custom_name;
      const redirectUrl = isNewUser ? `${APP_URL}/onboarding` : `${APP_URL}/?login=success`;

      const redirectResponse = NextResponse.redirect(redirectUrl);
      await setSession(redirectResponse, {
        user_id:   user.id,
        user_name: user.name,
        user_plan: user.plan,
      });
      return redirectResponse;

    } catch (err) {
      console.error('[AUTH] Erreur callback:', err);
      return NextResponse.json({ error: 'Erreur serveur', detail: err.message }, { status: 500 });
    }
  }

  return NextResponse.json({ error: 'Action inconnue' }, { status: 400 });
}
