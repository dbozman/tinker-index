import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import type { SitemapResponse } from '@tinker-index/contracts';
import express from 'express';
import { join } from 'node:path';

import {
  DEFAULT_CANONICAL_ORIGIN,
  readServerApiBaseUrl,
  resolveRuntimeIndexingConfig,
} from './app/core/seo-config';
import { renderRobotsTxt, renderSitemapXml } from './app/core/seo-server-helpers';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

let lastIndexingWarning: string | undefined;

function getRuntimeIndexing() {
  const resolution = resolveRuntimeIndexingConfig(process.env);
  if (resolution.warning && resolution.warning !== lastIndexingWarning) {
    lastIndexingWarning = resolution.warning;
    console.warn(`[seo-config] ${resolution.warning}`);
  }
  return resolution;
}

app.get('/robots.txt', (_req, res) => {
  const indexing = getRuntimeIndexing();
  res
    .status(200)
    .type('text/plain; charset=utf-8')
    .set('Cache-Control', 'public, max-age=300')
    .send(renderRobotsTxt(indexing));
});

app.get('/sitemap.xml', async (_req, res) => {
  const indexing = getRuntimeIndexing();
  const includeDemo = process.env['SITEMAP_INCLUDE_DEMO']?.trim() === 'true';
  const apiBaseUrl = readServerApiBaseUrl(process.env);

  try {
    const upstream = await fetch(`${apiBaseUrl}/seo/sitemap?includeDemo=${includeDemo}`, {
      signal: AbortSignal.timeout(5000),
      headers: { Accept: 'application/json' },
    });

    if (!upstream.ok) {
      res
        .status(503)
        .type('text/plain; charset=utf-8')
        .set('X-Robots-Tag', 'noindex, nofollow')
        .send(`Sitemap unavailable (upstream API returned ${upstream.status}).`);
      return;
    }

    const payload = (await upstream.json()) as SitemapResponse;
    res
      .status(200)
      .type('application/xml; charset=utf-8')
      .set('Cache-Control', 'public, max-age=300')
      .set('X-Robots-Tag', indexing.indexingAllowed ? 'index, follow' : 'noindex, nofollow')
      .send(renderSitemapXml(indexing.canonicalOrigin, payload));
  } catch {
    res
      .status(503)
      .type('text/plain; charset=utf-8')
      .set('X-Robots-Tag', 'noindex, nofollow')
      .send('Sitemap unavailable (unable to reach catalog API).');
  }
});

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

async function normalizeResponseHeadersAndPrerender(response: Response): Promise<Response> {
  if (response.headers.has('X-Robots-Tag')) {
    return response;
  }

  const indexing = getRuntimeIndexing();
  const robotsValue = indexing.indexingAllowed ? 'index, follow' : 'noindex, nofollow';
  const headers = new Headers(response.headers);
  headers.set('X-Robots-Tag', robotsValue);

  const contentType = headers.get('content-type') ?? '';
  if (indexing.indexingAllowed && contentType.includes('text/html')) {
    let html = await response.text();
    html = html.replace(
      /<meta\s+name="robots"\s+content="noindex,\s*nofollow"\s*\/?>/gi,
      `<meta name="robots" content="${robotsValue}">`,
    );
    if (indexing.canonicalOrigin !== DEFAULT_CANONICAL_ORIGIN) {
      html = html.replaceAll(DEFAULT_CANONICAL_ORIGIN, indexing.canonicalOrigin);
    }
    headers.delete('content-length');
    return new Response(html, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then(async (response) => {
      if (!response) {
        return next();
      }
      const normalized = await normalizeResponseHeadersAndPrerender(response);
      return writeResponseToNodeResponse(normalized, res);
    })
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
