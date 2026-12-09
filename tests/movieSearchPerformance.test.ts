import { describe, expect, it } from 'vitest';
import { createMovieScorer, getMovieSearchScore } from '../src/features/movies/lib/movieSearch';
import type { Movie } from '../src/features/movies/model/movie';
describe('cached search scoring',()=>{
  const movie: Movie={id:1,title:'Đường phố',posterUrl:'poster.webp',genre:['Hành động'],summary:'Phiêu lưu',year:2024};
  it('preserves accent insensitive and multi-token relevance',()=>{
    expect(createMovieScorer('duong pho')(movie)).toBe(155);
    expect(createMovieScorer('hanh dong 2024')(movie)).toBeGreaterThan(0);
    expect(createMovieScorer('missing')(movie)).toBe(0);
    expect(createMovieScorer('')(movie)).toBe(1);
    expect(getMovieSearchScore(movie,'duong pho')).toBe(155);
  });
});
