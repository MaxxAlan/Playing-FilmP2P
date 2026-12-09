import { primeWatchRoute } from './shared/lib/watchStartup.ts';
import { fetchMovies } from './features/movies/api/movieApi.ts';
import { installPerformanceMonitor } from './shared/lib/performance.ts';
﻿import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './app/App';
import './styles/main.css';

installPerformanceMonitor();
primeWatchRoute(window.location.hash, fetchMovies, () => import('./features/movies/pages/MovieDetailPage.tsx'));

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Could not find root element to mount to');
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
