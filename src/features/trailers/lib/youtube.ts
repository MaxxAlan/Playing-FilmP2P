export const YOUTUBE_VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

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
  const normalizedQuery = /\btrailer\b/i.test(query)
    ? query
    : `${query} ${movieYear || ''} official trailer`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(normalizedQuery.trim())}`;
};

export const getConfiguredTrailer = (title: string, trailerUrl?: string) => {
  const id = extractYouTubeVideoId(trailerUrl);
  if (!id) return [];

  return [
    {
      id,
      title: `${title} - Trailer`,
      thumbnailUrl: `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
    },
  ];
};