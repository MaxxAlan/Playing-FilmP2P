import { describe, expect, it } from 'vitest';
import { selectVariant, posterSrcSet } from '../src/shared/lib/mediaVariants';
const variants = [{size:1080,url:'hd.mp4'},{size:480,url:'sd.mp4'},{size:720,url:'mid.mp4'}];
describe('media variants', () => {
  it('chooses the largest stream at or below the device cap', () => {
    expect(selectVariant(variants, 480)).toBe('sd.mp4');
    expect(selectVariant(variants, 720)).toBe('mid.mp4');
    expect(selectVariant(variants, 1080)).toBe('hd.mp4');
  });
  it('uses the smallest available stream if none match', () => {
    expect(selectVariant(variants, 360)).toBe('sd.mp4');
    expect(selectVariant(undefined, 480)).toBeUndefined();
  });
  it('caps image candidates even on high-DPR screens', () => {
    expect(posterSrcSet([{size:320,url:'small.webp'},{size:960,url:'large.webp'}],320)).toBe('small.webp 320w');
    expect(posterSrcSet([{size:640,url:'mid.webp'}],320)).toBe('mid.webp 640w');
  });
  it('builds responsive image candidates', () => {
    expect(posterSrcSet([{size:320,url:'small.webp'}])).toBe('small.webp 320w');
  });
});
