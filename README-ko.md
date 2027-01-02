<div align="center">

# dsh-artifact-bus

**DSH용 SHA-256 콘텐츠 주소 지정 대용량 아티팩트 버스: 대용량 파일 인라인 대신 `artifactId` 핸들과 `<= 8 KB` 슬라이스 읽기로 컨텍스트 창 초과 방지**

> Digital Staff Hub (DSH) `0.4.x` 호환 · Node `^24.22.3 || >=26.13.1` · Cordis ID `perrylink-artifact-bus`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · **한국어** · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

## 주요 기능

- **SHA-256 콘텐츠 주소 지정 및 원자적 저장**: `artifact_put`이 `.tmp` + 원자적 `rename`으로 로컬 저장하고 중복을 제거합니다.
- **유계 페이징 슬라이스 읽기**: `artifact_read_slice`가 줄/바이트 오프셋 기준으로 1회 `<= 8 KB`만 안전하게 반환합니다.
- **플러그인 간 서비스 계약**: `ctx.provide('perrylinkArtifactBus', service)`와 `./contract`로 대용량 핸들을 느슨하게 전달합니다.
- **TTL 및 용량 가비지 컬렉션**: `artifact_gc`로 만료·초과 산출물을 Dry-Run 미리보기와 함께 정리합니다.

## 빠른 시작

DSH 프로필에 플러그인을 설치합니다:

```bash
dsh plugin --profile <name> add dsh-artifact-bus
```

DSH 세션에서 `artifact_put`으로 `artifactId`를 발급받은 뒤 `artifact_get_meta`, `artifact_read_slice`, `artifact_gc`를 호출하세요.

## 도구 목록

| 도구 이름 | 권한 경계 | 설명 |
| :--- | :--- | :--- |
| `artifact_put` | R1 로컬 쓰기 | 텍스트나 로컬 파일을 원자적으로 기록하고 `artifactId`와 SHA-256 메타데이터 반환 |
| `artifact_get_meta` | R0 로컬 읽기 전용 | 지정 `artifactId`의 크기, MIME 타입, 해시, TTL, 태그 조회 |
| `artifact_read_slice` | R0 로컬 읽기 전용 | 줄 또는 바이트 오프셋으로 안전하게 조각 읽기(1회 `<= 8 KB`) |
| `artifact_gc` | R1 로컬 쓰기 | 만료되거나 용량을 초과한 오래된 산출물 정리(Dry-Run 지원) |

## 설정

이 플러그인은 필수 설정이 없으며(`cordis.patch.yml`에 `perrylink-artifact-bus` 등록), API 키나 외부 자격 증명이 필요하지 않습니다.

## 보안 및 격리

- **실행 격리(`Plugin Local-Only`)**: 외부 네트워크 통신과 네이티브 의존성이 전혀 없으며 모든 데이터는 로컬에 저장됩니다.
- **종단 간 데이터 경계(`Egress: Unknown (Host-Managed)`)**: `artifact_read_slice`가 반환한 조각은 호스트 LLM 컨텍스트에 포함됩니다.
- **중간 전달 버스 범위**: 장기 보관이 필요한 파일은 별도 업무 디렉터리로 내보내세요.

## 문서 및 라이선스

- 마켓 소개 문서: [docs/MARKET-en.md](docs/MARKET-en.md) · [docs/MARKET-zh.md](docs/MARKET-zh.md)
- 스크린샷 스토리보드: [docs/SCREENSHOT-STORYBOARD.md](docs/SCREENSHOT-STORYBOARD.md)
- 라이선스: [LICENSE](LICENSE)
