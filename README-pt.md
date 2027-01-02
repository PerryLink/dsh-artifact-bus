<div align="center">

# dsh-artifact-bus

**Barramento de artefatos endereçado por conteúdo SHA-256 para DSH: substitui arquivos grandes inline por identificadores `artifactId` e leituras limitadas a `<= 8 KB` entre plugins**

> Compatível com Digital Staff Hub (DSH) `0.4.x` · Node `^24.22.3 || >=26.13.1` · Cordis ID `perrylink-artifact-bus`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · **Português** · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

## Principais recursos

- **Endereçamento SHA-256 e gravação atômica**: `artifact_put` grava payloads via `.tmp` + `rename` atômico com deduplicação automática.
- **Leitura paginada limitada**: `artifact_read_slice` lê trechos por linha ou deslocamento de bytes com limite rígido de `<= 8 KB` por chamada.
- **Contrato de serviço entre plugins**: Expõe `ctx.provide('perrylinkArtifactBus', service)` e `./contract` para troca desacoplada de artefatos.
- **Coleta por TTL e cota**: `artifact_gc` remove artefatos expirados com modo de pré-visualização (dry-run).

## Início rápido

Instale o plugin no seu perfil DSH:

```bash
dsh plugin --profile <name> add dsh-artifact-bus
```

Em uma sessão do DSH, grave payloads com `artifact_put` para obter o `artifactId` e use `artifact_get_meta`, `artifact_read_slice` ou `artifact_gc`.

## Lista de ferramentas

| Ferramenta | Limite | Descrição |
| :--- | :--- | :--- |
| `artifact_put` | R1 escrita local | Grava texto ou arquivos locais de forma atômica e retorna `artifactId` e metadados SHA-256 |
| `artifact_get_meta` | R0 somente leitura local | Consulta tamanho, tipo MIME, hash, TTL e tags de um `artifactId` |
| `artifact_read_slice` | R0 somente leitura local | Lê fatias limitadas por linha ou byte (`<= 8 KB` por chamada) |
| `artifact_gc` | R1 escrita local | Limpa artefatos expirados ou acima da cota (com modo dry-run) |

## Configuração

Este plugin é zero-configuração (`cordis.patch.yml` registra `perrylink-artifact-bus` sem chaves obrigatórias) e não exige chaves de API nem credenciais externas.

## Segurança e isolamento

- **Isolamento de execução (`Plugin Local-Only`)**: Zero chamadas externas de rede e zero dependências nativas; os arquivos ficam apenas em disco local.
- **Fronteira de dados (`Egress: Unknown (Host-Managed)`)**: Os trechos retornados por `artifact_read_slice` entram no contexto do LLM hospedeiro.
- **Escopo intermediário**: Projetado para pipelines de sessão; exporte arquivos de longo prazo para diretórios permanentes.

## Documentação e licença

- Textos de mercado: [docs/MARKET-en.md](docs/MARKET-en.md) · [docs/MARKET-zh.md](docs/MARKET-zh.md)
- Roteiro de capturas: [docs/SCREENSHOT-STORYBOARD.md](docs/SCREENSHOT-STORYBOARD.md)
- Licença: [LICENSE](LICENSE)
