import { Component, computed, input, output } from '@angular/core';
import type { PaginationMeta } from '@tinker-index/contracts';

@Component({
  selector: 'app-pagination',
  templateUrl: './pagination.html',
  styleUrl: './pagination.scss',
})
export class Pagination {
  readonly meta = input.required<PaginationMeta>();
  readonly pageChange = output<number>();

  readonly pages = computed(() => {
    const { page, totalPages } = this.meta();
    if (totalPages <= 1) {
      return [];
    }

    const items: Array<number | 'ellipsis'> = [];
    const windowStart = Math.max(2, page - 1);
    const windowEnd = Math.min(totalPages - 1, page + 1);

    items.push(1);
    if (windowStart > 2) {
      items.push('ellipsis');
    }
    for (let current = windowStart; current <= windowEnd; current++) {
      items.push(current);
    }
    if (windowEnd < totalPages - 1) {
      items.push('ellipsis');
    }
    if (totalPages > 1) {
      items.push(totalPages);
    }

    return items;
  });

  goTo(targetPage: number): void {
    const { page, totalPages } = this.meta();
    if (targetPage < 1 || targetPage > totalPages || targetPage === page) {
      return;
    }
    this.pageChange.emit(targetPage);
  }
}
