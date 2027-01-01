import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { secondsToNewDay, SLACK_S } from '@/lib/dayExpiry'
import { siteDayKey } from '@/lib/siteDay'

const APP = new URL('../../app/', import.meta.url)
const files = readdirSync(APP, { recursive: true }).map(String)
const read = (f) => readFileSync(new URL(f.split('/').map(encodeURIComponent).join('/'), APP), 'utf8')
const ist = (s) => Date.parse(`${s}+05:30`)

test('expiry is just after the next India-time midnight', () => {
  assert.equal(secondsToNewDay(ist('2027-01-02T00:00:00')), 86400 + SLACK_S)
  assert.equal(secondsToNewDay(ist('2027-01-02T12:00:00')), 43200 + SLACK_S)
  assert.equal(secondsToNewDay(ist('2027-01-02T23:59:59')), 1 + SLACK_S)
  for (let m = 0; m < 1440; m += 7) {
    const now = ist('2027-02-28T00:00:00') + m * 60000
    const s = secondsToNewDay(now)
    assert.equal(siteDayKey(now + s * 1000), '2027-03-01')
    assert.equal(siteDayKey(now + (s - SLACK_S - 1) * 1000), '2027-02-28')
  }
})

test('every page that revalidates does it once a day, at midnight', () => {
  const pages = files.filter((f) => f.endsWith('page.js') && /export const revalidate/.test(read(f)))
  assert.equal(pages.length, 6, pages.join(', '))
  for (const f of pages) {
    assert.match(read(f), /export const revalidate = 86400\n/, f)
    assert.match(read(f), /\n  await expireAtMidnight\(\)\n/, f)
  }
})

test('loading screens are client components, so their pages stay prerendered', () => {
  const loading = files.filter((f) => f.endsWith('loading.js'))
  assert.ok(loading.length)
  for (const f of loading) assert.match(read(f), /^'use client'/, f)
})
