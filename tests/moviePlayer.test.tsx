import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MoviePlayer from '../src/features/movies/components/MoviePlayer';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('player loading timeout', () => {
  it('does not report a slow source after playback is ready', () => {
    vi.useFakeTimers();
    const { container } = render(
      <MoviePlayer title="Test film" source={{ kind: 'direct', url: 'https://example.com/test.mp4' }} />,
    );
    const video = container.querySelector('video')!;
    fireEvent.canPlay(video);
    act(() => { vi.advanceTimersByTime(13000); });
    expect(screen.queryByText('Nguồn chậm — tải lại')).not.toBeInTheDocument();
    fireEvent.waiting(video);
    act(() => { vi.advanceTimersByTime(12000); });
    expect(screen.getByText('Nguồn chậm — tải lại')).toBeInTheDocument();
    fireEvent.playing(video);
    expect(screen.queryByText('Nguồn chậm — tải lại')).not.toBeInTheDocument();
  });
});
