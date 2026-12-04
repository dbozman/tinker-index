import {
  formatCostCents,
  formatDifficulty,
  formatDurationMinutes,
  formatProvenanceLabel,
  formatPublishedDate,
  sanitizeHttpUrl,
} from './formatters';

describe('formatters', () => {
  it('formats difficulty labels', () => {
    expect(formatDifficulty('BEGINNER')).toBe('Beginner');
    expect(formatDifficulty(null)).toBe('Not estimated');
  });

  it('formats currency from cents', () => {
    expect(formatCostCents(2400)).toBe('$24');
    expect(formatCostCents(2599)).toBe('$25.99');
    expect(formatCostCents(null)).toBe('Not estimated');
  });

  it('formats durations', () => {
    expect(formatDurationMinutes(45)).toBe('45 min');
    expect(formatDurationMinutes(60)).toBe('1 hr');
    expect(formatDurationMinutes(90)).toBe('1h 30m');
    expect(formatDurationMinutes(null)).toBe('Not estimated');
  });

  it('formats provenance labels and published dates', () => {
    expect(formatProvenanceLabel('SOURCE_VERIFIED')).toBe('Source verified');
    expect(formatProvenanceLabel('AI_ESTIMATED')).toBe('AI estimated');
    expect(formatProvenanceLabel('UNKNOWN')).toBe('Unknown provenance');
    expect(formatPublishedDate('2026-10-03T12:00:00.000Z')).toBe('Oct 3, 2026');
    expect(formatPublishedDate(null)).toBeNull();
  });

  it('sanitizes external URLs to http/https only', () => {
    expect(sanitizeHttpUrl('https://example.com/guide')).toBe('https://example.com/guide');
    expect(sanitizeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeHttpUrl('data:text/html,hi')).toBeNull();
    expect(sanitizeHttpUrl(null)).toBeNull();
  });
});
