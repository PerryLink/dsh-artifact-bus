<div align="center">

# dsh-artifact-bus

**Bus d'artefacts adressé par contenu SHA-256 pour DSH : remplace l'injection de gros fichiers par des poignées `artifactId` et des lectures par tranches bornées à `<= 8 Ko` entre plugins**

> Conçu pour Digital Staff Hub (DSH) `0.4.x` · Node `^24.22.3 || >=26.13.1` · Cordis ID `perrylink-artifact-bus`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · **Français** · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

## Fonctionnalités principales

- **Adressage SHA-256 et écriture atomique** : `artifact_put` écrit via `.tmp` + `rename` atomique avec déduplication automatique.
- **Lecture paginée bornée** : `artifact_read_slice` lit des tranches par ligne ou octet avec plafond strict à `<= 8 Ko` par appel.
- **Contrat de service inter-plugins** : Expose `ctx.provide('perrylinkArtifactBus', service)` et `./contract` pour des échanges découplés.
- **Nettoyage par TTL et quota** : `artifact_gc` purge les artefacts expirés avec aperçu en mode simulation.

## Démarrage rapide

Installez le plugin dans votre profil DSH :

```bash
dsh plugin --profile <name> add dsh-artifact-bus
```

Dans une session DSH, stockez un gros fichier avec `artifact_put` pour obtenir un `artifactId`, puis utilisez `artifact_get_meta`, `artifact_read_slice` ou `artifact_gc`.

## Liste des outils

| Outil | Périmètre | Description |
| :--- | :--- | :--- |
| `artifact_put` | R1 écriture locale | Écrit texte ou fichier local de manière atomique et retourne `artifactId` et SHA-256 |
| `artifact_get_meta` | R0 lecture seule locale | Interroge taille, type MIME, empreinte, TTL et étiquettes d'un `artifactId` |
| `artifact_read_slice` | R0 lecture seule locale | Lit des extraits bornés par ligne ou octet (`<= 8 Ko` par appel) |
| `artifact_gc` | R1 écriture locale | Nettoie les artefacts expirés ou hors quota (aperçu dry-run pris en charge) |

## Configuration

Ce plugin fonctionne sans configuration (`cordis.patch.yml` enregistre `perrylink-artifact-bus` sans clé requise), sans clé API ni identifiants externes.

## Sécurité et isolation

- **Isolation d'exécution (`Plugin Local-Only`)** : Aucun appel réseau sortant et aucune dépendance native ; tout reste stocké en local.
- **Frontière de données (`Egress: Unknown (Host-Managed)`)** : Les extraits retournés par `artifact_read_slice` entrent dans le contexte du LLM hôte.
- **Portée intermédiaire** : Conçu pour les données de pipeline ; exportez vos archives durables vers un répertoire permanent.

## Documentation et licence

- Textes de marché : [docs/MARKET-en.md](docs/MARKET-en.md) · [docs/MARKET-zh.md](docs/MARKET-zh.md)
- Scénario de captures : [docs/SCREENSHOT-STORYBOARD.md](docs/SCREENSHOT-STORYBOARD.md)
- Licence : [LICENSE](LICENSE)
