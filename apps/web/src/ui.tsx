import { Check, LoaderCircle } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useEffect, useRef, type ReactNode } from 'react'
import type { Choice } from '@kinda/core'
import { focusEl } from './nav'

/** Panel z prawej, a na telefonie od dołu. */
export function Sheet({ title, choices, onClose }: { title: string; choices?: Choice[]; onClose: () => void }) {
  const opener = useRef<HTMLElement | null>(null)
  const last = useRef<{ title: string; choices: Choice[] }>({ title, choices: choices ?? [] })
  if (choices) last.current = { title, choices } // zamykany panel wyjeżdża jeszcze ze swoją treścią
  const shown = last.current
  return (
    <Dialog.Root open={!!choices} onOpenChange={(o) => { if (!o) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="scrim" />
        <Dialog.Content className="sheet" aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            const box = e.currentTarget as HTMLElement
            e.preventDefault()
            opener.current = document.activeElement as HTMLElement
            focusEl(box.querySelector<HTMLElement>('[aria-checked=true]') ?? box.querySelector<HTMLElement>('[data-f]'))
          }}
          onCloseAutoFocus={(e) => { e.preventDefault(); if (opener.current?.isConnected) focusEl(opener.current) }}>
          <Dialog.Title>{shown.title}</Dialog.Title>
          <div className="options" data-vscroll="center" role="radiogroup" aria-label={shown.title}>
            {shown.choices.map((c) => (
              <button key={c.key} data-f role="radio" aria-checked={c.on} className="option" onClick={c.pick}>
                <Check className="tick" />
                <span>
                  <b>{c.label}</b>
                  {!!c.tags?.length && <span className="tags">{c.tags.map((x) => <em key={x}>{x}</em>)}</span>}
                  {c.exact && <small>({c.exact})</small>}
                  {c.note && <span className="note">{c.note}</span>}
                </span>
              </button>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function Message({ title, detail, action, onAction, children }: { title: string; detail?: string; action?: string; onAction?: () => void; children?: ReactNode }) {
  const main = useRef<HTMLButtonElement>(null)
  useEffect(() => { main.current?.focus({ preventScroll: true }) }, [])
  return (
    <div className="message" role="alert">
      <h1>{title}</h1>
      {detail && <p>{detail}</p>}
      <div className="actions" data-row>{action && <button ref={main} data-f className="primary" onClick={onAction}>{action}</button>}{children}</div>
    </div>
  )
}
export const Loading = () => <div className="loading" role="status" aria-label="Wczytuję"><LoaderCircle /></div>
export const Meta = ({ facts }: { facts: string[] }) => <ul className="meta">{facts.map((f) => <li key={f}>{f}</li>)}</ul>
export const message = (e: unknown) => (e instanceof TypeError ? 'Nie ma połączenia z serwerem.' : e instanceof Error ? e.message : String(e))
