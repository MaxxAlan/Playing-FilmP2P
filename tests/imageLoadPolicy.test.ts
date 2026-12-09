import { describe, expect, it } from 'vitest';
import { posterObservationMargin } from '../src/shared/lib/imageLoadPolicy';
describe('mobile image discovery', () => {
  it('limits lazy-image discovery to a platform-specific near-viewport margin', () => {
    expect(posterObservationMargin('phone', false, 'lazy')).toBe('160px 0px');
    expect(posterObservationMargin('tablet', false, 'lazy')).toBe('240px 0px');
    expect(posterObservationMargin('phone', true, 'lazy')).toBe('64px 0px');
    expect(posterObservationMargin('tablet', true, 'lazy')).toBe('64px 0px');
  });
  it('never gates eager hero or desktop image discovery', () => {
    expect(posterObservationMargin('phone', true, 'eager')).toBeNull();
    expect(posterObservationMargin('desktop', false, 'lazy')).toBeNull();
  });
});
