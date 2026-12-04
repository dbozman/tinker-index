import {
  buildCatalogCanonicalPath,
  hasActiveCatalogFilters,
  isIndexableCatalogView,
  parseCatalogQuery,
  serializeCatalogQuery,
} from './catalog-query';

describe('catalog-query', () => {
  it('sanitizes invalid query params to safe defaults', () => {
    const state = parseCatalogQuery({
      q: '  esp32  ',
      category: 'BAD SLUG!',
      difficulty: 'IMPOSSIBLE',
      minCostCents: '-50',
      maxCostCents: '2500',
      maxMinutes: '0',
      tools: '3d-printer,INVALID!,soldering-iron,3d-printer',
      sort: 'bogus',
      page: '0',
    });

    expect(state).toEqual({
      q: 'esp32',
      category: null,
      difficulty: null,
      minCostCents: null,
      maxCostCents: 2500,
      maxMinutes: null,
      tools: ['3d-printer', 'soldering-iron'],
      sort: 'publishedAt_desc',
      page: 1,
    });
  });

  it('swaps minCostCents and maxCostCents if inverted', () => {
    const state = parseCatalogQuery({ minCostCents: '5000', maxCostCents: '1000' });
    expect(state.minCostCents).toBe(1000);
    expect(state.maxCostCents).toBe(5000);
  });

  it('marks only default /projects view as indexable and produces clean canonical paths', () => {
    const primary = parseCatalogQuery({});
    expect(hasActiveCatalogFilters(primary)).toBe(false);
    expect(isIndexableCatalogView(primary)).toBe(true);
    expect(buildCatalogCanonicalPath(primary)).toBe('/projects');

    const paginated = parseCatalogQuery({ page: '2' });
    expect(isIndexableCatalogView(paginated)).toBe(false);
    expect(buildCatalogCanonicalPath(paginated)).toBe('/projects?page=2');

    const filtered = parseCatalogQuery({
      category: 'electronics',
      difficulty: 'BEGINNER',
      tools: 'soldering-iron,3d-printer',
      page: '1',
    });
    expect(isIndexableCatalogView(filtered)).toBe(false);
    expect(serializeCatalogQuery(filtered)).toEqual({
      category: 'electronics',
      difficulty: 'BEGINNER',
      tools: '3d-printer,soldering-iron',
    });
    expect(buildCatalogCanonicalPath(filtered)).toBe(
      '/projects?category=electronics&difficulty=BEGINNER&tools=3d-printer%2Csoldering-iron',
    );
  });
});
