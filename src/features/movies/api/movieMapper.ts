import type { MediaVariant } from '../../../shared/lib/mediaVariants.ts';
import type { Episode, Movie, PlaybackSource, SubtitleTrack } from '../model/movie.ts';

export interface RawSubtitle {
  src?: string;
  url?: string;
  file?: string;
  label?: string;
  name?: string;
  language?: string;
  lang?: string;
  default?: boolean;
}

export type RawSubtitleValue = string | RawSubtitle[];

export interface RawEpisode {
  name: string;
  driveId?: string;
  videoVariants?: MediaVariant[];
  hls?: Partial<Record<'economy' | 'low' | 'phone' | 'tablet' | 'desktop' | 'fullhd', string>>;
  sub?: RawSubtitleValue;
  subtitles?: RawSubtitleValue;
}

export interface RawMovie {
  id: string | number;
  title: string;
  poster: string;
  posterVariants?: MediaVariant[];
  videoVariants?: MediaVariant[];
  hls?: Partial<Record<'economy' | 'low' | 'phone' | 'tablet' | 'desktop' | 'fullhd', string>>;
  desc?: string;
  genre?: string[];
  year?: number;
  driveId?: string;
  episodes?: RawEpisode[];
  trailerUrl?: string;
  rating?: number | null;
  duration?: string;
  category?: string;
  sub?: RawSubtitleValue;
  subtitles?: RawSubtitleValue;
}

export const normalizeSubtitles = (value?: RawSubtitleValue): SubtitleTrack[] => {
  if (typeof value === 'string') {
    const src = value.trim();
    return src ? [{ src, label: 'Tiếng Việt', language: 'vi', default: true }] : [];
  }

  if (!Array.isArray(value)) return [];

  return value.flatMap((track, index) => {
    const src = (track.src || track.url || track.file || '').trim();
    if (!src) return [];
    return [
      {
        src,
        label: track.label || track.name || `Phụ đề ${index + 1}`,
        language: track.language || track.lang || 'vi',
        default: track.default ?? index === 0,
      },
    ];
  });
};

export const mapPlaybackSource = (value?: string): PlaybackSource | undefined => {
  if (!value) return undefined;
  return /^https?:\/\//i.test(value)
    ? { kind: 'direct', url: value }
    : { kind: 'drive', fileId: value };
};

export const mapMovie = (raw: RawMovie): Movie => ({
  id: raw.id,
  title: raw.title,
  posterUrl: raw.poster,
  posterVariants: raw.posterVariants,
  videoVariants: raw.videoVariants,
  ...(raw.hls ? { hls: raw.hls } : {}),
  summary: raw.desc,
  genre: raw.genre,
  year: raw.year,
  playback: mapPlaybackSource(raw.driveId),
  episodes: raw.episodes?.map((ep): Episode => ({
    title: ep.name,
    playback: mapPlaybackSource(ep.driveId),
    ...(ep.videoVariants?.length ? { videoVariants: ep.videoVariants } : {}),
    ...(ep.hls ? { hls: ep.hls } : {}),
    subtitles: normalizeSubtitles(ep.subtitles ?? ep.sub),
  })),
  trailerUrl: raw.trailerUrl,
  rating: raw.rating,
  duration: raw.duration,
  category: raw.category,
  subtitles: normalizeSubtitles(raw.subtitles ?? raw.sub),
});