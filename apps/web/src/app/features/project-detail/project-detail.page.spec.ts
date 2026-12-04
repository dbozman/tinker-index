import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

import { API_BASE_URL, PUBLIC_RUNTIME_CONFIG } from '../../core/api-config';
import { SeoService } from '../../core/seo.service';
import { ProjectDetailPage } from './project-detail.page';

describe('ProjectDetailPage', () => {
  let fixture: ComponentFixture<ProjectDetailPage>;
  let http: HttpTestingController;
  let paramMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let seoSpy: { apply: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    paramMap$ = new BehaviorSubject(convertToParamMap({ slug: 'demo-led-shelf-lighting' }));
    seoSpy = { apply: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [ProjectDetailPage],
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
          useValue: { paramMap: paramMap$.asObservable() },
        },
        { provide: SeoService, useValue: seoSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProjectDetailPage);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('forces noindex and suppresses JSON-LD for demo projects', async () => {
    fixture.detectChanges();
    http.expectOne('http://localhost:3000/api/v1/projects/demo-led-shelf-lighting').flush({
      slug: 'demo-led-shelf-lighting',
      title: 'LED Shelf Lighting',
      summary: 'Warm under-shelf lighting.',
      category: { slug: 'electronics', name: 'Electronics' },
      tags: [{ slug: 'led', name: 'LED' }],
      difficulty: { value: 'BEGINNER', provenance: 'SOURCE_VERIFIED' },
      estimatedCost: { value: { amountCents: 2400, currency: 'USD' }, provenance: 'AI_ESTIMATED' },
      estimatedDuration: { value: { minutes: 90 }, provenance: 'AI_ESTIMATED' },
      creator: { name: 'Maker A', websiteUrl: 'https://example.com' },
      sourceUrl: 'https://example.com/project',
      isDemo: true,
      publishedAt: '2026-01-01T00:00:00.000Z',
      description: 'Step-by-step build.',
      source: {
        name: 'Example Source',
        websiteUrl: 'https://example.com',
        url: 'https://example.com/project',
      },
      mainImage: {
        url: null,
        attribution: null,
        license: null,
        rightsHolder: null,
      },
      materials: [{ slug: 'led-strip', name: 'LED Strip', quantity: '2', unit: 'm' }],
      tools: [{ slug: 'soldering-iron', name: 'Soldering Iron', optional: false }],
    });
    http
      .expectOne((r) => r.url.endsWith('/search'))
      .flush({
        data: [],
        meta: { page: 1, pageSize: 4, totalItems: 0, totalPages: 1 },
      });

    await fixture.whenStable();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('LED Shelf Lighting');
    expect(seoSpy.apply).toHaveBeenLastCalledWith(
      expect.objectContaining({
        path: '/projects/demo-led-shelf-lighting',
        forceNoIndex: true,
        jsonLd: null,
      }),
    );
  });

  it('sets HTTP 404 SEO metadata when project is not found', async () => {
    fixture.detectChanges();
    http
      .expectOne('http://localhost:3000/api/v1/projects/demo-led-shelf-lighting')
      .flush({ message: 'Not found' }, { status: 404, statusText: 'Not Found' });

    await fixture.whenStable();
    fixture.detectChanges();

    expect(seoSpy.apply).toHaveBeenLastCalledWith(
      expect.objectContaining({
        statusCode: 404,
        forceNoIndex: true,
        omitCanonical: true,
      }),
    );
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Project not found');
  });
});
