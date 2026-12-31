'use client'
// The move page on the canonical address (docs/MOVE.md): reads the data an old address put in
// the #fragment, removes the fragment at once and validates it, shows what it would add and asks
// before merging it into this phone's copy (anyone can craft such a link), then lists what moved
// and offers the next steps (back up with Google, reminders, rejoin the family, install).
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { createTranslator, useLocale, useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import Icon3D from '@/components/Icon3D'
import GoogleButton from '@/components/account/GoogleButton'
import { accountStore, accountsEnabled } from '@/lib/account/client'
import { getState } from '@/lib/wellness/store'
import { decodePayload, parseMoveHash } from '@/lib/move/data'
import { importMoved, previewMove, readRecord, restoreReminders } from '@/lib/move/client'
import { stopOld } from '@/lib/move/stopOld'
import { inviteFragment } from '@/lib/wellness/sync'
import { CANONICAL_HOST, LEGACY_ORIGIN } from '@/lib/move/host'
import { localePath } from '@/lib/site'
import { itemLines, ItemList } from './items'

// The decoded link waits here (this tab only) until the person confirms or cancels.
const PENDING = 'zs-move-pending'
const forget = () => { try { sessionStorage.removeItem(PENDING) } catch { /* storage blocked */ } }
const wellnessHasFamily = () => Boolean(getState()?.family)
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

function Step({ icon, title, children }) {
  return (
    <section className="glass p-3 p-md-4 mb-3">
      <h3 className="h6 fw-bold d-flex align-items-center gap-2 mb-2">
        <i className={`fas ${icon} text-gold`} aria-hidden="true" />{title}
      </h3>
      {children}
    </section>
  )
}

export default function MoveView({ messages }) {
  const locale = useLocale()
  const install = useTranslations('install')
  const t = useMemo(() => createTranslator({ locale, messages: { move: messages }, namespace: 'move' }), [locale, messages])
  const [phase, setPhase] = useState('reading') // reading | confirm | moved | already | nothing | error
  const [record, setRecord] = useState(null)
  const [incoming, setIncoming] = useState(null) // { data, preview } while asking
  const [signInFirst, setSignInFirst] = useState(false)
  const { meta } = useSyncExternalStore(accountStore.subscribe, accountStore.get, accountStore.server)

  useEffect(() => {
    let { d, signIn } = parseMoveHash(window.location.hash)
    // The data must not stay in the address bar, the history or a shared link. Until it is
    // confirmed it waits in this tab's sessionStorage, so a reload still asks.
    if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    try {
      if (d) sessionStorage.setItem(PENDING, JSON.stringify({ d, signIn }))
      else ({ d = '', signIn = false } = JSON.parse(sessionStorage.getItem(PENDING) || '{}'))
    } catch { /* storage blocked */ }
    setSignInFirst(signIn)
    ;(async () => {
      if (!d) { const r = readRecord(); setRecord(r); setPhase(r ? 'already' : 'nothing'); if (r) retryStop(); return }
      const res = await decodePayload(d)
      if (!res.ok) { forget(); setPhase('error'); return }
      setIncoming({ data: res.data, preview: previewMove(res.data) })
      setPhase('confirm')
    })().catch(() => { forget(); setPhase('error') })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const [adding, setAdding] = useState(false)
  const confirm = async () => {
    setAdding(true)
    try {
      setRecord(await importMoved(incoming.data))
      forget()
      setIncoming(null)
      setPhase('moved')
    } catch { forget(); setPhase('error') }
  }
  // Retry stopping the old address's reminders if that failed before (lib/move/stopOld.js).
  const retryStop = () => stopOld().then(() => setRecord(readRecord())).catch(() => {})

  // Reminders
  const [rem, setRem] = useState('idle') // idle | busy | on | denied | unsupported | error
  const turnOn = async () => {
    setRem('busy')
    try {
      const r = await restoreReminders(locale)
      setRem(r === 'dismissed' ? 'idle' : r)
      if (r === 'on') setRecord(readRecord())
    } catch { setRem('error') }
  }

  // Install
  const [prompt, setPrompt] = useState(null)
  const [installed, setInstalled] = useState(false)
  const [ios, setIos] = useState(false)
  useEffect(() => {
    setIos(isIOS())
    if (standalone()) setInstalled(true)
    const onPrompt = (e) => { e.preventDefault(); setPrompt(e) }
    const onInstalled = () => { setInstalled(true); setPrompt(null) }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled) }
  }, [])
  const installNow = async () => {
    if (!prompt) return
    prompt.prompt()
    try { if ((await prompt.userChoice).outcome === 'accepted') setInstalled(true) } catch { /* prompt failed */ }
    setPrompt(null)
  }

  const summary = record?.summary
  const lines = itemLines(summary, t)
  // Always the real old address, never text from the link.
  const from = new URL(LEGACY_ORIGIN).host
  const oldLink = `${LEGACY_ORIGIN}${localePath(locale, '/')}?move=1`
  const pending = record?.pending || {}
  const remDone = rem === 'on' || record?.reminders === 'on'
  // Stopped (or nothing to stop) unless the record still holds the old endpoint.
  const oldStopped = !(record?.reminders === 'on' && pending.push?.endpoint)
  // Offered until they are on here (then the step stays to say so).
  const wantsReminders = rem === 'on' || (record?.reminders === 'on' && !oldStopped) ||
    (Boolean(pending.signPush || pending.push?.on || summary?.reminders) && record?.reminders !== 'on')
  const done = phase === 'moved' || phase === 'already'
  const familyLink = pending.family && !wellnessHasFamily() ? `${localePath(locale, '/family/join')}#${inviteFragment(pending.family)}` : ''

  const signIn = accountsEnabled && !meta.user && (
    <Step key="signin" icon="fa-cloud-arrow-up" title={t('page.signInTitle')}>
      <p className="muted small mb-3">{t('page.signInText')}</p>
      <GoogleButton />
    </Step>
  )
  const reminders = wantsReminders && (
    <Step key="rem" icon="fa-bell" title={t('page.remTitle')}>
      <p className="muted small mb-3">{t('page.remText')}</p>
      {remDone ? (
        <p className="small mb-0" role="status"><i className={`fas ${oldStopped ? 'fa-circle-check' : 'fa-rotate'} text-gold me-2`} aria-hidden="true" />{t(oldStopped ? 'page.remOn' : 'page.remOnRetry')}</p>
      ) : (
        <>
          {rem === 'denied' && <p className="small mb-2" role="status">{t('page.remDenied')}</p>}
          {rem === 'unsupported' && <p className="small mb-2" role="status">{t('page.remUnsupported')}</p>}
          {rem === 'error' && <div className="alert alert-cosmic small py-2 mb-2" role="alert">{t('page.remError')}</div>}
          {rem !== 'unsupported' && (
            <button type="button" className="btn btn-outline-cosmic" onClick={turnOn} disabled={rem === 'busy'} aria-busy={rem === 'busy'}>
              <i className="fas fa-bell me-2" aria-hidden="true" />{rem === 'busy' ? t('page.remWorking') : t('page.remButton')}
            </button>
          )}
        </>
      )}
    </Step>
  )
  const installStep = (
    <Step key="install" icon="fa-mobile-screen" title={t('page.installTitle')}>
      {installed ? (
        <p className="small mb-0" role="status"><i className="fas fa-circle-check text-gold me-2" aria-hidden="true" />{t('page.installed')}</p>
      ) : (
        <>
          <p className="muted small mb-3">{t('page.installText', { host: CANONICAL_HOST })}</p>
          {prompt ? (
            <button type="button" className="btn btn-outline-cosmic" onClick={installNow}>
              <i className="fas fa-download me-2" aria-hidden="true" />{t('page.installButton')}
            </button>
          ) : (
            <p className="small mb-0">
              {ios ? install.rich('iosHint', { share: () => <i className="fas fa-arrow-up-from-bracket mx-1" role="img" aria-label={install('share')} /> }) : t('page.installMenu')}
            </p>
          )}
        </>
      )}
    </Step>
  )
  const familyStep = familyLink && (
    <Step key="family" icon="fa-people-roof" title={t('page.familyTitle')}>
      <p className="muted small mb-3">{t('page.familyText')}</p>
      <a className="btn btn-outline-cosmic" href={familyLink}><i className="fas fa-people-roof me-2" aria-hidden="true" />{t('page.familyButton')}</a>
    </Step>
  )
  const steps = signInFirst ? [signIn, reminders, familyStep, installStep] : [reminders, signIn, familyStep, installStep]
  const previewLines = itemLines(incoming?.preview, t)

  return (
    <div className="app-shell">
      <div className="container mw-680">
        <header className="d-flex align-items-center gap-3 mb-4">
          <Icon3D name="star" size={60} />
          <div className="min-w-0">
            <h1 className="app-title">{phase === 'already' ? t('page.doneTitle') : phase === 'nothing' ? t('page.nothingTitle') : phase === 'error' ? t('page.errorTitle') : phase === 'confirm' ? t('page.confirmTitle') : t('page.title')}</h1>
            <p className="app-subtitle wrap-anywhere">{CANONICAL_HOST}</p>
          </div>
        </header>

        {phase === 'reading' && <section className="glass p-3 p-md-4" aria-busy="true"><p className="muted mb-0" role="status">…</p></section>}

        {phase === 'confirm' && (
          <section className="glass p-3 p-md-4 mb-4" aria-labelledby="move-confirm">
            <p id="move-confirm" className="mb-3">{t('page.confirmLead', { from })}</p>
            {previewLines.length > 0 ? <ItemList lines={previewLines} /> : <p className="muted small mb-0">{t('page.confirmNothing')}</p>}
            {incoming?.preview?.familyPending && <p className="small muted mt-3 mb-0">{t('page.confirmFamily')}</p>}
            <p className="small muted mt-3 mb-3">{t('page.confirmWarn', { from })}</p>
            <div className="d-flex flex-wrap gap-2">
              <button type="button" className="btn btn-gold px-4" onClick={confirm} disabled={adding} aria-busy={adding}>{t('page.confirmButton')}</button>
              <Link href="/" className="btn btn-outline-cosmic px-4" onClick={forget}>{t('page.confirmCancel')}</Link>
            </div>
          </section>
        )}

        {done && (
          <section className="glass p-3 p-md-4 mb-4" aria-live="polite">
            <p className="mb-3">{phase === 'moved' ? t('page.lead', { from, host: CANONICAL_HOST }) : t('page.done', { from })}</p>
            <ItemList lines={lines} />
            {summary && summary.total > summary.profiles && <p className="small muted mt-3 mb-0">{t('page.merged', { total: summary.total })}</p>}
            {summary?.notes?.includes('settings-kept') && <p className="small muted mt-2 mb-0">{t('page.settingsKept')}</p>}
            {summary?.notes?.includes('family-kept') && <p className="small muted mt-2 mb-0">{t('page.familyKept')}</p>}
          </section>
        )}

        {(phase === 'nothing' || phase === 'error') && (
          <section className="glass p-3 p-md-4 mb-4">
            <p className="mb-3">{phase === 'error' ? t('page.error') : t('page.nothing')}</p>
            <a className="btn btn-outline-cosmic" href={oldLink}>{t('page.openOld')} <span className="muted small">({from})</span></a>
          </section>
        )}

        {phase !== 'reading' && phase !== 'error' && phase !== 'confirm' && (
          <>
            <h2 className="app-section-title">{t('page.next')}</h2>
            {steps.filter(Boolean)}
            <div className="text-center mt-4">
              <Link href={summary?.total ? '/today' : '/'} className="btn btn-gold btn-lg px-5">
                {summary?.total ? t('page.continueToday') : t('page.continue')}<i className="fas fa-arrow-right ms-2" aria-hidden="true" />
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
