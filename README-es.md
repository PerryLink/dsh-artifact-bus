<div align="center">

# dsh-artifact-bus

**Bus de artefactos direccionado por contenido SHA-256 para DSH: sustituye archivos grandes en línea por identificadores `artifactId` y lecturas acotadas de `<= 8 KB` entre complementos**

> Compatible con Digital Staff Hub (DSH) `0.4.x` · Node `^24.22.3 || >=26.13.1` · Cordis ID `perrylink-artifact-bus`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · **Español** · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

## Características principales

- **Direccionamiento SHA-256 y escritura atómica**: `artifact_put` guarda archivos mediante `.tmp` + `rename` atómico con deduplicación automática.
- **Lectura paginada acotada**: `artifact_read_slice` lee fragmentos por línea o desplazamiento de bytes con límite estricto de `<= 8 KB` por llamada.
- **Contrato de servicio entre complementos**: Expone `ctx.provide('perrylinkArtifactBus', service)` y `./contract` para transferencia desacoplada.
- **Recolección por TTL y cuota**: `artifact_gc` limpia artefactos caducados con vista previa en modo simulación.

## Inicio rápido

Instala el complemento en tu perfil de DSH:

```bash
dsh plugin --profile <name> add dsh-artifact-bus
```

En una sesión de DSH, registra archivos grandes con `artifact_put` para obtener un `artifactId` y consulta fragmentos con `artifact_get_meta`, `artifact_read_slice` o `artifact_gc`.

## Lista de herramientas

| Herramienta | Límite | Descripción |
| :--- | :--- | :--- |
| `artifact_put` | R1 escritura local | Escribe texto o archivos locales de forma atómica y devuelve `artifactId` y SHA-256 |
| `artifact_get_meta` | R0 solo lectura local | Consulta tamaño, tipo MIME, hash, TTL y etiquetas de un `artifactId` |
| `artifact_read_slice` | R0 solo lectura local | Lee fragmentos acotados por línea o bytes (`<= 8 KB` por llamada) |
| `artifact_gc` | R1 escritura local | Limpia artefactos caducados o fuera de cuota (admite vista previa) |

## Configuración

Este complemento no requiere configuración (`cordis.patch.yml` registra `perrylink-artifact-bus` sin claves obligatorias) ni credenciales externas.

## Seguridad y aislamiento

- **Aislamiento de ejecución (`Plugin Local-Only`)**: Cero llamadas de red externas y cero dependencias nativas; todo permanece en disco local.
- **Frontera de datos (`Egress: Unknown (Host-Managed)`)**: Los fragmentos devueltos por `artifact_read_slice` pasan al contexto del LLM anfitrión.
- **Almacenamiento intermedio**: Pensado para flujos de trabajo; exporta archivos definitivos a directorios permanentes.

## Documentación y licencia

- Textos de mercado: [docs/MARKET-en.md](docs/MARKET-en.md) · [docs/MARKET-zh.md](docs/MARKET-zh.md)
- Guion de capturas: [docs/SCREENSHOT-STORYBOARD.md](docs/SCREENSHOT-STORYBOARD.md)
- Licencia: [LICENSE](LICENSE)
