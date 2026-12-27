import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ArtifactBusStore } from '../lib/core/store.js'
import { ArtifactBusError } from '../lib/core/types.js'

test('ArtifactBusStore: put, dedup, slice, ACL isolation, integrity & GC', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'dsh-artifact-bus-test-'))
  const bus = new ArtifactBusStore({ baseDir: dir, maxTotalBytes: 256 })

  // 1. Put inline CSV & idempotent dedup
  const csv = 'sku,qty,amount\nA01,2,19900\nA02,1,5900\nA03,4,8800\n'
  const first = await bus.put({
    sessionId: 'sess-alpha',
    mimeType: 'text/csv',
    content: csv,
    filename: 'orders.csv',
    producer: 'dsh-ecom-recon',
    tags: ['orders', '2026-12'],
  })
  assert.equal(first.deduplicated, false)
  assert.match(first.meta.artifactId, /^art_[0-9a-f]{16}$/)
  assert.equal(first.meta.uri, `artifact://${first.meta.artifactId}`)
  assert.equal(first.meta.lineCount, 4)

  const second = await bus.put({
    sessionId: 'sess-alpha',
    mimeType: 'text/csv',
    content: csv,
  })
  assert.equal(second.deduplicated, true)
  assert.equal(second.meta.artifactId, first.meta.artifactId)

  // 2. Session ACL isolation
  await assert.rejects(
    () => bus.getMeta(first.meta.uri, 'sess-beta'),
    (err) => err instanceof ArtifactBusError && err.code === 'E_ART_ACL_DENIED',
  )

  // 3. Bounded line slice with SHA-256 verification
  const slice = await bus.readSlice({
    sessionId: 'sess-alpha',
    artifactId: first.meta.uri,
    mode: 'lines',
    offset: 1,
    limit: 2,
  })
  assert.equal(slice.integrityVerified, true)
  assert.equal(slice.returned, 2)
  assert.equal(slice.hasMore, true)
  assert.equal(slice.content, 'A01,2,19900\nA02,1,5900')

  // 4. Tamper detection
  const blobPath = await bus.resolveReadPath(first.meta.artifactId, 'sess-alpha', true)
  writeFileSync(blobPath, 'TAMPERED', 'utf8')
  await assert.rejects(
    () => bus.readSlice({ sessionId: 'sess-alpha', artifactId: first.meta.artifactId }),
    (err) => err instanceof ArtifactBusError && err.code === 'E_ART_INTEGRITY_FAILED',
  )

  // 5. Dry-run & applied LRU GC
  const dry = await bus.gc({ maxTotalBytes: 0, dryRun: true })
  assert.equal(dry.dryRun, true)
  assert.equal(dry.removedIds.length, 1)

  const applied = await bus.gc({ maxTotalBytes: 0, dryRun: false })
  assert.equal(applied.dryRun, false)
  assert.equal(applied.remainingCount, 0)
})
