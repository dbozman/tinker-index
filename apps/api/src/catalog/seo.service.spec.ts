import { describe, expect, it, vi } from 'vitest';
import { SeoService } from './seo.service';

describe('SeoService', () => {
  it('excludes demo projects by default and computes max category timestamp', async () => {
    const catUpdated = new Date('2026-10-01T10:00:00.000Z');
    const projUpdated = new Date('2026-10-15T12:00:00.000Z');
    const projFindMany = vi.fn().mockResolvedValue([]);
    const catFindMany = vi.fn().mockResolvedValue([
      {
        slug: 'electronics',
        updatedAt: catUpdated,
        projects: [{ updatedAt: projUpdated }],
      },
    ]);

    const service = new SeoService({
      prisma: {
        project: { findMany: projFindMany },
        category: { findMany: catFindMany },
      },
    } as never);

    const result = await service.getSitemapData(false);

    expect(projFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'PUBLISHED', isDemo: false },
      }),
    );
    expect(result.categories).toEqual([
      { slug: 'electronics', updatedAt: '2026-10-15T12:00:00.000Z' },
    ]);
  });

  it('includes demo projects only when includeDemo is true', async () => {
    const projFindMany = vi.fn().mockResolvedValue([
      {
        slug: 'demo-led-shelf-lighting',
        updatedAt: new Date('2026-10-03T12:00:00.000Z'),
        publishedAt: new Date('2026-10-03T12:00:00.000Z'),
        isDemo: true,
      },
    ]);
    const catFindMany = vi.fn().mockResolvedValue([]);

    const service = new SeoService({
      prisma: {
        project: { findMany: projFindMany },
        category: { findMany: catFindMany },
      },
    } as never);

    const result = await service.getSitemapData(true);

    expect(projFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'PUBLISHED' },
      }),
    );
    expect(result.projects).toHaveLength(1);
    expect(result.projects[0]?.isDemo).toBe(true);
  });
});
