<div align="center">

# dsh-artifact-bus

**Headless SHA-256 content-addressed artifact handle bus for DSH: replaces inline large files with `artifactId` handles and bounded `<= 8 KB` slice reads for zero-rephrase cross-plugin handoff**

> Built for Digital Staff Hub (DSH) `0.4.x` · Node `^24.22.3 || >=26.13.1` · Cordis ID `perrylink-artifact-bus`

[简体中文](README.md) · **English** · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

## Key Features

- **SHA-256 content addressing & atomic writes**: `artifact_put` persists payloads via `.tmp` + atomic `rename` with automatic byte-level deduplication.
- **Bounded paginated slice reads**: `artifact_read_slice` streams slices by line or byte offset with a hard `<= 8 KB` cap per call to protect the context window.
- **Cross-plugin service contract**: Exposes `ctx.provide('perrylinkArtifactBus', service)` and `./contract` for decoupled handoff across plugins.
- **TTL & quota garbage collection**: `artifact_gc` reclaims expired or over-quota artifacts with dry-run preview support.

## Quick Start

Install the plugin into your DSH profile:

```bash
dsh plugin --profile <name> add dsh-artifact-bus
```

In a DSH session, write a large file with `artifact_put` to obtain an `artifactId`, then inspect metadata via `artifact_get_meta`, stream previews via `artifact_read_slice`, or clean up with `artifact_gc`.

## Tool Reference

| Tool | Boundary | Description |
| :--- | :--- | :--- |
| `artifact_put` | R1 local write | Atomically writes text or local files to the bus and returns `artifactId` + SHA-256 metadata |
| `artifact_get_meta` | R0 local read-only | Queries size, MIME type, hash, TTL, and tags for a given `artifactId` |
| `artifact_read_slice` | R0 local read-only | Reads bounded payload slices by line or byte offset (`<= 8 KB` per call) |
| `artifact_gc` | R1 local write | Reclaims expired or over-quota artifacts (supports dry-run preview) |

## Configuration

This plugin requires zero configuration (`cordis.patch.yml` registers `perrylink-artifact-bus` with no required keys), zero API keys, and zero external credentials.

## Security & Isolation

- **Execution isolation (`Plugin Local-Only`)**: Zero outbound network requests and zero native dependencies; all payloads stay on disk locally.
- **End-to-end data boundary (`Egress: Unknown (Host-Managed)`)**: Slices returned by `artifact_read_slice` enter the host LLM context according to the host model endpoint.
- **Intermediate storage scope**: Designed for session and pipeline intermediates; export long-term archives to permanent directories.

## Documentation & License

- Market copy: [docs/MARKET-en.md](docs/MARKET-en.md) · [docs/MARKET-zh.md](docs/MARKET-zh.md)
- Screenshot storyboard: [docs/SCREENSHOT-STORYBOARD.md](docs/SCREENSHOT-STORYBOARD.md)
- License: [LICENSE](LICENSE)
