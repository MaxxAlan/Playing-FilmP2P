export interface MediaVariant {
  size: number;
  url: string;
}
export function selectVariant(variants: MediaVariant[] | undefined, cap: number): string | undefined {
  const ordered = (variants ?? []).filter(v => Number.isFinite(v.size) && v.size > 0 && !!v.url).slice().sort((a,b) => a.size - b.size);
  const eligible = ordered.filter(v => v.size <= cap);
  return eligible[eligible.length - 1]?.url ?? ordered[0]?.url;
}
export function posterSrcSet(variants?: MediaVariant[]): string | undefined {
  return variants?.length ? variants.map(v => `${v.url} ${v.size}w`).join(', ') : undefined;
}
