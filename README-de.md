<div align="center">

# dsh-artifact-bus

**Inhaltsadressierter SHA-256-Artefakt-Bus für DSH: ersetzt große Inline-Dateien durch `artifactId`-Handles und begrenzte `<= 8 KB`-Slice-Lesezugriffe zwischen Plugins**

> Entwickelt für Digital Staff Hub (DSH) `0.4.x` · Node `^24.22.3 || >=26.13.1` · Cordis ID `perrylink-artifact-bus`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · **Deutsch** · [Русский](README-ru.md)

</div>

## Hauptfunktionen

- **SHA-256-Inhaltsadressierung & atomares Schreiben**: `artifact_put` schreibt über `.tmp` + atomares `rename` mit automatischer Deduplizierung.
- **Begrenztes Slice-Lesen**: `artifact_read_slice` liest zeilen- oder byteweise mit striktem `<= 8 KB`-Limit pro Aufruf.
- **Plugin-übergreifender Dienstvertrag**: Stellt `ctx.provide('perrylinkArtifactBus', service)` und `./contract` für entkoppelte Übergaben bereit.
- **TTL- & Kontingent-Bereinigung**: `artifact_gc` räumt abgelaufene Zwischenartefakte inkl. Dry-Run-Vorschau auf.

## Schnellstart

Installiere das Plugin in deinem DSH-Profil:

```bash
dsh plugin --profile <name> add dsh-artifact-bus
```

Speichere in einer DSH-Sitzung große Dateien per `artifact_put`, um eine `artifactId` zu erhalten, und nutze anschließend `artifact_get_meta`, `artifact_read_slice` oder `artifact_gc`.

## Tool-Übersicht

| Tool | Grenze | Beschreibung |
| :--- | :--- | :--- |
| `artifact_put` | R1 lokales Schreiben | Schreibt Text oder lokale Dateien atomar in den Bus und liefert `artifactId` + SHA-256 |
| `artifact_get_meta` | R0 lokales Nur-Lesen | Fragt Größe, MIME-Typ, Hash, TTL und Tags einer `artifactId` ab |
| `artifact_read_slice` | R0 lokales Nur-Lesen | Liest begrenzte Ausschnitte nach Zeilen- oder Byte-Offset (`<= 8 KB` pro Aufruf) |
| `artifact_gc` | R1 lokales Schreiben | Bereinigt abgelaufene oder überzählige Artefakte (inkl. Dry-Run) |

## Konfiguration

Dieses Plugin benötigt keine Konfiguration (`cordis.patch.yml` registriert `perrylink-artifact-bus` ohne Pflichtschlüssel), keine API-Schlüssel und keine externen Zugangsdaten.

## Sicherheit & Isolation

- **Ausführungsisolation (`Plugin Local-Only`)**: Keine ausgehenden Netzwerkaufrufe und keine nativen Abhängigkeiten; alle Dateien bleiben lokal.
- **Daten-Grenze (`Egress: Unknown (Host-Managed)`)**: Von `artifact_read_slice` zurückgegebene Ausschnitte gelangen in den Host-LLM-Kontext.
- **Zwischenspeicher-Zweck**: Für Pipeline-Zwischenergebnisse gedacht; dauerhafte Archive bitte in reguläre Ordner exportieren.

## Dokumentation & Lizenz

- Markttexte: [docs/MARKET-en.md](docs/MARKET-en.md) · [docs/MARKET-zh.md](docs/MARKET-zh.md)
- Screenshot-Storyboard: [docs/SCREENSHOT-STORYBOARD.md](docs/SCREENSHOT-STORYBOARD.md)
- Lizenz: [LICENSE](LICENSE)
