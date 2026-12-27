# dsh-artifact-bus

[简体中文](README.md) | English

> Headless typed artifact handle bus for zero-rephrase cross-plugin handoff in DeepSeek Harness (`perrylink-artifact-bus`).

<!-- automd:compat -->
- **DSH Compatibility**: `>=0.4.0-rc.1 <0.5.0-0`
- **Node.js**: `>=24.9.0 <25 || >=26.13.1`
- **Data Flow**: Local-only (`~/.dsh/artifacts` or configured workspace), zero outbound network calls
- **License**: Apache-2.0
<!-- /automd:compat -->

## Overview

`dsh-artifact-bus` eliminates context-window bloat and LLM rephrasing loss when chaining multiple DeepSeek Harness plugins. Instead of pasting megabytes of CSV rows, parsed invoice arrays, or JSON payloads into chat turns, producer plugins write strongly typed artifacts to a local content-addressed store and pass compact `artifact://<id>` handles to downstream consumers.

## Quick Start

Install the plugin in DeepSeek Harness:

```bash
dsh plugin add dsh-artifact-bus
```

Or enable it via `cordis.patch.yml`:

```yaml
plugins:
  perrylink-artifact-bus:
    baseDir: ~/.dsh/artifacts
    defaultTtlHours: 72
    maxInlineBytes: 65536
```

**First prompt to try**:

> Store the parsed expense JSON as a typed artifact handle and return only the schema summary and first 5 rows so the next plugin can consume it directly.

## Core Capabilities

- **Content-Addressed Typed Handles**: Assigns SHA-256 checksums, MIME/schema tags, row counts, and TTL metadata to every stored artifact.
- **Paginated Slice Reads**: Streams bounded byte or row slices (`artifact_read_slice`) without flooding the model context window.
- **Cross-Plugin Service Injection**: Exposes `perrylinkArtifactBus` on the Cordis context so sibling plugins can read/write artifacts in-process.
- **Deterministic Garbage Collection**: Purges expired or orphaned artifacts via `artifact_gc` with dry-run previews before deletion.

## How It Works

1. A producer plugin or agent calls `artifact_put` with structured JSON, CSV, Markdown, or binary metadata.
2. `dsh-artifact-bus` writes the payload atomically under `baseDir`, records its SHA-256 digest and TTL in the index, and returns a compact handle (`artifact://<id>`).
3. Downstream plugins inspect headers via `artifact_get_meta` or read bounded chunks via `artifact_read_slice`.
4. Periodic or manual `artifact_gc` calls reclaim expired handles safely.

## Tools

| Tool | Purpose | Side Effects |
| --- | --- | --- |
| `artifact_put` | Store a typed payload and return a compact `artifact://<id>` handle with SHA-256 digest and TTL | Writes local artifact file |
| `artifact_get_meta` | Inspect artifact schema, size, checksum, creation time, and expiration without loading payload | Read-only |
| `artifact_read_slice` | Read a bounded offset/limit slice (lines, rows, or bytes) from an existing artifact | Read-only |
| `artifact_gc` | Preview (`dryRun: true`) or purge expired/orphaned artifacts | Deletes expired local files when confirmed |

## Configuration

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `baseDir` | `string` | `~/.dsh/artifacts` | Root directory for stored artifacts and index |
| `defaultTtlHours` | `number` | `72` | Default retention window in hours |
| `maxInlineBytes` | `number` | `65536` | Upper bound for inline preview slices |

## Security & Privacy Boundaries

- **Network Boundary**: Strictly local-only; makes zero outbound HTTP requests.
- **Path Traversal Guard**: Resolves all artifact IDs against a strict slug/hash allowlist inside `baseDir`.
- **No Secret Leakage**: Never logs raw payload bodies in error messages; sensitive artifacts can be scoped with short TTLs and purged via `artifact_gc`.

## Compatibility

Tested against DeepSeek Harness `0.4.0-rc.1`, `@deepseek-ai/cordis` `4.2.x`, and Node.js `24.9+`.

## FAQ

**Does `dsh-artifact-bus` require a database?**
No. It uses atomic local filesystem writes with a lightweight JSON metadata index.

**Can other PerryLink plugins use it automatically?**
Yes. Plugins such as `dsh-expense-pack`, `dsh-ecom-recon`, `dsh-bi-canvas`, and `dsh-cv-screen` can pass handles through `perrylinkArtifactBus` when installed alongside it.

## Ecosystem

Part of the **PerryLink DSH Plugin Ecosystem** (`perrylink` on GitHub & npm). Pairs naturally with `dsh-hitl-form` for approval gates and data-heavy plugins like `dsh-ecom-recon`, `dsh-bill-audit`, and `dsh-bi-canvas`.

## Development & License

```bash
pnpm install
pnpm run check
```

Licensed under the **Apache-2.0** License.

<!-- automd:footer -->
