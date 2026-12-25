'use client'
// "Remember my sign" toggle: keeps the sun sign on this device only (lib/mySign.js).
import { useTranslations } from 'next-intl'
import { useMySign, setMySign } from '@/lib/mySign'
import { useAnnounce } from '@/components/LiveRegion'
import { track } from '@/lib/analytics'

export default function MySignButton({ slug, name, className = 'btn btn-outline-cosmic btn-sm' }) {
  const k = useTranslations('kit')
  const announce = useAnnounce()
  const mine = useMySign()
  const on = mine === slug
  const toggle = () => {
    setMySign(on ? null : slug)
    track('my_sign', on ? 'clear' : 'set')
    announce?.(on ? k('forgotten') : k('rememberHint'))
  }
  return (
    <button type="button" className={`${className} kit-mysign`} aria-pressed={on} onClick={toggle} title={k('rememberHint')}>
      <i className={`${on ? 'fas' : 'far'} fa-star me-2`} aria-hidden="true" />
      {on ? k('remembered') : k('rememberSign', { sign: name })}
    </button>
  )
}
