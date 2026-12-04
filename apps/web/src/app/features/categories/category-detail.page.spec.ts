import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

import { API_BASE_URL, PUBLIC_RUNTIME_CONFIG } from '../../core/api-config';
import { SeoService } from '../../core/seo.service';
import { CategoryDetailPage } from './category-detail.page';

describe('CategoryDetailPage', () => {
  let fixture: ComponentFixture<CategoryDetailPage>;
  let http: HttpTestingController;
  let paramMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let queryParams$: BehaviorSubject<Record<string, string>>;
  let seoSpy: { apply: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    paramMap$ = new BehaviorSubject(convertToParamMap({ slug: 'electronics' }));
    queryParams$ = new BehaviorSubject<Record<string, string>>({});
    seoSpy = { apply: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [CategoryDetailPage],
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
          useValue: {
            paramMap: paramMap$.asObservable(),
            queryParams: queryParams$.asObservable(),
          },
        },
        { provide: SeoService, useValue: seoSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CategoryDetailPage);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('renders category detail and sets 404 when category is missing', async () => {
    fixture.detectChanges();
    http.expectOne('http://localhost:3000/api/v1/categories').flush([]);
    http
      .expectOne((r) => r.url.endsWith('/categories/electronics'))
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
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Category not found');
  });
});
