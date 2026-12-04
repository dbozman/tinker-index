import { Component, computed, effect, input, output, signal } from '@angular/core';
import type { CategorySummary, Difficulty, ProjectSort, ToolOption } from '@tinker-index/contracts';

import {
  type CatalogFilterState,
  DIFFICULTY_OPTIONS,
  PROJECT_SORT_OPTIONS,
} from '../../../../core/catalog-query';
import { formatDifficulty, formatSortLabel } from '../../../../core/formatters';

interface NumericPreset {
  label: string;
  value: number | null;
}

const COST_PRESETS: readonly NumericPreset[] = [
  { label: 'Any budget', value: null },
  { label: 'Under $25', value: 2500 },
  { label: 'Under $50', value: 5000 },
  { label: 'Under $100', value: 10000 },
];

const DURATION_PRESETS: readonly NumericPreset[] = [
  { label: 'Any time', value: null },
  { label: 'Under 2 hrs', value: 120 },
  { label: 'Weekend (≤ 6 hrs)', value: 360 },
  { label: 'Under 12 hrs', value: 720 },
];

@Component({
  selector: 'app-project-filters',
  templateUrl: './project-filters.html',
  styleUrl: './project-filters.scss',
})
export class ProjectFilters {
  readonly state = input.required<CatalogFilterState>();
  readonly categories = input<CategorySummary[]>([]);
  readonly tools = input<ToolOption[]>([]);
  readonly drawerOpen = input(false);

  readonly stateChange = output<CatalogFilterState>();
  readonly resetAll = output<void>();
  readonly closeDrawer = output<void>();

  readonly searchInput = signal('');

  readonly difficulties = DIFFICULTY_OPTIONS;
  readonly sortOptions = PROJECT_SORT_OPTIONS;
  readonly costPresets = COST_PRESETS;
  readonly durationPresets = DURATION_PRESETS;

  readonly activeFilterCount = computed(() => {
    const s = this.state();
    let count = 0;
    if (s.q.trim()) count++;
    if (s.category) count++;
    if (s.difficulty) count++;
    if (s.minCostCents !== null || s.maxCostCents !== null) count++;
    if (s.maxMinutes !== null) count++;
    count += s.tools.length;
    return count;
  });

  constructor() {
    effect(() => {
      this.searchInput.set(this.state().q);
    });
  }

  difficultyLabel(value: Difficulty): string {
    return formatDifficulty(value);
  }

  sortLabel(value: ProjectSort): string {
    return formatSortLabel(value);
  }

  onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchInput.set(value);
  }

  submitSearch(event: Event): void {
    event.preventDefault();
    this.emitPatch({ q: this.searchInput().trim(), page: 1 });
  }

  clearSearch(): void {
    this.searchInput.set('');
    this.emitPatch({ q: '', page: 1 });
  }

  selectCategory(slug: string | null): void {
    this.emitPatch({ category: slug, page: 1 });
  }

  selectDifficulty(difficulty: Difficulty | null): void {
    this.emitPatch({
      difficulty: this.state().difficulty === difficulty ? null : difficulty,
      page: 1,
    });
  }

  selectMaxCost(maxCostCents: number | null): void {
    this.emitPatch({
      minCostCents: null,
      maxCostCents: this.state().maxCostCents === maxCostCents ? null : maxCostCents,
      page: 1,
    });
  }

  selectMaxMinutes(maxMinutes: number | null): void {
    this.emitPatch({
      maxMinutes: this.state().maxMinutes === maxMinutes ? null : maxMinutes,
      page: 1,
    });
  }

  toggleTool(slug: string): void {
    const current = this.state().tools;
    const next = current.includes(slug)
      ? current.filter((item) => item !== slug)
      : [...current, slug];
    this.emitPatch({ tools: next, page: 1 });
  }

  onSortChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as ProjectSort;
    this.emitPatch({ sort: value, page: 1 });
  }

  private emitPatch(patch: Partial<CatalogFilterState>): void {
    this.stateChange.emit({
      ...this.state(),
      ...patch,
    });
  }
}
