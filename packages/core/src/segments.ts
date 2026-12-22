import { toSeconds, type Segment, type SegmentType } from './types'

export type SegmentAction = 'skip' | 'ask' | 'ignore'
export type SegmentPrefs = Record<Exclude<SegmentType, 'Unknown'>, SegmentAction>
export const defaultSegmentPrefs: SegmentPrefs = { Intro: 'ask', Outro: 'ask', Recap: 'ask', Preview: 'ask', Commercial: 'skip' }

export const segmentLabel: Record<SegmentType, string> = {
  Intro: 'Pomiń czołówkę', Outro: 'Pomiń napisy końcowe', Recap: 'Pomiń streszczenie', Preview: 'Pomiń zapowiedź', Commercial: 'Pomiń reklamy', Unknown: 'Pomiń',
}

export type ActiveSegment = { type: SegmentType; action: SegmentAction; start: number; end: number; progress: number }

/** Segment w danej chwili. Zbyt krótkie pomijamy, bo przycisk tylko by mignął. */
export function activeSegment(list: Segment[], time: number, prefs = defaultSegmentPrefs): ActiveSegment | undefined {
  for (const s of list) {
    if (s.Type === 'Unknown') continue
    const start = toSeconds(s.StartTicks), end = toSeconds(s.EndTicks)
    const action = prefs[s.Type]
    // Ostatnia sekunda nie liczy się, inaczej po przewinięciu na koniec segment zapaliłby się ponownie.
    if (action !== 'ignore' && end - start >= 3 && time >= start && time < end - 1) {
      return { type: s.Type, action, start, end, progress: (time - start) / (end - start) }
    }
  }
}
