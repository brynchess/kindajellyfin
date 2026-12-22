import { cardImage, episodeLabel, heading, left, minutes, toneOf, type Item, type Jellyfin } from '@kinda/core'
import { Check, ChevronLeft, ChevronRight, Play } from 'lucide-react'
import { memo, useRef, type CSSProperties } from 'react'

type Props = { jf: Jellyfin; item: Item; order: number; id: string; wide?: boolean; caption?: boolean; auto?: boolean; onFocus?: (item: Item, id: string) => void; onOpen: (item: Item) => void }

export const Card = memo(function Card({ jf, item, order, id, wide = false, caption, auto, onFocus, onOpen }: Props) {
  const uri = cardImage(jf, item, wide)
  const share = item.UserData?.PlayedPercentage
  const episode = episodeLabel(item)
  const rest = share ? `zostało ${left(item)} min` : item.RunTimeTicks ? `${minutes(item)} min` : ''
  return (
    <button data-f data-auto={auto ? '' : undefined} id={id} className={wide ? 'card wide' : 'card poster'}
      style={{ '--g': toneOf(item).glow, '--d': `${Math.min(order, 8) * 35}ms` } as CSSProperties}
      onFocus={() => onFocus?.(item, id)}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse' && !(document.activeElement instanceof HTMLInputElement)) e.currentTarget.focus({ preventScroll: true }) }}
      onClick={() => onOpen(item)} aria-label={[heading(item), episode, share && rest].filter(Boolean).join(', ')}>
      <span className="pic">
        {uri && <img src={uri} alt="" loading="lazy" decoding="async" />}
        {((!uri && !caption) || (wide && item.SeriesName)) && <span className="name" data-long={heading(item).length > 12 || undefined}>{heading(item)}</span>}
        {wide && <span className="play"><Play fill="currentColor" /></span>}
        {!!share && <span className="bar"><i style={{ width: `${share}%` }} /></span>}
        {!wide && item.UserData?.Played && <span className="seen"><Check /></span>}
      </span>
      {wide && <span className="under"><b>{episode ?? item.Name}</b><span>{rest}</span></span>}
      {caption && <span className="under"><b>{item.Name}</b></span>}
    </button>
  )
})

export type RowData = { key: string; name: string; wide?: boolean; caption?: boolean; items: Item[] }
export const Row = memo(function Row({ jf, row, auto, onFocus, onOpen }: { jf: Jellyfin; row: RowData; auto?: boolean; onFocus?: (item: Item, id: string) => void; onOpen: (item: Item) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const slide = (side: 1 | -1) => box.current?.scrollBy({ left: side * box.current.clientWidth * 0.8, behavior: 'smooth' })
  return (
    <section data-block className="shelf">
      <h2>{row.name}</h2>
      <div className="row" data-row data-hscroll ref={box}>
        {row.items.map((item, i) => <Card key={item.Id} jf={jf} id={`${row.key}-${item.Id}`} item={item} wide={row.wide} caption={row.caption} order={i} auto={auto && !i} onFocus={onFocus} onOpen={onOpen} />)}
      </div>
      {/* Tylko dla myszy: klawisze i dotyk przesuwają rząd same. */}
      <button className="slide" tabIndex={-1} aria-hidden onClick={() => slide(-1)}><ChevronLeft /></button>
      <button className="slide right" tabIndex={-1} aria-hidden onClick={() => slide(1)}><ChevronRight /></button>
    </section>
  )
})
