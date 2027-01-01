// The yearly pages' addresses: the evergreen redirect follows CURRENT, and the helpers
// other pages link with stay inside YEARS.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { CURRENT, YEARS, hubPath, signPath, yearFor, yearLabel, isYear, isSlug } from '../../lib/yearly/years.js'

test('next.config.js redirects /horoscope/yearly and /rashifal/yearly to CURRENT', () => {
  const src = fs.readFileSync(new URL('../../next.config.js', import.meta.url), 'utf8')
  assert.equal(Number(src.match(/YEARLY_CURRENT = (\d{4})/)[1]), CURRENT)
  assert.ok(YEARS.includes(CURRENT))
})

test('paths, year labels and the year a site day links to', () => {
  assert.equal(hubPath('western'), '/horoscope/2027')
  assert.equal(signPath('vedic', 'aries'), '/rashifal/2027/aries')
  assert.equal(yearLabel('bn', 2027), '২০২৭')
  assert.equal(yearLabel('hi', 2027), '2027')
  assert.equal(yearFor('2027-06-01'), 2027)
  assert.equal(yearFor('2031-06-01'), CURRENT)
  assert.ok(isYear('2027') && !isYear('2028x') && !isYear(2026))
  assert.ok(isSlug('pisces') && !isSlug('xyz'))
})
