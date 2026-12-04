import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { CategoryDetailResponse, CategorySummary } from '@tinker-index/contracts';
import { combineLatest, map } from 'rxjs';

import { CatalogApiError, CatalogApiService } from '../../core/catalog-api.service';
import { SeoService } from '../../core/seo.service';
import { Breadcrumbs, type BreadcrumbItem } from '../../shared/ui/breadcrumbs/breadcrumbs';
import { Pagination } from '../../shared/ui/pagination/pagination';
import { ProjectCard } from '../../shared/ui/project-card/project-card';
import { NotFoundPage } from '../not-found/not-found.page';

function parsePage(raw: string | undefined): number {
  if (!raw || !/^\d+$/.test(raw.trim())) {
    return 1;
  }
  const parsed = Number(raw.trim());
  return Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= 10_000 ? parsed : 1;
}

@Component({
  selector: 'app-category-detail-page',
  imports: [RouterLink, Breadcrumbs, ProjectCard, Pagination, NotFoundPage],
  templateUrl: './category-detail.page.html',
  styleUrl: './category-detail.page.scss',
})
export class CategoryDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly catalogApi = inject(CatalogApiService);
  private readonly seo = inject(SeoService);
  private readonly destroyRef = inject(DestroyRef);

  readonly loading = signal(true);
  readonly notFound = signal(false);
  readonly error = signal<string | null>(null);
  readonly currentSlug = signal('');
  readonly detail = signal<CategoryDetailResponse | null>(null);
  readonly siblingCategories = signal<CategorySummary[]>([]);

  readonly breadcrumbs = computed<BreadcrumbItem[]>(() => {
    const cat = this.detail()?.category;
    if (!cat) {
      return [
        { label: 'Home', link: '/' },
        { label: 'Categories', link: '/categories' },
      ];
    }
    return [
      { label: 'Home', link: '/' },
      { label: 'Categories', link: '/categories' },
      { label: cat.name },
    ];
  });

  readonly otherCategories = computed(() =>
    this.siblingCategories().filter((item) => item.slug !== this.currentSlug()),
  );

  ngOnInit(): void {
    this.catalogApi
      .listCategories()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cats) => this.siblingCategories.set(cats),
        error: () => {
          // Non-blocking sibling nav.
        },
      });

    combineLatest([
      this.route.paramMap.pipe(map((params) => params.get('slug') ?? '')),
      this.route.queryParams.pipe(map((params) => parsePage(params['page']))),
    ])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(([slug, page]) => {
        this.currentSlug.set(slug);
        this.loadCategory(slug, page);
      });
  }

  onPageChange(page: number): void {
    const slug = this.currentSlug();
    void this.router.navigate(['/categories', slug], {
      queryParams: page > 1 ? { page: String(page) } : {},
    });
  }

  private loadCategory(slug: string, page: number): void {
    if (!slug) {
      this.loading.set(false);
      this.notFound.set(true);
      return;
    }

    this.loading.set(true);
    this.notFound.set(false);
    this.error.set(null);

    this.catalogApi
      .getCategoryBySlug(slug, page, 12)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.detail.set(response);
          this.loading.set(false);
          this.applySeo(response.category, page);
        },
        error: (err: unknown) => {
          this.loading.set(false);
          this.detail.set(null);
          if (err instanceof CatalogApiError && err.status === 404) {
            this.notFound.set(true);
            return;
          }
          this.error.set(err instanceof Error ? err.message : 'Unable to load category.');
          this.seo.apply({
            title: 'Category unavailable — Tinker Index',
            description: 'This category could not be loaded right now.',
            path: `/categories/${encodeURIComponent(slug)}`,
            forceNoIndex: true,
            omitCanonical: true,
            statusCode: 503,
          });
        },
      });
  }

  private applySeo(category: CategorySummary, page: number): void {
    const origin = this.seo.canonicalOrigin;
    const basePath = `/categories/${encodeURIComponent(category.slug)}`;
    const path = page > 1 ? `${basePath}?page=${page}` : basePath;
    const isFirstPage = page === 1;
    const description =
      category.description ?? `Browse published ${category.name} DIY projects on Tinker Index.`;

    this.seo.apply({
      title: isFirstPage
        ? `${category.name} Projects — Tinker Index`
        : `${category.name} Projects (Page ${page}) — Tinker Index`,
      description,
      path,
      indexable: isFirstPage,
      follow: true,
      jsonLd: isFirstPage
        ? [
            {
              '@context': 'https://schema.org',
              '@type': 'CollectionPage',
              name: `${category.name} Projects`,
              description,
              url: `${origin}${basePath}`,
            },
            {
              '@context': 'https://schema.org',
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
                {
                  '@type': 'ListItem',
                  position: 2,
                  name: 'Categories',
                  item: `${origin}/categories`,
                },
                {
                  '@type': 'ListItem',
                  position: 3,
                  name: category.name,
                  item: `${origin}${basePath}`,
                },
              ],
            },
          ]
        : null,
    });
  }
}
