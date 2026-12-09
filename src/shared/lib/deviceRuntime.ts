export type Platform = 'ios' | 'android' | 'ipad' | 'android-tablet' | 'desktop' | 'unknown';
export interface DeviceHints { width: number; touch: boolean; userAgent: string; memory?: number }
export function resolvePlatform(mode: string, hints: DeviceHints): Platform {
  if (mode === 'ios' || mode === 'android' || mode === 'ipad' || mode === 'android-tablet' || mode === 'desktop') return mode;
  const ua = hints.userAgent;
  if (/iPad/i.test(ua) || (/Macintosh/i.test(ua) && hints.touch)) return 'ipad';
  if (/iPhone|iPod/i.test(ua)) return 'ios';
  if (/Android/i.test(ua)) return !/Mobile/i.test(ua) || hints.width >= 600 ? 'android-tablet' : 'android';
  return hints.touch ? 'unknown' : 'desktop';
}
export function lowMemoryAndroid(platform: Platform, memory?: number): boolean {
  return (platform === 'android' || platform === 'android-tablet') && typeof memory === 'number' && Number.isFinite(memory) && memory > 0 && memory <= 2;
}
export function resourceLimits<T extends {pageSize: number; posterWidth: number; videoHeight: number}>(profile: T, constrained: boolean) {
  if (!constrained) return profile;
  return {...profile, pageSize: Math.min(profile.pageSize, 6), posterWidth: Math.min(profile.posterWidth, 320), videoHeight: Math.min(profile.videoHeight, 360)};
}
