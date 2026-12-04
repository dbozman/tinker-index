import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { ProjectDetail, ProjectListItem } from '@tinker-index/contracts';
import { distinctUntilChanged, map } from 'rxjs';

import { CatalogApiError, CatalogApiService } from '../../core/catalog-api.service';
import {
  formatCostCents,
  formatDifficulty,
  formatDurationMinutes,
  formatPublishedDate,
  sanitizeHttpUrl,
} from '../../core/formatters';
import { SeoService } from '../../core/seo.service';
import { Breadcrumbs, type BreadcrumbItem } from '../../shared/ui/breadcrumbs/breadcrumbs';
import { ProjectCard } from '../../shared/ui/project-card/project-card';
import { ProvenanceBadge } from '../../shared/ui/provenance-badge/provenance-badge';
import { NotFoundPage } from '../not-found/not-found.page';

@Component({
  selector: 'app-project-detail-page',
  imports: [RouterLink, Breadcrumbs, ProvenanceBadge, ProjectCard, NotFoundPage],
  templateUrl: './project-detail.page.html',
  styleUrl: './project-detail.page.scss',
})
export class ProjectDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly catalogApi = inject(CatalogApiService);
  private readonly seo = inject(SeoService);
  private readonly destroyRef = inject(DestroyRef);

  readonly loading = signal(true);
  readonly notFound = signal(false);
  readonly error = signal<string | null>(null);
  readonly currentSlug = signal('');
  readonly project = signal<ProjectDetail | null>(null);
  readonly relatedProjects = signal<ProjectListItem[]>([]);

  readonly breadcrumbs = computed<BreadcrumbItem[]>(() => {
    const p = this.project();
    if (!p) {
      return [
        { label: 'Home', link: '/' },
        { label: 'Projects', link: '/projects' },
      ];
    }
    return [
      { label: 'Home', link: '/' },
      { label: 'Projects', link: '/projects' },
      { label: p.category.name, link: ['/categories', p.category.slug] },
      { label: p.title },
    ];
  });

  readonly safeSourceUrl = computed(() => sanitizeHttpUrl(this.project()?.source.url));
  readonly safeCreatorUrl = computed(() => sanitizeHttpUrl(this.project()?.creator?.websiteUrl));
  readonly safeSourceSiteUrl = computed(() => sanitizeHttpUrl(this.project()?.source.websiteUrl));
  readonly safeImageUrl = computed(() => sanitizeHttpUrl(this.project()?.mainImage?.url));
  readonly publishedDateLabel = computed(() => formatPublishedDate(this.project()?.publishedAt));

  ngOnInit(): void {
    this.route.paramMap
      .pipe(
        map((params) => params.get('slug') ?? ''),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((slug) => {
        this.currentSlug.set(slug);
        this.loadProject(slug);
      });
  }

  difficultyLabel(p: ProjectDetail): string {
    return formatDifficulty(p.difficulty.value);
  }

  costLabel(p: ProjectDetail): string {
    const cost = p.estimatedCost.value;
    return formatCostCents(cost?.amountCents ?? null, cost?.currency ?? 'USD');
  }

  durationLabel(p: ProjectDetail): string {
    return formatDurationMinutes(p.estimatedDuration.value?.minutes ?? null);
  }

  private loadProject(slug: string): void {
    if (!slug) {
      this.loading.set(false);
      this.notFound.set(true);
      this.project.set(null);
      return;
    }

    this.loading.set(true);
    this.notFound.set(false);
    this.error.set(null);
    this.relatedProjects.set([]);

    this.catalogApi
      .getProjectBySlug(slug)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (detail) => {
          this.project.set(detail);
          this.loading.set(false);
          this.applyProjectSeo(detail);
          this.loadRelated(detail);
        },
        error: (err: unknown) => {
          this.loading.set(false);
          this.project.set(null);
          if (err instanceof CatalogApiError && err.status === 404) {
            this.notFound.set(true);
            return;
          }
          this.error.set(err instanceof Error ? err.message : 'Unable to load project details.');
          this.seo.apply({
            title: 'Project unavailable — Tinker Index',
            description: 'The requested project could not be loaded right now.',
            path: `/projects/${encodeURIComponent(slug)}`,
            forceNoIndex: true,
            omitCanonical: true,
            statusCode: 503,
          });
        },
      });
  }

  private loadRelated(detail: ProjectDetail): void {
    this.catalogApi
      .searchProjects({
        category: detail.category.slug,
        page: 1,
        pageSize: 4,
        sort: 'publishedAt_desc',
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.relatedProjects.set(
            res.data.filter((item) => item.slug !== detail.slug).slice(0, 3),
          );
        },
        error: () => {
          // Non-blocking: detail page remains complete without related cards.
        },
      });
  }

  private applyProjectSeo(detail: ProjectDetail): void {
    const origin = this.seo.canonicalOrigin;
    const path = `/projects/${encodeURIComponent(detail.slug)}`;
    const url = `${origin}${path}`;

    // Never leak demo records into indexable structured-data discovery.
    const jsonLd = detail.isDemo
      ? null
      : [
          {
            '@context': 'https://schema.org',
            '@type': 'CreativeWork',
            name: detail.title,
            description: detail.summary,
            url,
            ...(detail.publishedAt ? { datePublished: detail.publishedAt } : {}),
            ...(detail.creator ? { author: { '@type': 'Person', name: detail.creator.name } } : {}),
            publisher: { '@type': 'Organization', name: detail.source.name },
            about: detail.category.name,
            isBasedOn: detail.source.url,
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
              { '@type': 'ListItem', position: 2, name: 'Projects', item: `${origin}/projects` },
              {
                '@type': 'ListItem',
                position: 3,
                name: detail.category.name,
                item: `${origin}/categories/${encodeURIComponent(detail.category.slug)}`,
              },
              { '@type': 'ListItem', position: 4, name: detail.title, item: url },
            ],
          },
        ];

    this.seo.apply({
      title: `${detail.title} — Tinker Index`,
      description: detail.summary,
      path,
      type: 'article',
      forceNoIndex: detail.isDemo,
      jsonLd,
    });
  }
}
