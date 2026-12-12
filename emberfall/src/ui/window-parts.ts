import { goldLabel, icon, place, type Place } from '../game/content'
import { svg, wings } from './svg'
export const heading = (name: string) =>
  '<div class="subhead">' + wings + '<h3>' + name + '</h3>' + wings + '</div>'
export const action = (label: string, id: string, tone = '', disabled = false) =>
  '<button class="push ' +
  tone +
  '" data-do="' +
  id +
  '" ' +
  (disabled ? 'disabled' : '') +
  '>' +
  label +
  '</button>'
export const close = '<button class="x-mark" data-do="close" aria-label="关闭">' + svg('close') + '</button>'
export const rule = '<div class="rule"><i></i></div>'
export const trim =
  '<i class="rivet tl"></i><i class="rivet tr"></i><i class="rivet bl"></i><i class="rivet br"></i>'
export const art = (id: string, css = '') =>
  '<img draggable="false" alt="" class="' + css + '" src="' + icon(id) + '">'
export const gold = (n: number) => '<span class="gold-token">' + art('gold') + goldLabel(n) + '</span>'

// CSS variables containing url(...) are resolved relative to the *stylesheet*
// where they are used. Packaged stylesheets live inside the assets directory.
export function sceneBackdrop(id: Place) {
  const path = place(id)
  return path.startsWith('blob:') ? path : new URL(path, document.baseURI).href
}
