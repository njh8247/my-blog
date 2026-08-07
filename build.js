// 의존성 없는 정적 블로그 빌드 스크립트.
// posts/*.md -> public/index.html, public/posts/*.html
import { readFileSync, writeFileSync, mkdirSync, readdirSync, cpSync, existsSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const POSTS_DIR = join(__dirname, 'posts');
const ASSETS_DIR = join(__dirname, 'assets');
const APPS_DIR = join(__dirname, 'apps');
const OUT_DIR = join(__dirname, 'public');
const SITE_TITLE = 'My Blog';

// 메인 페이지에 카드로 소개할 미니 웹앱 목록.
// slug는 apps/{slug}/ 폴더명과 일치해야 한다.
const APPS = [
  {
    slug: '2048',
    title: '2048',
    description: '방향키(모바일은 스와이프)로 숫자 타일을 밀어서 합치는 퍼즐 게임. 점수판 포함.',
  },
  {
    slug: 'pixel-art',
    title: '픽셀 아트 에디터',
    description: '16x16 격자에 색을 칠해 그림을 그리고 PNG로 저장할 수 있는 에디터. 색상 팔레트 포함.',
  },
];

// ---------- 프론트매터 파싱 ----------
function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { data: {}, body: raw };
  const [, block, body] = match;
  const data = {};
  for (const line of block.split(/\r?\n/)) {
    const m = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (m) data[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
  }
  return { data, body };
}

// ---------- 인라인 마크다운 처리 ----------
function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderInline(text) {
  let out = escapeHtml(text);
  // 인라인 코드
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  // 이미지
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy">');
  // 링크
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
  // 굵게
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  // 기울임
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  out = out.replace(/_([^_]+)_/g, '<em>$1</em>');
  return out;
}

// ---------- 블록 단위 마크다운 -> HTML ----------
function renderMarkdown(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const html = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === '') { i++; continue; }

    // 코드 블록
    const fence = line.match(/^```(\w*)/);
    if (fence) {
      const lang = fence[1];
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // 닫는 ```
      const cls = lang ? ` class="language-${lang}"` : '';
      html.push(`<pre><code${cls}>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
      continue;
    }

    // 헤딩
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      html.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
      i++;
      continue;
    }

    // 구분선
    if (/^(-{3,}|\*{3,})\s*$/.test(line)) {
      html.push('<hr>');
      i++;
      continue;
    }

    // 인용
    if (line.startsWith('>')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].startsWith('>')) {
        quoteLines.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      html.push(`<blockquote><p>${renderInline(quoteLines.join(' '))}</p></blockquote>`);
      continue;
    }

    // 순서 없는 목록
    if (/^[-*+]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^[-*+]\s+/, ''))}</li>`);
        i++;
      }
      html.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    // 순서 있는 목록
    if (/^\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^\d+\.\s+/, ''))}</li>`);
        i++;
      }
      html.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    // 문단
    const paraLines = [];
    while (i < lines.length && lines[i].trim() !== '' &&
      !/^```/.test(lines[i]) && !/^#{1,6}\s/.test(lines[i]) &&
      !/^[-*+]\s+/.test(lines[i]) && !/^\d+\.\s+/.test(lines[i]) &&
      !lines[i].startsWith('>') && !/^(-{3,}|\*{3,})\s*$/.test(lines[i])) {
      paraLines.push(lines[i]);
      i++;
    }
    html.push(`<p>${renderInline(paraLines.join(' '))}</p>`);
  }

  return html.join('\n');
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d)) return dateStr;
  return d.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
}

// ---------- HTML 레이아웃 ----------
// base: 이 페이지에서 public/ 루트까지의 상대 경로 ('' 또는 '../').
// GitHub Pages 같은 서브패스 배포에서도 깨지지 않도록 절대 경로 대신 상대 경로를 사용한다.
function layout({ title, description, bodyClass, content, base = '' }) {
  const home = `${base}index.html`;
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(title)}</title>
${description ? `<meta name="description" content="${escapeHtml(description)}">` : ''}
<link rel="stylesheet" href="${base}assets/css/style.css">
<script>
(function () {
  var saved = localStorage.getItem('theme');
  var theme = saved || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', theme);
})();
</script>
</head>
<body class="${bodyClass || ''}">
<header class="site-header">
  <div class="wrap">
    <a class="site-title" href="${home}">${escapeHtml(SITE_TITLE)}</a>
    <button id="theme-toggle" class="theme-toggle" type="button" aria-label="다크 모드 전환">
      <span class="icon-sun">☀️</span>
      <span class="icon-moon">🌙</span>
    </button>
  </div>
</header>
<main class="wrap">
${content}
</main>
<footer class="site-footer">
  <div class="wrap">
    <p>&copy; ${new Date().getFullYear()} ${escapeHtml(SITE_TITLE)}</p>
  </div>
</footer>
<script src="${base}assets/js/theme.js"></script>
</body>
</html>
`;
}

// ---------- 빌드 ----------
function build() {
  if (existsSync(OUT_DIR)) rmSync(OUT_DIR, { recursive: true });
  mkdirSync(OUT_DIR, { recursive: true });
  mkdirSync(join(OUT_DIR, 'posts'), { recursive: true });
  cpSync(ASSETS_DIR, join(OUT_DIR, 'assets'), { recursive: true });

  // 미니 웹앱들을 public/apps/로 복사 (계획/리뷰 문서(.md)는 배포에서 제외).
  if (existsSync(APPS_DIR)) {
    cpSync(APPS_DIR, join(OUT_DIR, 'apps'), {
      recursive: true,
      filter: (src) => !src.toLowerCase().endsWith('.md'),
    });
  }

  const files = existsSync(POSTS_DIR) ? readdirSync(POSTS_DIR).filter(f => f.endsWith('.md')) : [];

  const posts = files.map(file => {
    const slug = file.replace(/\.md$/, '');
    const raw = readFileSync(join(POSTS_DIR, file), 'utf-8');
    const { data, body } = parseFrontmatter(raw);
    const contentHtml = renderMarkdown(body);
    return {
      slug,
      title: data.title || slug,
      date: data.date || '',
      description: data.description || '',
      contentHtml,
    };
  }).sort((a, b) => (a.date < b.date ? 1 : -1));

  // 개별 글 페이지
  for (const post of posts) {
    const content = `
<article class="post">
  <h1>${escapeHtml(post.title)}</h1>
  ${post.date ? `<p class="post-meta">${formatDate(post.date)}</p>` : ''}
  <div class="post-content">
${post.contentHtml}
  </div>
</article>
<p><a class="back-link" href="../index.html">← 목록으로</a></p>`;
    const html = layout({
      title: `${post.title} · ${SITE_TITLE}`,
      description: post.description,
      bodyClass: 'page-post',
      content,
      base: '../',
    });
    writeFileSync(join(OUT_DIR, 'posts', `${post.slug}.html`), html, 'utf-8');
  }

  // 목록 페이지
  const listItems = posts.map(post => `
<li class="post-item">
  <a class="post-item-title" href="posts/${post.slug}.html">${escapeHtml(post.title)}</a>
  ${post.date ? `<p class="post-meta">${formatDate(post.date)}</p>` : ''}
  ${post.description ? `<p class="post-excerpt">${escapeHtml(post.description)}</p>` : ''}
</li>`).join('\n');

  // 웹앱 카드 섹션
  const appCards = APPS.map(app => `
<a class="app-card" href="apps/${app.slug}/index.html">
  <div class="app-preview">
    <iframe src="apps/${app.slug}/index.html" tabindex="-1" loading="lazy" scrolling="no" title="${escapeHtml(app.title)} 미리보기"></iframe>
  </div>
  <div class="app-card-body">
    <h3 class="app-card-title">${escapeHtml(app.title)}</h3>
    <p class="app-card-desc">${escapeHtml(app.description)}</p>
  </div>
</a>`).join('\n');

  const appsSection = APPS.length ? `
<h1 class="page-title">웹앱</h1>
<div class="app-grid">
${appCards}
</div>` : '';

  const indexContent = `
${appsSection}
<h1 class="page-title">글 목록</h1>
<ul class="post-list">
${listItems || '<li>아직 작성된 글이 없습니다.</li>'}
</ul>`;

  writeFileSync(join(OUT_DIR, 'index.html'), layout({
    title: SITE_TITLE,
    description: '마크다운으로 작성한 블로그입니다.',
    bodyClass: 'page-index',
    content: indexContent,
  }), 'utf-8');

  console.log(`빌드 완료: 글 ${posts.length}개 -> public/`);
}

build();
