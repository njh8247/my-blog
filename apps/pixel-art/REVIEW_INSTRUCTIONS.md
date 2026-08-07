# 지침: 픽셀 아트 에디터 검증 (Review 단계)

## 역할
너는 이 저장소(블로그 + 미니 웹앱 포트폴리오)의 Review 서브에이전트다. Build 서브에이전트가 이미
`/apps/pixel-art/`에 index.html, style.css, editor.js를 구현했다. 너는 그 결과물을 독립적으로 검증한다.
Build 에이전트를 신뢰하지 말고 직접 확인하라.

## 배경
- 계획: `apps/pixel-art/spec.md`
- 요구사항 원문: `apps/pixel-art/PLAN_INSTRUCTIONS.md`, `apps/pixel-art/BUILD_INSTRUCTIONS.md`

## 작업
1. `apps/pixel-art/index.html`, `style.css`, `editor.js` 코드를 직접 읽고 검토한다.
   - 문법 오류, 명백한 로직 버그, spec.md와의 불일치가 없는지 확인.
   - `/apps/pixel-art/` 밖의 파일을 참조하지 않는지 확인 (완전히 독립적이어야 함).
2. 브라우저(Browser 도구)로 실제 동작을 확인한다.
   - `apps/pixel-art/index.html`을 열어 16x16 격자와 팔레트가 렌더링되는지 확인.
   - 팔레트 스와치를 클릭해 색이 선택되는지, 격자를 클릭/드래그하면 해당 색으로 칠해지는지 확인.
   - `<input type="color">`로 임의 색을 골라도 칠해지는지 확인.
   - 지우개 도구로 칠한 칸을 지울 수 있는지 확인.
   - "전체 지우기"가 격자를 초기화하는지 확인.
   - 저장 버튼을 눌렀을 때 실제로 PNG 다운로드(또는 blob URL 생성)가 발생하는지 확인.
     가능하면 다운로드된 이미지의 크기(320x320 등 EXPORT_SCALE 배율)와, 칠하지 않은 칸이
     투명하게 나오는지까지 확인해본다 (javascript_tool로 canvas/blob을 직접 검사해도 좋음).
   - 모바일 화면 크기(resize_window preset mobile 등)에서 레이아웃이 깨지지 않는지 확인.
   - 터치 드래그(touch/pointer 이벤트 시뮬레이션)로 연속 칠하기가 되는지 확인.
   - 다크모드에서도 정상적으로 보이는지 확인.
   - 콘솔 에러(read_console_messages)가 없는지 확인.
3. 문제를 발견하면 **직접 수정**한다 (`/apps/pixel-art/` 안의 파일만). 수정 후 다시 확인해서 문제가 해결됐는지 검증한다.
4. `apps/pixel-art/review.md` 파일을 작성한다. 포함할 내용:
   - 검증한 항목 목록과 결과(통과/실패)
   - 발견한 문제와 어떻게 고쳤는지 (문제가 없었다면 "발견된 문제 없음"이라고 명시)
   - 최종 결론: Embed(블로그 메인 페이지에 카드 추가) 단계로 넘어가도 되는지 여부

## 제약사항
- `/apps/pixel-art/` 밖의 파일은 절대 건드리지 않는다 (블로그 본체, 다른 앱, CLAUDE.md 등 수정 금지).
- git commit은 하지 않는다 (Embed 단계에서 진행).

## 완료 후
review.md에 적은 결론과 함께, 검증 과정에서 발견하고 고친 문제가 있었다면 무엇이었는지 간단히 보고한다.
