// The rate limiter's address-hash salt (lib/ratelimit.js): RATE_LIMIT_SECRET as an override, else
// derived from NEXTAUTH_SECRET (HKDF-SHA256, label 'zodiac/ratelimit/v1'), else a fallback that warns
// once per process. Run: npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHash, hkdfSync } from 'node:crypto'
const L = await import('@/lib/ratelimit.js')

const NA = 'nextauth-secret-for-tests-0123456789abcdef'
const saved = { ...process.env }
function withEnv(env, fn) {
  for (const k of ['RATE_LIMIT_SECRET', 'NEXTAUTH_SECRET', 'CRON_SECRET', 'NODE_ENV', 'DATABASE_URL']) delete process.env[k]
  Object.assign(process.env, env)
  try { return fn() } finally {
    for (const k of ['RATE_LIMIT_SECRET', 'NEXTAUTH_SECRET', 'CRON_SECRET', 'NODE_ENV', 'DATABASE_URL']) { if (k in saved) process.env[k] = saved[k]; else delete process.env[k] }
  }
}
const expectKey = (salt, day, addr, name = 'push') => `${name}:${createHash('sha256').update(`${salt}|${day}|${addr}`).digest('hex').slice(0, 32)}`

test('salt: the override wins, and keys are exactly as before with it', () => {
  const s = L.saltSource({ RATE_LIMIT_SECRET: 'over', NEXTAUTH_SECRET: NA, CRON_SECRET: 'c' })
  assert.deepEqual(s, { source: 'override', salt: 'over' })
  withEnv({ RATE_LIMIT_SECRET: 'over', NEXTAUTH_SECRET: NA }, () => {
    assert.equal(L.bucketKey('push', '1.2.3.4', new Date('2027-01-05T10:00:00Z')), expectKey('over', '2027-01-05', '1.2.3.4'))
  })
})

test('salt: derived from NEXTAUTH_SECRET with HKDF-SHA256 and a fixed label; one-way and never the secret', () => {
  const s = L.saltSource({ NEXTAUTH_SECRET: NA })
  assert.equal(s.source, 'nextauth')
  assert.equal(L.SALT_LABEL, 'zodiac/ratelimit/v1')
  assert.equal(s.salt, Buffer.from(hkdfSync('sha256', NA, Buffer.alloc(0), 'zodiac/ratelimit/v1', 32)).toString('hex'))
  assert.match(s.salt, /^[0-9a-f]{64}$/)
  assert.notEqual(s.salt, NA)
  assert.ok(!s.salt.includes(NA) && !NA.includes(s.salt))
  // Not a plain hash of the secret (domain separation): another label gives another value.
  assert.notEqual(s.salt, createHash('sha256').update(NA).digest('hex'))
  assert.notEqual(s.salt, L.deriveSalt(NA, 'zodiac/other/v1'))
  // Deterministic: every instance derives the same salt, so buckets are shared.
  assert.equal(L.saltSource({ NEXTAUTH_SECRET: NA }).salt, s.salt)
  assert.notEqual(L.saltSource({ NEXTAUTH_SECRET: NA + 'x' }).salt, s.salt)
  // Even a secret set to its own derivation does not come back as the salt.
  const self = L.deriveSalt(NA)
  assert.notEqual(L.deriveSalt(self), self)
})

test('bucket keys: stable within a UTC day, new each day, never contain the salt or the address', () => {
  withEnv({ NEXTAUTH_SECRET: NA }, () => {
    const salt = L.saltSource({ NEXTAUTH_SECRET: NA }).salt
    const a = L.bucketKey('push', '203.0.113.9', new Date('2027-01-05T00:00:00Z'))
    const b = L.bucketKey('push', '203.0.113.9', new Date('2027-01-05T23:59:59Z'))
    const c = L.bucketKey('push', '203.0.113.9', new Date('2027-01-06T00:00:00Z'))
    assert.equal(a, b)
    assert.notEqual(a, c)
    assert.equal(a, expectKey(salt, '2027-01-05', '203.0.113.9'))
    assert.notEqual(a, L.bucketKey('push', '203.0.113.10', new Date('2027-01-05T00:00:00Z')))
    assert.ok(!a.includes('203.0.113.9') && !a.includes(salt.slice(0, 16)) && !a.includes(NA))
  })
})

test('warning: only when neither secret is set, once per process', () => {
  const warns = []
  const orig = console.warn
  console.warn = (...a) => warns.push(a.join(' '))
  try {
    const day = new Date('2027-01-05T10:00:00Z')
    withEnv({ NODE_ENV: 'production', DATABASE_URL: 'postgres://x', NEXTAUTH_SECRET: NA }, () => { for (let i = 0; i < 3; i++) L.bucketKey('e', 'a', day) })
    withEnv({ NODE_ENV: 'production', DATABASE_URL: 'postgres://x', RATE_LIMIT_SECRET: 'o' }, () => L.bucketKey('e', 'a', day))
    assert.equal(warns.length, 0)
    withEnv({ NODE_ENV: 'production', DATABASE_URL: 'postgres://x', CRON_SECRET: 'cron' }, () => {
      for (let i = 0; i < 5; i++) L.bucketKey('e', 'a', day)
      assert.equal(L.saltSource(process.env).source, 'fallback')
      assert.notEqual(L.saltSource(process.env).salt, 'cron')
    })
    withEnv({ NODE_ENV: 'production', DATABASE_URL: 'postgres://x' }, () => L.bucketKey('e', 'a', day))
    assert.equal(warns.length, 1)
    assert.match(warns[0], /neither RATE_LIMIT_SECRET nor NEXTAUTH_SECRET/)
    assert.ok(!warns[0].includes('cron'))
  } finally { console.warn = orig }
})
