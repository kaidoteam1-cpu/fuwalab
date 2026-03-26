import { NextResponse } from 'next/server'

export function middleware(request) {
  const hasAccess = request.cookies.has('early_access_granted')
  const url = request.nextUrl.clone()

  // 1. EXCEPTIONS : On laisse passer la page de code, les fichiers statiques et l'API
  if (
    url.pathname === '/access' || 
    url.pathname.startsWith('/_next') || 
    url.pathname.startsWith('/api') ||
    url.pathname === '/sw.js' || // Indispensable pour ton Service Worker
    url.pathname.includes('.')    // Laisse passer les .png, .jpg, .json, etc.
  ) {
    return NextResponse.next()
  }

  // 2. SÉCURITÉ : Si pas de cookie, on renvoie vers /access
  if (!hasAccess) {
    url.pathname = '/access'
    return NextResponse.redirect(url)
  }

  return NextResponse.next()
}

// Configuration du Matcher (on intercepte tout par défaut)
export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
}