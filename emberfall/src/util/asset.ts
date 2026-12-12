/** The downloadable edition supplies a resolver for self-contained Blob URLs.
 * Normal web builds use relative URLs and the browser's HTTP cache. */
type AssetEnvironment = typeof globalThis & { emberfallFile?: (name: string) => string }
export function asset(path: string) {
  return (globalThis as AssetEnvironment).emberfallFile?.(path.replace(/^\.?\//, '')) ?? path
}
