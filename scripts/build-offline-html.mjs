import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

function collectHtmlFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...collectHtmlFiles(full));
    else if (entry.name.endsWith('.html')) results.push(full);
  }
  return results;
}

if (!fs.existsSync(DIST_DIR)) {
  console.error('[错误] dist/ 目录不存在，请先运行 npm run build。');
  process.exit(1);
}

const htmlFiles = collectHtmlFiles(DIST_DIR);
const pageCount = htmlFiles.length;
const OFFLINE_DIR_NAME = `离线预览-全站${pageCount}页`;
const OFFLINE_DIR = path.join(ROOT_DIR, OFFLINE_DIR_NAME);
const HOME_PREVIEW_FILE = path.join(ROOT_DIR, '离线预览-首页.html');
const NAV_PREVIEW_FILE = path.join(ROOT_DIR, '离线预览-全站导航.html');

const cssCache = new Map();
function readInlineCss(cssHref) {
  if (cssCache.has(cssHref)) return cssCache.get(cssHref);
  const absPath = path.join(DIST_DIR, cssHref.replace(/^\//, ''));
  if (!fs.existsSync(absPath)) return '';
  const content = fs.readFileSync(absPath, 'utf8');
  cssCache.set(cssHref, content);
  return content;
}

function toRelativeOfflineHref(rawHref, fromDir) {
  if (!rawHref.startsWith('/') || rawHref.startsWith('//')) return rawHref;
  const hashIdx = rawHref.indexOf('#');
  const hashPart = hashIdx !== -1 ? rawHref.slice(hashIdx) : '';
  const beforeHash = hashIdx !== -1 ? rawHref.slice(0, hashIdx) : rawHref;
  const qIdx = beforeHash.indexOf('?');
  const queryPart = qIdx !== -1 ? beforeHash.slice(qIdx) : '';
  const clean = qIdx !== -1 ? beforeHash.slice(0, qIdx) : beforeHash;

  let targetRel;
  if (clean === '/' || clean === '') targetRel = 'index.html';
  else if (/\.(xml|json|txt|html)$/i.test(clean)) targetRel = clean.replace(/^\//, '');
  else targetRel = `${clean.replace(/^\/|\/$/g, '')}/index.html`;

  const rel = path.posix.relative(fromDir, targetRel) || 'index.html';
  return `${rel}${queryPart}${hashPart}`;
}

for (const entry of fs.readdirSync(ROOT_DIR, { withFileTypes: true })) {
  if (entry.isDirectory() && entry.name.startsWith('离线预览-全站')) {
    fs.rmSync(path.join(ROOT_DIR, entry.name), { recursive: true, force: true });
  }
}
fs.mkdirSync(OFFLINE_DIR, { recursive: true });

for (const entry of fs.readdirSync(DIST_DIR, { withFileTypes: true })) {
  if (entry.isFile() && /\.(xml|json|txt)$/i.test(entry.name)) {
    fs.copyFileSync(path.join(DIST_DIR, entry.name), path.join(OFFLINE_DIR, entry.name));
  }
}

const navCatalog = [];
for (const srcFile of htmlFiles) {
  const relPosix = path.relative(DIST_DIR, srcFile).replace(/\\/g, '/');
  const fromDir = path.posix.dirname(relPosix) === '.' ? '' : path.posix.dirname(relPosix);

  let html = fs.readFileSync(srcFile, 'utf8');
  html = html.replace(
    /<link\s+rel="stylesheet"\s+href="(\/_astro\/[^"]+\.css)"\s*\/?>/gi,
    (match, cssHref) => {
      const css = readInlineCss(cssHref);
      return css ? `<style>\n${css}\n</style>` : match;
    },
  );

  html = html.replace(/<a\b([^>]*?)\bhref="(\/[^"]*)"([^>]*)>/gi, (_m, pre, hrefVal, post) => {
    return `<a${pre}href="${toRelativeOfflineHref(hrefVal, fromDir)}"${post}>`;
  });

  if (relPosix === 'search/index.html') {
    html = html.replace("fetch('/search-index.json')", "fetch('../search-index.json')");
  }

  const outFile = path.join(OFFLINE_DIR, relPosix);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, html, 'utf8');

  if (relPosix === 'index.html') {
    const rootHome = html.replace(/href="((?!https?:\/\/|#|mailto:)[^"]+)"/g, (_m, relHref) => {
      if (relHref === 'index.html') return 'href="离线预览-首页.html"';
      return `href="${OFFLINE_DIR_NAME}/${relHref}"`;
    });
    fs.writeFileSync(HOME_PREVIEW_FILE, rootHome, 'utf8');
  }

  const titleMatch = /<title>([\s\S]*?)<\/title>/i.exec(html);
  const pageTitle = titleMatch ? titleMatch[1].trim() : relPosix;
  const route = relPosix === 'index.html' ? '/' : `/${relPosix.replace(/index\.html$/, '')}`;
  navCatalog.push({ route, relPosix, pageTitle });
}

navCatalog.sort((a, b) => a.route.localeCompare(b.route));

const navRows = navCatalog
  .map(
    (item) =>
      `<tr><td style="padding:8px 12px;border-bottom:1px solid #EAE8E1;font-family:monospace;white-space:nowrap;">${item.route}</td>` +
      `<td style="padding:8px 12px;border-bottom:1px solid #EAE8E1;"><a href="${OFFLINE_DIR_NAME}/${item.relPosix}" style="color:#7A1E3D;font-weight:600;text-decoration:none;">${item.pageTitle}</a></td></tr>`,
  )
  .join('\n');

const navDoc = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>2027跨境梯测录 — 离线预览全站导航 (${pageCount} 页)</title>
  <style>
    body { margin:0; font-family:"PingFang SC","Microsoft YaHei",sans-serif; background:#F7F6F2; color:#1B1F26; padding:24px; }
    .wrap { max-width:1080px; margin:0 auto; background:#fff; border:1px solid #DAD6CC; border-radius:12px; padding:24px; }
    h1 { margin:0 0 8px; font-size:22px; }
    .bar { display:flex; flex-wrap:wrap; gap:10px; margin:16px 0 20px; }
    .btn { display:inline-block; padding:8px 14px; border-radius:6px; background:#7A1E3D; color:#fff; text-decoration:none; font-size:13px; font-weight:700; white-space:nowrap; }
    table { width:100%; border-collapse:collapse; font-size:13px; }
    th { text-align:left; padding:10px 12px; background:#EAE8E1; border-bottom:1px solid #DAD6CC; white-space:nowrap; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>2027跨境梯测录 · 离线全站预览导航（共 ${pageCount} 页）</h1>
    <p style="color:#5D6678;font-size:13px;">直接点击下方任意链接即可本地离线浏览；若需体验站内全文检索（/search/），建议双击根目录 <code>打开本地预览.bat</code>。</p>
    <div class="bar">
      <a class="btn" href="离线预览-首页.html">打开离线首页预览</a>
    </div>
    <table>
      <thead><tr><th>站点路由</th><th>页面标题（点击预览）</th></tr></thead>
      <tbody>${navRows}</tbody>
    </table>
  </div>
</body>
</html>
`;

fs.writeFileSync(NAV_PREVIEW_FILE, navDoc, 'utf8');
console.log(`[OFFLINE-PREVIEW] 已生成: 离线预览-首页.html, 离线预览-全站导航.html, ${OFFLINE_DIR_NAME}/ (${pageCount} 页)`);
