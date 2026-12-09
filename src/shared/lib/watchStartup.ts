/** Direct watch links can start catalog and route loading concurrently. */
export function isWatchRoute(hash: string): boolean {
  return /^#\/movie\/[^/?#]+(?:\?|$)/.test(hash);
}
export function primeWatchRoute(hash: string, catalog: () => Promise<unknown>, route: () => Promise<unknown>): boolean {
  if (!isWatchRoute(hash)) return false;
  // Do not introduce unhandled rejections; normal consumers own retry/error UI.
  for (const load of [catalog, route]) {
    try { void load().catch(() => {}); } catch { /* consumer will retry */ }
  }
  return true;
}
export function frameSample(frameAt: number, sourceAt: number, playAt: number | null, width: number, height: number) {
  if (!Number.isFinite(frameAt) || !Number.isFinite(sourceAt) || frameAt < sourceAt || !Number.isSafeInteger(width) || width <= 0 || !Number.isSafeInteger(height) || height <= 0) return null;
  const sourceMs = frameAt-sourceAt;
  const playMs = playAt !== null && Number.isFinite(playAt) && playAt <= frameAt && playAt >= sourceAt ? frameAt-playAt : null;
  return {sourceMs,playMs,width,height,fullHD:width>=1920 && height>=1080};
}
