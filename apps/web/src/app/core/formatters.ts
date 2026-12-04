import type { Difficulty, ProjectSort, Provenance } from '@tinker-index/contracts';

const difficultyLabels: Record<Difficulty, string> = {
  BEGINNER: 'Beginner',
  INTERMEDIATE: 'Intermediate',
  ADVANCED: 'Advanced',
  EXPERT: 'Expert',
};

const provenanceLabels: Record<Provenance, string> = {
  SOURCE_VERIFIED: 'Source verified',
  AI_ESTIMATED: 'AI estimated',
  UNKNOWN: 'Unknown provenance',
};

const sortLabels: Record<ProjectSort, string> = {
  publishedAt_desc: 'Newest published',
  title_asc: 'Title (A–Z)',
  estimatedCost_asc: 'Lowest estimated cost',
  estimatedCost_desc: 'Highest estimated cost',
  estimatedMinutes_asc: 'Shortest build time',
  estimatedMinutes_desc: 'Longest build time',
};

export function formatDifficulty(value: Difficulty | null | undefined): string {
  if (!value) {
    return 'Not estimated';
  }
  return difficultyLabels[value];
}

export function formatProvenanceLabel(provenance: Provenance): string {
  return provenanceLabels[provenance];
}

export function formatSortLabel(sort: ProjectSort): string {
  return sortLabels[sort];
}

export function formatCostCents(amountCents: number | null | undefined, currency = 'USD'): string {
  if (amountCents === null || amountCents === undefined) {
    return 'Not estimated';
  }

  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: amountCents % 100 === 0 ? 0 : 2,
    }).format(amountCents / 100);
  } catch {
    return `$${(amountCents / 100).toFixed(2)}`;
  }
}

export function formatDurationMinutes(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) {
    return 'Not estimated';
  }

  if (minutes < 60) {
    return `${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (remainder === 0) {
    return hours === 1 ? '1 hr' : `${hours} hrs`;
  }

  return `${hours}h ${remainder}m`;
}

export function formatPublishedDate(iso: string | null | undefined): string | null {
  if (!iso) {
    return null;
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function sanitizeHttpUrl(rawUrl: string | null | undefined): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
