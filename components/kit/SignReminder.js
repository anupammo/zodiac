'use client'
// "Morning reminder for {sign}": the one-tap soft ask for visitors who only chose a sun sign
// (no birth date, no login; docs/PUSH.md "Sign reminders"). This is just the button: it is
// server-rendered, never asks the browser on load, and opens the settings panel inline on a
// tap. The panel (and the push code it needs) is a separate chunk, fetched on hover, focus or tap.
// `preview`: { color, number, dos } as the page shows them today (dos may be empty).
import { useEffect, useRef, useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { useSignPush } from '@/lib/push/signRecord'
import { clockLabel } from '@/lib/clock'

// A plain import() rather than next/dynamic: these pages don't otherwise need its runtime.
let Panel = null
const load = () => import('./SignReminderPanel').then((m) => { Panel = m.default; return Panel })

export default function SignReminder({ slug, name, surface, preview = null, describedBy }) {
  const k = useTranslations('kit.signPush')
  const locale = useLocale()
  const rec = useSignPush()
  const [open, setOpen] = useState(false)
  const [, setReady] = useState(0)
  const button = useRef(null)
  const on = rec?.slug === slug
  const id = `signpush-${surface}`
  // The hint under the button ("One notification each morning…") is for the offer only: hidden
  // once the reminder is on or while the panel (which has its own fine print) is open.
  const quiet = on || open
  useEffect(() => {
    const hint = describedBy && document.getElementById(describedBy)
    if (hint) hint.hidden = quiet
  }, [describedBy, quiet])
  const close = () => { setOpen(false); button.current?.focus() }
  const prefetch = () => { load().catch(() => {}) }
  const toggle = () => {
    if (open) { setOpen(false); return }
    setOpen(true)
    if (!Panel) load().then(() => setReady((n) => n + 1)).catch(() => {})
  }
  return (
    <>
      <button ref={button} type="button" className={`btn btn-outline-cosmic btn-sm kit-signpush-btn${on ? ' is-on' : ''}`}
        aria-expanded={open} aria-controls={id} aria-describedby={quiet ? undefined : describedBy}
        onClick={toggle} onPointerEnter={prefetch} onFocus={prefetch}>
        <i className="fas fa-bell me-2" aria-hidden="true" />
        {on ? (rec.time ? k('buttonOn', { time: clockLabel(locale, rec.time) }) : k('buttonOn', { time: '' }).replace(/\s*·\s*$/, '')) : k('button', { sign: name })}
        {on && <i className="fas fa-check ms-2" aria-hidden="true" />}
      </button>
      <div id={id} className="kit-signpush-slot" hidden={!open}>
        {open && Panel && <Panel slug={slug} name={name} surface={surface} preview={preview} onClose={close} />}
      </div>
    </>
  )
}
