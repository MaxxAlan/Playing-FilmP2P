import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

const movie = { id: 1, title: 'Test film', poster: 'poster.jpg' };

describe('movie catalog recovery', () => {
  it('retries after a failed request and caches a successful result', async () => {
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ ok: true, json: async () => [movie] });
    vi.stubGlobal('fetch', fetchMock);
    const { fetchMovies } = await import('../src/features/movies/api/movieApi');
    await expect(fetchMovies()).rejects.toThrow('offline');
    await expect(fetchMovies()).resolves.toMatchObject([{ id: 1, title: 'Test film' }]);
    await fetchMovies();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shares concurrent requests and caches an empty catalog', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => [] });
    vi.stubGlobal('fetch', fetchMock);
    const { fetchMovies } = await import('../src/features/movies/api/movieApi');
    const first = fetchMovies();
    expect(fetchMovies()).toBe(first);
    await expect(first).resolves.toEqual([]);
    await expect(fetchMovies()).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rejects a malformed response and permits a retry', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ movies: [] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => [movie] });
    vi.stubGlobal('fetch', fetchMock);
    const { fetchMovies } = await import('../src/features/movies/api/movieApi');
    await expect(fetchMovies()).rejects.toThrow('không hợp lệ');
    await expect(fetchMovies()).resolves.toHaveLength(1);
  });
});
