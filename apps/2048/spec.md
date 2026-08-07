# 2048 게임 — 계획 (spec.md)

## 1. 게임 개요

방향키(↑↓←→) 또는 모바일 스와이프로 4x4 보드 위의 숫자 타일을 한 방향으로 밀어,
같은 숫자의 타일끼리 부딪히면 합쳐지며 값이 두 배가 되는 표준 2048 규칙의 퍼즐 게임이다.
이동할 때마다 빈 칸 중 하나에 새 타일(2 또는 4)이 무작위로 생성되며, 2048 타일을 만들면 승리
메시지를 보여주되 게임은 계속 진행할 수 있다. 더 이상 이동도 병합도 불가능한 상태가 되면
게임 오버로 처리한다. 현재 점수와 최고 점수(localStorage 저장)를 상단 점수판에 표시한다.

프레임워크나 외부 라이브러리 없이 순수 HTML/CSS/JavaScript로 구현하며, `/apps/2048/` 폴더
안에서 완전히 독립적으로 동작한다 (블로그 본체의 CSS/JS 파일을 import하거나 참조하지 않는다).

## 2. 파일 구조

```
/apps/2048/
  index.html   - 페이지 구조, 헤더(제목), 점수판, 게임 보드 컨테이너, 게임오버/재시작 UI
  style.css    - 전체 스타일 (레이아웃, 타일 색상, 다크모드, 반응형/모바일 대응)
  game.js      - 게임 로직 전체 (보드 상태 관리, 입력 처리, 렌더링, localStorage 연동)
  spec.md      - 본 계획 문서 (Plan 산출물)
```

- `index.html`: 시맨틱 마크업만 담당. 타일 DOM은 `game.js`가 동적으로 생성한다.
- `style.css`: CSS 커스텀 프로퍼티(변수)로 색상/간격을 정의해 유지보수와 다크모드 전환을 쉽게 한다.
- `game.js`: IIFE 또는 단일 모듈 스코프로 작성, 전역 오염 최소화. 외부 의존성 없음.

## 3. 핵심 로직 설계 개요 (의사코드 수준)

### 3.1 보드 상태 표현

- `board`: 4x4 이차원 배열 (`board[row][col]`), 값은 빈 칸이면 `0`, 타일이 있으면 `2, 4, 8, ...` 등의 숫자.
- `score`: 현재 점수 (숫자, 매 병합마다 증가).
- `best`: 최고 점수 (localStorage 키 `"2048-best"`에서 로드, 게임 중 `score > best`일 때 갱신 후 저장).
- 게임 시작 시 보드를 전부 0으로 초기화하고, 빈 칸 중 2곳에 초기 타일(2 또는 4)을 무작위 배치한다.

### 3.2 이동/병합 알고리즘 개요

핵심 아이디어: 4방향 이동을 모두 "왼쪽으로 밀기" 한 가지 연산으로 환원한다.
방향에 따라 보드를 회전/전치(transpose)한 뒤 왼쪽 밀기를 적용하고, 다시 원래 방향으로 되돌린다.

```
function slideAndMergeRow(row):           # row: 길이 4 배열, 왼쪽으로 민다고 가정
  values = row 중 0이 아닌 값만 순서대로 추출
  result = []
  i = 0
  while i < values.length:
    if i+1 < values.length and values[i] == values[i+1]:
      merged = values[i] * 2
      result.push(merged)
      score += merged
      i += 2                              # 병합된 두 칸은 다시 병합 대상이 되지 않음
    else:
      result.push(values[i])
      i += 1
  result 뒤를 0으로 채워서 길이 4로 맞춘다
  return result

function move(direction):
  rotatedBoard = rotateBoardSoThatDirectionBecomesLeft(board, direction)
  newRows = rotatedBoard 각 행에 slideAndMergeRow 적용
  newBoard = rotateBack(newRows, direction)
  if newBoard != board (변경 여부 비교):
    board = newBoard
    spawnRandomTile()
    updateBestScore()
    render()
    checkGameOver()
  # 변경이 없으면 (더 이상 밀리지 않는 방향) 아무 것도 하지 않음
```

방향별 회전 규칙 (예시):
- ← (left): 회전 없이 그대로 처리
- → (right): 각 행을 반전(reverse) 후 처리, 결과를 다시 반전
- ↑ (up): 보드를 전치(transpose) 후 처리, 결과를 다시 전치
- ↓ (down): 전치 후 각 행을 반전하여 처리, 결과를 반전 후 다시 전치

### 3.3 새 타일 생성

```
function spawnRandomTile():
  emptyCells = board에서 값이 0인 (row, col) 목록
  if emptyCells.length == 0: return
  cell = emptyCells 중 무작위 선택
  board[cell.row][cell.col] = (Math.random() < 0.9) ? 2 : 4
```

### 3.4 게임 오버 판정

```
function isMovePossible():
  if 빈 칸이 하나라도 있으면: return true
  각 셀에 대해 오른쪽/아래 인접 셀과 값이 같은 쌍이 하나라도 있으면: return true
  return false

function checkGameOver():
  if not isMovePossible():
    게임 오버 상태로 전환, 오버레이/메시지 표시
```

승리 판정은 별도로, 새 타일 생성 후 보드에 2048 값이 처음 등장하면 "승리" 배너를 1회 표시하고
계속 플레이 가능하도록 둔다 (게임을 강제 종료하지 않음).

## 4. UI/디자인 방향

- 색상: 클래식 2048 팔레트를 기본으로 하되, CSS 변수(`--bg`, `--text`, `--tile-bg-2`, `--tile-bg-4`, ...)로
  선언하여 블로그 본체와 유사한 방식(다크모드 시 `data-theme="dark"` 속성 전환)으로 자체 다크모드도 지원한다.
  - 라이트: 배경 `#faf8ef` 계열, 보드 배경 `#bbada0`, 빈 칸 `#cdc1b4`.
  - 타일별 색상은 값이 커질수록 진하고 대비가 강한 색으로 단계적으로 변화 (2/4는 밝은 베이지, 8~64는 주황 계열,
    128 이상은 노란색 계열, 값이 커질수록 텍스트 색을 흰색으로 전환).
  - 다크모드: 배경을 어둡게(`#1f1f24` 등), 타일 색상 채도/명도를 낮춰 눈부심을 줄이되 값별 구분은 유지.
- 타일 스타일: 둥근 모서리(`border-radius`), 숫자 폰트는 굵게, 타일 값이 커질수록 폰트 크기를 살짝 줄여
  4자리 숫자도 타일 안에 들어가도록 처리. 새로 생성/병합된 타일에는 짧은 스케일 애니메이션 효과.
- 점수판 위치: 보드 상단, 제목("2048") 오른쪽 또는 아래에 "SCORE"와 "BEST" 두 박스를 나란히 배치.
  "새 게임" 버튼을 점수판 근처에 배치.
- 레이아웃: 전체를 하나의 세로 스택(제목 → 점수판 → 안내 문구 → 보드 → 조작 힌트)으로 구성, 중앙 정렬,
  최대 너비를 제한(예: 480px)해 데스크톱에서도 보드가 과도하게 커지지 않게 한다.

## 5. 모바일 대응 방법

- 반응형 레이아웃: 보드 컨테이너 너비를 `min(90vw, 480px)` 등으로 지정하고, 타일 크기/간격은 `%` 또는
  CSS `grid`의 `fr` 단위로 상대 지정하여 화면 크기에 비례하게 만든다. `viewport` 메타 태그로 확대/축소 방지.
- 스와이프 입력 처리:
  - 보드(또는 전체 문서)에 `touchstart`, `touchmove`, `touchend` 이벤트 리스너 등록.
  - `touchstart`에서 시작 좌표(x0, y0) 저장.
  - `touchmove`에서는 스크롤/새로고침 제스처 충돌을 막기 위해 `event.preventDefault()` 호출
    (보드 영역에 `touch-action: none` CSS도 함께 적용).
  - `touchend`에서 종료 좌표와의 차이(dx, dy)를 계산, 최소 스와이프 임계값(예: 20~30px)을 넘으면
    `abs(dx) > abs(dy)`인지에 따라 좌/우 또는 상/하 방향을 결정하여 `move(direction)` 호출.
- 키보드 입력(데스크톱)은 `keydown` 이벤트에서 화살표 키 코드로 방향을 매핑하고, 페이지 스크롤 방지를 위해
  `event.preventDefault()`를 호출한다.
- 터치 기기에서 더블탭 확대, 롱프레스 컨텍스트 메뉴, 텍스트 선택 등을 방지하기 위해 보드 영역에
  `touch-action: none`, `user-select: none` 스타일을 적용한다.
- 버튼("새 게임" 등)은 터치 타깃 최소 크기(44px 이상)를 확보해 모바일에서도 누르기 쉽게 한다.
