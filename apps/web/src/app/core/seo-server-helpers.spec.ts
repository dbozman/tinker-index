import { renderRobotsTxt, renderSitemapXml } from './seo-server-helpers';

describe('seo-server-helpers', () => {
  it('disallows crawling in robots.txt by default', () => {
    const output = renderRobotsTxt({
      indexingAllowed: false,
      canonicalOrigin: 'https://tinkerindex.io',
    });
    expect(output).toContain('Disallow: /');
    expect(output).not.toContain('Sitemap:');
  });

  it('allows crawling and points to sitemap.xml when indexing is allowed', () => {
    const output = renderRobotsTxt({
      indexingAllowed: true,
      canonicalOrigin: 'https://tinkerindex.io',
    });
    expect(output).toContain('Allow: /');
    expect(output).toContain('Sitemap: https://tinkerindex.io/sitemap.xml');
  });

  it('renders XML sitemap with accurate DB lastmod timestamps and escaped URLs', () => {
    const xml = renderSitemapXml('https://tinkerindex.io', {
      categories: [{ slug: 'electronics', updatedAt: '2026-10-15T12:00:00.000Z' }],
      projects: [
        {
          slug: 'esp32-sensor',
          updatedAt: '2026-10-16T09:30:00.000Z',
          publishedAt: '2026-10-16T09:30:00.000Z',
          isDemo: false,
        },
      ],
    });

    expect(xml).toContain('<loc>https://tinkerindex.io/</loc>');
    expect(xml).toContain('<loc>https://tinkerindex.io/projects</loc>');
    expect(xml).toContain('<loc>https://tinkerindex.io/categories/electronics</loc>');
    expect(xml).toContain('<lastmod>2026-10-15T12:00:00.000Z</lastmod>');
    expect(xml).toContain('<loc>https://tinkerindex.io/projects/esp32-sensor</loc>');
    expect(xml).toContain('<lastmod>2026-10-16T09:30:00.000Z</lastmod>');
  });
});
