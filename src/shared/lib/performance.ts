type Sample = { metric: string; value: number; unit: string };
const samples: Sample[] = [];
export function recordMetric(metric: string, value: number, unit = 'ms') {
  if (!Number.isFinite(value)) return;
  samples.push({ metric, value, unit });
  if (samples.length > 200) samples.shift();
}
export function installPerformanceMonitor() {
  if (typeof window === 'undefined') return;
  Object.assign(window, { filmPerf: () => ({ samples: [...samples], resources: performance.getEntriesByType('resource').map(entry => {
    const r = entry as PerformanceResourceTiming;
    return { type: r.initiatorType, durationMs: Math.round(r.duration), transferBytes: r.transferSize };
  }) }) });
  if (typeof PerformanceObserver === 'undefined') return;
  for (const type of ['largest-contentful-paint', 'longtask', 'navigation']) {
    try {
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) recordMetric(type, type === 'largest-contentful-paint' ? entry.startTime : entry.duration);
      }).observe({ type, buffered: true });
    } catch { /* unsupported browser metric */ }
  }
}
