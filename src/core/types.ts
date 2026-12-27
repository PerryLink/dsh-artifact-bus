/**
 * Frozen v1 TypeScript contract for `dsh-artifact-bus` (P20).
 * Downstream plugins may depend on this structural interface without hard-coupling
 * to `dsh-artifact-bus`: when `ctx.perrylinkArtifactBus` is absent, tools fall back
 * cleanly to ordinary local file paths.
 */

export const ARTIFACT_URI_PREFIX = 'artifact://' as const
export const ARTIFACT_ID_PATTERN = /^art_[0-9a-f]{16}$/

export interface SelfHealingErrorPayload {
  code: string
  message: string
  retryable: boolean
  nextStep: string
}

export class ArtifactBusError extends Error {
  readonly code: string
  readonly retryable: boolean
  readonly nextStep: string

  constructor(code: string, message: string, options?: { retryable?: boolean; nextStep?: string }) {
    super(message)
    this.name = 'ArtifactBusError'
    this.code = code
    this.retryable = options?.retryable ?? false
    this.nextStep = options?.nextStep ?? 'Verify the artifactId/sessionId and retry.'
  }

  toPayload(): SelfHealingErrorPayload {
    return {
      code: this.code,
      message: this.message,
      retryable: this.retryable,
      nextStep: this.nextStep,
    }
  }
}

export interface ArtifactMeta {
  artifactId: string
  uri: `artifact://${string}`
  sessionId: string
  mimeType: string
  filename?: string
  producer?: string
  sizeBytes: number
  sha256: string
  lineCount?: number
  createdAt: string
  lastAccessedAt: string
  expiresAt: string
  tags: string[]
  metadata: Record<string, string | number | boolean>
}

export interface ArtifactPutInput {
  sessionId: string
  mimeType: string
  /** Inline UTF-8 text or base64 payload (mutually exclusive with sourcePath). */
  content?: string
  contentEncoding?: 'utf8' | 'base64'
  /** Copy bytes from an existing local file path (mutually exclusive with content). */
  sourcePath?: string
  filename?: string
  producer?: string
  ttlSeconds?: number
  tags?: string[]
  metadata?: Record<string, string | number | boolean>
}

export interface ArtifactPutResult {
  meta: ArtifactMeta
  deduplicated: boolean
}

export interface ArtifactSliceOptions {
  sessionId: string
  artifactId: string
  mode?: 'lines' | 'bytes'
  offset?: number
  limit?: number
  verifyIntegrity?: boolean
}

export interface ArtifactSliceResult {
  artifactId: string
  mimeType: string
  mode: 'lines' | 'bytes'
  offset: number
  limit: number
  returned: number
  total: number
  hasMore: boolean
  content: string
  encoding: 'utf8' | 'base64'
  integrityVerified: boolean
}

export interface ArtifactGcOptions {
  sessionId?: string
  maxTotalBytes?: number
  purgeExpired?: boolean
  dryRun?: boolean
}

export interface ArtifactGcResult {
  dryRun: boolean
  removedIds: string[]
  reclaimedBytes: number
  remainingCount: number
  remainingBytes: number
}

export interface PerrylinkArtifactBusService {
  readonly contractVersion: 1
  put(input: ArtifactPutInput): Promise<ArtifactPutResult>
  getMeta(artifactId: string, sessionId: string): Promise<ArtifactMeta>
  resolveReadPath(artifactId: string, sessionId: string, verifyIntegrity?: boolean): Promise<string>
  readSlice(options: ArtifactSliceOptions): Promise<ArtifactSliceResult>
  gc(options?: ArtifactGcOptions): Promise<ArtifactGcResult>
}

export function normalizeArtifactId(raw: string): string {
  const trimmed = raw.trim()
  const id = trimmed.startsWith(ARTIFACT_URI_PREFIX)
    ? trimmed.slice(ARTIFACT_URI_PREFIX.length)
    : trimmed
  if (!ARTIFACT_ID_PATTERN.test(id)) {
    throw new ArtifactBusError(
      'E_ART_INVALID_ID',
      `Invalid artifact identifier: ${trimmed.slice(0, 64)}`,
      {
        retryable: false,
        nextStep: 'Pass an artifactId like "art_<16 hex>" or "artifact://art_<16 hex>" returned by artifact_put.',
      },
    )
  }
  return id
}
