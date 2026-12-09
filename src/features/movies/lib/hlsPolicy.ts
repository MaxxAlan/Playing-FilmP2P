import type { DeviceProfile } from '../../../shared/lib/deviceProfile.ts';
export const isHlsUrl = (url: string): boolean => /\.m3u8(?:[?#]|$)/i.test(url);
export function highestStartLevel(levels: readonly {height?: number}[]): number {
  let best = -1, height = 0;
  levels.forEach((level,index)=>{if(typeof level.height==='number' && level.height>height && level.height<=1080){height=level.height;best=index;}});
  return best;
}
export function hlsBufferPolicy(device: DeviceProfile, saveData = false) {
  const compact = device !== 'desktop' || saveData;
  return {
    enableWorker: true, capLevelToPlayerSize: false, autoStartLoad: false, startLevel: -1,
    maxBufferLength: saveData ? 8 : device === 'phone' ? 12 : device === 'tablet' ? 18 : 30,
    maxMaxBufferLength: saveData ? 16 : device === 'phone' ? 24 : device === 'tablet' ? 36 : 60,
    backBufferLength: compact ? 8 : 30,
    maxBufferSize: (saveData || device === 'phone' ? 16 : device === 'tablet' ? 24 : 40) * 1024 * 1024,
    abrEwmaDefaultEstimate: saveData ? 500000 : compact ? 1200000 : 2500000,
  };
}
export function getPlaybackEngine(hls: boolean, nativeHls: boolean): 'native' | 'mse' {
  return hls && !nativeHls ? 'mse' : 'native';
}

export const shouldDeferPlayback = (device: DeviceProfile, watchIntent: boolean): boolean => device !== 'desktop' && !watchIntent;
