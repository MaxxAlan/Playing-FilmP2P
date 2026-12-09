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

/** Local diagnostic snapshot. No URLs, titles, user IDs or network upload. */
export function performanceSnapshot() {
  const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
  const groups: Record<string, { requests: number; reportedTransferBytes: number; zeroOrHiddenTransfer: number; durations: number[] }> = {};
  for (const entry of resources) {
    let path = '';
    try { path = new URL(entry.name).pathname; } catch { /* unclassified */ }
    const kind = entry.initiatorType === 'img' || /\.(webp|avif|jpe?g|png|gif|svg)$/i.test(path) ? 'image' :
      /\.(m3u8|ts|m4s|mp4|webm)$/i.test(path) || entry.initiatorType === 'video' ? 'media' :
      entry.initiatorType === 'script' || /\.js$/i.test(path) ? 'script' :
      entry.initiatorType === 'css' || /\.css$/i.test(path) ? 'css' : 'other';
    const group = groups[kind] ??= { requests: 0, reportedTransferBytes: 0, zeroOrHiddenTransfer: 0, durations: [] };
    group.requests++;
    group.reportedTransferBytes += entry.transferSize || 0;
    if (!entry.transferSize) group.zeroOrHiddenTransfer++;
    if (Number.isFinite(entry.duration)) group.durations.push(entry.duration);
  }
  const round = (value: number) => Number.isFinite(value) ? Math.round(value * 100) / 100 : null;
  const stats = Object.fromEntries(Object.entries(groups).map(([kind, group]) => {
    const { durations, ...counts } = group;
    durations.sort((a, b) => a - b);
    return [kind, { ...counts, p95Ms: durations.length ? round(durations[Math.ceil(durations.length * 0.95) - 1]) : null }];
  }));
  const lcpSamples = samples.filter(s => s.metric === 'largest-contentful-paint');
  const lcp = lcpSamples[lcpSamples.length - 1]?.value;
  const longTasks = samples.filter(s => s.metric === 'longtask');
  const video = document.querySelector('video');
  let videoInfo = null;
  if (video) {
    const quality = typeof video.getVideoPlaybackQuality === 'function' ? video.getVideoPlaybackQuality() : null;
    let ahead = 0;
    for (let i = 0; i < video.buffered.length; i++) {
      if (video.buffered.start(i) <= video.currentTime && video.currentTime <= video.buffered.end(i)) {
        ahead = video.buffered.end(i) - video.currentTime; break;
      }
    }
    videoInfo = {
      width: video.videoWidth, height: video.videoHeight, bufferedAheadSeconds: round(ahead),
      totalFrames: quality?.totalVideoFrames ?? null, droppedFrames: quality?.droppedVideoFrames ?? null,
      droppedPercent: quality && quality.totalVideoFrames > 0 ? round(100 * quality.droppedVideoFrames / quality.totalVideoFrames) : null,
    };
  }
  return {
    lcpMs: lcp === undefined ? null : round(lcp),
    longTasksRetained: longTasks.length,
    longTaskMsRetained: round(longTasks.reduce((sum, s) => sum + s.value, 0)),
    resourceEntries: resources.length,
    resources: stats,
    video: videoInfo,
    playbackMetrics: samples.filter(s => s.metric.startsWith('video.') || s.metric === 'iframe.load_ms'),
    limits: 'LCP is document-level; retained samples only; zero transfer may mean cached or hidden cross-origin timings; iframe playback metrics are inaccessible.',
  };
}
