import { DOCUMENT } from '@angular/common';
import { RESPONSE_INIT, type ResponseInit } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { PUBLIC_RUNTIME_CONFIG } from './api-config';
import { SeoService } from './seo.service';

describe('SeoService', () => {
  it('emits index, follow and X-Robots-Tag when indexing is allowed and page is indexable', () => {
    const responseInit: ResponseInit = { status: 200, headers: new Headers() };

    TestBed.configureTestingModule({
      providers: [
        {
          provide: PUBLIC_RUNTIME_CONFIG,
          useValue: {
            publicApiBaseUrl: 'https://api.tinkerindex.io/api/v1',
            canonicalOrigin: 'https://tinkerindex.io',
            indexingAllowed: true,
          },
        },
        { provide: RESPONSE_INIT, useValue: responseInit },
      ],
    });

    const seo = TestBed.inject(SeoService);
    const doc = TestBed.inject(DOCUMENT);

    seo.apply({
      title: 'Electronics — Tinker Index',
      description: 'Browse electronics builds.',
      path: '/categories/electronics',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'Electronics </script><script>alert(1)</script>',
      },
    });

    expect(doc.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('index, follow');
    expect((responseInit.headers as Headers).get('X-Robots-Tag')).toBe('index, follow');
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://tinkerindex.io/categories/electronics',
    );
    const jsonLd = doc.querySelector('script[data-tinker-seo="json-ld"]')?.textContent ?? '';
    expect(jsonLd).not.toContain('</script>');
    expect(jsonLd).toContain('\\u003c/script>');
  });

  it('forces noindex, nofollow for demo or 404 pages even when indexing is allowed', () => {
    const responseInit: ResponseInit = { status: 200, headers: new Headers() };

    TestBed.configureTestingModule({
      providers: [
        {
          provide: PUBLIC_RUNTIME_CONFIG,
          useValue: {
            publicApiBaseUrl: 'https://api.tinkerindex.io/api/v1',
            canonicalOrigin: 'https://tinkerindex.io',
            indexingAllowed: true,
          },
        },
        { provide: RESPONSE_INIT, useValue: responseInit },
      ],
    });

    const seo = TestBed.inject(SeoService);
    const doc = TestBed.inject(DOCUMENT);

    seo.apply({
      title: 'Not found — Tinker Index',
      description: 'Missing page.',
      path: '/projects/missing',
      forceNoIndex: true,
      omitCanonical: true,
      statusCode: 404,
    });

    expect(responseInit.status).toBe(404);
    expect((responseInit.headers as Headers).get('X-Robots-Tag')).toBe('noindex, nofollow');
    expect(doc.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'noindex, nofollow',
    );
    expect(doc.querySelector('link[rel="canonical"]')).toBeNull();
  });

  it('emits noindex, follow on filtered catalog views when indexing is allowed', () => {
    const responseInit: ResponseInit = { status: 200, headers: new Headers() };

    TestBed.configureTestingModule({
      providers: [
        {
          provide: PUBLIC_RUNTIME_CONFIG,
          useValue: {
            publicApiBaseUrl: 'https://api.tinkerindex.io/api/v1',
            canonicalOrigin: 'https://tinkerindex.io',
            indexingAllowed: true,
          },
        },
        { provide: RESPONSE_INIT, useValue: responseInit },
      ],
    });

    const seo = TestBed.inject(SeoService);
    const doc = TestBed.inject(DOCUMENT);

    seo.apply({
      title: 'Projects — Tinker Index',
      description: 'Filtered catalog.',
      path: '/projects?category=electronics',
      indexable: false,
      follow: true,
    });

    expect(doc.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'noindex, follow',
    );
    expect((responseInit.headers as Headers).get('X-Robots-Tag')).toBe('noindex, follow');
  });
});
