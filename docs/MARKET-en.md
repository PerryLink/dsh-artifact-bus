# Typed Artifact Bus (`dsh-artifact-bus`)

> **SHA-256 content addressing · Strict `<= 8 KB` slice guardrail · Local-only zero-rephrase plugin handoff**

`dsh-artifact-bus` (Cordis ID `perrylink-artifact-bus`, service `perrylinkArtifactBus`) provides a headless, typed artifact handle bus for DeepSeek Harness (DSH). Instead of inlining large tables or long documents into prompts, plugins atomically persist payloads under content-addressed `artifactId` handles and read bounded slices on demand.

## What It Solves

- **Context-window bloat**: Large intermediates stay on disk while `artifact_read_slice` enforces a hard `<= 8 KB` cap per read.
- **Duplicate copies across plugins**: SHA-256 deduplication plus `ctx.provide('perrylinkArtifactBus', service)` and `./contract` enable loose cross-plugin handoff.
- **Unbounded temp growth**: `artifact_gc` cleans expired or over-quota artifacts with dry-run preview support.

## Key Capabilities (4 Tools)

1. `artifact_put` (R1 local write): Atomically stores text or local files (`.tmp` + `rename`) and returns `artifactId` + SHA-256 metadata.
2. `artifact_get_meta` (R0 read-only): Queries size, MIME type, hash, TTL, and tags for an `artifactId`.
3. `artifact_read_slice` (R0 read-only): Streams bounded slices by line or byte offset (`<= 8 KB` per call).
4. `artifact_gc` (R1 local write): Reclaims expired or over-quota artifacts with preview mode.

## Privacy & Security Boundaries

- **Execution isolation (`Plugin Local-Only`)**: Zero outbound network calls and zero native dependencies; payloads stay local.
- **End-to-end data boundary (`Egress: Unknown (Host-Managed)`)**: Slices returned via `artifact_read_slice` enter the host LLM context according to the host model endpoint.
- **Scope**: Built for pipeline intermediates; export long-term archives to permanent directories.

## Quick Install

```bash
dsh plugin --profile <name> add dsh-artifact-bus
```
