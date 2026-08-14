
export interface SubtitleTrack {
  src: string;
  label: string;
  language: string;
  default?: boolean;
}

export interface Episode {
  title: string;
  driveUrl: string;
  subtitles?: SubtitleTrack[];
}

export interface TrailerResult {
  id: string;
  title: string;
  thumbnailUrl: string;
  duration?: string;
}

export interface Movie {
  id: string | number;
  title: string;
  posterUrl: string;
  summary?: string;
  genre?: string[];
  year?: number;
  driveUrl?: string;
  episodes?: Episode[];
  trailerUrl?: string;
  rating?: number | null;
  duration?: string;
  category?: string;
  subtitles?: SubtitleTrack[];
}

// FIX: Add ChatMessage interface for chatbot functionality.
export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
}

// Interface for the response from Gemini API
export interface GeminiAPIResponse {
  id: string;
  title: string;
  year: number;
  posterUrl: string;
  summary: string;
  genre: string[];
  rating: number | null;
}
