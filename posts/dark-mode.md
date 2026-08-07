---
title: 다크 모드는 어떻게 구현했나요
date: 2026-08-05
description: CSS 변수와 localStorage만으로 다크 모드를 구현한 방법을 소개합니다.
---

다크 모드는 별도 라이브러리 없이 세 가지 요소로 구현했습니다.

1. `prefers-color-scheme` 미디어 쿼리로 시스템 설정을 기본값으로 사용
2. `<html data-theme="...">` 속성으로 사용자가 수동으로 전환
3. `localStorage`에 선택값을 저장해서 새로고침 후에도 유지

## 깜빡임 방지

테마를 적용하는 스크립트는 `<head>`에서 CSS보다 먼저, 렌더링을 막는(blocking) 방식으로 실행됩니다.
그래야 페이지가 라이트 모드로 잠깐 보였다가 다크 모드로 바뀌는 현상을 막을 수 있습니다.

```js
var theme = localStorage.getItem('theme') || (prefersDark ? 'dark' : 'light');
document.documentElement.setAttribute('data-theme', theme);
```

간단하지만 충분히 잘 동작합니다.
