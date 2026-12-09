export const profiles = {
  phone: { pageSize: 8, heroRotationMs: 0, posterWidth: 320, videoHeight: 480 },
  tablet: { pageSize: 12, heroRotationMs: 0, posterWidth: 640, videoHeight: 720 },
  desktop: { pageSize: 18, heroRotationMs: 12000, posterWidth: 960, videoHeight: 1080 },
} as const;
export type DeviceProfile = keyof typeof profiles;

export function resolveProfile(mode: string, width: number, touch: boolean): DeviceProfile {
  if (mode === 'ios' || mode === 'android') return 'phone';
  if (mode === 'ipad' || mode === 'android-tablet') return 'tablet';
  if (mode === 'phone' || mode === 'tablet' || mode === 'desktop') return mode;
  if (width < 600) return 'phone';
  if (touch && width < 1400) return 'tablet';
  return 'desktop';
}
export const deviceKind = resolveProfile(
  import.meta.env.MODE,
  typeof window === 'undefined' ? 1440 : (navigator.maxTouchPoints > 0 ? Math.min(window.screen.width || window.innerWidth, window.screen.height || window.innerHeight || window.innerWidth) : window.innerWidth),
  typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0,
);
export const deviceProfile = profiles[deviceKind];

export interface ConnectionHints { saveData?: boolean; effectiveType?: string; downlink?: number }
export function initialVideoCap(cap: number, hints?: ConnectionHints): number {
  if (hints?.saveData || ['slow-2g','2g'].includes(hints?.effectiveType ?? '') || (typeof hints?.downlink === 'number' && hints.downlink > 0 && hints.downlink < 1)) return Math.min(cap, 360);
  if (hints?.effectiveType === '3g' || (typeof hints?.downlink === 'number' && hints.downlink > 0 && hints.downlink < 3)) return Math.min(cap, 480);
  return cap;
}
export const networkHints = () => typeof navigator === 'undefined' ? undefined : (navigator as Navigator & { connection?: ConnectionHints }).connection;
