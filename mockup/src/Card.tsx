import { motion } from 'motion/react'
import { Play } from 'lucide-react'
import type { CSSProperties } from 'react'
import type { Title } from './data'

type Props = { item: Title; wide?: boolean; order: number; auto?: boolean; id: string; onFocus: () => void; onOpen: () => void }

export function Card({ item, wide, order, auto, id, onFocus, onOpen }: Props) {
  const left = item.progress ? Math.max(1, Math.round(item.min * (1 - item.progress))) : 0
  return (
    <motion.button
      data-f
      data-auto={auto ? '' : undefined}
      id={id}
      className={wide ? 'card wide' : 'card poster'}
      style={{ '--g': item.glow } as CSSProperties}
      onFocus={onFocus}
      onPointerEnter={(e) => e.pointerType === 'mouse' && e.currentTarget.focus({ preventScroll: true })}
      onClick={onOpen}
      aria-label={`${item.title}${item.episode ? ', ' + item.episode : ''}${left ? `, zostało ${left} min` : ''}`}
      initial={{ opacity: 0, y: 28 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(order, 8) * 0.035 }}
    >
      <span className="pic">
        <img src={`/art/${item.id}-s.webp`} alt="" style={{ objectPosition: `${item.focal} 50%` }} />
        {!item.baked && (!wide || item.episode) && <span className="name" data-long={item.title.length > 12 || undefined}>{item.title}</span>}
        {wide && <span className="play"><Play fill="currentColor" /></span>}
        {item.progress && <span className="bar"><i style={{ width: `${item.progress * 100}%` }} /></span>}
      </span>
      {wide && <span className="under"><b>{item.episode ?? item.title}</b>{left ? <span>zostało {left} min</span> : <span>{item.min} min</span>}</span>}
    </motion.button>
  )
}
