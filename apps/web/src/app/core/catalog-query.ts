import type { Difficulty, ProjectSort } from '@tinker-index/contracts';

export const DIFFICULTY_OPTIONS: readonly Difficulty[] = [
  'BEGINNER',
  'INTERMEDIATE',
  'ADVANCED',
  'EXPERT',
];

export const PROJECT_SORT_OPTIONS: readonly ProjectSort[] = [
  'publishedAt_desc',
  'title_asc',
  'estimatedCost_asc',
  'estimatedCost_desc',
  'estimatedMinutes_asc',
  'estimatedMinutes_desc',
];

export interface CatalogFilterState {
  q: string;
  category: string | null;
  difficulty: Difficulty | null;
  minCostCents: number | null;
  maxCostCents: number | null;
  maxMinutes: number | null;
  tools: string[];
  sort: ProjectSort;
  page: number;
}

export const DEFAULT_CATALOG_FILTER_STATE: CatalogFilterState = {
  q: '',
  category: null,
  difficulty: null,
  minCostCents: null,
  maxCostCents: null,
  maxMinutes: null,
  tools: [],
  sort: 'publishedAt_desc',
  page: 1,
};

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function firstParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
}

function parseSlug(value: string | undefined, maxLength = 100): string | null {
  const normalized = value?.trim().toLowerCase();
  if (!normalized || normalized.length > maxLength) {
    return null;
  }
  return SLUG_PATTERN.test(normalized) ? normalized : null;
}

function parseNonNegativeInt(
  value: string | undefined,
  min: number,
  max = 1_000_000,
): number | null {
  if (value === undefined) {
    return null;
  }
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const num = Number(trimmed);
  if (!Number.isSafeInteger(num) || num < min || num > max) {
    return null;
  }
  return num;
}

export function parseCatalogQuery(
  params: Record<string, string | string[] | undefined>,
): CatalogFilterState {
  const rawQ = firstParam(params['q'])?.trim() ?? '';
  const q = rawQ.slice(0, 200);

  const category = parseSlug(firstParam(params['category']));

  const rawDifficulty = firstParam(params['difficulty'])?.trim().toUpperCase();
  const difficulty = DIFFICULTY_OPTIONS.includes(rawDifficulty as Difficulty)
    ? (rawDifficulty as Difficulty)
    : null;

  let minCostCents = parseNonNegativeInt(firstParam(params['minCostCents']), 0);
  let maxCostCents = parseNonNegativeInt(firstParam(params['maxCostCents']), 0);
  if (minCostCents !== null && maxCostCents !== null && minCostCents > maxCostCents) {
    [minCostCents, maxCostCents] = [maxCostCents, minCostCents];
  }

  const maxMinutes = parseNonNegativeInt(firstParam(params['maxMinutes']), 1);

  const rawTools = Array.isArray(params['tools'])
    ? params['tools'].join(',')
    : (params['tools'] ?? '');
  const tools = Array.from(
    new Set(
      rawTools
        .split(',')
        .map((slug) => parseSlug(slug))
        .filter((slug): slug is string => slug !== null),
    ),
  ).slice(0, 20);

  const rawSort = firstParam(params['sort'])?.trim();
  const sort = PROJECT_SORT_OPTIONS.includes(rawSort as ProjectSort)
    ? (rawSort as ProjectSort)
    : 'publishedAt_desc';

  const page = parseNonNegativeInt(firstParam(params['page']), 1, 10_000) ?? 1;

  return {
    q,
    category,
    difficulty,
    minCostCents,
    maxCostCents,
    maxMinutes,
    tools,
    sort,
    page,
  };
}

export function serializeCatalogQuery(state: CatalogFilterState): Record<string, string> {
  const query: Record<string, string> = {};

  const q = state.q.trim();
  if (q) {
    query['q'] = q.slice(0, 200);
  }
  if (state.category) {
    query['category'] = state.category;
  }
  if (state.difficulty) {
    query['difficulty'] = state.difficulty;
  }
  if (state.minCostCents !== null) {
    query['minCostCents'] = String(state.minCostCents);
  }
  if (state.maxCostCents !== null) {
    query['maxCostCents'] = String(state.maxCostCents);
  }
  if (state.maxMinutes !== null) {
    query['maxMinutes'] = String(state.maxMinutes);
  }
  if (state.tools.length > 0) {
    query['tools'] = [...state.tools].sort().join(',');
  }
  if (state.sort !== 'publishedAt_desc') {
    query['sort'] = state.sort;
  }
  if (state.page > 1) {
    query['page'] = String(state.page);
  }

  return query;
}

export function hasActiveCatalogFilters(state: CatalogFilterState): boolean {
  return Boolean(
    state.q.trim() ||
    state.category ||
    state.difficulty ||
    state.minCostCents !== null ||
    state.maxCostCents !== null ||
    state.maxMinutes !== null ||
    state.tools.length > 0 ||
    state.sort !== 'publishedAt_desc',
  );
}

export function isIndexableCatalogView(state: CatalogFilterState): boolean {
  return !hasActiveCatalogFilters(state) && state.page <= 1;
}

export function buildCatalogCanonicalPath(state: CatalogFilterState): string {
  const query = serializeCatalogQuery(state);
  const search = new URLSearchParams(query).toString();
  return search ? `/projects?${search}` : '/projects';
}
