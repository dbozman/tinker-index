import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API_BASE_URL } from './api-config';
import { CatalogApiError, CatalogApiService } from './catalog-api.service';

describe('CatalogApiService', () => {
  let service: CatalogApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://localhost:3000/api/v1' },
      ],
    });

    service = TestBed.inject(CatalogApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('lists featured projects', () => {
    let received = false;
    service.listProjects(6).subscribe((response) => {
      received = true;
      expect(response.data).toHaveLength(1);
      expect(response.meta.totalItems).toBe(1);
    });

    const req = http.expectOne(
      (r) =>
        r.url === 'http://localhost:3000/api/v1/projects' &&
        r.params.get('pageSize') === '6' &&
        r.params.get('sort') === 'publishedAt_desc',
    );
    expect(req.request.method).toBe('GET');
    req.flush({
      data: [{ slug: 'demo-led-shelf-lighting' }],
      meta: { page: 1, pageSize: 6, totalItems: 1, totalPages: 1 },
    });
    expect(received).toBe(true);
  });

  it('searches projects with serialized filters', () => {
    service
      .searchProjects({
        q: 'esp32',
        category: 'electronics',
        difficulty: 'BEGINNER',
        maxCostCents: 3000,
        maxMinutes: 180,
        tools: ['soldering-iron', 'multimeter'],
        sort: 'estimatedCost_asc',
        page: 2,
        pageSize: 12,
      })
      .subscribe((response) => {
        expect(response.meta.page).toBe(2);
      });

    const req = http.expectOne(
      (r) =>
        r.url === 'http://localhost:3000/api/v1/search' &&
        r.params.get('q') === 'esp32' &&
        r.params.get('category') === 'electronics' &&
        r.params.get('difficulty') === 'BEGINNER' &&
        r.params.get('maxCostCents') === '3000' &&
        r.params.get('maxMinutes') === '180' &&
        r.params.get('tools') === 'soldering-iron,multimeter' &&
        r.params.get('sort') === 'estimatedCost_asc' &&
        r.params.get('page') === '2' &&
        r.params.get('pageSize') === '12',
    );
    req.flush({ data: [], meta: { page: 2, pageSize: 12, totalItems: 0, totalPages: 0 } });
  });

  it('fetches project detail, category detail, and tools', () => {
    service.getProjectBySlug('demo-led-shelf-lighting').subscribe((project) => {
      expect(project.slug).toBe('demo-led-shelf-lighting');
    });
    http
      .expectOne('http://localhost:3000/api/v1/projects/demo-led-shelf-lighting')
      .flush({ slug: 'demo-led-shelf-lighting' });

    service.getCategoryBySlug('electronics', 1, 12).subscribe((detail) => {
      expect(detail.category.slug).toBe('electronics');
    });
    http
      .expectOne(
        (r) =>
          r.url === 'http://localhost:3000/api/v1/categories/electronics' &&
          r.params.get('page') === '1' &&
          r.params.get('pageSize') === '12',
      )
      .flush({ category: { slug: 'electronics' }, projects: { data: [], meta: {} } });

    service.listTools().subscribe((tools) => {
      expect(tools[0]?.slug).toBe('3d-printer');
    });
    http
      .expectOne('http://localhost:3000/api/v1/tools')
      .flush([{ slug: '3d-printer', name: '3D printer', publishedProjectCount: 5 }]);
  });

  it('maps HTTP failures to CatalogApiError with HTTP status preserved', () => {
    let captured: CatalogApiError | null = null;
    service.getProjectBySlug('missing').subscribe({
      error: (err: unknown) => {
        captured = err as CatalogApiError;
      },
    });

    const req = http.expectOne('http://localhost:3000/api/v1/projects/missing');
    req.flush('not found', { status: 404, statusText: 'Not Found' });
    expect(captured).toBeInstanceOf(CatalogApiError);
    expect((captured as CatalogApiError | null)?.status).toBe(404);
  });
});
