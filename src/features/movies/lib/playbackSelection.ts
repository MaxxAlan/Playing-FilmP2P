import type { Episode, Movie, PlaybackSource } from '../model/movie.ts';

type Playable = Pick<Movie | Episode, 'playback' | 'videoVariants' | 'hls'>;
const tiers = [['economy',240],['low',360],['phone',480],['tablet',720],['desktop',1080]] as const;

/** Prefer adaptive streams within the cap, then MP4, then the smallest available stream. */
export function selectPlayback(active: Playable | undefined, cap: number, nativeFullHD = false): PlaybackSource | undefined {
  if (!active) return undefined;
  const variants = (active.videoVariants ?? []).filter(v => Number.isFinite(v.size) && v.size > 0 && v.url).sort((a,b)=>a.size-b.size);
  const eligible = variants.filter(v=>v.size<=cap);
  const within = tiers.filter(([key,height])=>height<=cap && active.hls?.[key]);
  const adaptive = within[within.length-1];
  const mp4 = eligible[eligible.length-1]?.url;
  if(nativeFullHD && cap>=1080 && active.hls?.fullhd) {
    const fallback = active.hls.desktop || mp4;
    return {kind:'direct',url:active.hls.fullhd,format:'hls',...(fallback && fallback!==active.hls.fullhd?{fallbackUrl:fallback}:{})};
  }
  if(adaptive) return {kind:'direct',url:active.hls![adaptive[0]]!,format:'hls',...(mp4?{fallbackUrl:mp4}:{})};
  if(mp4) return {kind:'direct',url:mp4,format:'video'};
  const smallest = tiers.find(([key])=>active.hls?.[key]);
  const first = variants[0];
  if(smallest && (!first || smallest[1]<=first.size)) return {kind:'direct',url:active.hls![smallest[0]]!,format:'hls',...(first?{fallbackUrl:first.url}:{})};
  return first ? {kind:'direct',url:first.url,format:'video'} : active.playback;
}

export interface ResumeState { time: number; play: boolean }
export function captureResume(video: Pick<HTMLVideoElement,'currentTime'|'paused'|'ended'> | null): ResumeState {
  return {time:video && Number.isFinite(video.currentTime) ? Math.max(0,video.currentTime) : 0,play:Boolean(video && !video.paused && !video.ended)};
}
export function resumePosition(time: number, duration: number): number | undefined {
  if (!Number.isFinite(time) || time<=0 || !Number.isFinite(duration) || duration<=0) return undefined;
  return Math.min(time,Math.max(0,duration-0.1));
}
