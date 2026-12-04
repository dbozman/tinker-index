import { Component, computed, input } from '@angular/core';
import type { Provenance } from '@tinker-index/contracts';

import { formatProvenanceLabel } from '../../../core/formatters';

@Component({
  selector: 'app-provenance-badge',
  templateUrl: './provenance-badge.html',
  styleUrl: './provenance-badge.scss',
})
export class ProvenanceBadge {
  readonly provenance = input.required<Provenance>();

  readonly label = computed(() => formatProvenanceLabel(this.provenance()));
}
