import type { SitemapResponse } from '@tinker-index/contracts';

import type { RuntimeIndexingResolution } from './seo-config';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function renderRobotsTxt(indexing: RuntimeIndexingResolution): string {
  if (!indexing.indexingAllowed) {
    return ['User-agent: *', 'Disallow: /', ''].join('\n');
  }

  return [
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${indexing.canonicalOrigin}/sitemap.xml`,
    '',
  ].join('\n');
}

export function renderSitemapXml(origin: string, data: SitemapResponse): string {
  const urls: Array<{
    loc: string;
    lastmod?: string;
    changefreq: string;
    priority: string;
  }> = [
    { loc: `${origin}/`, changefreq: 'daily', priority: '1.0' },
    { loc: `${origin}/projects`, changefreq: 'daily', priority: '0.9' },
    { loc: `${origin}/categories`, changefreq: 'weekly', priority: '0.8' },
    { loc: `${origin}/about`, changefreq: 'monthly', priority: '0.5' },
  ];

  for (const category of data.categories) {
    urls.push({
      loc: `${origin}/categories/${encodeURIComponent(category.slug)}`,
      lastmod: category.updatedAt,
      changefreq: 'weekly',
      priority: '0.8',
    });
  }

  for (const project of data.projects) {
    urls.push({
      loc: `${origin}/projects/${encodeURIComponent(project.slug)}`,
      lastmod: project.updatedAt,
      changefreq: 'weekly',
      priority: '0.7',
    });
  }

  const entries = urls
    .map((entry) => {
      const lines = [
        '  <url>',
        `    <loc>${escapeXml(entry.loc)}</loc>`,
        ...(entry.lastmod ? [`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`] : []),
        `    <changefreq>${entry.changefreq}</changefreq>`,
        `    <priority>${entry.priority}</priority>`,
        '  </url>',
      ];
      return lines.join('\n');
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entries,
    '</urlset>',
    '',
  ].join('\n');
}
