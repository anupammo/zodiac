// lib/signs.js (facts and names, for client bundles) agrees with the full sign data
// the server reads (lib/zodiacData.js, content/signs/<locale>.json).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as lite from '../../lib/signs.js'
import * as full from '../../lib/zodiacData.js'
import { memberSign } from '../../lib/zodiacLogic.js'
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
