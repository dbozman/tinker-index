import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { PUBLIC_RUNTIME_CONFIG } from '../../core/api-config';
import { SeoService } from '../../core/seo.service';
import { NotFoundPage } from './not-found.page';

describe('NotFoundPage', () => {
  let fixture: ComponentFixture<NotFoundPage>;
  let seoSpy: { apply: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    seoSpy = { apply: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [NotFoundPage],
      providers: [
        provideRouter([]),
        {
          provide: PUBLIC_RUNTIME_CONFIG,
          useValue: {
            publicApiBaseUrl: 'http://localhost:3000/api/v1',
            canonicalOrigin: 'https://tinkerindex.io',
            indexingAllowed: true,
          },
        },
        { provide: SeoService, useValue: seoSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(NotFoundPage);
  });

  it('sets HTTP 404 and noindex without canonical link', () => {
    fixture.detectChanges();
    expect(seoSpy.apply).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 404,
        forceNoIndex: true,
        omitCanonical: true,
      }),
    );
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('404');
  });
});
