import { afterEach, describe, expect, it, vi } from 'vitest';
import { searchYouTubeTrailers } from '../src/features/trailers/api/youtubeClient';

const okPayload = {
  items: [
    {
      id: { videoId: 'dQw4w9WgXcQ' },
      snippet: {
        title: 'Inception Trailer',
        thumbnails: { high: { url: 'https://i.ytimg.com/hq.jpg' } },
      },
    },
    {
      id: { videoId: 'bad-id' },
      snippet: { title: 'Bỏ qua' },
    },
    { snippet: { title: 'Thiếu id' } },
    {
      id: { videoId: 'aaaaaaaaaaa' },
      snippet: { title: 'Không thumbnail' },
    },
  ],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('searchYouTubeTrailers', () => {
  it('parse và lọc item hợp lệ', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => okPayload }));
    const results = await searchYouTubeTrailers('Inception', 2010, 'test-key');

    expect(results).toHaveLength(2);
    expect(results[0]).toEqual({
      id: 'dQw4w9WgXcQ',
      title: 'Inception Trailer',
      thumbnailUrl: 'https://i.ytimg.com/hq.jpg',
    });
    expect(results[1].thumbnailUrl).toBe('https://img.youtube.com/vi/aaaaaaaaaaa/hqdefault.jpg');
  });

  it('gửi query kèm year + key', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue({ ok: true, json: async () => ({ items: [] }) });
    vi.stubGlobal('fetch', fetchMock);

    await searchYouTubeTrailers('Inception', 2010, 'secret');

    const url = String(fetchMock.mock.calls[0][0]);
    expect(url).toContain('q=Inception+2010+official+trailer');
    expect(url).toContain('key=secret');
  });

  it('ném lỗi khi HTTP không OK', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403 }));
    await expect(searchYouTubeTrailers('Inception')).rejects.toThrow('YouTube API returned 403');
  });
});