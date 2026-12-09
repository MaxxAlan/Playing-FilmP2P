/** Start backup only after a slow primary or a primary failure. First validated result wins. */
export function firstCatalog<T>(urls: readonly string[], load: (url: string, signal: AbortSignal) => Promise<T>, hedgeMs = 1000): Promise<{ value: T; index: number }> {
  if (urls.length < 1 || urls.length > 2) return Promise.reject(new Error('Expected one or two catalog origins'));
  return new Promise((resolve, reject) => {
    const controllers = urls.map(() => new AbortController());
    const started = new Set<number>();
    let completed = 0, settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    function start(index: number) {
      if (settled || started.has(index) || index >= urls.length) return;
      started.add(index);
      Promise.resolve().then(() => load(urls[index], controllers[index].signal)).then(value => {
        if (settled) return;
        settled = true;
        if (timer !== undefined) clearTimeout(timer);
        controllers.forEach((controller, i) => { if (i !== index) controller.abort(); });
        resolve({ value, index });
      }, error => {
        if (settled) return;
        completed++;
        if (completed === urls.length) {
          settled = true;
          if (timer !== undefined) clearTimeout(timer);
          reject(error);
        } else if (index === 0) {
          if (timer !== undefined) clearTimeout(timer);
          start(1);
        }
      });
    }
    start(0);
    if (urls.length === 2) timer = setTimeout(() => start(1), hedgeMs);
  });
}
