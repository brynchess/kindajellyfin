/** Kwestia napisów: czas w sekundach; `top` oznacza napis u góry kadru. */
export type Cue = { start: number; end: number; text: string; top?: boolean; italic?: boolean }

/** Usuwa znaczniki ASS i HTML. Zostaje z nich tylko położenie u góry i kursywa całej kwestii. */
export function cleanCue(raw: string): Pick<Cue, 'text' | 'top' | 'italic'> {
  const top = /\{[^}]*\\an[789]/.test(raw)
  const italic = /^\s*(\{[^}]*\\i1[^}]*\}|(\{[^}]*\})*<i>)/i.test(raw)
  // Rysunki wektorowe ASS bez znaczników byłyby ciągiem liczb.
  const text = /\\p[1-9]/.test(raw) ? '' : raw.replace(/\{[^}]*\}/g, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/?[a-z][^>]*>/gi, '').replace(/\\N/gi, '\n').replace(/\\h/g, ' ').replace(/\r/g, '').trim()
  return { text, ...(top ? { top } : {}), ...(italic ? { italic } : {}) }
}
/** Kwestie w danej chwili. Dłuższa może trwać pod kilkoma następnymi, więc sprawdzamy też kilkadziesiąt wcześniejszych. */
export function cuesAt(cues: Cue[], time: number): Cue[] {
  let lo = 0, hi = cues.length
  while (lo < hi) { const mid = (lo + hi) >> 1; if (cues[mid]!.start <= time) lo = mid + 1; else hi = mid }
  const seen = new Set<string>()
  // Napisy ASS często powtarzają tę samą kwestię dla cienia i obrysu.
  return cues.slice(Math.max(0, lo - 40), lo).filter((c) => time < c.end && !seen.has(c.text) && seen.add(c.text))
}
