import type { Movie } from '../model/movie.ts';

export const normalizeSearchText = (value: string): string =>
  value
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('vi')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export const getMovieSearchScore = (movie: Movie, rawQuery: string): number => {
  const query = normalizeSearchText(rawQuery);
  if (!query) return 1;

  const title = normalizeSearchText(movie.title);
  const genres = normalizeSearchText((movie.genre || []).join(' '));
  const summary = normalizeSearchText(movie.summary || '');
  const year = String(movie.year || '');
  const tokens = query.split(' ').filter(Boolean);
  const searchable = `${title} ${genres} ${summary} ${year}`;

  if (!tokens.every((token) => searchable.includes(token))) return 0;

  let score = 0;
  if (title === query) score += 80;
  if (title.startsWith(query)) score += 40;
  if (title.includes(query)) score += 25;
  if (genres.includes(query)) score += 12;
  if (year === query) score += 10;
  if (summary.includes(query)) score += 4;

  for (const token of tokens) {
    if (title.split(' ').some((word) => word.startsWith(token))) score += 5;
    if (genres.includes(token)) score += 2;
  }

  return score || 1;
};

export const canonicalizeGenres = (movies: Movie[]): Array<{ label: string; count: number }> => {
  const genres = new Map<string, { labels: Map<string, number>; count: number }>();

  for (const movie of movies) {
    for (const label of movie.genre || []) {
      const trimmed = label.trim();
      const key = normalizeSearchText(trimmed);
      if (!key) continue;
      const entry = genres.get(key) || { labels: new Map<string, number>(), count: 0 };
      entry.count += 1;
      entry.labels.set(trimmed, (entry.labels.get(trimmed) || 0) + 1);
      genres.set(key, entry);
    }
  }

  return Array.from(genres.values())
    .map((entry) => ({
      label: Array.from(entry.labels.entries()).sort((a, b) => b[1] - a[1])[0][0],
      count: entry.count,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'vi'));
};
