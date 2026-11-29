import { clamp } from './math'

export const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))

/** A left edge that keeps a `width`-wide layer inside the window, 8px from its sides. */
export const keepInViewport = (left: number, width: number) => clamp(left, 8, window.innerWidth - width - 8)

/** Moves a fixed layer whose top-left sits at the window's, so that corner lands on (x, y). */
export function moveTo(el: HTMLElement, x: number, y: number) {
  el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
}

/** Whether a layer on top (a menu, popover, dialog or the command palette) should get Esc first. */
export const escapeIsTaken = () =>
  document.querySelector('.floating, .dialog-wrap, .palette, [aria-modal="true"]') !== null

/**
 * Whether a layer opened on top of `layer` is showing, or `target` is inside one: a select's list
 * opened from inside a menu is drawn after it, at the page's top level, so a click there is not a
 * click outside the menu, and Esc belongs to it first.
 */
export function onLayerAbove(layer: Element, target?: Node): boolean {
  const above = [...document.querySelectorAll('.floating')].filter(
    (el) => el !== layer && (layer.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
  )
  return target ? above.some((el) => el.contains(target)) : above.length > 0
}
