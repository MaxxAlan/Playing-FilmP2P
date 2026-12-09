import { describe, expect, it } from 'vitest';
import { selectPlayback, captureResume, resumePosition } from '../src/features/movies/lib/playbackSelection';
import type { Movie } from '../src/features/movies/model/movie';
describe('adaptive playback selection', () => {
  const source: Pick<Movie,'hls'|'videoVariants'|'playback'> = {
    hls:{low:'low.m3u8',phone:'phone.m3u8',desktop:'desktop.m3u8'},
    videoVariants:[{size:720,url:'720.mp4'},{size:360,url:'360.mp4'}],
    playback:{kind:'drive',fileId:'legacy'},
  };
  it('uses a lower HLS tier if the preferred tier is absent', () => {
    expect(selectPlayback(source,720)).toEqual({kind:'direct',url:'phone.m3u8',format:'hls',fallbackUrl:'720.mp4'});
    expect(selectPlayback(source,360)).toEqual({kind:'direct',url:'low.m3u8',format:'hls',fallbackUrl:'360.mp4'});
  });
  it('chooses a suitable MP4 before an oversized stream', () => {
    expect(selectPlayback({hls:{desktop:'desktop.m3u8'},videoVariants:[{size:360,url:'360.mp4'}]},480)).toEqual({kind:'direct',url:'360.mp4',format:'video'});
    expect(selectPlayback({hls:{tablet:'tablet.m3u8'}},360)).toEqual({kind:'direct',url:'tablet.m3u8',format:'hls'});
    expect(selectPlayback({playback:source.playback},480)).toEqual(source.playback);
  });
  it('captures playback intent and clamps resume position', () => {
    expect(captureResume({currentTime:24,paused:false,ended:false})).toEqual({time:24,play:true});
    expect(captureResume({currentTime:24,paused:true,ended:false})).toEqual({time:24,play:false});
    expect(captureResume(null)).toEqual({time:0,play:false});
    expect(resumePosition(150,120)).toBe(119.9);
    expect(resumePosition(24,Infinity)).toBeUndefined();
  });
});

describe('economy playback', () => {
  it('prefers a capped HLS master and compatible MP4 fallback', () => {
    expect(selectPlayback({hls:{economy:'economy.m3u8',low:'low.m3u8'},videoVariants:[{size:240,url:'240.mp4'},{size:360,url:'360.mp4'}]},240)).toEqual({kind:'direct',url:'economy.m3u8',format:'hls',fallbackUrl:'240.mp4'});
  });
  it('retains legacy low HLS when economy assets do not exist', () => {
    expect(selectPlayback({hls:{low:'low.m3u8'},videoVariants:[{size:360,url:'360.mp4'}]},240)?.kind).toBe('direct');
    expect(selectPlayback({hls:{low:'low.m3u8'},videoVariants:[{size:360,url:'360.mp4'}]},240)).toMatchObject({url:'low.m3u8',format:'hls'});
  });
});

it('prefers native 1080p when available while retaining adaptive fallback', () => {
  const source = {hls:{fullhd:'fullhd.m3u8',desktop:'desktop.m3u8',economy:'economy.m3u8'}};
  expect(selectPlayback(source,1080,true)).toEqual({kind:'direct',url:'fullhd.m3u8',format:'hls',fallbackUrl:'desktop.m3u8'});
  expect(selectPlayback(source,1080,false)?.kind).toBe('direct');
  expect(selectPlayback(source,240,true)).toMatchObject({url:'economy.m3u8'});
});
