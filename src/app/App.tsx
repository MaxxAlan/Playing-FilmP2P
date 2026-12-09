import React, { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import Header from '../shared/components/layout/Header.tsx';
import Footer from '../shared/components/layout/Footer.tsx';
import HomePage from '../features/movies/pages/HomePage.tsx';
const MovieDetailPage = lazy(() => import('../features/movies/pages/MovieDetailPage.tsx'));
const CategoriesPage = lazy(() => import('../features/movies/pages/CategoriesPage.tsx'));
const SearchPage = lazy(() => import('../features/movies/pages/SearchPage.tsx'));
const AboutPage = lazy(() => import('../pages/AboutPage.tsx'));
const ContactPage = lazy(() => import('../features/contact/ContactPage.tsx'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage.tsx'));
import { ThemeProvider } from './providers/ThemeProvider.tsx';

const App: React.FC = () => {
  return (
    <ThemeProvider>
      <HashRouter>
        <div className="flex flex-col min-h-screen">
          <Header />
          <main className="flex-grow w-full max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8">
            <Suspense fallback={<p role="status" className="py-12 text-center">Đang tải…</p>}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/movie/:id" element={<MovieDetailPage />} />
              <Route path="/categories" element={<CategoriesPage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
            </Suspense>
          </main>
          <Footer />
        </div>
      </HashRouter>
    </ThemeProvider>
  );
};

export default App;
