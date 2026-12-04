import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import type { CategorySummary } from '@tinker-index/contracts';

import { CatalogApiError, CatalogApiService } from '../../core/catalog-api.service';
import { SeoService } from '../../core/seo.service';
import { Breadcrumbs, type BreadcrumbItem } from '../../shared/ui/breadcrumbs/breadcrumbs';
import { CategoryCard } from '../../shared/ui/category-card/category-card';

@Component({
  selector: 'app-categories-page',
  imports: [RouterLink, Breadcrumbs, CategoryCard],
  templateUrl: './categories.page.html',
  styleUrl: './categories.page.scss',
})
export class CategoriesPage implements OnInit {
  private readonly catalogApi = inject(CatalogApiService);
  private readonly seo = inject(SeoService);
  private readonly destroyRef = inject(DestroyRef);

  readonly breadcrumbs: BreadcrumbItem[] = [{ label: 'Home', link: '/' }, { label: 'Categories' }];

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly categories = signal<CategorySummary[]>([]);

  ngOnInit(): void {
    const origin = this.seo.canonicalOrigin;
    this.seo.apply({
      title: 'Project Categories — Tinker Index',
      description:
        'Explore DIY project categories across electronics, woodworking, 3D printing, CNC machining, robotics, and home improvement.',
      path: '/categories',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'Tinker Index Categories',
          url: `${origin}/categories`,
          description:
            'Explore DIY project categories across electronics, woodworking, 3D printing, CNC machining, robotics, and home improvement.',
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
          ],
        },
      ],
    });

    this.catalogApi
      .listCategories()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.categories.set(list);
          this.loading.set(false);
          this.error.set(null);
        },
        error: (err: unknown) => {
          this.loading.set(false);
          this.error.set(err instanceof Error ? err.message : 'Unable to load categories.');
          if (err instanceof CatalogApiError && (err.status === 0 || err.status >= 500)) {
            this.seo.apply({
              title: 'Categories unavailable — Tinker Index',
              description: 'Categories are temporarily unavailable.',
              path: '/categories',
              forceNoIndex: true,
              omitCanonical: true,
              statusCode: 503,
            });
          }
        },
      });
  }
}
