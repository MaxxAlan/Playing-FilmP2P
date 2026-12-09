// File: maxxalan/playing-filmp2p/Playing-FilmP2P-main/pages/HomePage.tsx

import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMovies } from '../hooks/useMovies.ts';
import MovieCard from '../components/MovieCard.tsx';
import MovieCardSkeleton from '../components/MovieCardSkeleton.tsx';
import Pagination from '../../../shared/components/ui/Pagination.tsx';
import Hero from '../components/Hero.tsx';
import type { Movie } from '../model/movie.ts';

import { deviceProfile } from '../../../shared/lib/deviceProfile.ts';

const PAGE_SIZE = deviceProfile.pageSize;
const HERO_ROTATION_INTERVAL = deviceProfile.heroRotationMs;

const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { movies, isLoading, error, retry } = useMovies();
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [featuredMovie, setFeaturedMovie] = useState<Movie | undefined>();
  // FIX 1: Thêm state để kiểm soát việc tạm dừng/tiếp tục chuyển động của Hero
  const [isHeroPaused, setIsHeroPaused] = useState(false);

  useEffect(() => {
    if (movies.length === 0) return;

    setFeaturedMovie((prev) => movies.find(m => String(m.id) === String(prev?.id)) ?? movies.find((m) => String(m.id) === '1') ?? movies[0]);

    // FIX 2: Chỉ chạy setInterval khi không bị tạm dừng
    let intervalId: NodeJS.Timeout;
    if (!isHeroPaused && HERO_ROTATION_INTERVAL > 0 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      intervalId = setInterval(() => {
        if (document.hidden) return;
        const randomIndex = Math.floor(Math.random() * movies.length);
        setFeaturedMovie(movies[randomIndex]);
      }, HERO_ROTATION_INTERVAL);
    }

    return () => {
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [movies, isHeroPaused]); // Thêm isHeroPaused vào dependency array

  const filteredMovies = useMemo(() => {
    if (!searchTerm) return movies;
    return movies.filter(
      (movie) =>
        movie.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        movie.summary?.toLowerCase().includes(searchTerm.toLowerCase()),
    );
  }, [movies, searchTerm]);

  const totalPages = Math.ceil(filteredMovies.length / PAGE_SIZE);

  const currentMovies = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    const end = start + PAGE_SIZE;
    return filteredMovies.slice(start, end);
  }, [filteredMovies, currentPage]);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    const grid = document.getElementById('movie-grid');
    if (grid) {
      grid.scrollIntoView({ behavior: 'smooth' });
    }
  };

  if (error) {
    return (
      <section role="alert" className="mx-auto max-w-md space-y-4 py-16 text-center">
        <h1 className="text-xl font-semibold text-foreground">Không tải được danh sách phim</h1>
        <p className="text-muted">{error.message}</p>
        <button
          type="button"
          onClick={retry}
          className="min-h-11 rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground"
        >
          Thử lại
        </button>
      </section>
    );
  }

  return (
    <>
      <div className="flex items-center justify-end gap-2 pt-3 text-xs text-muted"><span>{movies.length} phim</span><button type="button" className="min-h-11 rounded border border-border px-3" disabled={isLoading} onClick={retry}>Cập nhật danh mục</button></div>
      {/* FIX 3: Truyền prop để Hero có thể điều khiển animation chuyển cảnh */}
      <Hero movie={featuredMovie} key={featuredMovie?.id} onHoverChange={setIsHeroPaused} />
      <section className="py-8">
        <form
          className="relative"
          onSubmit={(event) => {
            event.preventDefault();
            const query = searchTerm.trim();
            navigate(query ? `/search?q=${encodeURIComponent(query)}` : '/search');
          }}
        >
          <input
            id="searchInput"
            type="search"
            placeholder="Tìm tên phim, nội dung, thể loại…"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full min-h-14 pl-12 pr-24 py-4 bg-input border border-border rounded-full focus:ring-2 focus:ring-primary focus:border-primary outline-none transition"
            aria-label="Tìm phim"
          />
          <div className="absolute left-4 top-1/2 -translate-y-1/2 text-muted pointer-events-none">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
          </div>
          <button
            type="submit"
            className="absolute right-1.5 top-1/2 min-h-11 -translate-y-1/2 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground hover:opacity-90"
          >
            Tìm
          </button>
        </form>
      </section>

      <h2 className="text-2xl font-bold mb-6 text-foreground scroll-mt-20" id="movie-grid">
        Phim Mới Cập Nhật
      </h2>

      {isLoading && !movies.length ? (
        <section className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-4 md:gap-6">
          {Array.from({ length: PAGE_SIZE }).map((_, index) => (
            <MovieCardSkeleton key={index} />
          ))}
        </section>
      ) : filteredMovies.length > 0 ? (
        <>
          <section className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-4 md:gap-6">
            {currentMovies.map((movie) => (
              <MovieCard key={movie.id} movie={movie} />
            ))}
          </section>
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
          />
        </>
      ) : (
        <p className="text-center text-muted mt-10">Không tìm thấy phim nào.</p>
      )}
    </>
  );
};

export default HomePage;
