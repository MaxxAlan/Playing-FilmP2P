export const movieDetailPath = (id: string | number, autoplay = false): string =>
  autoplay ? `/movie/${id}?autoplay=1` : `/movie/${id}`;