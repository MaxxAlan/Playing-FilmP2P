import { useCallback, useRef, useState } from 'react';
import type { TrailerResult } from '../model/trailer.ts';
import { getConfiguredTrailer } from '../lib/youtube.ts';
import { searchYouTubeTrailers } from '../api/youtubeClient.ts';

const trailerCache = new Map<string, TrailerResult[]>();

export const useTrailerSearch = () => {
  const [trailers, setTrailers] = useState<TrailerResult[]>([]);
  const [activeTrailer, setActiveTrailer] = useState<TrailerResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const currentSearchRef = useRef<string | null>(null);
  const requestIdRef = useRef(0);

  const youtubeApiKey = (import.meta.env.VITE_YOUTUBE_API_KEY || '').trim();
  const canSearchInApp = Boolean(youtubeApiKey);

  const searchTrailers = useCallback(
    async (query: string, movieYear?: number, trailerUrl?: string) => {
      const configured = getConfiguredTrailer(query, trailerUrl);
      if (configured.length > 0) {
        requestIdRef.current += 1;
        currentSearchRef.current = null;
        setTrailers(configured);
        setActiveTrailer(configured[0]);
        setError(null);
        setIsLoading(false);
        return;
      }

      const searchQuery = `${query} ${movieYear || ''}`.trim();
      if (!query.trim()) {
        requestIdRef.current += 1;
        currentSearchRef.current = null;
        setTrailers([]);
        setActiveTrailer(null);
        setError(null);
        setIsLoading(false);
        return;
      }

      if (!youtubeApiKey) {
        requestIdRef.current += 1;
        currentSearchRef.current = null;
        setTrailers([]);
        setActiveTrailer(null);
        setError('Phim này chưa có trailer được xác minh trong dữ liệu.');
        setIsLoading(false);
        return;
      }

      if (currentSearchRef.current === searchQuery) return;

      const cached = trailerCache.get(searchQuery);
      if (cached) {
        requestIdRef.current += 1;
        currentSearchRef.current = null;
        setIsLoading(false);
        setTrailers(cached);
        setActiveTrailer(cached[0] || null);
        setError(cached.length > 0 ? null : 'Không tìm thấy trailer phù hợp.');
        return;
      }

      const requestId = ++requestIdRef.current;
      currentSearchRef.current = searchQuery;
      setIsLoading(true);
      setTrailers([]);
      setActiveTrailer(null);
      setError(null);

      try {
        const results = await searchYouTubeTrailers(query, movieYear, youtubeApiKey);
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
        if (requestId === requestIdRef.current) {
          setIsLoading(false);
          currentSearchRef.current = null;
        }
      }
    },
    [youtubeApiKey],
  );

  const searchTrailer = useCallback(
    (movieTitle: string, movieYear?: number, trailerUrl?: string) => {
      searchTrailers(movieTitle, movieYear, trailerUrl);
    },
    [searchTrailers],
  );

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