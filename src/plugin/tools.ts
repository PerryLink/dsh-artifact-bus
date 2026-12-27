import { defineTool } from '@deepseek-ai/dsh-tools'
import { ArtifactBusError, type PerrylinkArtifactBusService } from '../core/types.js'

export interface ArtifactToolDeps {
  bus: PerrylinkArtifactBusService
  fiberSignal?: AbortSignal
}

function text(value: string): { type: 'text'; text: string }[] {
  return [{ type: 'text', text: value }]
}

function assertNotAborted(fiberSignal?: AbortSignal, execSignal?: AbortSignal): void {
  const signals = [fiberSignal, execSignal].filter((s): s is AbortSignal => Boolean(s))
  if (signals.length === 0) return
  const merged = signals.length === 1 ? signals[0] : AbortSignal.any(signals)
  if (merged.aborted) throw new Error('Operation cancelled')
}

function formatError(err: unknown): Error {
  if (err instanceof ArtifactBusError) {
    return new Error(JSON.stringify(err.toPayload()))
  }
  const message = err instanceof Error ? err.message : String(err)
  return new Error(
    JSON.stringify({
      code: 'E_ART_INTERNAL',
      message,
      retryable: false,
      nextStep: 'Inspect the parameters and retry.',
    }),
  )
}

export function createTools(deps: ArtifactToolDeps) {
  const artifactPut = defineTool({
    name: 'artifact_put',
    isConcurrencySafe: () => false,
    description:
      'Store text, base64 payload, or a local file into the session-scoped artifact bus and return a compact artifact:// handle with SHA-256 integrity metadata. Re-storing identical bytes in the same session is idempotent.',
    parameters: {
      session_id: { type: 'string', required: true, description: 'Logical session ID for ACL isolation' },
      mime_type: { type: 'string', required: true, description: 'MIME type (e.g. text/csv, application/json, application/pdf)' },
      content: { type: 'string', description: 'Inline UTF-8 or base64 content (mutually exclusive with source_path)' },
      content_encoding: { type: 'string', enum: ['utf8', 'base64'], description: 'Encoding of inline content; defaults to utf8' },
      source_path: { type: 'string', description: 'Local file path to copy into the bus (mutually exclusive with content)' },
      filename: { type: 'string', description: 'Optional display filename' },
      producer: { type: 'string', description: 'Optional producer plugin name' },
      ttl_seconds: { type: 'number', description: 'Time-to-live in seconds (60 to 2592000; default 86400)' },
      tags: { type: 'array', items: { type: 'string' }, description: 'Optional searchable tags' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          artifact_id: { type: 'string', required: true },
          uri: { type: 'string', required: true },
          mime_type: { type: 'string', required: true },
          size_bytes: { type: 'number', required: true },
          sha256: { type: 'string', required: true },
          line_count: { type: 'number' },
          expires_at: { type: 'string', required: true },
          deduplicated: { type: 'boolean', required: true },
        },
      },
      render: (_args, value) =>
        text(
          `Stored ${value.uri} (${value.mime_type}, ${value.size_bytes} bytes, sha256 ${value.sha256.slice(0, 12)}…${value.deduplicated ? ', deduplicated' : ''})`,
        ),
    },
    async execute(args, exec) {
      assertNotAborted(deps.fiberSignal, exec?.signal)
      try {
        const res = await deps.bus.put({
          sessionId: args.session_id,
          mimeType: args.mime_type,
          content: args.content,
          contentEncoding: args.content_encoding,
          sourcePath: args.source_path,
          filename: args.filename,
          producer: args.producer,
          ttlSeconds: args.ttl_seconds,
          tags: args.tags,
        })
        return {
          artifact_id: res.meta.artifactId,
          uri: res.meta.uri,
          mime_type: res.meta.mimeType,
          size_bytes: res.meta.sizeBytes,
          sha256: res.meta.sha256,
          ...(res.meta.lineCount !== undefined ? { line_count: res.meta.lineCount } : {}),
          expires_at: res.meta.expiresAt,
          deduplicated: res.deduplicated,
        }
      } catch (err) {
        throw formatError(err)
      }
    },
  })

  const artifactGetMeta = defineTool({
    name: 'artifact_get_meta',
    isConcurrencySafe: () => true,
    description:
      'Retrieve metadata (MIME, size, SHA-256, line count, TTL, tags) for an artifact handle without loading its payload into context.',
    parameters: {
      artifact_id: { type: 'string', required: true, description: 'Artifact ID (art_...) or URI (artifact://art_...)' },
      session_id: { type: 'string', required: true, description: 'Session ID that owns the artifact' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          artifact_id: { type: 'string', required: true },
          uri: { type: 'string', required: true },
          mime_type: { type: 'string', required: true },
          filename: { type: 'string' },
          producer: { type: 'string' },
          size_bytes: { type: 'number', required: true },
          sha256: { type: 'string', required: true },
          line_count: { type: 'number' },
          created_at: { type: 'string', required: true },
          expires_at: { type: 'string', required: true },
          tags: { type: 'array', items: { type: 'string' }, required: true },
        },
      },
      render: (_args, value) =>
        text(
          `${value.uri} | ${value.mime_type} | ${value.size_bytes} bytes | expires ${value.expires_at}`,
        ),
    },
    async execute(args, exec) {
      assertNotAborted(deps.fiberSignal, exec?.signal)
      try {
        const meta = await deps.bus.getMeta(args.artifact_id, args.session_id)
        return {
          artifact_id: meta.artifactId,
          uri: meta.uri,
          mime_type: meta.mimeType,
          ...(meta.filename ? { filename: meta.filename } : {}),
          ...(meta.producer ? { producer: meta.producer } : {}),
          size_bytes: meta.sizeBytes,
          sha256: meta.sha256,
          ...(meta.lineCount !== undefined ? { line_count: meta.lineCount } : {}),
          created_at: meta.createdAt,
          expires_at: meta.expiresAt,
          tags: meta.tags,
        }
      } catch (err) {
        throw formatError(err)
      }
    },
  })

  const artifactReadSlice = defineTool({
    name: 'artifact_read_slice',
    isConcurrencySafe: () => true,
    description:
      'Read a bounded slice (lines or bytes, capped under 8 KB) of an artifact after verifying its SHA-256 integrity.',
    parameters: {
      artifact_id: { type: 'string', required: true, description: 'Artifact ID or artifact:// URI' },
      session_id: { type: 'string', required: true, description: 'Session ID that owns the artifact' },
      mode: { type: 'string', enum: ['lines', 'bytes'], description: 'Slice mode; defaults to lines for text MIME types' },
      offset: { type: 'number', description: 'Zero-based start line or byte offset (default 0)' },
      limit: { type: 'number', description: 'Maximum lines (<=120) or bytes (<=6144) to return' },
      verify_integrity: { type: 'boolean', description: 'Verify SHA-256 before reading (default true)' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          artifact_id: { type: 'string', required: true },
          mode: { type: 'string', required: true },
          offset: { type: 'number', required: true },
          returned: { type: 'number', required: true },
          total: { type: 'number', required: true },
          has_more: { type: 'boolean', required: true },
          encoding: { type: 'string', required: true },
          integrity_verified: { type: 'boolean', required: true },
          content: { type: 'string', required: true },
        },
      },
      render: (_args, value) =>
        text(
          `${value.artifact_id} [${value.mode} ${value.offset}..${value.offset + value.returned}/${value.total}${value.has_more ? ', more' : ''}]\n${value.content}`,
        ),
    },
    async execute(args, exec) {
      assertNotAborted(deps.fiberSignal, exec?.signal)
      try {
        const res = await deps.bus.readSlice({
          artifactId: args.artifact_id,
          sessionId: args.session_id,
          mode: args.mode,
          offset: args.offset,
          limit: args.limit,
          verifyIntegrity: args.verify_integrity,
        })
        return {
          artifact_id: res.artifactId,
          mode: res.mode,
          offset: res.offset,
          returned: res.returned,
          total: res.total,
          has_more: res.hasMore,
          encoding: res.encoding,
          integrity_verified: res.integrityVerified,
          content: res.content,
        }
      } catch (err) {
        throw formatError(err)
      }
    },
  })

  const artifactGc = defineTool({
    name: 'artifact_gc',
    isConcurrencySafe: (args: unknown) => (args as { dry_run?: boolean } | undefined)?.dry_run !== false,
    description:
      'Garbage-collect expired or LRU artifacts to enforce disk quota. Defaults to dry_run=true for safe preview before deletion.',
    parameters: {
      session_id: { type: 'string', description: 'Optional session filter; omit to GC across all sessions' },
      max_total_bytes: { type: 'number', description: 'Optional byte ceiling to evict LRU entries down to' },
      purge_expired: { type: 'boolean', description: 'Remove expired entries (default true)' },
      dry_run: { type: 'boolean', description: 'Preview removals without deleting files (default true)' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          dry_run: { type: 'boolean', required: true },
          removed_count: { type: 'number', required: true },
          removed_ids: { type: 'array', items: { type: 'string' }, required: true },
          reclaimed_bytes: { type: 'number', required: true },
          remaining_count: { type: 'number', required: true },
          remaining_bytes: { type: 'number', required: true },
        },
      },
      render: (_args, value) =>
        text(
          `GC (${value.dry_run ? 'dry-run' : 'applied'}): ${value.removed_count} removed (${value.reclaimed_bytes} bytes), ${value.remaining_count} remaining (${value.remaining_bytes} bytes).`,
        ),
    },
    async execute(args, exec) {
      assertNotAborted(deps.fiberSignal, exec?.signal)
      try {
        const res = await deps.bus.gc({
          sessionId: args.session_id,
          maxTotalBytes: args.max_total_bytes,
          purgeExpired: args.purge_expired,
          dryRun: args.dry_run ?? true,
        })
        return {
          dry_run: res.dryRun,
          removed_count: res.removedIds.length,
          removed_ids: res.removedIds,
          reclaimed_bytes: res.reclaimedBytes,
          remaining_count: res.remainingCount,
          remaining_bytes: res.remainingBytes,
        }
      } catch (err) {
        throw formatError(err)
      }
    },
  })

  return [artifactPut, artifactGetMeta, artifactReadSlice, artifactGc]
}
