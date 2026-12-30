import { createHash, randomBytes } from 'node:crypto'
import { mkdir, open, readFile, realpath, rename, stat, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import {
  ARTIFACT_URI_PREFIX,
  ArtifactBusError,
  normalizeArtifactId,
  type ArtifactGcOptions,
  type ArtifactGcResult,
  type ArtifactMeta,
  type ArtifactPutInput,
  type ArtifactPutResult,
  type ArtifactSliceOptions,
  type ArtifactSliceResult,
  type PerrylinkArtifactBusService,
} from './types.js'

export interface ArtifactBusStoreOptions {
  baseDir: string
  inputRoots?: string[]
  defaultTtlSeconds?: number
  maxArtifactBytes?: number
  maxTotalBytes?: number
}

interface IndexFile {
  schemaVersion: 1
  entries: Record<string, ArtifactMeta>
}

const DEFAULT_TTL_SECONDS = 24 * 60 * 60
const DEFAULT_MAX_ARTIFACT_BYTES = 100 * 1024 * 1024
const DEFAULT_MAX_TOTAL_BYTES = 512 * 1024 * 1024
const MAX_SLICE_BYTES = 6 * 1024
const MAX_SLICE_LINES = 120

function isTextMime(mimeType: string): boolean {
  const lower = mimeType.toLowerCase()
  return (
    lower.startsWith('text/') ||
    lower === 'application/json' ||
    lower === 'application/xml' ||
    lower === 'application/javascript' ||
    lower === 'application/x-ndjson' ||
    lower.endsWith('+json') ||
    lower.endsWith('+xml')
  )
}

function sha256Hex(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex')
}

function deriveArtifactId(sessionId: string, sha256: string): string {
  const digest = createHash('sha256')
    .update(`${sessionId}\0${sha256}`)
    .digest('hex')
    .slice(0, 16)
  return `art_${digest}`
}

function sanitizeSessionId(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed || trimmed.length > 128 || /[\0/\\]/.test(trimmed)) {
    throw new ArtifactBusError(
      'E_ART_INVALID_SESSION',
      `Invalid sessionId: ${String(raw).slice(0, 64)}`,
      {
        retryable: false,
        nextStep: 'Provide a non-empty sessionId without path separators.',
      },
    )
  }
  return trimmed
}

function countLines(buffer: Buffer): number {
  if (buffer.length === 0) return 0
  let count = 1
  for (let i = 0; i < buffer.length; i += 1) {
    if (buffer[i] === 0x0a) count += 1
  }
  if (buffer[buffer.length - 1] === 0x0a) count -= 1
  return count
}

async function atomicWriteFile(targetPath: string, data: Buffer | string): Promise<void> {
  await mkdir(path.dirname(targetPath), { recursive: true, mode: 0o700 })
  const tmpPath = `${targetPath}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`
  await writeFile(tmpPath, data, { mode: 0o600 })
  await rename(tmpPath, targetPath)
}

async function resolveAllowedSourcePath(inputPath: string, inputRoots: string[]): Promise<string> {
  let resolved: string
  try {
    resolved = await realpath(path.resolve(inputPath))
  } catch {
    throw new ArtifactBusError(
      'E_ART_SOURCE_NOT_FOUND',
      `Source file not found or unreadable: ${inputPath}`,
      {
        retryable: false,
        nextStep: 'Check that sourcePath exists and is readable on disk.',
      },
    )
  }
  if (inputRoots.length === 0) return resolved
  const resolvedRoots: string[] = []
  for (const root of inputRoots) {
    try {
      resolvedRoots.push(await realpath(path.resolve(root)))
    } catch {
      resolvedRoots.push(path.resolve(root))
    }
  }
  const normalizedTarget = process.platform === 'win32' ? resolved.toLowerCase() : resolved
  const allowed = resolvedRoots.some((root) => {
    const normalizedRoot = process.platform === 'win32' ? root.toLowerCase() : root
    const withSep = normalizedRoot.endsWith(path.sep) ? normalizedRoot : normalizedRoot + path.sep
    return normalizedTarget === normalizedRoot || normalizedTarget.startsWith(withSep)
  })
  if (!allowed) {
    throw new ArtifactBusError(
      'E_ART_PATH_OUTSIDE_ROOTS',
      `sourcePath is outside allowed input roots: ${inputPath}`,
      {
        retryable: false,
        nextStep: 'Move the file under an allowed workspace root or configure DSH_ARTIFACT_BUS_INPUT_ROOTS.',
      },
    )
  }
  return resolved
}

export class ArtifactBusStore implements PerrylinkArtifactBusService {
  readonly contractVersion = 1 as const
  private readonly baseDir: string
  private readonly blobsDir: string
  private readonly indexPath: string
  private readonly inputRoots: string[]
  private readonly defaultTtlSeconds: number
  private readonly maxArtifactBytes: number
  private readonly maxTotalBytes: number
  private writeQueue: Promise<unknown> = Promise.resolve()

  constructor(options: ArtifactBusStoreOptions) {
    this.baseDir = path.resolve(options.baseDir)
    this.blobsDir = path.join(this.baseDir, 'blobs')
    this.indexPath = path.join(this.baseDir, 'index.json')
    this.inputRoots = options.inputRoots ?? []
    this.defaultTtlSeconds = options.defaultTtlSeconds ?? DEFAULT_TTL_SECONDS
    this.maxArtifactBytes = options.maxArtifactBytes ?? DEFAULT_MAX_ARTIFACT_BYTES
    this.maxTotalBytes = options.maxTotalBytes ?? DEFAULT_MAX_TOTAL_BYTES
  }

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.writeQueue.then(fn, fn)
    this.writeQueue = next.then(
      () => undefined,
      () => undefined,
    )
    return next
  }

  private blobPath(artifactId: string): string {
    return path.join(this.blobsDir, `${artifactId}.bin`)
  }

  private async loadIndex(): Promise<IndexFile> {
    try {
      const raw = await readFile(this.indexPath, 'utf8')
      const parsed = JSON.parse(raw) as Partial<IndexFile>
      if (parsed && parsed.schemaVersion === 1 && parsed.entries && typeof parsed.entries === 'object') {
        return { schemaVersion: 1, entries: parsed.entries }
      }
    } catch {
      // Fresh store or unreadable index falls back cleanly to empty index.
    }
    return { schemaVersion: 1, entries: {} }
  }

  private async saveIndex(index: IndexFile): Promise<void> {
    await atomicWriteFile(this.indexPath, JSON.stringify(index, null, 2))
  }

  async put(input: ArtifactPutInput): Promise<ArtifactPutResult> {
    const sessionId = sanitizeSessionId(input.sessionId)
    const mimeType = input.mimeType?.trim()
    if (!mimeType) {
      throw new ArtifactBusError('E_ART_INVALID_MIME', 'mimeType is required.', {
        retryable: false,
        nextStep: 'Provide a MIME type such as "text/csv", "application/json", or "application/pdf".',
      })
    }
    if ((input.content === undefined) === (input.sourcePath === undefined)) {
      throw new ArtifactBusError(
        'E_ART_INVALID_INPUT',
        'Provide exactly one of "content" or "sourcePath".',
        {
          retryable: false,
          nextStep: 'Pass either inline "content" or a local "sourcePath", not both or neither.',
        },
      )
    }

    let payload: Buffer
    let derivedFilename = input.filename?.trim() || undefined
    if (input.sourcePath !== undefined) {
      const resolved = await resolveAllowedSourcePath(input.sourcePath, this.inputRoots)
      const info = await stat(resolved)
      if (!info.isFile()) {
        throw new ArtifactBusError('E_ART_NOT_A_FILE', `sourcePath is not a regular file: ${input.sourcePath}`, {
          retryable: false,
          nextStep: 'Point sourcePath to a regular file rather than a directory.',
        })
      }
      if (info.size > this.maxArtifactBytes) {
        throw new ArtifactBusError(
          'E_ART_TOO_LARGE',
          `Artifact exceeds max size (${info.size} > ${this.maxArtifactBytes} bytes).`,
          {
            retryable: false,
            nextStep: 'Split the file or raise DSH_ARTIFACT_BUS_MAX_BYTES.',
          },
        )
      }
      payload = await readFile(resolved)
      if (!derivedFilename) derivedFilename = path.basename(resolved)
    } else {
      const encoding = input.contentEncoding ?? 'utf8'
      payload = Buffer.from(input.content ?? '', encoding)
      if (payload.length > this.maxArtifactBytes) {
        throw new ArtifactBusError(
          'E_ART_TOO_LARGE',
          `Artifact exceeds max size (${payload.length} > ${this.maxArtifactBytes} bytes).`,
          {
            retryable: false,
            nextStep: 'Pass sourcePath for large files or split the payload.',
          },
        )
      }
    }

    const sha256 = sha256Hex(payload)
    const artifactId = deriveArtifactId(sessionId, sha256)
    const now = new Date()
    const ttlSeconds = Math.max(60, Math.min(input.ttlSeconds ?? this.defaultTtlSeconds, 30 * 24 * 3600))
    const expiresAt = new Date(now.getTime() + ttlSeconds * 1000).toISOString()

    return this.enqueue(async () => {
      const index = await this.loadIndex()
      const existing = index.entries[artifactId]
      const targetBlob = this.blobPath(artifactId)

      if (existing && existing.sessionId === sessionId) {
        try {
          const existingBytes = await readFile(targetBlob)
          if (sha256Hex(existingBytes) === existing.sha256) {
            existing.lastAccessedAt = now.toISOString()
            if (expiresAt > existing.expiresAt) existing.expiresAt = expiresAt
            await this.saveIndex(index)
            return { meta: existing, deduplicated: true }
          }
        } catch {
          // Blob missing or corrupted; overwrite cleanly below.
        }
      }

      await atomicWriteFile(targetBlob, payload)
      const meta: ArtifactMeta = {
        artifactId,
        uri: `${ARTIFACT_URI_PREFIX}${artifactId}`,
        sessionId,
        mimeType,
        filename: derivedFilename,
        producer: input.producer?.trim() || undefined,
        sizeBytes: payload.length,
        sha256,
        lineCount: isTextMime(mimeType) ? countLines(payload) : undefined,
        createdAt: now.toISOString(),
        lastAccessedAt: now.toISOString(),
        expiresAt,
        tags: [...new Set((input.tags ?? []).map((t) => t.trim()).filter(Boolean))],
        metadata: input.metadata ?? {},
      }
      index.entries[artifactId] = meta
      await this.saveIndex(index)

      // Opportunistic quota enforcement when total bytes exceed ceiling.
      const totalBytes = Object.values(index.entries).reduce((sum, e) => sum + e.sizeBytes, 0)
      if (totalBytes > this.maxTotalBytes) {
        await this.gcUnlocked(index, {
          maxTotalBytes: this.maxTotalBytes,
          purgeExpired: true,
          dryRun: false,
          protectId: artifactId,
        })
      }

      return { meta, deduplicated: false }
    })
  }

  async getMeta(rawArtifactId: string, rawSessionId: string): Promise<ArtifactMeta> {
    const artifactId = normalizeArtifactId(rawArtifactId)
    const sessionId = sanitizeSessionId(rawSessionId)
    const index = await this.loadIndex()
    const meta = index.entries[artifactId]
    if (!meta) {
      throw new ArtifactBusError('E_ART_NOT_FOUND', `Artifact not found: ${artifactId}`, {
        retryable: false,
        nextStep: 'Check the artifactId or re-create the artifact via artifact_put.',
      })
    }
    if (meta.sessionId !== sessionId) {
      throw new ArtifactBusError(
        'E_ART_ACL_DENIED',
        `Artifact ${artifactId} does not belong to session "${sessionId}".`,
        {
          retryable: false,
          nextStep: 'Use the same sessionId that produced the artifact, or re-ingest it in the current session.',
        },
      )
    }
    if (Date.parse(meta.expiresAt) <= Date.now()) {
      throw new ArtifactBusError('E_ART_EXPIRED', `Artifact ${artifactId} has expired.`, {
        retryable: false,
        nextStep: 'Re-generate the artifact or increase ttlSeconds on artifact_put.',
      })
    }
    return meta
  }

  async resolveReadPath(rawArtifactId: string, rawSessionId: string, verifyIntegrity = true): Promise<string> {
    const meta = await this.getMeta(rawArtifactId, rawSessionId)
    const blob = this.blobPath(meta.artifactId)
    let buf: Buffer
    try {
      buf = await readFile(blob)
    } catch {
      throw new ArtifactBusError('E_ART_BLOB_MISSING', `Backing blob missing for ${meta.artifactId}.`, {
        retryable: false,
        nextStep: 'Re-create the artifact via artifact_put.',
      })
    }
    if (verifyIntegrity && sha256Hex(buf) !== meta.sha256) {
      throw new ArtifactBusError(
        'E_ART_INTEGRITY_FAILED',
        `SHA-256 mismatch for artifact ${meta.artifactId}; backing file may have been modified externally.`,
        {
          retryable: false,
          nextStep: 'Do not mutate artifact blobs in place; re-create the artifact via artifact_put.',
        },
      )
    }
    return blob
  }

  async readSlice(options: ArtifactSliceOptions): Promise<ArtifactSliceResult> {
    const meta = await this.getMeta(options.artifactId, options.sessionId)
    const verify = options.verifyIntegrity ?? true
    const blob = await this.resolveReadPath(meta.artifactId, options.sessionId, verify)
    const mode = options.mode ?? (isTextMime(meta.mimeType) ? 'lines' : 'bytes')
    const offset = Math.max(0, Math.floor(options.offset ?? 0))

    if (mode === 'lines') {
      const limit = Math.max(1, Math.min(Math.floor(options.limit ?? 50), MAX_SLICE_LINES))
      const rawText = await readFile(blob, 'utf8')
      const lines = rawText.length === 0 ? [] : rawText.split(/\r?\n/)
      const slice = lines.slice(offset, offset + limit)
      let joined = slice.join('\n')
      let actualReturned = slice.length
      while (Buffer.byteLength(joined, 'utf8') > MAX_SLICE_BYTES && actualReturned > 1) {
        actualReturned -= 1
        joined = slice.slice(0, actualReturned).join('\n')
      }
      if (Buffer.byteLength(joined, 'utf8') > MAX_SLICE_BYTES) {
        joined = Buffer.from(joined, 'utf8').subarray(0, MAX_SLICE_BYTES).toString('utf8')
      }
      return {
        artifactId: meta.artifactId,
        mimeType: meta.mimeType,
        mode: 'lines',
        offset,
        limit,
        returned: actualReturned,
        total: lines.length,
        hasMore: offset + actualReturned < lines.length,
        content: joined,
        encoding: 'utf8',
        integrityVerified: verify,
      }
    }

    const limit = Math.max(1, Math.min(Math.floor(options.limit ?? 4096), MAX_SLICE_BYTES))
    const fh = await open(blob, 'r')
    try {
      const targetLen = Math.max(0, Math.min(limit, meta.sizeBytes - offset))
      const buf = Buffer.alloc(targetLen)
      if (targetLen > 0) {
        await fh.read(buf, 0, targetLen, offset)
      }
      const asText = isTextMime(meta.mimeType)
      return {
        artifactId: meta.artifactId,
        mimeType: meta.mimeType,
        mode: 'bytes',
        offset,
        limit,
        returned: targetLen,
        total: meta.sizeBytes,
        hasMore: offset + targetLen < meta.sizeBytes,
        content: asText ? buf.toString('utf8') : buf.toString('base64'),
        encoding: asText ? 'utf8' : 'base64',
        integrityVerified: verify,
      }
    } finally {
      await fh.close()
    }
  }

  async gc(options: ArtifactGcOptions = {}): Promise<ArtifactGcResult> {
    return this.enqueue(async () => {
      const index = await this.loadIndex()
      return this.gcUnlocked(index, options)
    })
  }

  private async gcUnlocked(
    index: IndexFile,
    options: ArtifactGcOptions & { protectId?: string },
  ): Promise<ArtifactGcResult> {
    const dryRun = options.dryRun ?? false
    const purgeExpired = options.purgeExpired ?? true
    const maxTotalBytes = options.maxTotalBytes ?? this.maxTotalBytes
    const nowMs = Date.now()

    const removedIds: string[] = []
    let reclaimedBytes = 0

    const candidates = Object.values(index.entries).filter((e) =>
      options.sessionId ? e.sessionId === options.sessionId : true,
    )

    if (purgeExpired) {
      for (const entry of candidates) {
        if (entry.artifactId === options.protectId) continue
        if (Date.parse(entry.expiresAt) <= nowMs) {
          removedIds.push(entry.artifactId)
          reclaimedBytes += entry.sizeBytes
        }
      }
    }

    const removedSet = new Set(removedIds)
    const surviving = candidates
      .filter((e) => !removedSet.has(e.artifactId))
      .sort((a, b) => Date.parse(a.lastAccessedAt) - Date.parse(b.lastAccessedAt))

    let currentBytes = surviving.reduce((sum, e) => sum + e.sizeBytes, 0)
    for (const entry of surviving) {
      if (currentBytes <= maxTotalBytes) break
      if (entry.artifactId === options.protectId) continue
      removedIds.push(entry.artifactId)
      removedSet.add(entry.artifactId)
      reclaimedBytes += entry.sizeBytes
      currentBytes -= entry.sizeBytes
    }

    if (!dryRun && removedIds.length > 0) {
      for (const id of removedIds) {
        delete index.entries[id]
        try {
          await unlink(this.blobPath(id))
        } catch {
          // Already absent on disk.
        }
      }
      await this.saveIndex(index)
    }

    const remainingEntries = Object.values(index.entries).filter((e) => !removedSet.has(e.artifactId))
    return {
      dryRun,
      removedIds,
      reclaimedBytes,
      remainingCount: remainingEntries.length,
      remainingBytes: remainingEntries.reduce((sum, e) => sum + e.sizeBytes, 0),
    }
  }
}
