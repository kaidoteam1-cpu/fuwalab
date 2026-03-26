// server.js — Serveur Next.js pour o2switch (ESM)
import { createServer } from 'http';
import { parse }        from 'url';
import { createRequire } from 'module';

const require  = createRequire(import.meta.url);
const next     = require('next');

const dev      = process.env.NODE_ENV !== 'production';
const hostname = process.env.HOSTNAME || 'localhost';
const port     = process.env.PORT     || 3000;

const app    = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(async () => {

  // ── 1. Base de données ──
  const { dbInit } = await import('./lib/db.js');
  await dbInit();
  console.log('> Base de données initialisée');

  // ── 2. Cache cartes YGO (init + auto-refresh 24h) ──
  const { initCardsCache } = await import('./lib/cards-cache.js');
  await initCardsCache();
  console.log('> Cache cartes initialisé');

  // ── 3. Serveur HTTP ──
  createServer(async (req, res) => {
    try {
      const parsedUrl = parse(req.url, true);
      await handle(req, res, parsedUrl);
    } catch (err) {
      console.error('Error handling request:', err);
      res.statusCode = 500;
      res.end('Internal Server Error');
    }
  }).listen(port, err => {
    if (err) throw err;
    console.log(`> Ready on http://${hostname}:${port}`);
  });

});
