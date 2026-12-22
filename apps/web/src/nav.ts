/** Nawigacja przestrzenna: strzałki i pilot przenoszą fokus do najbliższego elementu [data-f]. */
import { back } from './router'

type Dir = 'left' | 'right' | 'up' | 'down'
const KEYS: Record<string, Dir> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }
const lastInRow = new WeakMap<Element, HTMLElement>()

const scope = (): ParentNode => [...document.querySelectorAll('[role=dialog]')].at(-1) ?? document
const candidates = () =>
  [...scope().querySelectorAll<HTMLElement>('[data-f]')].filter((e) => e.offsetParent !== null && !e.closest('[inert]'))

export function focusEl(el?: HTMLElement | null) {
  if (!el) return false
  el.focus({ preventScroll: true })
  reveal(el)
  return true
}

/** Płynnie dosuwa rząd i listę, tak żeby element miał zapas z każdej strony. */
function reveal(el: HTMLElement) {
  const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
  const row = el.closest<HTMLElement>('[data-hscroll]')
  if (row) row.scrollTo({ left: el.offsetLeft - parseFloat(getComputedStyle(row).paddingLeft), behavior: smooth })
  const v = el.closest<HTMLElement>('[data-vscroll]')
  if (v) {
    const block = el.closest<HTMLElement>('[data-block]') ?? el
    const top = block.getBoundingClientRect().top - v.getBoundingClientRect().top + v.scrollTop
    const center = v.dataset.vscroll === 'center'
    v.scrollTo({ top: center ? top - (v.clientHeight - block.offsetHeight) / 2 : top, behavior: smooth })
  }
}

export function move(dir: Dir) {
  const cur = document.activeElement as HTMLElement | null
  const list = candidates()
  if (!cur?.matches('[data-f]') || !list.includes(cur)) return focusEl(list.find((e) => e.dataset.auto !== undefined) ?? list[0])
  const row = cur.closest('[data-row]')
  if (row) lastInRow.set(row, cur)
  const a = cur.getBoundingClientRect()
  const horizontal = dir === 'left' || dir === 'right'
  let best: HTMLElement | undefined
  let bestScore = Infinity
  for (const el of list) {
    if (el === cur) continue
    const other = el.closest('[data-row]')
    if (row && horizontal !== (other === row)) continue
    const b = el.getBoundingClientRect()
    const ahead = { left: a.left - b.right, right: b.left - a.right, up: a.top - b.bottom, down: b.top - a.bottom }[dir]
    if (ahead < -8) continue
    const side = horizontal
      ? Math.max(0, b.top - a.bottom, a.top - b.bottom)
      : Math.max(0, b.left - a.right, a.left - b.right)
    const drift = horizontal ? Math.abs(a.top - b.top) : Math.abs(a.left - b.left)
    const score = ahead + side * 3 + drift * 0.05
    if (score < bestScore) [best, bestScore] = [el, score]
  }
  const target = best?.closest('[data-row]')
  const remembered = target && target !== row ? lastInRow.get(target) : undefined
  return focusEl(remembered?.isConnected ? remembered : best)
}

export function installNav() {
  const onKey = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
    const typing = e.target instanceof HTMLInputElement
    const dir = KEYS[e.key]
    if (dir) {
      if (typing && (dir === 'left' || dir === 'right' || (e.target as HTMLInputElement).type === 'range')) return
      e.preventDefault()
      move(dir)
    } else if (e.key === 'Escape' || (e.key === 'Backspace' && !typing)) {
      if (document.querySelector('[role=dialog]')) {
        // Radix sam obsługuje Escape; Backspace (przycisk „wstecz” pilota) ma działać tak samo.
        if (e.key === 'Backspace') document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      } else if (location.hash.length > 2) back()
    }
  }
  addEventListener('keydown', onKey)
  return () => removeEventListener('keydown', onKey)
}
