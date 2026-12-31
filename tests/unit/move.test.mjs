// Moving device data to the canonical address (lib/move/data.js, lib/move/host.js; docs/MOVE.md).
// Run: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  KEYS, MAX_ENCODED, readDevice, cleanDevice, hasData, buildPayload, validatePayload,
  encodePayload, decodePayload, parseMoveHash, moveHash, mergeDevice, toB64u, fromB64u,
} from '@/lib/move/data.js'
import { hostCheck, isCanonicalHost, MOVE_ACTIVE, LEGACY_ORIGIN } from '@/lib/move/host.js'

const member = (id, name, extra = {}) => ({ id, name, color: '#7c3aed', dob: '1990-05-01', createdAt: '2026-01-01', hidden: [], updatedAt: 1000, ...extra })
const wellness = (extra = {}) => ({
  version: 2, activeId: 'a1', members: [member('a1', 'Asha', { relation: 'self' }), member('b2', 'Bina')],
  logs: { a1: { '2026-12-01': { horoscope: true, _ts: { horoscope: 2000 }, _t: { horoscope: 1 }, _first: '2026-12-01T07:00:00' } } },
  plans: {}, pastPlans: {}, deleted: {}, seenBadges: { a1: ['first_day'] },
  reminders: [{ id: 'morning', time: '07:30', on: true }], notify: { quiet: { on: true, start: '22:00', end: '07:00' } },
  family: null, referral: null, ...extra,
})
const storage = (obj) => { const m = new Map(Object.entries(obj)); return (k) => (m.has(k) ? m.get(k) : null) }
const oldPhone = () => storage({
  [KEYS.wellness]: JSON.stringify(wellness()),
  [KEYS.mySign]: JSON.stringify({ slug: 'leo', v: 1 }),
  [KEYS.signPush]: JSON.stringify({ slug: 'leo', time: '07:30', by: 'sign', prev: { r: null, q: null }, v: 1 }),
  [KEYS.kundli]: JSON.stringify({ name: 'Asha', date: '1990-05-01', time: '06:15', unknown: false, city: 'kolkata', memberId: 'a1' }),
  [KEYS.place]: JSON.stringify({ id: 'kolkata' }),
  [KEYS.opens]: JSON.stringify([{ d: '2026-12-01', m: 430 }]),
  [KEYS.analytics]: 'off',
  [KEYS.first]: '2026-01-02',
  'pwa-dismissed': '123', // not moved
})

test('readDevice picks every known store and drops what does not validate', () => {
  const d = readDevice(oldPhone())
  assert.equal(d.w.members.length, 2)
  assert.equal(d.mySign, 'leo')
  assert.deepEqual(d.signPush, { slug: 'leo', time: '07:30', by: 'sign' })
  assert.equal(d.kundli.city, 'kolkata')
  assert.deepEqual(d.place, { id: 'kolkata' })
  assert.equal(d.analyticsOff, true)
  assert.equal(d.first, '2026-01-02')
  assert.ok(!('pwa' in d))
  const bad = readDevice(storage({ [KEYS.mySign]: '{"slug":"pluto"}', [KEYS.wellness]: '{not json', [KEYS.place]: '{"id":"../x"}' }))
  assert.deepEqual(bad, {})
})

test('hasData: profiles, ticks or a saved sign count; analytics and open times alone do not', () => {
  assert.equal(hasData(readDevice(oldPhone())), true)
  assert.equal(hasData(readDevice(storage({ [KEYS.first]: '2026-01-01', [KEYS.opens]: '[{"d":"2026-12-01","m":400}]' }))), false)
  assert.equal(hasData(readDevice(storage({ [KEYS.mySign]: '{"slug":"aries","v":1}' }))), true)
  assert.equal(hasData({}), false)
})

test('pack and unpack round-trip, gzip and plain, and the hash carries only d and s', async () => {
  const payload = buildPayload(readDevice(oldPhone()), { at: 5000, from: 'old.test', push: { on: true, endpoint: 'https://push.example/abc' } })
  for (const gzip of [true, false]) {
    const enc = await encodePayload(payload, { gzip })
    assert.match(enc, gzip ? /^g[A-Za-z0-9_-]+$/ : /^j[A-Za-z0-9_-]+$/)
    const hash = moveHash(enc, { signIn: true })
    const { d, signIn } = parseMoveHash(hash)
    assert.equal(signIn, true)
    const out = await decodePayload(d)
    assert.equal(out.ok, true, out.error)
    assert.deepEqual(out.data, payload)
  }
  const small = await encodePayload(payload, { gzip: true })
  const plain = await encodePayload(payload, { gzip: false })
  assert.ok(small.length < plain.length, 'gzip is smaller')
})

test('validate is strict: version, unknown keys, broken data, size caps', async () => {
  const ok = buildPayload(readDevice(oldPhone()), { at: 1, from: 'x' })
  assert.equal(validatePayload(ok).ok, true)
  assert.equal(validatePayload({ ...ok, v: 2 }).error, 'version')
  assert.equal(validatePayload({ ...ok, extra: 1 }).error, 'key:extra')
  assert.equal(validatePayload({ ...ok, s: { ...ok.s, token: 'x' } }).error, 'key:s.token')
  assert.equal(validatePayload({ ...ok, s: { w: { version: 9 } } }).error, 'wellness')
  assert.equal(validatePayload(null).ok, false)
  assert.equal(validatePayload({ ...ok, at: 'now' }).ok, false)
  // nested junk is dropped, not passed through
  const w = wellness({ members: [member('a1', 'A', { evil: undefined }), { id: 'x', name: 1 }], logs: { a1: { 'not-a-day': {}, '2026-12-02': { horoscope: { deep: 1 }, mood: 3 } } }, token: 'secret' })
  const v = validatePayload({ ...ok, s: { w } })
  assert.equal(v.ok, true)
  assert.equal(v.data.s.w.members.length, 1)
  assert.deepEqual(Object.keys(v.data.s.w.logs.a1), ['2026-12-02'])
  assert.deepEqual(v.data.s.w.logs.a1['2026-12-02'], { mood: 3 })
  assert.ok(!('token' in v.data.s.w))
  // corrupt or oversized input never throws
  assert.equal((await decodePayload('g' + 'A'.repeat(40))).ok, false)
  assert.equal((await decodePayload('j$$$')).ok, false)
  assert.equal((await decodePayload('x' + toB64u(new TextEncoder().encode('{}')))).error, 'kind')
  assert.equal((await decodePayload('j' + 'A'.repeat(MAX_ENCODED))).error, 'too-large')
  assert.equal((await decodePayload('')).ok, false)
  // a tiny gzip that inflates past the cap is refused
  const bomb = await encodePayload({ pad: ' '.repeat(5_000_000) }, { gzip: true })
  assert.ok(bomb.length < 20000)
  assert.equal((await decodePayload(bomb)).error, 'too-large')
  assert.deepEqual([...fromB64u(toB64u(new Uint8Array([0, 255, 128])))], [0, 255, 128])
})

test('merge keeps profiles from both sides, de-duplicated by id, newest copy wins', () => {
  const here = cleanDevice({ w: wellness({ activeId: 'c3', members: [member('c3', 'Chandan', { updatedAt: 500 }), member('a1', 'Asha (old name)', { updatedAt: 10 })], logs: { a1: { '2026-12-01': { mantra: true, _ts: { mantra: 900 } } } }, seenBadges: { a1: ['streak_3'] }, reminders: null }), mySign: 'aries' })
  const moved = readDevice(oldPhone())
  const { next, summary } = mergeDevice(here, moved, { at: 5000 })
  const names = next.w.members.map((m) => m.name).sort()
  assert.deepEqual(names, ['Asha', 'Bina', 'Chandan'])
  assert.equal(next.w.activeId, 'c3', 'the active profile here stays active')
  assert.deepEqual(next.w.logs.a1['2026-12-01'].horoscope, true)
  assert.deepEqual(next.w.logs.a1['2026-12-01'].mantra, true)
  assert.deepEqual(next.w.seenBadges.a1.sort(), ['first_day', 'streak_3'])
  assert.deepEqual(next.w.reminders, [{ id: 'morning', time: '07:30', on: true }], 'only one side had reminders')
  assert.equal(next.mySign, 'leo', 'the moved side was active more recently')
  assert.equal(next.analyticsOff, true)
  assert.equal(summary.profiles, 2)
  assert.equal(summary.newProfiles, 1)
  assert.equal(summary.total, 3)
  assert.equal(summary.ritualDays, 1)
  assert.equal(summary.sign, 'leo')
  assert.equal(summary.reminders, true)
})

test('merge: settings follow the newer side; a family link here is never replaced', () => {
  const fam = (id) => ({ id: id.padEnd(22, 'x'), key: 'k'.repeat(43), version: 3 })
  const here = cleanDevice({ w: wellness({ members: [member('a1', 'Asha', { updatedAt: 99999 })], family: fam('here'), reminders: [{ id: 'morning', time: '06:00', on: true }] }), mySign: 'virgo', hint: '08:00' })
  const moved = cleanDevice({ w: wellness({ family: fam('there') }), mySign: 'leo', hint: '07:00' })
  const { next, summary } = mergeDevice(here, moved, { at: 5000 })
  assert.equal(next.mySign, 'virgo')
  assert.equal(next.hint, '08:00')
  assert.equal(next.w.reminders[0].time, '06:00')
  assert.equal(next.w.family.id, fam('here').id)
  assert.deepEqual(summary.notes, ['family-kept', 'settings-kept'])
  assert.equal(summary.familyPending, false, 'a family here: the moved one is not offered')
  // nothing here yet: everything moved is taken as it is, except the family link, which is
  // only offered (pendingFamily) for the person to join through the family's invite page
  const fresh = mergeDevice({}, moved, { at: 1 })
  assert.equal(fresh.next.w.family, null)
  assert.deepEqual(fresh.pendingFamily, { id: fam('there').id, key: 'k'.repeat(43) })
  assert.equal(fresh.summary.family, false)
  assert.equal(fresh.summary.familyPending, true)
  assert.equal(fresh.next.mySign, 'leo')
  // merging the same data twice changes nothing (a reload of the move page is harmless)
  const twice = mergeDevice(fresh.next, moved, { at: 2 })
  assert.deepEqual(twice.next.w.members, fresh.next.w.members)
  assert.deepEqual(twice.next.w.logs, fresh.next.w.logs)
})

test('canonical host: the configured origin and local hosts only', () => {
  const { active, isCanonicalHost: check } = hostCheck({ canonical: 'https://zodiac.anupammondal.in', legacy: 'https://zodiac-ruddy.vercel.app' })
  assert.equal(active, true)
  assert.equal(check('zodiac.anupammondal.in'), true)
  assert.equal(check('ZODIAC.anupammondal.in'), true)
  assert.equal(check('localhost:3000'), true)
  assert.equal(check('127.0.0.1:4200'), true)
  assert.equal(check('app.localhost'), true)
  assert.equal(check('zodiac-ruddy.vercel.app'), false)
  assert.equal(check('old-copy.example.com'), false)
  // a preview build keeps its own address
  assert.equal(hostCheck({ canonical: 'https://zodiac.anupammondal.in', legacy: 'https://zodiac-ruddy.vercel.app', preview: true }).isCanonicalHost('x.vercel.app'), true)
})

test('canonical host: no canonical origin other than the old address turns the move off', () => {
  // NEXT_PUBLIC_SITE_URL unset: siteUrl falls back to the old address
  for (const canonical of ['https://zodiac-ruddy.vercel.app', '', 'not a url']) {
    const { active, isCanonicalHost: check } = hostCheck({ canonical, legacy: 'https://zodiac-ruddy.vercel.app' })
    assert.equal(active, false, canonical)
    for (const h of ['zodiac.anupammondal.in', 'zodiac-ruddy.vercel.app', 'old-copy.example.com']) assert.equal(check(h), true, `${canonical} ${h}`)
  }
  // this test run has no NEXT_PUBLIC_SITE_URL: the module's own check is off too
  if (!process.env.NEXT_PUBLIC_SITE_URL && !process.env.NEXT_PUBLIC_MOVE_CANONICAL) {
    assert.equal(MOVE_ACTIVE, false)
    assert.equal(isCanonicalHost(new URL(LEGACY_ORIGIN).host), true)
    assert.equal(isCanonicalHost('zodiac.anupammondal.in'), true)
  }
})

test('merge: credentials in a crafted link are never adopted (family link, invite code)', () => {
  const fam = { id: 'A'.repeat(22), key: 'B'.repeat(43), version: 1 }
  const referral = { code: 'ATTACKER', device: 'd'.repeat(22), via: null, sent: true, dates: ['2026-12-01'], checkedAt: 1 }
  const crafted = cleanDevice({ w: wellness({ members: [], logs: {}, seenBadges: {}, family: fam, referral }) })
  const victim = cleanDevice({ w: wellness({ members: [member('v1', 'Victim', { updatedAt: Date.now() })], logs: {}, family: null, referral: null, reminders: null }) })
  const { next, pendingFamily } = mergeDevice(victim, crafted)
  assert.equal(next.w.family, null, 'no family is joined by the link')
  assert.equal(next.w.referral, null, 'the invite code is not replaced')
  assert.deepEqual(pendingFamily, { id: fam.id, key: fam.key })
  assert.deepEqual(next.w.members.map((m) => m.id), ['v1'])
  // and an invite code already here stays
  const mine = { ...referral, code: 'MINE2345', device: 'e'.repeat(22) }
  assert.equal(mergeDevice(cleanDevice({ w: wellness({ referral: mine }) }), crafted).next.w.referral.code, 'MINE2345')
})

test('merge: an old address with no dated activity never overrides choices made here', () => {
  // the canonical phone: Leo saved, a profile edited an hour ago, reminders at 06:00
  const here = cleanDevice({ w: wellness({ members: [member('n1', 'New', { updatedAt: Date.now() - 3600e3 })], logs: {}, reminders: [{ id: 'morning', time: '06:00', on: true }] }), mySign: 'leo', place: { id: 'delhi' } })
  // the old address: only a saved sign and a place, or profiles with no edit time
  const onlySign = cleanDevice({ mySign: 'aries', place: { id: 'kolkata' } })
  const undated = cleanDevice({ w: wellness({ members: [member('o1', 'Old', { updatedAt: 0 })], logs: {}, reminders: [{ id: 'morning', time: '09:00', on: true }] }), mySign: 'aries' })
  for (const moved of [onlySign, undated]) {
    const { next, summary } = mergeDevice(here, moved)
    assert.equal(next.mySign, 'leo')
    assert.deepEqual(next.place, { id: 'delhi' })
    assert.equal(next.w.reminders[0].time, '06:00')
    assert.equal(summary.sign, null, 'the kept sign is not listed as moved')
    assert.equal(summary.reminders, false)
    assert.ok(summary.notes.includes('settings-kept'))
  }
  // neither side dated: still this phone's own
  assert.equal(mergeDevice(cleanDevice({ mySign: 'virgo' }), onlySign).next.mySign, 'virgo')
  // the summary lists a moved sign only when it was taken
  const taken = mergeDevice(cleanDevice({}), onlySign)
  assert.equal(taken.next.mySign, 'aries')
  assert.equal(taken.summary.sign, 'aries')
  assert.equal(taken.summary.notes.includes('settings-kept'), false)
  // the same sign on both sides: nothing changed, nothing listed, nothing "kept"
  const both = mergeDevice(cleanDevice({ mySign: 'aries' }), onlySign)
  assert.equal(both.summary.sign, null)
  assert.equal(both.summary.notes.includes('settings-kept'), false)
})
