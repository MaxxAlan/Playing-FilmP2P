export interface ConnectionHints { saveData?: boolean; effectiveType?: string; downlink?: number }
export function initialVideoCap(cap: number, hints?: ConnectionHints): number {
  const speed = hints?.downlink;
  if (hints?.saveData || ['slow-2g','2g'].includes(hints?.effectiveType ?? '') || (typeof speed === 'number' && speed > 0 && speed < 1)) return Math.min(cap, 240);
  if (typeof speed === 'number' && speed > 0 && speed < 1.5) return Math.min(cap, 360);
  if (hints?.effectiveType === '3g' || (typeof speed === 'number' && speed > 0 && speed < 3)) return Math.min(cap, 480);
  return cap;
}
