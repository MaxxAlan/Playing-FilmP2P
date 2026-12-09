import { describe, expect, it } from 'vitest';
import { initialVideoCap } from '../src/shared/lib/deviceProfile';
describe('initial bitrate policy', () => {
  it('limits slow or metered connections', () => {
    expect(initialVideoCap(1080, { saveData: true })).toBe(240);
    expect(initialVideoCap(720, { downlink: 1.2 })).toBe(360);
    expect(initialVideoCap(720, { effectiveType: '2g' })).toBe(240);
    expect(initialVideoCap(720, { effectiveType: '3g' })).toBe(480);
    expect(initialVideoCap(480, { downlink: 0.8 })).toBe(240);
  });
  it('retains device cap when hints are absent or fast', () => {
    expect(initialVideoCap(720)).toBe(720);
    expect(initialVideoCap(480, { downlink: 100 })).toBe(480);
  });
});
