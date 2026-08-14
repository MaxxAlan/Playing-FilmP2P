import { describe, expect, it } from 'vitest';
import {
  buildYouTubeSearchUrl,
  extractYouTubeVideoId,
} from '../src/features/trailers/lib/youtube';

describe('extractYouTubeVideoId', () => {
  it('chấp nhận ID 11 ký tự', () => {
    expect(extractYouTubeVideoId('dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
  });

  it('trích ID từ URL watch', () => {
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(
      'dQw4w9WgXcQ',
    );
  });

  it('trích ID từ youtu.be', () => {
    expect(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
  });

  it('trích ID từ embed/shorts/live', () => {
    expect(extractYouTubeVideoId('https://www.youtube.com/embed/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
  });

  it('trả null với chuỗi rác hoặc rỗng', () => {
    expect(extractYouTubeVideoId('not-a-real-video-id')).toBeNull();
    expect(extractYouTubeVideoId('short')).toBeNull();
    expect(extractYouTubeVideoId('https://example.com/watch?v=dQw4w9WgXcQ')).toBeNull();
  });
});

describe('buildYouTubeSearchUrl', () => {
  it('thêm năm và "official trailer" khi query chưa có trailer', () => {
    const url = buildYouTubeSearchUrl('Inception', 2010);
    expect(url).toContain(encodeURIComponent('Inception 2010 official trailer'));
  });

  it('giữ nguyên query đã chứa trailer', () => {
    const url = buildYouTubeSearchUrl('Inception trailer');
    expect(url).toContain(encodeURIComponent('Inception trailer'));
  });
});
