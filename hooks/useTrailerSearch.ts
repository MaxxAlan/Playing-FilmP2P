import { useCallback, useRef, useState } from 'react';
import type { TrailerResult } from '../types';

const YOUTUBE_VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const trailerCache = new Map<string, TrailerResult[]>();

export const extractYouTubeVideoId = (value?: string | null): string | null => {
  const candidate = value?.trim();
  if (!candidate) return null;
  if (YOUTUBE_VIDEO_ID_PATTERN.test(candidate)) return candidate;

  try {
    const url = new URL(candidate);
    const hostname = url.hostname.replace(/^www\./, '');
    let videoId = '';

    if (hostname === 'youtu.be') {
      videoId = url.pathname.split('/').filter(Boolean)[0] || '';
    } else if (hostname === 'youtube.com' || hostname === 'm.youtube.com') {
      if (url.pathname === '/watch') {
        videoId = url.searchParams.get('v') || '';
      } else {
        const parts = url.pathname.split('/').filter(Boolean);
        if (['embed', 'shorts', 'live'].includes(parts[0])) {
          videoId = parts[1] || '';
        }
      }
    }

    return YOUTUBE_VIDEO_ID_PATTERN.test(videoId) ? videoId : null;
  } catch {
    return null;
  }
};

export const buildYouTubeSearchUrl = (query: string, movieYear?: number): string => {
  const normalizedQuery = /\btrailer\b/i.test(query) ? query : `${query} ${movieYear || ''} official trailer`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(normalizedQuery.trim())}`;
};

const getConfiguredTrailer = (title: string, trailerUrl?: string): TrailerResult[] => {
  const id = extractYouTubeVideoId(trailerUrl);
  if (!id) return [];

  return [{
    id,
    title: `${title} - Trailer`,
    thumbnailUrl: `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
  }];
};

export const useTrailerSearch = () => {
  const [trailers, setTrailers] = useState<TrailerResult[]>([]);
  const [activeTrailer, setActiveTrailer] = useState<TrailerResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const currentSearchRef = useRef<string | null>(null);
  const requestIdRef = useRef(0);

  const youtubeApiKey = ((import.meta as any).env?.VITE_YOUTUBE_API_KEY || '').trim();
  const canSearchInApp = Boolean(youtubeApiKey);

  const searchTrailers = useCallback(async (
    query: string,
    movieYear?: number,
    trailerUrl?: string,
  ) => {
    const configured = getConfiguredTrailer(query, trailerUrl);
    if (configured.length > 0) {
      requestIdRef.current += 1;
      setTrailers(configured);
      setActiveTrailer(configured[0]);
      setError(null);
      setIsLoading(false);
      return;
    }

    const searchQuery = `${query} ${movieYear || ''}`.trim();
    if (!searchQuery) return;

    if (!youtubeApiKey) {
      requestIdRef.current += 1;
      setTrailers([]);
      setActiveTrailer(null);
      setError('Phim này chưa có trailer được xác minh trong dữ liệu.');
      setIsLoading(false);
      return;
    }

    if (currentSearchRef.current === searchQuery) return;

    const cached = trailerCache.get(searchQuery);
    if (cached) {
      setTrailers(cached);
      setActiveTrailer(cached[0] || null);
      setError(cached.length > 0 ? null : 'Không tìm thấy trailer phù hợp.');
      return;
    }

    const requestId = ++requestIdRef.current;
    currentSearchRef.current = searchQuery;
    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        part: 'snippet',
        type: 'video',
        maxResults: '10',
        order: 'relevance',
        safeSearch: 'strict',
        videoEmbeddable: 'true',
        q: `${query} ${movieYear || ''} official trailer`.trim(),
        key: youtubeApiKey,
      });
      const response = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`);
      if (!response.ok) throw new Error(`YouTube API returned ${response.status}`);

      const payload = await response.json();
      const results: TrailerResult[] = (Array.isArray(payload.items) ? payload.items : [])
        .map((item: any) => {
          const id = item?.id?.videoId;
          if (!YOUTUBE_VIDEO_ID_PATTERN.test(id || '')) return null;
          return {
            id,
            title: item?.snippet?.title || `${query} - Trailer`,
            thumbnailUrl: item?.snippet?.thumbnails?.high?.url
              || item?.snippet?.thumbnails?.medium?.url
              || `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
          } satisfies TrailerResult;
        })
        .filter((item: TrailerResult | null): item is TrailerResult => item !== null);

      trailerCache.set(searchQuery, results);
      if (requestId === requestIdRef.current) {
        setTrailers(results);
        setActiveTrailer(results[0] || null);
        setError(results.length > 0 ? null : 'Không tìm thấy trailer phù hợp.');
      }
    } catch (searchError) {
      console.warn('YouTube trailer search failed:', searchError);
      if (requestId === requestIdRef.current) {
        setTrailers([]);
        setActiveTrailer(null);
        setError('Không thể tải trailer lúc này. Bạn vẫn có thể tìm trực tiếp trên YouTube.');
      }
    } finally {
      if (requestId === requestIdRef.current) setIsLoading(false);
      if (currentSearchRef.current === searchQuery) currentSearchRef.current = null;
    }
  }, [youtubeApiKey]);

  const searchTrailer = useCallback((movieTitle: string, movieYear?: number, trailerUrl?: string) => {
    searchTrailers(movieTitle, movieYear, trailerUrl);
  }, [searchTrailers]);

  return {
    trailerId: activeTrailer?.id || trailers[0]?.id || null,
    trailers,
    activeTrailer,
    setActiveTrailer,
    isLoading,
    error,
    canSearchInApp,
    searchTrailer,
    searchTrailers,
  };
};
