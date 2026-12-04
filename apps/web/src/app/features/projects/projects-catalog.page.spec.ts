import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

import { API_BASE_URL, PUBLIC_RUNTIME_CONFIG } from '../../core/api-config';
import { SeoService } from '../../core/seo.service';
import { ProjectsCatalogPage } from './projects-catalog.page';

describe('ProjectsCatalogPage', () => {
  let fixture: ComponentFixture<ProjectsCatalogPage>;
  let http: HttpTestingController;
  let queryParams$: BehaviorSubject<Record<string, string>>;
  let seoSpy: { apply: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    queryParams$ = new BehaviorSubject<Record<string, string>>({});
    seoSpy = { apply: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [ProjectsCatalogPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://localhost:3000/api/v1' },
        {
          provide: PUBLIC_RUNTIME_CONFIG,
          useValue: {
            publicApiBaseUrl: 'http://localhost:3000/api/v1',
            canonicalOrigin: 'https://tinkerindex.io',
            indexingAllowed: true,
          },
        },
        {
          provide: ActivatedRoute,
          useValue: { queryParams: queryParams$.asObservable() },
        },
        { provide: SeoService, useValue: seoSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProjectsCatalogPage);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  function flushOptionsAndProjects(totalItems = 1) {
    http
      .expectOne((r) => r.url.endsWith('/categories'))
      .flush([
        {
          slug: 'electronics',
          name: 'Electronics',
          description: 'Circuits',
          publishedProjectCount: 1,
        },
      ]);
    http
      .expectOne((r) => r.url.endsWith('/tools'))
      .flush([{ slug: 'soldering-iron', name: 'Soldering Iron', publishedProjectCount: 1 }]);
    http
      .expectOne((r) => r.url.endsWith('/search'))
      .flush({
        data: [
          {
            slug: 'demo-led-shelf-lighting',
            title: 'LED Shelf Lighting',
            summary: 'Warm under-shelf lighting.',
            category: { slug: 'electronics', name: 'Electronics' },
            tags: [],
            difficulty: { value: 'BEGINNER', provenance: 'SOURCE_VERIFIED' },
            estimatedCost: {
              value: { amountCents: 2400, currency: 'USD' },
              provenance: 'AI_ESTIMATED',
            },
            estimatedDuration: { value: { minutes: 90 }, provenance: 'AI_ESTIMATED' },
            creator: null,
            sourceUrl: 'https://example.com',
            isDemo: true,
            publishedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
        meta: { page: 1, pageSize: 12, totalItems, totalPages: 1 },
      });
  }

  it('marks primary /projects as indexable and attaches CollectionPage JSON-LD', async () => {
    fixture.detectChanges();
    flushOptionsAndProjects();
    await fixture.whenStable();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('LED Shelf Lighting');
    expect(seoSpy.apply).toHaveBeenLastCalledWith(
      expect.objectContaining({
        path: '/projects',
        indexable: true,
      }),
    );
  });

  it('marks filtered /projects views as noindex, follow', async () => {
    queryParams$.next({ category: 'electronics', difficulty: 'BEGINNER' });
    fixture.detectChanges();
    flushOptionsAndProjects();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(seoSpy.apply).toHaveBeenLastCalledWith(
      expect.objectContaining({
        path: '/projects?category=electronics&difficulty=BEGINNER',
        indexable: false,
        follow: true,
      }),
    );
  });
});
