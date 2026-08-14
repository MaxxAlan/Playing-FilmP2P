export type PlaybackSource =
  | { kind: 'drive'; fileId: string }
  | { kind: 'direct'; url: string };

export interface SubtitleTrack {
  src: string;
  label: string;
  language: string;
  default?: boolean;
}

export interface Episode {
  title: string;
  playback?: PlaybackSource;
  subtitles?: SubtitleTrack[];
}

export interface Movie {
  id: string | number;
  title: string;
  posterUrl: string;
  summary?: string;
  genre?: string[];
  year?: number;
  playback?: PlaybackSource;
  episodes?: Episode[];
  trailerUrl?: string;
  rating?: number | null;
  duration?: string;
  category?: string;
  subtitles?: SubtitleTrack[];
}
