// Sign reminders: morning text, local-date rollover, push payloads (golden) and the worker's
// payload parsing (lib/push, worker/payload.js). Run: npm test
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { test as nodeTest } from 'node:test'
const S = await import('@/lib/push/server.js')
const T = await import('@/lib/push/signText.js')
const W = await import('@/worker/payload.js')
const { composeDay } = await import('@/lib/kit/compose.js')
const { poolsFor } = await import('@/lib/kit/pools.js')
const { factsAround } = await import('@/lib/kit/sky.js')
const { dayLuck } = await import('@/lib/kit/rules.js')
const { intlLocale } = await import('@/i18n/routing.js')
const { nextFor } = await import('@/lib/push/schedule.js')
const { localTimeIn } = await import('@/lib/push/schedule.js')
const MSG = Object.fromEntries(['en', 'hi', 'bn'].map((l) => [l, JSON.parse(fs.readFileSync(new URL(`../../messages/${l}.json`, import.meta.url), 'utf8'))]))
const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces']
const L = ['en', 'hi', 'bn']
const len = (s) => [...s].length
// Tests run in order: test 5 swaps the pools out and back in.
const test = (name, fn) => nodeTest(name, fn)
const istMorning = (key) => Date.parse(`${key}T02:00:00Z`) // 07:30 IST

await test('1 length ≤110, title ≤40, no braces (12 signs × 3 locales × 365 days)', (t) => {
  const max = {}
  let short = 0
  for (let i = 0; i < 365; i++) {
    const key = new Date(Date.UTC(2026, 11, 1) + i * 864e5).toISOString().slice(0, 10)
    for (const l of L) for (const s of SIGNS) {
      const r = T.composeSignMorning(s, l, 'Asia/Kolkata', istMorning(key))
      assert.equal(r.key, key)
      assert.ok(len(r.body) <= 110, `${s} ${l} ${key} ${len(r.body)}`)
      assert.ok(len(r.title) <= 40, r.title)
      assert.ok(!/[{}]/.test(r.body + r.title), r.body)
      if (!r.doId) short++
      max[l] = Math.max(max[l] || 0, len(r.body))
    }
  }
  t.diagnostic(`max ${JSON.stringify(max)} short forms ${short}`)
})

await test('2 locale script and number formatting', () => {
  for (const key of ['2026-12-28', '2027-03-14', '2027-07-01', '2027-10-20']) for (const s of SIGNS) for (const l of L) {
    const r = T.composeSignMorning(s, l, 'Asia/Kolkata', istMorning(key))
    if (l === 'hi') assert.ok(!/[A-Za-z]/.test(r.body), r.body)
    if (l === 'bn') { assert.ok(!/[0-9]/.test(r.body), r.body); assert.ok(!/রং\s+রং/.test(r.body), r.body) }
    if (l === 'en') assert.ok(!/[\u0900-\u09FF]/.test(r.body), r.body)
    const n = new Intl.NumberFormat(intlLocale(l), { useGrouping: false }).format(dayLuck(s, key).number)
    assert.ok(r.body.includes(` ${n}`), `${r.body} lacks ${n}`)
  }
})

await test('2b coral in Bengali has a single রং', () => {
  let seen = 0
  for (let i = 0; i < 365 && !seen; i++) {
    const key = new Date(Date.UTC(2026, 11, 1) + i * 864e5).toISOString().slice(0, 10)
    for (const s of SIGNS) if (dayLuck(s, key).color === 'coral') { const r = T.composeSignMorning(s, 'bn', 'Asia/Kolkata', istMorning(key)); assert.ok(!/রং\s+প্রবাল রং/.test(r.body) && /প্রবাল,/.test(r.body), r.body); seen++ }
  }
  assert.ok(seen, 'no coral day found in a year')
})

await test('3 agreement with the page composer + URL day', () => {
  for (const key of ['2026-12-28', '2026-12-31', '2027-01-01', '2027-06-15']) for (const s of SIGNS) for (const l of L) {
    const r = T.composeSignMorning(s, l, 'Asia/Kolkata', istMorning(key))
    const d = composeDay(s, key, poolsFor(l), factsAround(key))
    const doItem = d.do.find((x) => x.id === r.doId)
    assert.ok(doItem, `do ${r.doId} on page`)
    assert.ok(r.body.endsWith(doItem.text))
    let color = MSG[l].cosmic.colors[d.luck.color]; if (l === 'en') color = color.toLowerCase(); if (l === 'bn') color = color.replace(/\s*রং$/, '')
    assert.ok(r.body.includes(color), `${r.body} / ${color}`)
    const p = S.payloadFor('morning', l, { sign: s, signText: r })
    assert.ok(p.url.includes(`day=${key}`), p.url)
  }
})

await test('4 local-date rollover (IST / New York / London, DST days)', () => {
  const cases = [
    ['2026-12-28T02:00:00Z', '2026-12-28', '2026-12-27', '2026-12-28'],
    ['2026-12-28T12:30:00Z', '2026-12-28', '2026-12-28', '2026-12-28'],
    ['2026-12-28T18:29:00Z', '2026-12-28', '2026-12-28', '2026-12-28'],
    ['2026-12-28T18:31:00Z', '2026-12-29', '2026-12-28', '2026-12-28'],
    ['2026-12-29T04:59:00Z', '2026-12-29', '2026-12-28', '2026-12-29'],
    ['2026-12-29T05:01:00Z', '2026-12-29', '2026-12-29', '2026-12-29'],
    ['2026-12-28T23:59:00Z', '2026-12-29', '2026-12-28', '2026-12-28'],
    ['2026-12-29T00:01:00Z', '2026-12-29', '2026-12-28', '2026-12-29'],
    ['2027-03-14T11:30:00Z', '2027-03-14', '2027-03-14', '2027-03-14'],
    ['2027-03-28T06:30:00Z', '2027-03-28', '2027-03-28', '2027-03-28'],
  ]
  for (const [t, ist, ny, lon] of cases) {
    const ms = Date.parse(t)
    assert.equal(T.composeSignMorning('leo', 'en', 'Asia/Kolkata', ms).key, ist, `${t} IST`)
    assert.equal(T.composeSignMorning('leo', 'en', 'America/New_York', ms).key, ny, `${t} NY`)
    assert.equal(T.composeSignMorning('leo', 'en', 'Europe/London', ms).key, lon, `${t} London`)
  }
  // 07:30 + jitter lands on 07:30–07:34 local on DST days (no double or skipped morning).
  for (const [tz, day] of [['America/New_York', '2027-03-14'], ['Europe/London', '2027-03-28'], ['America/New_York', '2027-11-07'], ['Europe/London', '2027-10-31']]) {
    const before = Date.parse(`${day}T00:00:00Z`) // local evening before (NY) or local midnight (London)
    const first = nextFor('morning', '07:30', tz, before)
    for (const j of [0, 120, 240]) {
      const at = first.getTime() + j * 1000
      const lt = localTimeIn(at, tz)
      assert.ok(lt >= '07:30' && lt <= '07:34', `${tz} ${day} ${lt}`)
      assert.equal(T.composeSignMorning('leo', 'en', tz, at).key, day)
    }
    const second = nextFor('morning', '07:30', tz, first.getTime())
    const gapH = (second - first) / 3600e3
    assert.ok(gapH >= 23 && gapH <= 25, `${tz} gap ${gapH}`)
  }
})

const golden = JSON.parse(fs.readFileSync(new URL('../fixtures/payload-golden.json', import.meta.url), 'utf8'))
const sky = { type: 'ekadashi', tithi: 10 }
const gen = (sign, signText) => {
  const out = {}
  for (const l of L) for (const k of ['morning', 'sky', 'week', 'recap', 'mantra', 'log', 'winback', 'test']) out[`${k}|${l}`] = S.payloadFor(k, l, { ...(k === 'sky' ? { sky } : {}), sign, signText })
  for (const l of L) out[`morning-merge|${l}`] = S.payloadFor('morning', l, { sky, merge: 'sky', sign, signText })
  return out
}

await test('5 fallbacks: invalid sign / composer throws → generic; max=40 → short template', () => {
  assert.deepEqual(gen('nope', { title: 'x', body: 'y', key: '2026-12-28' }), golden)
  T.__setPools(() => { throw new Error('boom') })
  const err = console.error; let logged = 0; console.error = () => { logged++ }
  const st = T.signMorning('leo', 'en', 'Asia/Kolkata', istMorning('2026-12-28'), new Map())
  console.error = err
  T.__setPools(null)
  assert.equal(st, null); assert.equal(logged, 1)
  assert.deepEqual(S.payloadFor('morning', 'en', { sign: 'leo', signText: st }), golden['morning|en'])
  for (const l of L) {
    const r = T.composeSignMorning('leo', l, 'Asia/Kolkata', istMorning('2026-12-28'), { max: 40 })
    assert.equal(r.doId, null)
    assert.ok(r.body.endsWith(MSG[l].reminders.sign.short.split('{number}')[1]), r.body)
  }
})

await test('6 golden: 27 payloads byte-identical with sign null/undefined/invalid', () => {
  assert.equal(Object.keys(golden).length, 27)
  assert.deepEqual(gen(null, null), golden)
  assert.deepEqual(gen(undefined, undefined), golden)
  assert.deepEqual(gen('nope', null), golden)
  assert.deepEqual(gen('LEO', null), golden)
  assert.equal(JSON.stringify(gen(null, null)), JSON.stringify(golden))
})

await test('7 payload shape with a sign', () => {
  const st = T.composeSignMorning('leo', 'hi', 'Asia/Kolkata', istMorning('2026-12-29'))
  const p = S.payloadFor('morning', 'hi', { sign: 'leo', signText: st })
  assert.equal(p.url, '/hi/horoscope?sign=leo&day=2026-12-29&source=push-morning')
  assert.equal(p.notification.navigate, `https://zodiac-ruddy.vercel.app${p.url}`)
  assert.equal(p.sign, 'leo'); assert.equal(p.profile_url, '/hi/today?source=push-morning')
  assert.equal(p.title, st.title); assert.equal(p.body, st.body); assert.equal(p.notification.body, st.body)
  assert.equal(p.app_badge, 1); assert.equal(p.merged, undefined); assert.equal(p.tag, 'zodiacsign-morning'); assert.equal(p.mutable, true)
  const m = S.payloadFor('morning', 'hi', { sky, merge: 'sky', sign: 'leo', signText: st })
  assert.equal(m.title, golden['morning-merge|hi'].title); assert.equal(m.body, st.body); assert.equal(m.merged, 'sky'); assert.equal(m.app_badge, 1)
  const w = S.payloadFor('winback', 'en', { sign: 'leo' })
  assert.equal(w.url, '/horoscope?sign=leo&period=monthly&source=push-winback')
  assert.equal(w.profile_url, '/today?source=push-winback#guide'); assert.equal(w.body, golden['winback|en'].body)
  for (const k of ['sky', 'week', 'test', 'recap', 'mantra', 'log']) for (const l of L) assert.deepEqual(S.payloadFor(k, l, { ...(k === 'sky' ? { sky } : {}), sign: 'leo', signText: st }), golden[`${k}|${l}`], k)
  assert.ok(JSON.stringify(m).length < 1500)
})

await test('8 worker parsePush + pickBody', () => {
  const o = 'https://zodiac.example'
  const st = T.composeSignMorning('leo', 'en', 'Asia/Kolkata', istMorning('2026-12-29'))
  const raw = S.payloadFor('morning', 'en', { sign: 'leo', signText: st })
  const d = W.parsePush(raw, o)
  assert.equal(d.sign, 'leo'); assert.equal(d.profileUrl, '/today?source=push-morning'); assert.equal(d.url, raw.url); assert.equal(d.body, st.body)
  assert.equal(W.parsePush({ ...raw, sign: 'ophiuchus' }, o).sign, null)
  assert.equal(W.parsePush({ ...raw, profile_url: 'https://evil.example/x' }, o).profileUrl, null)
  assert.equal(W.parsePush({ ...raw, profile_url: '//evil.example/x' }, o).profileUrl, null)
  assert.equal(W.parsePush({ ...raw, profile_url: `${o}/hi/today` }, o).profileUrl, '/hi/today')
  const today = '2026-12-29'
  assert.deepEqual(W.pickBody(d, null, today), { body: st.body, actions: [], personal: false, profile: false }) // (a)
  const fresh = { date: today, lines: { morning: 'Asha, your day: …' }, actions: { morning: { task: 'mantra', title: 'Done ✓' } } }
  assert.deepEqual(W.pickBody(d, fresh, today), { body: 'Asha, your day: …', actions: [{ action: 'done:mantra', title: 'Done ✓' }], personal: true, profile: true }) // (b)(e)
  const tom = { date: '2026-12-28', tomorrowDate: today, tomorrow: { morning: 'Prepared yesterday' }, actions: { morning: { task: 'x', title: 'y' } } }
  assert.deepEqual(W.pickBody(d, tom, today), { body: 'Prepared yesterday', actions: [], personal: true, profile: true }) // (c)(e)
  const stale = { date: '2026-12-20', lines: { morning: 'old' } }
  assert.deepEqual(W.pickBody(d, stale, today), { body: st.body, actions: [], personal: false, profile: true }) // (d)
  const flat = W.parsePush({ kind: 'morning', title: 'T', body: 'B', url: '/today?source=push-morning', tag: 'zodiacsign-morning', lang: 'en' }, o)
  assert.equal(flat.sign, null); assert.equal(flat.profileUrl, null); assert.equal(flat.url, '/today?source=push-morning')
  assert.deepEqual(W.pickBody(flat, fresh, today).body, 'Asha, your day: …')
  assert.equal(W.parseText('x').sign, null)
  assert.equal(W.pingBody('morning', { lang: 'en', v: 'sign' }), '{"kind":"morning","locale":"en","v":"sign"}')
  assert.equal(W.pingBody('morning', { lang: 'en', v: 'other' }), '{"kind":"morning","locale":"en"}')
  assert.equal(W.pingBody('morning', { lang: 'en' }), '{"kind":"morning","locale":"en"}')
  assert.equal(W.pingBody('morning', { lang: 'en', v: 'profile' }), '{"kind":"morning","locale":"en","v":"profile"}')
})

await test('8b worker pickUrl: links and morning-sign variants (F2, F4)', () => {
  const o = 'https://zodiac.example'
  const st = T.composeSignMorning('leo', 'hi', 'Asia/Kolkata', istMorning('2026-12-29'))
  const m = W.parsePush(S.payloadFor('morning', 'hi', { sign: 'leo', signText: st }), o)
  assert.deepEqual(W.pickUrl(m, { personal: false, profile: false }), { url: m.url, v: 'sign' })
  assert.deepEqual(W.pickUrl(m, { personal: false, profile: true }), { url: m.url, v: 'sign' }) // stale snapshot: sign line shown
  assert.deepEqual(W.pickUrl(m, { personal: true, profile: true }), { url: '/hi/today?source=push-morning', v: 'profile' })
  const wb = W.parsePush(S.payloadFor('winback', 'hi', { sign: 'leo' }), o)
  assert.deepEqual(W.pickUrl(wb, { personal: false, profile: false }), { url: '/hi/horoscope?sign=leo&period=monthly&source=push-winback', v: undefined })
  assert.deepEqual(W.pickUrl(wb, { personal: false, profile: true }), { url: '/hi/today?source=push-winback#guide', v: undefined })
  const plain = W.parsePush(S.payloadFor('morning', 'hi'), o)
  assert.deepEqual(W.pickUrl(plain, { personal: true, profile: true }), { url: plain.url, v: undefined })
  assert.equal(S.variantOf('sign'), 'sign'); assert.equal(S.variantOf('profile'), 'profile'); assert.equal(S.variantOf('x'), null)
})

await test('9 parseSubscriptionRequest sign field', () => {
  const base = { subscription: { endpoint: 'https://push.test.invalid/a', keys: { p256dh: 'x'.repeat(87), auth: 'y'.repeat(22) } }, locale: 'en', tz: 'Asia/Kolkata', reminders: [{ kind: 'morning', time: '07:30' }] }
  assert.equal(S.parseSubscriptionRequest(base).value.sign, undefined)
  assert.equal(S.parseSubscriptionRequest({ ...base, sign: null }).value.sign, null)
  assert.equal(S.parseSubscriptionRequest({ ...base, sign: 'leo' }).value.sign, 'leo')
  for (const bad of ['LEO', 'ophiuchus', 123, '', {}]) assert.equal(S.parseSubscriptionRequest({ ...base, sign: bad }).error, 'invalid sign', String(bad))
})
