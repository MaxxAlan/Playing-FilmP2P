export const movieDetailPath = (id: string | number, autoplay = false, episode?: number): string => {
  const params = new URLSearchParams();
  if (autoplay) params.set('autoplay', '1');
  if (episode !== undefined && Number.isSafeInteger(episode) && episode >= 1) params.set('episode', String(episode));
  const query = params.toString();
  return `/movie/${encodeURIComponent(String(id))}${query ? '?' + query : ''}`;
};

export function episodeIndex(value: string | null, count: number): number {
  if (!value || !/^\d+$/.test(value)) return 0;
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 1 && number <= count ? number - 1 : 0;
}

export const publicMovieUrl = (id: string | number, episode?: number): string =>
  'https://xemphimonline.vercel.app/#' + movieDetailPath(id, true, episode);
