import type { TrailerResult } from '../model/trailer.ts';
import { YOUTUBE_VIDEO_ID_PATTERN } from '../lib/youtube.ts';

interface YouTubeSnippet {
  title?: string;
  thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
}

interface YouTubeItem {
  id?: { videoId?: string };
  snippet?: YouTubeSnippet;
}

export const searchYouTubeTrailers = async (
  query: string,
  movieYear?: number,
  apiKey?: string,
): Promise<TrailerResult[]> => {
  if (!query.trim()) return [];
  if (!apiKey?.trim()) throw new Error('YouTube API key is missing');
  const q = `${query} ${movieYear || ''} official trailer`.trim();
  const params = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    maxResults: '10',
    order: 'relevance',
    safeSearch: 'strict',
    videoEmbeddable: 'true',
    videoSyndicated: 'true',
    q,
    key: apiKey || '',
  });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`, { signal: controller.signal });
    if (!response.ok) throw new Error(`YouTube API returned ${response.status}`);

    const payload: { items?: YouTubeItem[] } = await response.json();
    const seen = new Set<string>();
    return (Array.isArray(payload.items) ? payload.items : [])
      .map((item) => {
        const id = item?.id?.videoId;
        if (typeof id !== 'string' || !YOUTUBE_VIDEO_ID_PATTERN.test(id)) return null;
        if (seen.has(id)) return null;
        seen.add(id);
        return {
          id,
          title: item?.snippet?.title || `${query} - Trailer`,
          thumbnailUrl:
            item?.snippet?.thumbnails?.high?.url ||
            item?.snippet?.thumbnails?.medium?.url ||
            `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
        } satisfies TrailerResult;
      })
      .filter((item): item is TrailerResult => item !== null);
  } finally {
    clearTimeout(timeout);
  }
};