export type ImageProfile = 'phone' | 'tablet' | 'desktop';

/** Restrict mobile lazy-image discovery without delaying the eager hero. */
export function posterObservationMargin(profile: ImageProfile, constrained: boolean, loading: 'lazy' | 'eager' | undefined): string | null {
  if (loading !== 'lazy' || profile === 'desktop') return null;
  return constrained ? '64px 0px' : profile === 'phone' ? '160px 0px' : '240px 0px';
}
