// Account retention settings, notice senders and the report-only guard (lib/account/retention.js).
// The database behaviour is tested in tests/db/retention.test.mjs. Run: npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
const R = await import('@/lib/account/retention.js')

test('retention config: report-only unless enforce; dry run; caps only lowered by ?max', () => {
  let c = R.retentionConfig({}, {})
  assert.deepEqual(c, { mode: 'report', dryRun: false, writes: false, maxDeletes: 500, maxWarnings: 200, allowUnnotified: false })
  assert.equal(R.retentionConfig({ ACCOUNT_RETENTION_MODE: 'yes' }).writes, false)
  assert.equal(R.retentionConfig({ ACCOUNT_RETENTION_MODE: ' Enforce ' }).writes, true)
  c = R.retentionConfig({ ACCOUNT_RETENTION_MODE: 'enforce' }, { dry: '1' })
  assert.equal(c.mode, 'enforce'); assert.equal(c.dryRun, true); assert.equal(c.writes, false)
  assert.equal(R.retentionConfig({ ACCOUNT_RETENTION_MODE: 'enforce' }, { dryRun: 'true' }).writes, false)
  assert.equal(R.retentionConfig({ ACCOUNT_RETENTION_MODE: 'enforce' }, { dry: '0' }).writes, true)
  c = R.retentionConfig({ ACCOUNT_RETENTION_MAX_DELETES: '20', ACCOUNT_RETENTION_MAX_WARNINGS: '999999' }, { max: '50' })
  assert.equal(c.maxDeletes, 20); assert.equal(c.maxWarnings, 50)
  assert.equal(R.retentionConfig({ ACCOUNT_RETENTION_MAX_WARNINGS: '999999' }).maxWarnings, R.HARD_MAX)
  assert.equal(R.retentionConfig({}, { max: 'abc' }).maxDeletes, 0) // a bad ?max deletes nothing
  assert.equal(R.retentionConfig({ ACCOUNT_RETENTION_MAX_DELETES: '-3' }).maxDeletes, 500)
  assert.equal(R.retentionConfig({ ACCOUNT_RETENTION_ALLOW_UNNOTIFIED: '1' }).allowUnnotified, true)
})

test('retention sender: never a third-party service; the notice words carry the account link', async () => {
  // Whatever is set in the environment, nothing is sent anywhere (docs/ACCOUNTS.md "Notice sender").
  assert.equal(R.pickSender().channel, 'none')
  assert.equal(R.pickSender({ RESEND_API_KEY: 'k', ACCOUNT_EMAIL_FROM: 'a@b.test' }).channel, 'none')
  assert.equal('resendSender' in R, false)
  assert.equal(R.accountUrl({ NEXTAUTH_URL: 'https://zodiac.example/' }), 'https://zodiac.example/account')
  assert.match(R.NOTICE.text('Asha', 'https://x.test/account'), /^Hello Asha,[\s\S]*https:\/\/x\.test\/account/)
  const list = Array.from({ length: 3 }, (_, i) => ({ id: `u${i}`, email: `u${i}@x.test`, name: null }))
  assert.equal((await R.noneSender.send(list)).size, 3)
})

test('retention report-only run issues one read and no writes', async () => {
  const seen = []
  const sql = (strings) => { seen.push(strings.join('?')); return Promise.resolve([{ inactive: 9, warn_due: 4, delete_due: 3, delete_blocked: 1 }]) }
  for (const config of [R.retentionConfig({}), R.retentionConfig({ ACCOUNT_RETENTION_MODE: 'enforce' }, { dry: '1' })]) {
    seen.length = 0
    const s = await R.runRetention({ config, sender: R.noneSender, sql })
    assert.equal(seen.length, 1); assert.doesNotMatch(seen[0], /\b(DELETE|UPDATE|INSERT)\b/)
    assert.equal(s.deleteDue, 3); assert.equal(s.deleted, 0); assert.equal(s.warned, 0)
  }
})
