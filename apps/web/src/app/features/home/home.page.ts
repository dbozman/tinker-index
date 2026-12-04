import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import type { CategorySummary, ProjectListItem } from '@tinker-index/contracts';

import { CatalogApiError, CatalogApiService } from '../../core/catalog-api.service';
import { formatCostCents, formatDifficulty, formatDurationMinutes } from '../../core/formatters';
import { SeoService } from '../../core/seo.service';
import { CategoryCard } from '../../shared/ui/category-card/category-card';
import { ProjectCard } from '../../shared/ui/project-card/project-card';

@Component({
  selector: 'app-home-page',
  imports: [RouterLink, ProjectCard, CategoryCard],
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss',
})
export class HomePage implements OnInit {
  private readonly catalogApi = inject(CatalogApiService);
  private readonly seo = inject(SeoService);
  private readonly destroyRef = inject(DestroyRef);

  readonly projectsLoading = signal(true);
  readonly categoriesLoading = signal(true);
  readonly projectsError = signal<string | null>(null);
  readonly categoriesError = signal<string | null>(null);
  readonly projects = signal<ProjectListItem[]>([]);
  readonly categories = signal<CategorySummary[]>([]);

  readonly featuredHighlight = computed(() => this.projects()[0] ?? null);

  private projectsUpstreamDown = false;
  private categoriesUpstreamDown = false;

  ngOnInit(): void {
    const origin = this.seo.canonicalOrigin;
    this.seo.apply({
      title: 'Tinker Index — Discover your next project',
      description:
        'Discover DIY projects across electronics, woodworking, 3D printing, robotics, CNC machining, and home improvement—matched to your skills, tools, time, and budget.',
      path: '/',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: 'Tinker Index',
          url: `${origin}/`,
          potentialAction: {
            '@type': 'SearchAction',
            target: `${origin}/projects?q={search_term_string}`,
            'query-input': 'required name=search_term_string',
          },
        },
        {
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: 'Tinker Index',
          url: `${origin}/`,
        },
      ],
    });

    this.catalogApi
      .listProjects(6)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.projects.set(response.data);
          this.projectsLoading.set(false);
          this.projectsError.set(null);
          this.projectsUpstreamDown = false;
        },
        error: (err: unknown) => {
          this.projectsLoading.set(false);
          this.projectsError.set(
            err instanceof Error ? err.message : 'Unable to load featured projects.',
          );
          this.projectsUpstreamDown =
            err instanceof CatalogApiError && (err.status === 0 || err.status >= 500);
          this.checkUpstreamUnavailable();
        },
      });

    this.catalogApi
      .listCategories()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (categories) => {
          this.categories.set(categories);
          this.categoriesLoading.set(false);
          this.categoriesError.set(null);
          this.categoriesUpstreamDown = false;
        },
        error: (err: unknown) => {
          this.categoriesLoading.set(false);
          this.categoriesError.set(
            err instanceof Error ? err.message : 'Unable to load categories.',
          );
          this.categoriesUpstreamDown =
            err instanceof CatalogApiError && (err.status === 0 || err.status >= 500);
          this.checkUpstreamUnavailable();
        },
      });
  }

  private checkUpstreamUnavailable(): void {
    if (this.projectsUpstreamDown && this.categoriesUpstreamDown) {
      this.seo.apply({
        title: 'Tinker Index — Catalog temporarily unavailable',
        description: 'The Tinker Index catalog is temporarily unavailable.',
        path: '/',
        forceNoIndex: true,
        omitCanonical: true,
        statusCode: 503,
      });
    }
  }

  highlightDifficulty(project: ProjectListItem): string {
    return formatDifficulty(project.difficulty.value);
  }

  highlightCost(project: ProjectListItem): string {
    const cost = project.estimatedCost.value;
    return formatCostCents(cost?.amountCents ?? null, cost?.currency ?? 'USD');
  }

  highlightDuration(project: ProjectListItem): string {
    return formatDurationMinutes(project.estimatedDuration.value?.minutes ?? null);
  }
}
