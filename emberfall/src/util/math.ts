export function clamp(n: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, n))
}
export function blend(a: number, b: number, t: number) {
  return a + (b - a) * t
}
export function rng(initial: number): () => number {
  let seed = initial | 0
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}
