import React, { useDeferredValue, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMovies } from '../hooks/useMovies.ts';
import MovieCard from '../components/MovieCard.tsx';
import MovieCardSkeleton from '../components/MovieCardSkeleton.tsx';
import type { Movie } from '../model/movie.ts';
import {
  canonicalizeGenres,
  createMovieScorer,
  normalizeSearchText,
} from '../lib/movieSearch.ts';

import { deviceProfile } from '../../../shared/lib/deviceProfile.ts';
import Pagination from '../../../shared/components/ui/Pagination.tsx';

type SortOption = 'relevance' | 'title_asc' | 'title_desc' | 'year_desc' | 'year_asc';

const sortMovies = (movies: Movie[], sort: SortOption, hasQuery: boolean): Movie[] => {
  if (sort === 'relevance' && hasQuery) return movies;
  return [...movies].sort((a, b) => {
    switch (sort) {
      case 'title_asc':
        return a.title.localeCompare(b.title, 'vi');
      case 'title_desc':
        return b.title.localeCompare(a.title, 'vi');
      case 'year_asc':
        return Number(a.year || 0) - Number(b.year || 0);
      case 'year_desc':
        return Number(b.year || 0) - Number(a.year || 0);
      default:
        return Number(b.year || 0) - Number(a.year || 0);
    }
  });
};

const SearchPage: React.FC = () => {
  const { movies, isLoading, error } = useMovies();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(() => searchParams.get('q') || '');
  const [year, setYear] = useState(() => searchParams.get('year') || '');
  const [selectedGenre, setSelectedGenre] = useState(() => searchParams.get('genre') || '');
  const [sort, setSort] = useState<SortOption>(
    () => (searchParams.get('sort') as SortOption) || 'relevance',
  );
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const deferredQuery = useDeferredValue(query);

  const genres = useMemo(() => canonicalizeGenres(movies), [movies]);
  const quickGenres = useMemo(() => genres.slice(0, 8), [genres]);
  const years = useMemo(
    () =>
      Array.from(new Set<number>(movies.flatMap((movie) => (movie.year ? [movie.year] : [])))).sort(
        (a: number, b: number) => b - a,
      ),
    [movies],
  );

  const displayedMovies = useMemo(() => {
    const scoreMovie = createMovieScorer(deferredQuery);
    const ranked = movies
      .map((movie) => ({ movie, score: scoreMovie(movie) }))
      .filter(({ movie, score }) => {
        const matchesQuery = !deferredQuery.trim() || score > 0;
        const matchesYear = !year || String(movie.year) === year;
        const matchesGenre =
          !selectedGenre ||
          (movie.genre || []).some(
            (genre) => normalizeSearchText(genre) === normalizeSearchText(selectedGenre),
          );
        return matchesQuery && matchesYear && matchesGenre;
      })
      .sort((a, b) => b.score - a.score)
      .map(({ movie }) => movie);

    return sortMovies(ranked, sort, Boolean(deferredQuery.trim()));
  }, [movies, deferredQuery, year, selectedGenre, sort]);

  const updateUrl = (next: { q?: string; year?: string; genre?: string; sort?: SortOption }) => {
    setPage(1);
    const params = new URLSearchParams(searchParams);
    const values = {
      q: next.q ?? query,
      year: next.year ?? year,
      genre: next.genre ?? selectedGenre,
      sort: next.sort ?? sort,
    };

    Object.entries(values).forEach(([key, value]) => {
      if (value && !(key === 'sort' && value === 'relevance')) params.set(key, value);
      else params.delete(key);
    });
    setSearchParams(params, { replace: true });
  };

  const handleQueryChange = (value: string) => {
    setQuery(value);
    updateUrl({ q: value });
  };

  const handleGenreChange = (value: string) => {
    setSelectedGenre(value);
    updateUrl({ genre: value });
  };

  const resetFilters = () => {
    setPage(1);
    setQuery('');
    setYear('');
    setSelectedGenre('');
    setSort('relevance');
    setSearchParams({}, { replace: true });
  };

  if (error)
    return (
      <p className="mt-10 text-center text-red-500">
        Không tải được danh sách phim: {error.message}
      </p>
    );

  const totalPages = Math.max(1, Math.ceil(displayedMovies.length / deviceProfile.pageSize));
  const activePage = Math.min(page, totalPages);
  const pageMovies = displayedMovies.slice((activePage - 1) * deviceProfile.pageSize, activePage * deviceProfile.pageSize);
  const activeFilterCount =
    Number(Boolean(year)) + Number(Boolean(selectedGenre)) + Number(sort !== 'relevance');
  const hasActiveSearch = Boolean(query || activeFilterCount);
  const inputClass =
    'w-full rounded-xl border border-border bg-input px-4 py-3 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary';

  return (
    <div className="py-6 md:py-8">
      <header className="mb-5">
        <h1 className="text-2xl font-extrabold text-foreground md:text-4xl">Tìm phim</h1>
        <p className="mt-1 text-sm text-muted">
          Gõ tên phim, nội dung hoặc thể loại — không cần dấu cũng được.
        </p>
      </header>

      <section
        className="sticky top-16 z-30 -mx-4 border-y border-border bg-background/95 px-4 py-3 backdrop-blur md:static md:mx-0 md:rounded-2xl md:border md:p-4"
        aria-label="Tìm kiếm phim"
      >
        <div className="flex gap-2">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Tên phim, nội dung hoặc thể loại</span>
            <svg
              className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path strokeLinecap="round" d="m20 20-3.5-3.5" />
            </svg>
            <input
              id="movie-search"
              type="search"
              inputMode="search"
              autoComplete="off"
              placeholder="Ví dụ: Conan, hành động, 2025…"
              value={query}
              onChange={(event) => handleQueryChange(event.target.value)}
              className={`${inputClass} min-h-12 pl-12 pr-10`}
            />
            {query ? (
              <button
                type="button"
                onClick={() => handleQueryChange('')}
                className="absolute right-2 top-1/2 min-h-10 min-w-10 -translate-y-1/2 rounded-lg text-lg text-muted hover:bg-border hover:text-foreground"
                aria-label="Xóa từ khóa"
              >
                ×
              </button>
            ) : null}
          </label>
          <button
            type="button"
            onClick={() => setShowFilters((value) => !value)}
            className={`relative min-h-12 shrink-0 rounded-xl border px-3 text-sm font-bold transition md:px-4 ${
              showFilters || activeFilterCount
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-input text-foreground hover:border-primary'
            }`}
            aria-expanded={showFilters}
            aria-controls="search-filters"
          >
            <span className="md:hidden">Lọc</span>
            <span className="hidden md:inline">Bộ lọc</span>
            {activeFilterCount ? (
              <span className="ml-1 rounded-full bg-black/25 px-1.5 py-0.5 text-[10px]">
                {activeFilterCount}
              </span>
            ) : null}
          </button>
        </div>

        {showFilters ? (
          <div
            id="search-filters"
            className="mt-3 grid grid-cols-1 gap-3 border-t border-border pt-3 sm:grid-cols-3"
          >
            <label className="text-xs font-bold text-muted">
              Thể loại
              <select
                value={selectedGenre}
                onChange={(event) => handleGenreChange(event.target.value)}
                className={`${inputClass} mt-1`}
              >
                <option value="">Tất cả thể loại</option>
                {genres.map((genre) => (
                  <option key={genre.label} value={genre.label}>
                    {genre.label} ({genre.count})
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-bold text-muted">
              Năm phát hành
              <select
                value={year}
                onChange={(event) => {
                  setYear(event.target.value);
                  updateUrl({ year: event.target.value });
                }}
                className={`${inputClass} mt-1`}
              >
                <option value="">Tất cả các năm</option>
                {years.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-bold text-muted">
              Sắp xếp
              <select
                value={sort}
                onChange={(event) => {
                  const value = event.target.value as SortOption;
                  setSort(value);
                  updateUrl({ sort: value });
                }}
                className={`${inputClass} mt-1`}
              >
                <option value="relevance">Phù hợp nhất</option>
                <option value="year_desc">Mới nhất</option>
                <option value="year_asc">Cũ nhất</option>
                <option value="title_asc">Tên A–Z</option>
                <option value="title_desc">Tên Z–A</option>
              </select>
            </label>
          </div>
        ) : null}
      </section>

      <section className="mt-4" aria-label="Thể loại phổ biến">
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
          <button
            type="button"
            onClick={() => handleGenreChange('')}
            className={`min-h-10 shrink-0 rounded-full border px-4 text-xs font-bold transition ${
              !selectedGenre
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-input text-muted hover:text-foreground'
            }`}
          >
            Tất cả
          </button>
          {quickGenres.map((genre) => {
            const isSelected =
              normalizeSearchText(selectedGenre) === normalizeSearchText(genre.label);
            return (
              <button
                type="button"
                key={genre.label}
                onClick={() => handleGenreChange(isSelected ? '' : genre.label)}
                className={`min-h-10 shrink-0 rounded-full border px-4 text-xs font-bold transition ${
                  isSelected
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-input text-muted hover:text-foreground'
                }`}
              >
                {genre.label}
              </button>
            );
          })}
        </div>
      </section>

      <div
        className="mb-5 mt-4 flex items-center justify-between gap-3 text-sm text-muted"
        aria-live="polite"
      >
        <span>
          <strong className="text-foreground">{displayedMovies.length}</strong> phim phù hợp
        </span>
        {hasActiveSearch ? (
          <button
            type="button"
            onClick={resetFilters}
            className="min-h-10 px-2 font-semibold text-primary hover:underline"
          >
            Xóa tất cả
          </button>
        ) : null}
      </div>

      {isLoading ? (
        <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 md:gap-6 lg:grid-cols-6 xl:grid-cols-8">
          {Array.from({ length: 12 }).map((_, index) => (
            <MovieCardSkeleton key={index} />
          ))}
        </section>
      ) : displayedMovies.length > 0 ? (
        <>
        <section
          className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 md:gap-6 lg:grid-cols-6 xl:grid-cols-8"
          aria-label="Kết quả tìm phim"
        >
          {pageMovies.map((movie) => (
            <MovieCard key={movie.id} movie={movie} />
          ))}
        </section>
        <Pagination currentPage={activePage} totalPages={totalPages} onPageChange={setPage} />
        </>
      ) : (
        <div className="rounded-2xl border border-border bg-input/40 px-5 py-14 text-center">
          <div className="text-4xl" aria-hidden="true">
            🎞️
          </div>
          <h2 className="mt-3 text-lg font-bold text-foreground">Không thấy phim phù hợp</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            Thử tên ngắn hơn, bỏ dấu hoặc xóa bớt bộ lọc.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 min-h-11 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground"
          >
            Xem lại tất cả phim
          </button>
        </div>
      )}
    </div>
  );
};

export default SearchPage;
