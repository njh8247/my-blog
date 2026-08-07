# CLAUDE.md

이 파일은 이 저장소에서 작업하는 Claude Code(claude.ai/code)를 위한 가이드입니다.

## 프로젝트 개요

마크다운(.md) 파일을 읽어 정적 블로그 웹사이트로 변환하는 프로젝트입니다.
프레임워크나 빌드 툴 없이 순수 HTML, CSS, JavaScript로만 구현합니다 (No React/Vue/Next.js, No Webpack/Vite 등 번들러).

## 기술 스택 / 제약사항

- **HTML/CSS/JS만 사용.** npm 패키지, 프론트엔드 프레임워크, 번들러 도입 금지.
- 마크다운 파싱이 필요하면 의존성 추가보다 먼저 직접 구현을 검토하고, 꼭 라이브러리가 필요하면 CDN 스크립트 태그로 로드하는 가벼운 방식(예: marked.js)만 허용.
- 브라우저 네이티브 기능(Fetch API, ES Modules, CSS 변수, matchMedia 등)을 적극 활용.
- 별도 백엔드 서버 없이 정적 파일로 동작하는 것을 목표로 함 (GitHub Pages 등 정적 호스팅 배포 가능해야 함).

## 디자인 원칙

- **깔끔하고 읽기 좋은 타이포그래피** 중심의 레이아웃. 본문 가독성(줄 간격, 본문 폭 제한 등)을 최우선으로 고려.
- **다크 모드 지원 필수.** `prefers-color-scheme` 미디어 쿼리를 기본으로 하고, 사용자가 수동으로 토글할 수 있는 스위치도 함께 제공. 선택한 테마는 `localStorage`에 저장해 새로고침 후에도 유지.
- **모바일 반응형 필수.** 좁은 화면에서도 네비게이션, 본문, 코드 블록 등이 깨지지 않도록 구현. 상대 단위(rem/%/vw)와 미디어 쿼리 사용.
- 색상, 폰트 크기, 여백 등은 CSS 변수(custom properties)로 정의해 라이트/다크 테마 전환이 쉽게.

## 아키텍처

**빌드 타임 생성 방식**을 사용한다.

- `posts/*.md`: 프론트매터(title, date, description)를 포함한 마크다운 원본 글.
- `build.js`: 의존성 없는 순수 Node.js 스크립트. `posts/`의 .md 파일을 읽어 직접 구현한 마크다운 파서로 HTML로 변환하고, `public/`에 정적 사이트(글 목록 `index.html` + 개별 글 `posts/*.html`)를 생성한다. npm 패키지(marked 등)를 추가하지 말고 필요한 만큼만 파서를 직접 구현한다.
- `assets/`: `style.css`, `theme.js` 등 정적 리소스 원본. 빌드 시 `public/assets/`로 복사됨.
- `public/`: 빌드 결과물(배포 대상). 소스가 아니므로 직접 수정하지 말고 `posts/`나 `assets/`를 고친 뒤 `npm run build`로 재생성할 것.
- 글을 추가/수정할 때마다 `node build.js` (또는 `npm run build`)를 실행해야 `public/`에 반영됨.
- `serve.js`: 의존성 없는 로컬 미리보기 서버(`npm run serve`, 기본 포트 5173). `public/`을 정적으로 서빙하며, 배포에는 사용하지 않음(배포는 `public/`을 아무 정적 호스팅에 올리면 됨).
- 모든 내부 링크(`assets/`, `posts/*.html`)는 **상대 경로**로 생성한다. GitHub Pages 같은 서브패스 배포(`https://사용자명.github.io/저장소명/`)에서도 깨지지 않아야 하기 때문에 절대 경로(`/assets/...`)는 사용하지 않는다.
- 배포는 `.github/workflows/deploy.yml`(GitHub Actions)이 `master` 브랜치 push마다 `node build.js`를 실행해 `public/`을 GitHub Pages로 자동 배포한다.

## 작업 시 참고

- 이 프로젝트는 현재 초기 단계이며 아직 코드가 없음. 구조를 새로 설계할 때는 위 제약사항(프레임워크 금지, 다크모드, 반응형)을 항상 준수할 것.
- 불필요한 추상화나 미래를 위한 과설계를 피하고, 필요한 만큼만 구현할 것.
