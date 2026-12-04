import { Component, OnInit, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { SeoService } from '../../core/seo.service';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink],
  templateUrl: './not-found.page.html',
  styleUrl: './not-found.page.scss',
})
export class NotFoundPage implements OnInit {
  private readonly seo = inject(SeoService);

  readonly heading = input('We could not find that page.');
  readonly message = input(
    'The project or category you requested may have moved, is not yet published, or does not exist.',
  );
  readonly path = input('/404');

  ngOnInit(): void {
    this.seo.apply({
      title: 'Page not found — Tinker Index',
      description: 'The requested Tinker Index page could not be found.',
      path: this.path(),
      forceNoIndex: true,
      omitCanonical: true,
      statusCode: 404,
    });
  }
}
