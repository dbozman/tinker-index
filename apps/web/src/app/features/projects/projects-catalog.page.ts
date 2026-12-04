import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import type {
  CategorySummary,
  PaginationMeta,
  ProjectListItem,
  ToolOption,
} from '@tinker-index/contracts';

import { CatalogApiError, CatalogApiService } from '../../core/catalog-api.service';
import {
  type CatalogFilterState,
  DEFAULT_CATALOG_FILTER_STATE,
  buildCatalogCanonicalPath,
  hasActiveCatalogFilters,
  isIndexableCatalogView,
  parseCatalogQuery,
  serializeCatalogQuery,
} from '../../core/catalog-query';
import { formatCostCents, formatDifficulty, formatDurationMinutes } from '../../core/formatters';
import { SeoService } from '../../core/seo.service';
import { Breadcrumbs, type BreadcrumbItem } from '../../shared/ui/breadcrumbs/breadcrumbs';
import { Pagination } from '../../shared/ui/pagination/pagination';
import { ProjectCard } from '../../shared/ui/project-card/project-card';
import { ProjectFilters } from './components/project-filters/project-filters';

interface ActivePill {
  key: string;
  label: string;
  remove: () => void;
}

@Component({
  selector: 'app-projects-catalog-page',
  imports: [Breadcrumbs, ProjectFilters, ProjectCard, Pagination],
  templateUrl: './projects-catalog.page.html',
  styleUrl: './projects-catalog.page.scss',
})
export class ProjectsCatalogPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly catalogApi = inject(CatalogApiService);
  private readonly seo = inject(SeoService);
  private readonly destroyRef = inject(DestroyRef);

  readonly breadcrumbs: BreadcrumbItem[] = [{ label: 'Home', link: '/' }, { label: 'Projects' }];

  readonly filterState = signal<CatalogFilterState>(DEFAULT_CATALOG_FILTER_STATE);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly projects = signal<ProjectListItem[]>([]);
  readonly meta = signal<PaginationMeta>({
    page: 1,
    pageSize: 12,
    totalItems: 0,
    totalPages: 0,
  });
  readonly categories = signal<CategorySummary[]>([]);
  readonly tools = signal<ToolOption[]>([]);
  readonly mobileFiltersOpen = signal(false);

  readonly hasActiveFilters = computed(() => hasActiveCatalogFilters(this.filterState()));

  readonly resultRangeLabel = computed(() => {
    const m = this.meta();
    if (m.totalItems === 0) {
      return '0 matching projects';
    }
    const start = (m.page - 1) * m.pageSize + 1;
    const end = Math.min(m.page * m.pageSize, m.totalItems);
    return `Showing ${start}–${end} of ${m.totalItems} ${m.totalItems === 1 ? 'project' : 'projects'}`;
  });

  readonly activePills = computed<ActivePill[]>(() => {
    const s = this.filterState();
    const pills: ActivePill[] = [];
    if (s.q) {
      pills.push({
        key: 'q',
        label: `Search: "${s.q}"`,
        remove: () => this.applyState({ ...s, q: '', page: 1 }),
      });
    }
    if (s.category) {
      const catName = this.categories().find((c) => c.slug === s.category)?.name ?? s.category;
      pills.push({
        key: 'category',
        label: `Category: ${catName}`,
        remove: () => this.applyState({ ...s, category: null, page: 1 }),
      });
    }
    if (s.difficulty) {
      pills.push({
        key: 'difficulty',
        label: `Difficulty: ${formatDifficulty(s.difficulty)}`,
        remove: () => this.applyState({ ...s, difficulty: null, page: 1 }),
      });
    }
    if (s.minCostCents !== null || s.maxCostCents !== null) {
      const costText =
        s.minCostCents !== null && s.maxCostCents !== null
          ? `${formatCostCents(s.minCostCents)}–${formatCostCents(s.maxCostCents)}`
          : s.maxCostCents !== null
            ? `Up to ${formatCostCents(s.maxCostCents)}`
            : `From ${formatCostCents(s.minCostCents)}`;
      pills.push({
        key: 'cost',
        label: `Budget: ${costText}`,
        remove: () => this.applyState({ ...s, minCostCents: null, maxCostCents: null, page: 1 }),
      });
    }
    if (s.maxMinutes !== null) {
      pills.push({
        key: 'duration',
        label: `Time: ≤ ${formatDurationMinutes(s.maxMinutes)}`,
        remove: () => this.applyState({ ...s, maxMinutes: null, page: 1 }),
      });
    }
    for (const toolSlug of s.tools) {
      const toolName = this.tools().find((t) => t.slug === toolSlug)?.name ?? toolSlug;
      pills.push({
        key: `tool-${toolSlug}`,
        label: `Tool: ${toolName}`,
        remove: () =>
          this.applyState({
            ...s,
            tools: s.tools.filter((item) => item !== toolSlug),
            page: 1,
          }),
      });
    }
    return pills;
  });

  ngOnInit(): void {
    this.catalogApi
      .listCategories()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cats) => this.categories.set(cats),
        error: () => {
          // Non-blocking: catalog grid still functions if filter facets fail.
        },
      });

    this.catalogApi
      .listTools()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (tools) => this.tools.set(tools),
        error: () => {
          // Non-blocking: catalog grid still functions if tool facets fail.
        },
      });

    this.route.queryParams.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((rawParams) => {
      const parsed = parseCatalogQuery(rawParams);
      this.filterState.set(parsed);
      this.applySeo(parsed);
      this.fetchProjects(parsed);
    });
  }

  applyState(nextState: CatalogFilterState): void {
    const queryParams = serializeCatalogQuery(nextState);
    void this.router.navigate(['/projects'], { queryParams });
  }

  resetFilters(): void {
    void this.router.navigate(['/projects']);
    this.mobileFiltersOpen.set(false);
  }

  onPageChange(page: number): void {
    this.applyState({ ...this.filterState(), page });
  }

  toggleMobileFilters(): void {
    this.mobileFiltersOpen.update((open) => !open);
  }

  private fetchProjects(state: CatalogFilterState): void {
    this.loading.set(true);
    this.error.set(null);

    this.catalogApi
      .searchProjects({
        q: state.q,
        category: state.category,
        difficulty: state.difficulty,
        minCostCents: state.minCostCents,
        maxCostCents: state.maxCostCents,
        maxMinutes: state.maxMinutes,
        tools: state.tools,
        sort: state.sort,
        page: state.page,
        pageSize: 12,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.projects.set(response.data);
          this.meta.set(response.meta);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.loading.set(false);
          this.error.set(err instanceof Error ? err.message : 'Unable to load catalog projects.');
          if (err instanceof CatalogApiError && (err.status === 0 || err.status >= 500)) {
            this.seo.apply({
              title: 'Catalog unavailable — Tinker Index',
              description: 'The Tinker Index project catalog is temporarily unavailable.',
              path: buildCatalogCanonicalPath(state),
              forceNoIndex: true,
              omitCanonical: true,
              statusCode: 503,
            });
          }
        },
      });
  }

  private applySeo(state: CatalogFilterState): void {
    const indexable = isIndexableCatalogView(state);
    const canonicalPath = buildCatalogCanonicalPath(state);
    const origin = this.seo.canonicalOrigin;

    const title = state.q
      ? `Search "${state.q}" — Projects — Tinker Index`
      : state.page > 1
        ? `Projects (Page ${state.page}) — Tinker Index`
        : 'Projects Catalog — Tinker Index';

    this.seo.apply({
      title,
      description:
        'Browse and filter published DIY projects by category, difficulty, estimated cost, build time, and tools.',
      path: canonicalPath,
      indexable,
      follow: true,
      jsonLd: indexable
        ? [
            {
              '@context': 'https://schema.org',
              '@type': 'CollectionPage',
              name: 'Tinker Index Projects Catalog',
              url: `${origin}/projects`,
              description:
                'Browse and filter published DIY projects by category, difficulty, estimated cost, build time, and tools.',
            },
            {
              '@context': 'https://schema.org',
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
                { '@type': 'ListItem', position: 2, name: 'Projects', item: `${origin}/projects` },
              ],
            },
          ]
        : null,
    });
  }
}
