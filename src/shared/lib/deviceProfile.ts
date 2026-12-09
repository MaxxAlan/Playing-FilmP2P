import { DEFAULT_VIDEO_HEIGHT, resolvePlatform, lowMemoryAndroid, resourceLimits } from './deviceRuntime.ts';
export const profiles = {
  phone: { pageSize: 8, heroRotationMs: 0, posterWidth: 320, videoHeight: DEFAULT_VIDEO_HEIGHT },
  tablet: { pageSize: 12, heroRotationMs: 0, posterWidth: 640, videoHeight: DEFAULT_VIDEO_HEIGHT },
  desktop: { pageSize: 18, heroRotationMs: 12000, posterWidth: 960, videoHeight: DEFAULT_VIDEO_HEIGHT },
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
const touch = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
const width = typeof window === 'undefined' ? 1440 : touch ? Math.min(window.screen.width || window.innerWidth, window.screen.height || window.innerHeight || window.innerWidth) : window.innerWidth;
const mode = import.meta.env.MODE;
const memory = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory : undefined;
export const devicePlatform = resolvePlatform(mode, {width, touch, userAgent: typeof navigator === 'undefined' ? '' : navigator.userAgent, memory});
const explicit = ['phone','tablet','desktop','ios','android','ipad','android-tablet'].includes(mode);
const profileMode = explicit ? mode : devicePlatform === 'desktop' || devicePlatform === 'unknown' ? mode : devicePlatform;
export const deviceKind = resolveProfile(profileMode, width, touch);
export const constrainedDevice = lowMemoryAndroid(devicePlatform, memory);
export const deviceProfile = resourceLimits(profiles[deviceKind], constrainedDevice);

import type { ConnectionHints } from './networkPolicy.ts';
export { initialVideoCap } from './networkPolicy.ts';
export type { ConnectionHints } from './networkPolicy.ts';
export const networkHints = () => typeof navigator === 'undefined' ? undefined : (navigator as Navigator & { connection?: ConnectionHints }).connection;
