import { describe, expect, it } from 'vitest';
import { resolveProfile, profiles } from '../src/shared/lib/deviceProfile';
describe('device builds', () => {
  it('honors explicit build profiles', () => {
    expect(resolveProfile('phone', 1600, false)).toBe('phone');
    expect(resolveProfile('tablet', 375, true)).toBe('tablet');
    expect(resolveProfile('ios', 844, true)).toBe('phone');
    expect(resolveProfile('android', 844, true)).toBe('phone');
    expect(resolveProfile('ipad', 390, true)).toBe('tablet');
    expect(resolveProfile('android-tablet', 390, true)).toBe('tablet');
  });
  it('detects small screens and touch tablets', () => {
    expect(resolveProfile('production', 390, true)).toBe('phone');
    expect(resolveProfile('production', 1024, true)).toBe('tablet');
    expect(resolveProfile('production', 1440, false)).toBe('desktop');
    expect(resolveProfile('production', 810, true)).toBe('tablet');
    expect(Object.values(profiles).map(p=>p.videoHeight)).toEqual([1080,1080,1080]);
    expect(profiles.phone.pageSize).toBeLessThan(profiles.desktop.pageSize);
  });
});
