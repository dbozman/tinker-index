import { DOCUMENT } from '@angular/common';
import { Injectable, RESPONSE_INIT, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

import { PUBLIC_RUNTIME_CONFIG } from './api-config';

export interface PageSeo {
  title: string;
  description: string;
  path: string;
  type?: string;
  indexable?: boolean;
  follow?: boolean;
  forceNoIndex?: boolean;
  omitCanonical?: boolean;
  statusCode?: number;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>> | null;
}

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);
  private readonly runtimeConfig = inject(PUBLIC_RUNTIME_CONFIG);
  private readonly responseInit = inject(RESPONSE_INIT, { optional: true });

  get canonicalOrigin(): string {
    return this.runtimeConfig.canonicalOrigin;
  }

  get indexingAllowed(): boolean {
    return this.runtimeConfig.indexingAllowed;
  }

  apply(page: PageSeo): void {
    const canonicalUrl = `${this.runtimeConfig.canonicalOrigin}${page.path}`;
    const robotsContent = this.resolveRobotsDirective(page);

    this.title.setTitle(page.title);
    this.meta.updateTag({ name: 'description', content: page.description });
    this.meta.updateTag({ name: 'robots', content: robotsContent });

    this.meta.updateTag({ property: 'og:title', content: page.title });
    this.meta.updateTag({ property: 'og:description', content: page.description });
    this.meta.updateTag({ property: 'og:type', content: page.type ?? 'website' });
    this.meta.updateTag({ property: 'og:url', content: canonicalUrl });
    this.meta.updateTag({ property: 'og:site_name', content: 'Tinker Index' });

    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    this.meta.updateTag({ name: 'twitter:title', content: page.title });
    this.meta.updateTag({ name: 'twitter:description', content: page.description });

    if (page.omitCanonical) {
      this.removeCanonical();
    } else {
      this.setCanonical(canonicalUrl);
    }

    this.setJsonLd(page.jsonLd ?? null);
    this.applyResponseInit(robotsContent, page.statusCode);
  }

  private resolveRobotsDirective(page: PageSeo): string {
    if (!this.runtimeConfig.indexingAllowed || page.forceNoIndex) {
      return 'noindex, nofollow';
    }
    if (page.indexable === false) {
      return page.follow === false ? 'noindex, nofollow' : 'noindex, follow';
    }
    return 'index, follow';
  }

  private applyResponseInit(robotsContent: string, statusCode?: number): void {
    if (!this.responseInit) {
      return;
    }

    if (statusCode !== undefined) {
      this.responseInit.status = statusCode;
    }

    const headers = this.responseInit.headers;
    if (headers instanceof Headers) {
      headers.set('X-Robots-Tag', robotsContent);
    } else if (Array.isArray(headers)) {
      const filtered = headers.filter(([key]) => key.toLowerCase() !== 'x-robots-tag');
      filtered.push(['X-Robots-Tag', robotsContent]);
      this.responseInit.headers = filtered;
    } else {
      this.responseInit.headers = {
        ...(headers ?? {}),
        'X-Robots-Tag': robotsContent,
      };
    }
  }

  private setCanonical(url: string): void {
    const head = this.document.head;
    let link = head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', 'canonical');
      head.appendChild(link);
    }
    link.setAttribute('href', url);
  }

  private removeCanonical(): void {
    this.document.head.querySelector('link[rel="canonical"]')?.remove();
  }

  private setJsonLd(
    payload: Record<string, unknown> | Array<Record<string, unknown>> | null,
  ): void {
    const head = this.document.head;
    const existing = head.querySelector('script[data-tinker-seo="json-ld"]');

    if (!payload || (Array.isArray(payload) && payload.length === 0)) {
      existing?.remove();
      return;
    }

    const serialized = JSON.stringify(payload).replace(/</g, '\\u003c');
    const script = existing ?? this.document.createElement('script');
    script.setAttribute('type', 'application/ld+json');
    script.setAttribute('data-tinker-seo', 'json-ld');
    script.textContent = serialized;
    if (!existing) {
      head.appendChild(script);
    }
  }
}
