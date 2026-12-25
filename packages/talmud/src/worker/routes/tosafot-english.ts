/**
 * GET /api/tosafot-english/:tractate/:page: the published English of the
 * page's Tosafot, phrase by phrase or for a whole comment. The reader puts the
 * phrases onto the printed words itself (lib/tosafot-english/match.ts). No
 * model is called.
 */

import type { Hono } from 'hono';
import { isValidAmud } from '../../lib/sefref/amudim';
import { hasTosafotEnglish } from '../../lib/tosafot-english/source';
import { getTosafotEnglishCached } from '../source-cache';
import type { Bindings } from '../types';

export function registerTosafotEnglishRoutes(app: Hono<{ Bindings: Bindings }>): void {
  app.get('/api/tosafot-english/:tractate/:page', async (c) => {
    const tractate = c.req.param('tractate');
    const page = c.req.param('page');
    if (!hasTosafotEnglish(tractate) || !isValidAmud(tractate, page))
      return c.json({ error: 'no published English for this page' }, 404);
    const answer = await getTosafotEnglishCached(c.env.CACHE, tractate, page);
    if (!answer) return c.json({ error: 'Sefaria fetch failed' }, 502);
    c.header('cache-control', 'public, max-age=3600');
    return c.json(answer);
  });
}
