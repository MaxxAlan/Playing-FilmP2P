// File: maxxalan/playing-filmp2p/Playing-FilmP2P-main/hooks/useMovies.ts

import { useState, useEffect } from 'react';
import type { Movie, SubtitleTrack } from '../types';

let cachedMovies: Movie[] = [];

// Interface for the raw movie data structure from the JSON API
interface RawSubtitle {
  src?: string;
  url?: string;
  file?: string;
  label?: string;
  name?: string;
  language?: string;
  lang?: string;
  default?: boolean;
}

type RawSubtitleValue = string | RawSubtitle[];

interface RawEpisode {
  name: string;
  driveId: string;
  sub?: RawSubtitleValue;
  subtitles?: RawSubtitleValue;
}

interface RawMovie {
  id: string | number;
  title: string;
  poster: string;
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

const normalizeSubtitles = (value?: RawSubtitleValue): SubtitleTrack[] => {
  if (typeof value === 'string') {
    const src = value.trim();
    return src
      ? [{ src, label: 'Tiếng Việt', language: 'vi', default: true }]
      : [];
  }

  if (!Array.isArray(value)) return [];

  return value.flatMap((track, index) => {
    const src = (track.src || track.url || track.file || '').trim();
    if (!src) return [];
    return [{
      src,
      label: track.label || track.name || `Phụ đề ${index + 1}`,
      language: track.language || track.lang || 'vi',
      default: track.default ?? index === 0,
    }];
  });
};

export const useMovies = () => {
  const [movies, setMovies] = useState<Movie[]>(cachedMovies);
  const [isLoading, setIsLoading] = useState<boolean>(!cachedMovies.length);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (cachedMovies.length > 0) {
      return;
    }

    const fetchMovies = async () => {
      try {
        // FIX 1: Đã sửa URL fetch JSON thô của GitHub bằng cách loại bỏ '/refs/heads/'.
        const response = await fetch('https://raw.githubusercontent.com/crytals-sc/json-link/main/movies.json');
        if (!response.ok) {
          throw new Error('Failed to fetch movie data');
        }
        const rawData: RawMovie[] = await response.json();
        
        // Map the raw data from the API to the internal Movie interface used by the application
        const formattedMovies: Movie[] = rawData.map(movie => ({
          id: movie.id,
          title: movie.title,
          posterUrl: movie.poster, // Map 'poster' to 'posterUrl'
          summary: movie.desc,     // Map 'desc' to 'summary'
          genre: movie.genre,
          year: movie.year,
          driveUrl: movie.driveId, // Map 'driveId' to 'driveUrl' for single movies
          episodes: movie.episodes?.map(ep => ({
            title: ep.name,        // Map episode 'name' to 'title'
            driveUrl: ep.driveId,  // Map episode 'driveId' to 'driveUrl'
            subtitles: normalizeSubtitles(ep.subtitles ?? ep.sub),
          })),
          trailerUrl: movie.trailerUrl,
          rating: movie.rating,
          duration: movie.duration,
          category: movie.category,
          subtitles: normalizeSubtitles(movie.subtitles ?? movie.sub),
        }));

        cachedMovies = formattedMovies;
        setMovies(formattedMovies);
      } catch (e) {
        setError(e as Error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchMovies();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { movies, isLoading, error };
};
