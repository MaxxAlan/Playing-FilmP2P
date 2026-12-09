import type { DeviceProfile } from '../../../shared/lib/deviceProfile.ts';
export const isHlsUrl = (url: string): boolean => /\.m3u8(?:[?#]|$)/i.test(url);
export function hlsBufferPolicy(device: DeviceProfile, saveData = false) {
  const compact = device !== 'desktop' || saveData;
  return {
    enableWorker: true, capLevelToPlayerSize: true, startLevel: -1,
    maxBufferLength: compact ? 12 : 30,
    maxMaxBufferLength: compact ? 24 : 60,
    backBufferLength: compact ? 8 : 30,
    maxBufferSize: (compact ? 16 : 40) * 1024 * 1024,
    abrEwmaDefaultEstimate: saveData ? 500000 : compact ? 1200000 : 2500000,
  };
}
export function getPlaybackEngine(hls: boolean, nativeHls: boolean): 'native' | 'mse' {
  return hls && !nativeHls ? 'mse' : 'native';
}
