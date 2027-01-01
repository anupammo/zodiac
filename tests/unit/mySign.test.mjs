// The saved sign is always Western (lib/mySign.js): a Sidereal answer in the home finder saves
// the tropical sun sign of the same birth date (lib/zodiacLogic.js signToRemember).
// Run: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getZodiacSign, signToRemember } from '@/lib/zodiacLogic.js'
import { getMySign, setMySign, mySignValue, MY_SIGN_KEY } from '@/lib/mySign.js'
import { readDevice, KEYS } from '@/lib/move/data.js'
import en from '../../messages/en.json' with { type: 'json' }
import hi from '../../messages/hi.json' with { type: 'json' }
import bn from '../../messages/bn.json' with { type: 'json' }

function fakeBrowser(initial = {}) {
  const store = new Map(Object.entries(initial))
  const attrs = new Map()
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)) },
    removeItem: (k) => { store.delete(k) },
  }
  globalThis.document = { documentElement: { setAttribute: (k, v) => attrs.set(k, v), removeAttribute: (k) => attrs.delete(k) } }
  return { store, attrs }
}

test('21 Mar 1990: Sidereal Pisces, the saved sign is Western Aries', () => {
  assert.equal(getZodiacSign('1990-03-21', 'sidereal'), 'pisces')
  assert.equal(getZodiacSign('1990-03-21', 'tropical'), 'aries')
  assert.equal(signToRemember('1990-03-21'), 'aries')
})

test('signToRemember gives the Western sign where the rashi differs', () => {
  // [date, rashi shown by a Sidereal answer, Western sign saved]
  for (const [day, rashi, west] of [
    ['1990-03-21', 'pisces', 'aries'],
    ['1995-08-10', 'cancer', 'leo'],
    ['2000-01-01', 'sagittarius', 'capricorn'],
    ['1985-11-30', 'scorpio', 'sagittarius'],
    ['1990-04-15', 'aries', 'aries'],
  ]) {
    assert.equal(getZodiacSign(day, 'sidereal'), rashi, day)
    assert.equal(signToRemember(day), west, day)
  }
})

test('the rashi and the Western sign differ on most days of a year', () => {
  let differ = 0
  for (let t = Date.UTC(1990, 0, 1); t < Date.UTC(1991, 0, 1); t += 864e5) {
    const day = new Date(t).toISOString().slice(0, 10)
    if (getZodiacSign(day, 'sidereal') !== signToRemember(day)) differ++
  }
  // Most dates have another rashi than Western sign: the case the home finder now handles.
  assert.ok(differ > 250 && differ < 330, `differ on ${differ} days`)
})

test('stored value: { slug, v: 1, sys: tropical }, marked when saved from a Sidereal answer', () => {
  assert.deepEqual(mySignValue('leo'), { slug: 'leo', v: 1, sys: 'tropical' })
  assert.deepEqual(mySignValue('aries', { from: 'sidereal' }), { slug: 'aries', v: 1, sys: 'tropical', from: 'sidereal' })
  assert.deepEqual(mySignValue('aries', { from: 'elsewhere' }), { slug: 'aries', v: 1, sys: 'tropical' })
})

test('getMySign reads old values, new values, and never a non-tropical one', () => {
  fakeBrowser({ [MY_SIGN_KEY]: JSON.stringify({ slug: 'leo', v: 1 }) })
  assert.equal(getMySign(), 'leo', 'a value saved before 2027 keeps working')
  fakeBrowser({ [MY_SIGN_KEY]: JSON.stringify({ slug: 'aries', v: 1, sys: 'tropical', from: 'sidereal' }) })
  assert.equal(getMySign(), 'aries')
  fakeBrowser({ [MY_SIGN_KEY]: JSON.stringify({ slug: 'pisces', v: 1, sys: 'sidereal' }) })
  assert.equal(getMySign(), null, 'a sidereal slot is never read as the Western sign')
  fakeBrowser({ [MY_SIGN_KEY]: '{"slug":"pluto","v":1}' })
  assert.equal(getMySign(), null)
})

test('setMySign writes the tropical format and the page attribute; null forgets', () => {
  const { store, attrs } = fakeBrowser()
  setMySign('aries', { from: 'sidereal' })
  assert.deepEqual(JSON.parse(store.get(MY_SIGN_KEY)), { slug: 'aries', v: 1, sys: 'tropical', from: 'sidereal' })
  assert.equal(attrs.get('data-mysign'), '1')
  setMySign('leo')
  assert.deepEqual(JSON.parse(store.get(MY_SIGN_KEY)), { slug: 'leo', v: 1, sys: 'tropical' })
  setMySign(null)
  assert.equal(store.has(MY_SIGN_KEY), false)
  assert.equal(attrs.has('data-mysign'), false)
})

test('moving data reads the new format and skips a non-tropical slot', () => {
  const dev = (v) => readDevice((k) => (k === KEYS.mySign ? JSON.stringify(v) : null))
  assert.equal(dev({ slug: 'aries', v: 1, sys: 'tropical', from: 'sidereal' }).mySign, 'aries')
  assert.equal(dev({ slug: 'leo', v: 1 }).mySign, 'leo')
  assert.equal(dev({ slug: 'pisces', v: 1, sys: 'sidereal' }).mySign ?? null, null)
})

test('the Western-sign wording exists in every language with its placeholders', () => {
  for (const [lang, m] of [['en', en], ['hi', hi], ['bn', bn]]) {
    for (const key of ['rememberWestern', 'savedWestern', 'westernSaved', 'westernHint']) {
      const s = m.kit[key]
      assert.ok(typeof s === 'string' && s.includes('{sign}'), `${lang} kit.${key}`)
    }
    assert.ok(m.kit.westernHint.includes('{vedic}'), `${lang} kit.westernHint names the rashi`)
  }
})
