import React from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import Header from '../shared/components/layout/Header.tsx';
import Footer from '../shared/components/layout/Footer.tsx';
import HomePage from '../features/movies/pages/HomePage.tsx';
import MovieDetailPage from '../features/movies/pages/MovieDetailPage.tsx';
import CategoriesPage from '../features/movies/pages/CategoriesPage.tsx';
import SearchPage from '../features/movies/pages/SearchPage.tsx';
import AboutPage from '../pages/AboutPage.tsx';
import ContactPage from '../features/contact/ContactPage.tsx';
import NotFoundPage from '../pages/NotFoundPage.tsx';
import { ThemeProvider } from './providers/ThemeProvider.tsx';

const App: React.FC = () => {
  return (
    <ThemeProvider>
      <HashRouter>
        <div className="flex flex-col min-h-screen">
          <Header />
          <main className="flex-grow w-full max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/movie/:id" element={<MovieDetailPage />} />
              <Route path="/categories" element={<CategoriesPage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </HashRouter>
    </ThemeProvider>
  );
};

export default App;
