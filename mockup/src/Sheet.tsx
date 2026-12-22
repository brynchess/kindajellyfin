import { Dialog } from 'radix-ui'
import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { useRef } from 'react'
import { focusEl } from './nav'

export function Sheet({ open, onOpenChange, title, children }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; children: ReactNode }) {
  const opener = useRef<HTMLElement | null>(null)
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="scrim" />
        <Dialog.Content className="sheet" aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            const box = e.currentTarget as HTMLElement
            e.preventDefault()
            opener.current = document.activeElement as HTMLElement
            focusEl(box.querySelector<HTMLElement>('[aria-checked=true]') ?? box.querySelector<HTMLElement>('[data-f]'))
          }}
          onCloseAutoFocus={(e) => { e.preventDefault(); focusEl(opener.current) }}>
          <Dialog.Title>{title}</Dialog.Title>
          <div className="options" data-vscroll="center" role="radiogroup" aria-label={title}>{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function Option({ on, label, exact, tags = [], note, warn, onPick }: { on: boolean; label: string; exact?: string; tags?: string[]; note?: string; warn?: boolean; onPick: () => void }) {
  return (
    <button data-f role="radio" aria-checked={on} className="option" onClick={onPick}>
      <Check className="tick" />
      <span>
        <b>{label}</b>
        {tags.length > 0 && <span className="tags">{tags.map((x) => <em key={x}>{x}</em>)}</span>}
        {exact && <small>({exact})</small>}
        {note && <span className={warn ? 'note warn' : 'note'}>{note}</span>}
      </span>
    </button>
  )
}
