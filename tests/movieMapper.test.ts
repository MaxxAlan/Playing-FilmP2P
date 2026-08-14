import { describe, expect, it } from 'vitest';
import {
  mapMovie,
  mapPlaybackSource,
  normalizeSubtitles,
  type RawMovie,
} from '../src/features/movies/api/movieMapper';

describe('normalizeSubtitles', () => {
  it('chuỗi đơn -> một track tiếng Việt mặc định', () => {
    expect(normalizeSubtitles('https://example.com/sub.vtt')).toEqual([
      { src: 'https://example.com/sub.vtt', label: 'Tiếng Việt', language: 'vi', default: true },
    ]);
  });

  it('chuỗi rỗng -> mảng rỗng', () => {
    expect(normalizeSubtitles('  ')).toEqual([]);
    expect(normalizeSubtitles(undefined)).toEqual([]);
  });

  it('mảng track -> map đầy đủ với fallback', () => {
    expect(
      normalizeSubtitles([
        { src: 'a.vtt', label: 'EN', language: 'en' },
        { url: 'b.vtt' },
        { file: '' },
      ]),
    ).toEqual([
      { src: 'a.vtt', label: 'EN', language: 'en', default: true },
      { src: 'b.vtt', label: 'Phụ đề 2', language: 'vi', default: false },
    ]);
  });
});

describe('mapMovie', () => {
  const raw: RawMovie = {
    id: 42,
    title: 'Inception',
    poster: 'https://example.com/poster.jpg',
    desc: 'Mô tả phim',
    genre: ['Action', 'Sci-Fi'],
    year: 2010,
    driveId: 'abc123',
    episodes: [
      { name: 'Tập 1', driveId: 'ep1', subtitles: 'sub.vtt' },
      { name: 'Tập 2', driveId: 'ep2' },
    ],
    trailerUrl: 'https://youtu.be/dQw4w9WgXcQ',
    rating: 8.8,
    duration: '148 phút',
    category: 'popular',
  };

  it('map đúng toàn bộ field chuẩn', () => {
    const movie = mapMovie(raw);
    expect(movie.id).toBe(42);
    expect(movie.title).toBe('Inception');
    expect(movie.posterUrl).toBe(raw.poster);
    expect(movie.summary).toBe(raw.desc);
    expect(movie.playback).toEqual({ kind: 'drive', fileId: 'abc123' });
    expect(movie.episodes?.[0]).toEqual({
      title: 'Tập 1',
      playback: { kind: 'drive', fileId: 'ep1' },
      subtitles: [{ src: 'sub.vtt', label: 'Tiếng Việt', language: 'vi', default: true }],
    });
    expect(movie.rating).toBe(8.8);
    expect(movie.duration).toBe('148 phút');
  });

  it('không episode/subtitle -> field undefined', () => {
    const movie = mapMovie({ id: 1, title: 'X', poster: 'p.jpg' });
    expect(movie.episodes).toBeUndefined();
    expect(movie.subtitles).toEqual([]);
  });

  it('mapPlaybackSource: URL http -> direct, khác -> drive, rỗng -> undefined', () => {
    expect(mapPlaybackSource('https://cdn.example.com/video.mp4')).toEqual({
      kind: 'direct',
      url: 'https://cdn.example.com/video.mp4',
    });
    expect(mapPlaybackSource('abc123')).toEqual({ kind: 'drive', fileId: 'abc123' });
    expect(mapPlaybackSource('')).toBeUndefined();
    expect(mapPlaybackSource(undefined)).toBeUndefined();
  });
});