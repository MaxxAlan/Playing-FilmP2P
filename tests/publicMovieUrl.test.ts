import { describe, expect, it } from 'vitest';
import { episodeIndex, movieDetailPath, publicMovieUrl } from '../src/features/movies/lib/movieRoutes';
describe('public watch links', () => {
  it('keeps the public origin and selected episode', () => {
    expect(publicMovieUrl('demo', 3)).toBe('https://xemphimonline.vercel.app/#/movie/demo?autoplay=1&episode=3');
    expect(movieDetailPath('a/b', true)).toBe('/movie/a%2Fb?autoplay=1');
    expect(movieDetailPath(42)).toBe('/movie/42');
  });
  it('rejects out of range or malformed episode indices', () => {
    for (const value of [null,'0','-1','2.5','5','NaN','1e1']) expect(episodeIndex(value, 4)).toBe(0);
    expect(episodeIndex('4', 4)).toBe(3);
  });
});
