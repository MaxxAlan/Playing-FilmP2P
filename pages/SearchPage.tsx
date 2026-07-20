import React, { useState, useEffect, useMemo } from 'react';
import { useMovies } from '../hooks/useMovies';
import MovieCard from '../components/MovieCard';
import MovieCardSkeleton from '../components/MovieCardSkeleton';
import Spinner from '../components/Spinner';
import type { Movie } from '../types';

const SearchPage: React.FC = () => {
  const { movies, isLoading, error } = useMovies();
  const [query, setQuery] = useState('');
  const [year, setYear] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('Tất cả');
  const [sort, setSort] = useState('relevance');

  const [displayedMovies, setDisplayedMovies] = useState<Movie[]>([]);
  const [isFiltering, setIsFiltering] = useState(false);

  // Extract unique genres from movies
  const availableGenres = useMemo(() => {
    const set = new Set<string>();
    movies.forEach(m => (m.genre || []).forEach(g => set.add(g)));
    return ['Tất cả', ...Array.from(set)];
  }, [movies]);

  useEffect(() => {
    if (isLoading) return;

    setIsFiltering(true);
    
    const filterTimeout = setTimeout(() => {
        const calculateScore = (movie: Movie, queryText: string): number => {
          const lowerQuery = queryText.toLowerCase();
          if (!lowerQuery) return 1;

          let score = 0;
          const lowerTitle = movie.title.toLowerCase();
          const lowerSummary = movie.summary?.toLowerCase() || '';
          const lowerGenres = (movie.genre || []).join(' ').toLowerCase();

          if (lowerTitle.includes(lowerQuery)) {
            score += 10;
            if (lowerTitle.startsWith(lowerQuery)) {
              score += 5;
            }
          }
          if (lowerGenres.includes(lowerQuery)) {
            score += 3;
          }
          if (lowerSummary.includes(lowerQuery)) {
            score += 2;
          }
          return score;
        };

        let list = movies.filter(m => {
          const okYear = !year || String(m.year) === year;
          const okGenre = selectedGenre === 'Tất cả' || (m.genre || []).includes(selectedGenre);
          return okYear && okGenre;
        });

        if (sort === 'relevance' && query) {
            list = list
                .map(movie => ({ movie, score: calculateScore(movie, query) }))
                .filter(item => item.score > 0)
                .sort((a, b) => b.score - a.score)
                .map(item => item.movie);
        } else {
            if (query) {
                list = list.filter(m => 
                    `${m.title} ${m.summary}`.toLowerCase().includes(query.toLowerCase())
                );
            }
            switch (sort) {
                case 'title_asc': list.sort((a, b) => a.title.localeCompare(b.title)); break;
                case 'title_desc': list.sort((a, b) => b.title.localeCompare(a.title)); break;
                case 'year_desc': list.sort((a, b) => Number(b.year || 0) - Number(a.year || 0)); break;
                case 'year_asc': list.sort((a, b) => Number(a.year || 0) - Number(b.year || 0)); break;
                default: break;
            }
        }
        
        setDisplayedMovies(list);
        setIsFiltering(false);
    }, 50);

    return () => clearTimeout(filterTimeout);
  }, [movies, query, year, selectedGenre, sort, isLoading]);

  if (error) return <p className="text-center text-red-500 mt-10">Error: {error.message}</p>;

  const inputClass = "w-full px-4 py-3 bg-input border border-border text-foreground rounded-xl focus:ring-2 focus:ring-primary focus:border-primary outline-none transition text-sm";

  return (
    <div className="py-8">
      <div className="text-center mb-8">
        <h1 className="text-3xl md:text-4xl font-extrabold text-foreground">🔍 Tìm Kiếm & Lọc Phim</h1>
        <p className="text-muted text-sm mt-2">Tìm kiếm phim theo tên, năm phát hành, sắp xếp và chọn thể loại</p>
      </div>

      {/* Inputs Section */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <input 
          id="q" 
          type="search" 
          placeholder="Tìm tên phim, nội dung..." 
          value={query} 
          onChange={e => setQuery(e.target.value)} 
          className={inputClass} 
        />
        <input 
          id="year" 
          type="number" 
          placeholder="Năm phát hành (vd: 2024)" 
          min="1900" 
          max="2100" 
          value={year} 
          onChange={e => setYear(e.target.value)} 
          className={inputClass} 
        />
        <select 
          id="sort" 
          value={sort} 
          onChange={e => setSort(e.target.value)} 
          className={inputClass}
        >
          <option value="relevance">Độ liên quan</option>
          <option value="title_asc">Tên phim (A→Z)</option>
          <option value="title_desc">Tên phim (Z→A)</option>
          <option value="year_desc">Năm phát hành (Mới nhất)</option>
          <option value="year_asc">Năm phát hành (Cũ nhất)</option>
        </select>
      </section>

      {/* Genre Pills List Integration */}
      <section className="mb-8 overflow-x-auto pb-2 scrollbar-none">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-muted uppercase tracking-wider mr-2">Thể loại:</span>
          {availableGenres.map(g => {
            const isSelected = selectedGenre === g;
            return (
              <button
                key={g}
                onClick={() => setSelectedGenre(g)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  isSelected 
                    ? 'bg-primary text-primary-foreground shadow-md scale-105' 
                    : 'bg-input hover:bg-border text-muted hover:text-foreground border border-border'
                }`}
              >
                {g}
              </button>
            );
          })}
        </div>
      </section>

      {/* Results Count Summary */}
      <div className="flex items-center justify-between mb-6 text-sm text-muted">
        <span>Kết quả tìm kiếm: <strong className="text-foreground">{displayedMovies.length}</strong> bộ phim</span>
        {selectedGenre !== 'Tất cả' && (
          <button 
            onClick={() => setSelectedGenre('Tất cả')}
            className="text-xs text-primary hover:underline"
          >
            Xóa lọc thể loại ({selectedGenre})
          </button>
        )}
      </div>

      {/* Movies Grid */}
      {isLoading ? (
        <section className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-4 md:gap-6">
          {Array.from({ length: 12 }).map((_, index) => (
            <MovieCardSkeleton key={index} />
          ))}
        </section>
      ) : isFiltering ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : displayedMovies.length > 0 ? (
        <section className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-4 md:gap-6">
          {displayedMovies.map(movie => (
            <MovieCard key={movie.id} movie={movie} />
          ))}
        </section>
      ) : (
        <div className="text-center py-16 bg-input/40 rounded-2xl border border-border">
          <p className="text-muted text-base">Không tìm thấy phim nào khớp với tiêu chí tìm kiếm của bạn.</p>
          <button
            onClick={() => {
              setQuery('');
              setYear('');
              setSelectedGenre('Tất cả');
            }}
            className="mt-4 px-4 py-2 bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow hover:opacity-90 transition"
          >
            Đặt lại bộ lọc
          </button>
        </div>
      )}
    </div>
  );
};

export default SearchPage;
