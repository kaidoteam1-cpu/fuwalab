/**
 * lib/session.js — Gestion de session via JWT dans un cookie httpOnly
 * Remplace session_start() / $_SESSION de PHP
 */

import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

const COOKIE_NAME = 'ygo_session';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 jours

function _secret() {
  const s = process.env.SESSION_SECRET || 'ygo-dev-secret-change-in-production-32chars!';
  return new TextEncoder().encode(s);
}

/**
 * Lit la session courante depuis le cookie.
 * @returns {Promise<Object>} ex: { user_id: 5, user_name: 'Joueur', user_plan: 'free' }
 */
export async function getSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return {};
  try {
    const { payload } = await jwtVerify(token, _secret());
    // Supprimer les champs JWT standard
    const { iat, exp, ...data } = payload;
    return data;
  } catch {
    return {};
  }
}

/**
 * Écrit la session dans le cookie de réponse.
 * @param {Response} response  L'objet Response Next.js à modifier
 * @param {Object}   data      Les données à stocker
 */
export async function setSession(response, data) {
  const token = await new SignJWT(data)
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime('30d')
    .sign(_secret());

  const isProd = process.env.NODE_ENV === 'production';

  const cookieVal = [
    `${COOKIE_NAME}=${token}`,
    `Path=/`,
    `HttpOnly`,
    isProd ? `SameSite=None` : `SameSite=Lax`,
    `Max-Age=${COOKIE_MAX_AGE}`,
    isProd ? `Secure` : '',
  ].filter(Boolean).join('; ');

  response.headers.append('Set-Cookie', cookieVal);
}

/**
 * Efface la session.
 * @param {Response} response
 */
export function clearSession(response) {
  const isProd = process.env.NODE_ENV === 'production';
  response.headers.append(
    'Set-Cookie',
    `${COOKIE_NAME}=; Path=/; HttpOnly; ${isProd ? 'SameSite=None; Secure' : 'SameSite=Lax'}; Max-Age=0`
  );
}
