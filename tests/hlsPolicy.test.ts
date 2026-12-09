import { describe, expect, it } from 'vitest';
import { getPlaybackEngine, hlsBufferPolicy, isHlsUrl } from '../src/features/movies/lib/hlsPolicy';
describe('browser streaming policy', () => {
  it('prefers native Safari playback and uses MSE otherwise', () => {
    expect(getPlaybackEngine(true, true)).toBe('native');
    expect(getPlaybackEngine(true, false)).toBe('mse');
    expect(getPlaybackEngine(false, false)).toBe('native');
    expect(isHlsUrl('https://example.test/master.m3u8?token=1')).toBe(true);
  });
  it('bounds the mobile buffer and honors data saving', () => {
    expect(hlsBufferPolicy('phone').maxMaxBufferLength).toBe(24);
    expect(hlsBufferPolicy('tablet').backBufferLength).toBe(8);
    expect(hlsBufferPolicy('desktop').maxMaxBufferLength).toBe(60);
    expect(hlsBufferPolicy('desktop', true).maxBufferSize).toBe(16*1024*1024);
  });
});
