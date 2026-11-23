import { Component, input } from '@angular/core';

@Component({
  selector: 'app-brand-spark',
  template: `
    <span
      class="brand-mark"
      [class.brand-mark--lg]="size() === 'lg'"
      aria-hidden="true"
      >✳</span
    >
  `,
  styles: `
    :host {
      display: inline-flex;
      line-height: 0;
    }

    .brand-mark {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 34px;
      height: 34px;
      border-radius: 9px;
      background: var(--color-brand-lime);
      color: var(--color-brand-forest);
      font-family: var(--font-display);
      font-size: 1.05rem;
      font-weight: 700;
      line-height: 1;
      flex-shrink: 0;
      user-select: none;
    }

    .brand-mark--lg {
      width: 2.5rem;
      height: 2.5rem;
      border-radius: 0.65rem;
      font-size: 1.2rem;
    }
  `,
})
export class BrandSpark {
  readonly size = input<'sm' | 'lg'>('sm');
}
