import React, { useState, useMemo } from 'react';
import { useMovies } from '../hooks/useMovies.ts';
import MovieCard from '../components/MovieCard.tsx';
import MovieCardSkeleton from '../components/MovieCardSkeleton.tsx';
import Pagination from '../../../shared/components/ui/Pagination.tsx';
import { deviceProfile } from '../../../shared/lib/deviceProfile.ts';

const CategoriesPage: React.FC = () => {
  const { movies, isLoading: isLoadingMovies, error } = useMovies();
  const [genreTerm, setGenreTerm] = useState('');
  const [page, setPage] = useState(1);

  const filteredMovies = useMemo(() => {
    if (!genreTerm) return movies;
    return movies.filter((movie) => {
      return (movie.genre || []).some((g) => g.toLowerCase().includes(genreTerm.toLowerCase()));
    });
  }, [movies, genreTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredMovies.length / deviceProfile.pageSize));
  const currentPage = Math.min(page, totalPages);
  const offset = (currentPage - 1) * deviceProfile.pageSize;
  const visibleItems = filteredMovies.slice(offset, offset + deviceProfile.pageSize);

  if (error) return <p className="text-center text-red-500 mt-10">Error: {error.message}</p>;

  return (
    <div className="py-8">
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold text-foreground">Thể loại phim</h1>
        <p className="text-muted mt-2">Khám phá bộ sưu tập phim đa dạng của chúng tôi</p>
      </div>

      <section className="flex flex-col md:flex-row gap-4 mb-8">
        <input
          id="genreInput"
          type="search"
          placeholder="🔍 Tìm theo thể loại (ví dụ: Sci-Fi)"
          value={genreTerm}
          onChange={(e) => { setGenreTerm(e.target.value); setPage(1); }}
          className="w-full px-4 py-3 bg-input border border-border rounded-lg focus:ring-2 focus:ring-primary focus:border-primary outline-none transition"
        />
      </section>

      {isLoadingMovies ? (
        <section className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-4 md:gap-6">
          {Array.from({ length: deviceProfile.pageSize }).map((_, index) => (
            <MovieCardSkeleton key={index} />
          ))}
        </section>
      ) : visibleItems.length > 0 ? (
        <>
          <section className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-4 md:gap-6">
            {visibleItems.map((movie) => (
              <MovieCard key={movie.id} movie={movie} />
            ))}
          </section>
          <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setPage} />
        </>
      ) : (
        <p className="text-center text-muted mt-10">Không tìm thấy phim nào phù hợp.</p>
      )}
    </div>
  );
};

export default CategoriesPage;
