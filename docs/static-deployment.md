# Brio 정적 배포

이 브랜치는 SvelteKit 2 + adapter-static 기반의 순수 SPA입니다. `build/`만 배포하며 Node.js 프로세스, Cloudflare Worker 스크립트, KV/D1을 사용하지 않습니다. 기존 SSR은 이 브랜치를 운영에 반영하기 전까지 유지하세요.

## 빌드

```sh
cp .env.example .env
pnpm install --frozen-lockfile
pnpm check
pnpm test
pnpm build
```

`build/index.html`은 SPA 셸, `build/_app/immutable/`은 해시된 정적 에셋입니다. 빌드 검사는 서버 런타임 파일이 없는지 확인합니다. VITE_ 변수는 공개되므로 비밀번호/토큰을 넣으면 안 됩니다. API 요청은 언제나 같은 출처에 요청하며 CORS나 제3자 쿠키를 요구하지 않습니다.

## A. Cloudflare Static Assets (권장, 별도 Node 서버 없음)

`pnpm deploy`는 별도 이름의 `kkutuio-wiki-static` 프로젝트에 에셋만 업로드합니다. 기본 설정에서는 운영 도메인/Routes를 연결하지 않습니다. 운영 전환 전 다음 준비가 필수입니다.

1. 기존 MediaWiki 웹서버가 `kkutu.wiki`의 Host 및 TLS를 지원하도록 구성합니다. 동일 출처의 API 및 Vacio iframe이 PHP 응답을 내야 합니다. DNS만 CNAME으로 옮기면 기존 Host/SNI 설정에 따라 실패할 수 있습니다. Cloudflare Free Origin Rules로 Host/DNS를 강제 변경할 수 없습니다.
2. 먼저 테스트 호스트의 proxied DNS를 실제 origin에 연결하고 API, PHP, 이미지, 쿠키, Vacio, IdP 콜백을 검사합니다. 정적 SPA는 별도의 경로 Routes로 붙이되 API 경로는 아예 매칭시키지 않습니다. 운영 Custom Domain은 이 단계에서 유지합니다.
3. Assets-only 프로젝트를 테스트 호스트에 연결할 때 broad route (`host/*`) + 구체적인 No Worker 예외 또는 다음처럼 명시적인 SPA 경로만 연결합니다. 경로 매칭은 대소문자, query string, wildcard를 검증합니다.

| Path | Handler |
| --- | --- |
| /, /w/*, /activity/*, /backlink/*, /diff/*, /discuss/*, /edit/*, /history/*, /link*, /mw*, /random*, /recent*, /search*, /thread/*, /title_history/* | Static Assets |
| /_app/* 및 build의 실제 정적 파일 경로 | Static Assets |
| /api.php*, /index.php*, /load.php*, /rest.php*, /opensearch_desc.php* | No Worker / 기존 origin |
| /images/*, /resources/*, /extensions/*, /skins/* | No Worker / 기존 origin |
| /w/Special:KKuTuIOOIDCCallback* 및 로컬 특수 네임스페이스 별칭 | No Worker / 기존 origin |
| /robots.txt | Static Assets |
| /sitemap.xml | 정적 sitemap 제공 시에만, 기본은 origin 404 |

4. 정상 동작 후에만 기존 Worker Custom Domain을 제거하고 동일 도메인의 일반 proxied origin DNS 및 Static Assets Routes로 전환합니다. Origin DNS를 먼저 확보하고, 기존 배포 버전/도메인 설정을 기록해 롤백 가능하게 유지합니다. `run_worker_first` 및 Worker script를 추가하지 마세요.

참고: [Static Assets SPA](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/), [Workers Routes](https://developers.cloudflare.com/workers/configuration/routing/routes/), [Origin Rules plan limits](https://developers.cloudflare.com/rules/origin-rules/).

## B. 기존 웹서버에서 정적 파일 + Cloudflare CDN

정적 산출물을 기존 웹서버의 별도 디렉터리에 복사하고 원자적으로 current symlink를 전환하세요. `deploy/nginx/brio-static.conf`는 reverse proxy 예시로, 실제 서버 주소/가상 호스트/Cloudflare trusted real-IP 설정을 적용해야 합니다. PHP-FPM을 직접 사용하는 기존 서버라면 기존 PHP handler를 유지하고 정적 경로와 SPA fallback만 추가해도 됩니다.

- 모든 API/로그인/특수문서 경로는 먼저 MediaWiki가 처리합니다.
- CDN에서 HTML 셸/해시된 정적 리소스를 캐시할 수 있습니다. 로그인, /api.php, /index.php, REST 응답 및 개인화 응답은 Cache Everything으로 강제 캐시하지 마세요.
- 인증 API, POST, OIDC callback query, Set-Cookie와 redirect 응답을 그대로 전달하세요.
- 기존 프록시 IP 전달을 대체할 때는 Cloudflare의 신뢰된 IP에서 온 CF-Connecting-IP만 사용하세요.

## MediaWiki 설정과 검증

Vacio 스킨을 설치하고, 동일 출처에서만 민감한 페이지를 프레이밍할 수 있도록 서버 설정을 확인합니다. 기존 설정과 OIDC 등록 URI를 먼저 백업하고 staging에서 검증하세요.

```php
$wgServer = 'https://kkutu.wiki';
$wgCanonicalServer = 'https://kkutu.wiki';
$wgArticlePath = '/w/$1';
$wgEditPageFrameOptions = 'SAMEORIGIN';
$wgBreakFrames = false;
```

이 예시는 전환 대상 공개 호스트에만 적용하세요. 기존 CookieDomain, CookiePath, Secure, SameSite 속성이 새 호스트와 맞는지 별도로 검증해야 하며, 세션 마이그레이션 과정에서 로그아웃이 발생할 수 있습니다. X-Frame-Options나 CSP를 전역 삭제하지 마세요. Vacio의 외부 IdP 리다이렉트가 프레임에서 차단되면 직접 열기 링크 또는 Brio의 상단 통합 계정 로그인을 사용하세요. 기존 Worker의 HTML/Location 재작성과 완전히 동일한 것은 아닙니다.

## 검증 체크리스트

- [ ] /w/문서, 검색, 분류, 파일, 역사, diff, 최근 변경, 임의 문서 직접 접근과 내부 이동
- [ ] 로그인/로그아웃, OIDC callback 및 최초 계정 연결/등록, 로그인 실패
- [ ] Vacio의 특수문서, 설정, 편집/저장, 토론, 프레임 리다이렉트
- [ ] /api.php가 JSON을 반환하고 HTML SPA fallback을 받지 않음
- [ ] /load.php와 이미지 정상 표시, Set-Cookie 및 리다이렉트 유지
- [ ] 로그인/비로그인 데이터 분리, 저장 후 즉시 갱신
- [ ] CDN 응답이 Worker invocation으로 기록되지 않으며 API는 origin으로 전달됨
- [ ] 기존 SSR로 롤백 가능한 상태 유지

## 차이점

SPA는 HTML에 실시간 문서 본문을 포함하지 않으므로 SSR 대비 검색 엔진 색인과 HTTP 상태 코드 처리(존재하지 않는 문서의 soft 404)가 달라집니다. robots.txt의 기존 사용자 정의 정책은 유지하고, 별도의 sitemap 생성이 필요한 경우 MediaWiki 정적 sitemap을 origin에서 제공합니다. 인증이 필요한 API 응답은 브라우저 메모리에 장기 캐시하지 않으므로 MediaWiki 원본 요청량을 관찰해야 합니다.
