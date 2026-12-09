import { describe, expect, it } from 'vitest';
import { getPlaybackEngine, highestStartLevel, hlsBufferPolicy, isHlsUrl, shouldDeferPlayback } from '../src/features/movies/lib/hlsPolicy';
describe('browser streaming policy', () => {
  it('prefers native Safari playback and uses MSE otherwise', () => {
    expect(getPlaybackEngine(true, true)).toBe('native');
    expect(getPlaybackEngine(true, false)).toBe('mse');
    expect(getPlaybackEngine(false, false)).toBe('native');
    expect(isHlsUrl('https://example.test/master.m3u8?token=1')).toBe(true);
  });
  it('bounds the mobile buffer and honors data saving', () => {
    expect(highestStartLevel([{height:720},{height:1080},{height:360}])).toBe(1);
    expect(highestStartLevel([{height:0}])).toBe(-1);
    expect(hlsBufferPolicy('phone').capLevelToPlayerSize).toBe(false);
    expect(hlsBufferPolicy('phone').autoStartLoad).toBe(false);
    expect(hlsBufferPolicy('phone').maxMaxBufferLength).toBe(24);
    expect(hlsBufferPolicy('tablet').backBufferLength).toBe(8);
    expect(hlsBufferPolicy('tablet').maxBufferLength).toBe(18);
    expect(hlsBufferPolicy('tablet').maxBufferSize).toBe(24*1024*1024);
    expect(hlsBufferPolicy('phone', true).maxBufferLength).toBe(8);
    expect(hlsBufferPolicy('desktop').maxMaxBufferLength).toBe(60);
    expect(hlsBufferPolicy('desktop', true).maxBufferSize).toBe(16*1024*1024);
  });
});

describe('deferred media', () => {
  it('does not mount a mobile player without watch intent', () => {
    expect(shouldDeferPlayback('phone',false)).toBe(true);
    expect(shouldDeferPlayback('tablet',false)).toBe(true);
    expect(shouldDeferPlayback('phone',true)).toBe(false);
    expect(shouldDeferPlayback('desktop',false)).toBe(false);
  });
});
