// lib/signs.js (facts and names, for client bundles) agrees with the full sign data
// the server reads (lib/zodiacData.js, content/signs/<locale>.json).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as lite from '../../lib/signs.js'
import * as full from '../../lib/zodiacData.js'
import { memberSign, getZodiacSign } from '../../lib/zodiacLogic.js'
import fs from 'node:fs'
import en from '../../content/signs/en.json' with { type: 'json' }
import hi from '../../content/signs/hi.json' with { type: 'json' }
import bn from '../../content/signs/bn.json' with { type: 'json' }

const content = { en, hi, bn }

test('sign names in lib/signs.js match content/signs/<locale>.json', () => {
  for (const locale of ['en', 'hi', 'bn']) {
    assert.deepEqual(lite.getAllSlugs(), Object.keys(content[locale]))
    for (const slug of lite.getAllSlugs()) assert.equal(lite.getSignBySlug(slug, locale).name, content[locale][slug].name, `${locale} ${slug}`)
  }
})

test('the full sign data is the light facts plus the texts', () => {
  for (const locale of ['en', 'hi', 'bn']) {
    for (const s of full.getAllSigns(locale)) {
      const facts = lite.getSignBySlug(s.slug, locale)
      for (const [k, v] of Object.entries(facts)) assert.deepEqual(s[k], v, `${locale} ${s.slug}.${k}`)
      assert.ok(Array.isArray(s.traits.positive) && s.description, `${locale} ${s.slug} texts`)
      assert.equal(facts.traits, undefined, 'no texts in the light data')
    }
  }
  assert.equal(full.getSignBySlug('nope'), null)
  assert.equal(lite.getSignBySlug('nope'), null)
  assert.equal(lite.getSignBySlug('leo', 'xx').name, 'Leo', 'unknown language falls back to English')
})

test('memberSign: sun sign of a profile by its zodiac system', () => {
  assert.equal(memberSign({ dob: '1990-08-10' }, 'en').slug, 'leo')
  assert.equal(memberSign({ dob: '1990-08-10', system: 'sidereal' }, 'hi').name, 'कर्क')
  assert.equal(memberSign({ dob: '' }, 'en'), null)
})

// The inline script's source, as the page sends it (the component file is JSX).
const PROFILES_SCRIPT = JSON.parse(/const SCRIPT = (".*")\n/.exec(fs.readFileSync(new URL('../../components/wellness/ProfilesScript.js', import.meta.url), 'utf8'))[1])

test('ProfilesScript marks <html> only when profiles are saved', () => {
  const run = (stored) => {
    const attrs = {}
    const localStorage = { getItem: () => stored }
    const document = { documentElement: { setAttribute: (k, v) => { attrs[k] = v } } }
    new Function('localStorage', 'document', PROFILES_SCRIPT)(localStorage, document)
    return attrs['data-profiles'] === '1'
  }
  assert.equal(run(null), false)
  assert.equal(run('{"members":[]}'), false)
  assert.equal(run('not json'), false)
  assert.equal(run('{"members":[{"id":"a","name":"A"}]}'), true)
})

test('the sidereal sign of a full birth date follows that year\'s Sankranti (noon IST), not fixed ranges', () => {
  // 1990 (Lahiri): Mesha 14 Apr 04:00, Vrishabha 15 May 00:45, Mithuna 15 Jun 07:15, Simha 17 Aug 02:30,
  // Kanya 17 Sep 02:30, Tula 17 Oct 14:30 (after noon: the 17th is still Kanya), Makara 14 Jan 09:30 IST.
  const cases = [
    ['1990-04-13', 'pisces'], ['1990-04-14', 'aries'], ['1990-05-14', 'aries'], ['1990-05-15', 'taurus'],
    ['1990-06-14', 'taurus'], ['1990-06-15', 'gemini'], ['1990-08-16', 'cancer'], ['1990-08-17', 'leo'],
    ['1990-09-16', 'leo'], ['1990-09-17', 'virgo'], ['1990-10-17', 'virgo'], ['1990-10-18', 'libra'],
    ['1990-01-13', 'sagittarius'], ['1990-01-14', 'capricorn'],
    // Sankranti moves between years: Mesha on 13 Apr in 2024 (21:15 IST on the 13th, so the 13th is Meena).
    ['2024-04-13', 'pisces'], ['2024-04-14', 'aries'],
  ]
  for (const [d, want] of cases) assert.equal(getZodiacSign(d, 'sidereal'), want, d)
  // Tropical answers and dates without a usable year keep the ranges.
  assert.equal(getZodiacSign('1990-04-14', 'tropical'), 'aries')
  assert.equal(getZodiacSign('0099-06-15', 'sidereal'), 'gemini')
})
