# 픽셀 아트 에디터 — 계획 (spec.md)

## 1. 앱 개요

16x16 격자 위에 원하는 색을 칠하여 픽셀 아트를 그리는 미니 에디터다. 화면 상단(또는
사이드)의 색상 팔레트에서 색을 고른 뒤, 격자의 칸을 클릭하거나 마우스/손가락으로 드래그하여
연속으로 칠할 수 있다. 지우개 도구로 칠한 칸을 다시 투명하게 되돌릴 수 있고, 완성한 그림은
버튼 한 번으로 PNG 파일로 다운로드할 수 있다.

프레임워크나 외부 라이브러리 없이 순수 HTML/CSS/JavaScript로 구현하며, `/apps/pixel-art/`
폴더 안에서 완전히 독립적으로 동작한다 (블로그 본체의 CSS/JS 파일을 import하거나
참조하지 않는다). PNG 저장은 브라우저 내장 Canvas API(`canvas.toBlob`)만으로 구현하고,
데스크톱 마우스와 모바일 터치 양쪽에서 동일하게 그림을 그릴 수 있어야 한다.

## 2. 파일 구조

```
/apps/pixel-art/
  index.html   - 페이지 구조: 헤더(제목), 툴바(팔레트/지우개/전체 지우기/저장 버튼), 격자 컨테이너
  style.css    - 전체 스타일 (격자 레이아웃, 팔레트, 다크모드, 반응형/모바일 대응)
  editor.js    - 에디터 로직 전체 (픽셀 데이터 상태 관리, 입력 처리, 렌더링, PNG 내보내기)
  spec.md      - 본 계획 문서 (Plan 산출물)
```

- `index.html`: 시맨틱 마크업만 담당. 16x16 격자 셀 DOM은 `editor.js`가 동적으로 생성한다.
- `style.css`: CSS 커스텀 프로퍼티(변수)로 색상/간격을 정의해 유지보수와 다크모드 전환을
  쉽게 한다.
- `editor.js`: IIFE 또는 단일 모듈 스코프로 작성, 전역 오염 최소화. 외부 의존성 없음.

## 3. 핵심 로직 설계 개요 (의사코드 수준)

### 3.1 격자 표현/렌더링 방식: DOM 격자 vs `<canvas>` — 비교와 결정

**DOM 격자 (16x16 = 256개의 `<div>`/`<button>` 셀)**
- 장점
  - 히트 테스트가 공짜다. `event.target`(또는 `elementFromPoint`)이 곧바로 어떤 셀인지
    알려주므로 좌표 → 셀 인덱스 변환 계산이 필요 없다.
  - CSS Grid(`grid-template-columns: repeat(16, 1fr)`)로 반응형 크기 조절이 매우 쉽고,
    셀마다 `:hover`, `:focus` 같은 상태를 CSS만으로 표현할 수 있다.
  - 접근성(포커스 이동, `aria-label`, 키보드 조작 확장 등)을 붙이기 쉽다.
  - 256개 노드는 이 규모(16x16)에서 성능 문제가 되지 않는다.
- 단점
  - 데이터 모델과 DOM을 동기화해야 한다 (셀 하나 바뀔 때마다 해당 DOM 요소의 배경색을
    갱신).
  - 화면에 실제로 렌더링되는 격자는 CSS로 확대된 것이므로, 이 DOM 자체를 PNG로
    저장할 수는 없다(다음 항목에서 별도 처리).

**단일 `<canvas>`**
- 장점: 노드 수가 하나뿐이고, 대규모 격자(예: 128x128 이상)에서는 DOM보다 유리하다.
- 단점: 마우스/터치 좌표를 셀 인덱스로 직접 계산해야 하고(`(offsetX / rect.width) * 16`),
  셀 강조/호버 같은 시각 효과를 매 프레임 수동으로 다시 그려야 하며, 접근성 확보가
  까다롭다.

**결정: DOM 격자를 채택한다.** 16x16(256칸) 규모에서는 canvas의 성능 이점이 의미가 없고,
반면 DOM 방식의 "히트 테스트 무료 제공 + CSS만으로 반응형/접근성 처리" 이점이 훨씬 크다.
다만 PNG 저장을 위해서는 화면에 보이는 DOM 격자와는 완전히 분리된, 데이터 모델로부터
직접 그려지는 **내보내기 전용 `<canvas>`**를 별도로 하나 둔다 (아래 3.4 참고). 즉 "화면
렌더링"과 "파일 출력"의 책임을 명확히 나눈다.

### 3.2 데이터 모델 (Single Source of Truth)

```
GRID_SIZE = 16
pixelData = 16x16 이차원 배열, 각 칸의 값은 색상 hex 문자열 또는 null(빈 칸/투명)

# 화면의 DOM 셀은 pixelData를 렌더링한 "뷰"일 뿐이며, 항상 pixelData가 진실의 원천이다.
function renderCell(row, col):
  color = pixelData[row][col]
  cellElement = grid에서 (row, col)에 대응하는 DOM 요소
  if color is null:
    cellElement의 배경을 "빈 칸" 표시(체크무늬 등)로 되돌림
  else:
    cellElement.style.backgroundColor = color
```

### 3.3 색상 팔레트 및 현재 선택 색상 관리

```
state.currentColor = 기본값(예: "#000000")
state.tool = "draw" | "erase"   # 기본 "draw"

PALETTE = 미리 정의한 12~16개 대표 색상(hex 배열) + 사용자 정의 색상 선택용 <input type="color">

# 팔레트 스와치 클릭 시
function onSwatchClick(color):
  state.currentColor = color
  state.tool = "draw"
  선택된 스와치에 강조 테두리(class="selected") 표시, 이전 선택은 해제

# <input type="color"> 값 변경 시에도 동일하게 state.currentColor 갱신 + tool = "draw"

# 지우개 버튼 클릭 시
function onEraserClick():
  state.tool = "erase"
  지우개 버튼에 강조(class="selected") 표시, 팔레트 선택 해제 표시
```

### 3.4 칠하기/지우기 상호작용 (마우스 클릭+드래그, 터치 포함)

Pointer Events(`pointerdown`/`pointermove`/`pointerup`/`pointercancel`)를 사용해
마우스·터치·펜 입력을 하나의 이벤트 체계로 통일한다. 셀 하나하나에 리스너를 붙이지 않고
격자 컨테이너 하나에 이벤트 위임(delegation)으로 처리한다.

```
isPainting = false

function paintCell(row, col):
  newValue = (state.tool == "erase") ? null : state.currentColor
  if pixelData[row][col] != newValue:
    pixelData[row][col] = newValue
    renderCell(row, col)   # 변경된 셀만 갱신 (전체 재렌더링 안 함)

function cellFromPoint(clientX, clientY):
  el = document.elementFromPoint(clientX, clientY)
  # 마우스/터치 모두 이동 중에는 elementFromPoint를 써야 정확하다.
  # (터치는 pointermove 중 event.target이 pointerdown 시점 요소로 고정되는 특성이 있어
  #  좌표 기반 elementFromPoint가 더 안전하다.)
  if el has data-row/data-col: return (row, col)
  else return null

gridContainer.on("pointerdown", (e) => {
  isPainting = true
  cell = cellFromPoint(e.clientX, e.clientY)
  if cell: paintCell(cell.row, cell.col)
  gridContainer.setPointerCapture(e.pointerId)   # 손가락이 격자 밖으로 나가도 이벤트 계속 수신
})

gridContainer.on("pointermove", (e) => {
  if not isPainting: return
  e.preventDefault()   # 터치에서 페이지 스크롤/새로고침 제스처와 충돌 방지
  cell = cellFromPoint(e.clientX, e.clientY)
  if cell: paintCell(cell.row, cell.col)
})

window.on("pointerup" or "pointercancel", () => { isPainting = false })
```

- 셀 요소마다 `data-row`, `data-col` 속성을 부여해 좌표 조회를 단순화한다.
- "전체 지우기" 버튼: 확인(confirm) 후 `pixelData`를 전부 `null`로 초기화하고 전체 재렌더링.

### 3.5 PNG로 저장하는 방법 (화면 확대 격자 ≠ 실제 저장 이미지)

화면에 보이는 DOM 격자는 CSS로 확대된 뷰(예: 셀 하나가 24~40px)일 뿐이고, 저장할 이미지는
그 확대된 화면을 캡처하는 것이 아니라 **`pixelData` 배열로부터 직접, 화면 크기와 무관한
별도의 해상도로 새로 그린다.** 이렇게 데이터 모델을 유일한 소스로 삼으면 화면 셀 크기가
반응형으로 바뀌어도 저장 로직에는 전혀 영향이 없다.

또한 16x16 그대로(실제 16px x 16px) PNG를 내보내면 파일은 정확하지만, 대부분의 이미지
뷰어/앱에서 너무 작아 거의 알아보기 어렵다. 따라서 내보내기 시 **정수 배율(예: 20배 →
320x320px)로 확대해서 그리되, `imageSmoothingEnabled = false`로 안티앨리어싱을 끄고
칸 단위 `fillRect`로 채워** 원본 픽셀아트 특유의 또렷한 경계를 유지한다.

```
EXPORT_SCALE = 20   # 16 * 20 = 320x320px 결과물. 필요 시 조정 가능한 상수.

function exportToPng():
  exportCanvas = document.createElement("canvas")   # DOM에 붙이지 않는 오프스크린 캔버스
  exportCanvas.width  = GRID_SIZE * EXPORT_SCALE
  exportCanvas.height = GRID_SIZE * EXPORT_SCALE
  ctx = exportCanvas.getContext("2d")
  ctx.imageSmoothingEnabled = false

  for row in 0..15:
    for col in 0..15:
      color = pixelData[row][col]
      if color is null: continue   # 칠하지 않은 칸은 투명하게 남김 (canvas 기본 배경 = 투명)
      ctx.fillStyle = color
      ctx.fillRect(col * EXPORT_SCALE, row * EXPORT_SCALE, EXPORT_SCALE, EXPORT_SCALE)

  exportCanvas.toBlob((blob) => {
    url = URL.createObjectURL(blob)
    a = document.createElement("a")
    a.href = url
    a.download = "pixel-art.png"
    a.click()
    URL.revokeObjectURL(url)
  }, "image/png")
```

- `toBlob`을 우선 사용(대용량 문자열 base64 인코딩을 피해 메모리 효율이 좋음). `toBlob`을
  지원하지 않는 아주 오래된 브라우저를 위한 폴백으로만 `toDataURL("image/png")` +
  `a.href = dataURL` 방식을 고려할 수 있으나, 대상 사용자층(현대 브라우저)을 고려하면
  필수는 아니다.
- 빈 칸은 `fillRect`를 호출하지 않으므로 캔버스의 기본 투명 배경이 그대로 유지되어, PNG의
  알파 채널로 "칠하지 않음"이 표현된다 (다른 이미지 위에 겹쳐 쓰기 좋음).
- `EXPORT_SCALE`은 상수 하나로 관리하므로, 추후 "실제 크기(16x16)로 저장" 옵션을 추가하고
  싶다면 저장 버튼 옆에 배율 선택 UI를 추가하고 이 값만 바꿔 넘기면 된다(1차 구현 범위에는
  포함하지 않고 확장 여지로만 남겨둔다).

## 4. UI/디자인 방향

- 레이아웃: 세로 스택 구성 — 제목 → 툴바(팔레트 + 커스텀 색상 선택 + 지우개 + 전체 지우기) →
  격자 → 저장 버튼. 전체를 중앙 정렬하고 최대 너비를 제한(예: 480px)한다.
- 팔레트: 정사각형/원형 스와치 버튼(약 32~40px)을 가로로 나열, 줄바꿈 허용(`flex-wrap`).
  현재 선택된 스와치는 테두리 링(outline)으로 강조. 스와치 목록 옆에 네이티브
  `<input type="color">`를 두어 팔레트에 없는 색도 자유롭게 선택 가능하게 한다.
- 지우개: 팔레트와 별도의 토글형 아이콘 버튼으로 배치, 활성화 시 배경색 등으로 "선택됨" 상태
  표시. 격자 위 커서 스타일도 지우개 모드일 때 다르게(예: 십자/지우개 아이콘) 바꿔 현재
  도구를 직관적으로 알려준다.
- 격자: CSS Grid(`grid-template-columns: repeat(16, 1fr)`)로 정사각형(`aspect-ratio: 1`)
  유지, 너비는 `min(90vw, 480px)`. 각 셀에 얇은 테두리(1px)를 주어 칸 구분을 명확히 하고,
  빈 칸은 옅은 체크무늬 배경(`repeating-linear-gradient`)으로 "투명"임을 시각적으로
  표현한다.
- 저장 버튼: 격자 아래 눈에 띄는 위치에 큼직하게 배치, 모바일에서는 폭 전체(`width: 100%`)로
  넓혀 누르기 쉽게 한다.
- 다크모드: 2048 앱과 동일한 컨벤션으로 CSS 변수(`--bg`, `--text`, `--panel-bg` 등)를
  선언하고, 시스템 다크모드 감지(`prefers-color-scheme`) 또는 자체 토글 버튼으로
  `data-theme="dark"` 속성을 전환하는 방식을 지원한다. 격자 자체의 체크무늬/테두리 색상도
  다크모드에서 대비가 과하지 않도록 별도 변수로 조정한다.

## 5. 모바일 대응 방법

- 반응형 크기: 격자 컨테이너 너비를 `min(90vw, 480px)`로 지정하고 CSS Grid의 `1fr` 단위로
  셀 크기가 화면 크기에 비례하게 만든다. `viewport` 메타 태그로 의도치 않은 확대/축소를
  방지한다.
- 터치 드로잉과 스크롤 충돌 방지:
  - 격자 컨테이너에 `touch-action: none` CSS를 적용해 브라우저 기본 스크롤/핀치줌 제스처가
    격자 위에서 발동하지 않게 한다.
  - `pointermove` 핸들러에서 `isPainting`이 true인 동안 `event.preventDefault()`를
    호출해 드래그 중 스크롤이나 pull-to-refresh가 끼어들지 않게 한다.
  - `setPointerCapture`를 사용해 손가락이 격자 경계를 살짝 벗어나도 계속 같은 포인터
    이벤트를 받아 드로잉이 끊기지 않게 한다.
- 롱프레스/제스처 방지: 격자와 팔레트에 `user-select: none`, `-webkit-touch-callout: none`
  을 적용해 길게 눌렀을 때 텍스트 선택이나 컨텍스트 메뉴, 이미지 드래그 고스트가 뜨지 않게
  한다.
- 터치 타깃 크기: 팔레트 스와치, 지우개/전체 지우기/저장 버튼 모두 최소 44x44px 이상을
  확보해 손가락으로 오조작 없이 누를 수 있게 한다.
- 페이지 자체 스크롤은 격자 영역 밖(툴바 여백, 제목 등)에서는 정상적으로 동작해야 하므로,
  `touch-action: none`은 격자 컨테이너에만 국한하고 `body`나 다른 영역에는 적용하지 않는다.
