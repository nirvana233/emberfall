const paths: Record<string, string> = {
  swap: '<path stroke-width="2.6" d="M3 8h17l-5-5M21 16H4l5 5"/>',
  volume:
    '<path d="M3 9v6h4l5 4V5L7 9H3Z" fill="currentColor"/><path d="M16 8a5 5 0 0 1 0 8m3-11a9 9 0 0 1 0 14"/>',
  muted: '<path d="M3 9v6h4l5 4V5L7 9H3Z" fill="currentColor"/><path d="m16 9 6 6m0-6-6 6"/>',
  fullscreen: '<path stroke-width="2.8" d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  shrink: '<path stroke-width="2.8" d="M9 3v6H3m12-6v6h6m0 6h-6v6M3 15h6v6"/>',
  pause: '<path stroke-width="1" fill="currentColor" d="M5 4h4v16H5zm10 0h4v16h-4z"/>',
  play: '<path stroke-width="1" fill="currentColor" d="M6 3v18L21 12Z"/>',
  close: '<path stroke-width="3" d="M5 5l14 14M5 19 19 5"/>',
  arrow: '<path stroke-width="3" d="m8 4 8 8-8 8"/>',
  back: '<path d="m10 4-8 8 8 8m-8-8h20"/>',
  diamond: '<path d="m12 2 9 10-9 10-9-10z"/><path fill="currentColor" d="m12 8 3 4-3 4-3-4z"/>',
  swords: '<path d="M5 18 19 4h2v2L7 20zM4 14l6 6m-5-1-2 2m11-11-6-6-5-1 1 5 6 6m4 0 5 5m1-5-6 6m5-1 2 2"/>',
  skull:
    '<path stroke="none" fill="currentColor" d="M5 18v-2Q2 15 2 10C2 4 7 1 12 1s10 3 10 9q0 5-3 6v2h-2v4h-2v-3h-2v3h-2v-3H9v3H7v-4z"/><path stroke="none" fill="#241313" d="m5 9 6 2Q10 17 5 13ZM19 9l-6 2q1 6 6 2zM12 14l-2 3h4z"/>',
  check: '<path stroke-width="3" d="m4 12 5 5L21 5"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M7 10V7a5 5 0 1 1 10 0v3m-5 4v3"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M8 9a4 4 0 1 1 6 3q-2 1-2 3m0 2v1"/>',
  gear: '<path d="M10 3h4l1 3 3-1 2 3-2 3 3 1v3l-3 1 1 3-3 2-2-2-2 3H9l-1-3-3 1-2-3 2-3-3-1v-3l3-1-1-3 3-2 2 2Z"/><circle cx="11.7" cy="12.4" r="3.2"/>',
}
export const svg = (id: string) =>
  '<svg class="glyph" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
  paths[id] +
  '</svg>'
export const wings = `<svg class="wings" viewBox="0 0 72 26" aria-hidden="true">
  <path fill="#33231d" d="M0 2h51l13 10-12 11-11-1 3-4H32l5-4H22L16 9h-6Z"/>
  <path fill="#91572d" d="M5 4h45l12 9-11 8-5-1 5-4H37l4-4H23l-6-5H12Z"/>
  <path fill="#f2c880" d="M4 3h46l10 8-13-5H15zm18 6h26l7 4-9-2H25zm29 5-5 3H35l4-3z"/>
  <path stroke="#241819" stroke-width="2" fill="#ffc964" d="m62 5 8 8-8 8-8-8z"/>
  <path fill="#fff1c6" d="m62 7 5 5h-9z"/>
</svg>`
