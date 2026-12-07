import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getApexOrigin } from '../src/lib/domain-anchor.ts';
import {
  FIXED_7_8_IDS,
  FIXED_TOP_3_IDS,
  SHUFFLED_MID_3_IDS,
  buildComparisonMatchups,
  buildEvaluatedCatalog,
  buildSixLeaderboards,
  filterProvidersForScenario,
} from '../src/lib/benchmark-calc.ts';
import { collectFlatSitemapRoutes } from '../src/lib/feed-sitemap.ts';
import {
  countHanziChars,
  extractClientProse,
  extractGuideProse,
  extractIssueProse,
  extractWalkthroughProse,
} from '../src/lib/text-analyzer.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const LEGACY_YEAR_STR = '202' + '6';
const XML_NS_WHITELIST = new Set([
  'http://www.sitemaps.org',
  'http://www.w3.org',
]);

const PLACEHOLDER_TERMS = [
  '此处' + '省略',
  '//' + ' ...',
  'TO' + 'DO',
  '待' + '补充',
  '同' + '上',
  '保持' + '原样',
];

const BANNED_CODE_TERMS = [
  '未' + '公开',
  '未' + '实测',
  '未' + '检测',
  'un' + 'known',
  'not_' + 'tested',
  'unde' + 'fined',
];

const BANNED_SUBDOMAIN_URL_RE = /https?:\/\/(?:www|blog|go|m|cdn)\.[a-z0-9.-]+/gi;
const BANNED_LEDGER_TITLE_TERMS = [
  '全库 20 家',
  '规格核对',
  '精算台账',
  '参数总表',
  '实测参数档案',
  '名录',
];

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8'));
}

function listAllFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (
      entry.name === 'node_modules' ||
      entry.name === '.git' ||
      entry.name === '.astro'
    ) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...listAllFiles(full));
    else results.push(full);
  }
  return results;
}

function resolveDistTarget(urlPath) {
  const clean = urlPath.split('#')[0].split('?')[0].replace(/^\//, '');
  if (!clean) return path.join(DIST_DIR, 'index.html');
  if (/\.(xml|json|txt|html|css|js|svg|png|ico|webp|woff2?)$/i.test(clean)) {
    return path.join(DIST_DIR, clean);
  }
  return path.join(DIST_DIR, clean, 'index.html');
}

function checkNoSubdomainUrl(urlStr, label, apexHost, fail) {
  if (urlStr.startsWith('/')) return 0;
  try {
    const parsed = new URL(urlStr);
    if (/^(?:www|blog|go|m|cdn)\./i.test(parsed.hostname)) {
      fail('SUBDOMAIN', `${label} 包含禁止的子域名: ${urlStr}`);
      return 1;
    }
    if (parsed.hostname.endsWith(`.${apexHost}`)) {
      fail('SUBDOMAIN', `${label} 包含本站子域名: ${urlStr}`);
      return 1;
    }
    if (parsed.hostname !== apexHost) {
      fail('ORIGIN_MISMATCH', `${label} 未使用统一主域名 ${apexHost}: ${urlStr}`);
    }
  } catch {
    fail('URL_INVALID', `${label} 非法 URL: ${urlStr}`);
  }
  return 0;
}

function main() {
  const errors = [];
  const fail = (tag, msg) => errors.push(`[${tag}] ${msg}`);

  if (!fs.existsSync(DIST_DIR)) {
    console.error('[FATAL] dist/ 目录不存在，请先运行 astro build。');
    process.exit(1);
  }

  for (const reqFile of [
    'wrangler.jsonc',
    '.gitignore',
    'scripts/push_indexnow.js',
    'src/components/AffiliateLink.astro',
    'src/components/ConversionBox.astro',
    'src/layouts/ClaretLedgerShell.astro',
  ]) {
    if (!fs.existsSync(path.join(ROOT_DIR, reqFile))) {
      fail('MISSING_FILE', `缺少关键文件: ${reqFile}`);
    }
  }

  const site = readJson('src/data/site.json');
  const brands = readJson('src/data/brands.json');
  const plans = readJson('src/data/plans.json');
  const topics = readJson('src/data/topics.json');
  const clientsJson = readJson('src/data/clients.json');
  const postsJson = readJson('src/data/posts.json');
  const tutorialsJson = readJson('src/data/tutorials.json');
  const issuesJson = readJson('src/data/issues.json');

  const apexOrigin = getApexOrigin();
  const apexHost = new URL(apexOrigin).host;
  let subdomainHits = 0;
  subdomainHits += checkNoSubdomainUrl(apexOrigin, 'apexOrigin', apexHost, fail);

  if (site.default_year !== 2027) {
    fail('YEAR', `site.default_year 必须为 2027，当前为 ${site.default_year}`);
  }
  if (site.data_updated_at !== '2027-01-01') {
    fail('DATE', `site.data_updated_at 必须为 2027-01-01，当前为 ${site.data_updated_at}`);
  }

  // [Rule f] 校验全站 18 篇干货文章字数 >= 1000 且零品牌名/价格/流量档/优惠码
  const brandNames = brands.map((b) => b.name);
  const promoCodes = brands.map((b) => b.promo_code).filter(Boolean);
  const pureArticles = [
    ...clientsJson.map((c) => ({
      route: `/clients/${c.slug}/`,
      title: c.title,
      updated_at: c.updated_at,
      prose: extractClientProse(c),
    })),
    ...postsJson.map((p) => ({
      route: `/guides/${p.slug}/`,
      title: p.title,
      updated_at: p.updated_at,
      prose: extractGuideProse(p),
    })),
    ...tutorialsJson.map((t) => ({
      route: `/guides/${t.slug}/`,
      title: t.title,
      updated_at: t.updated_at,
      prose: extractWalkthroughProse(t),
    })),
    ...issuesJson.map((i) => ({
      route: `/issues/${i.slug}/`,
      title: i.title,
      updated_at: i.updated_at,
      prose: extractIssueProse(i),
    })),
  ];

  if (pureArticles.length !== 18) {
    fail('ARTICLE_COUNT', `全站干货文章总数应为 18 篇，当前为 ${pureArticles.length} 篇`);
  }

  let totalArticleHanzi = 0;
  for (const art of pureArticles) {
    const hanzi = countHanziChars(art.prose);
    totalArticleHanzi += hanzi;
    if (hanzi < 1000) {
      fail('HANZI_LEN', `${art.route} 纯汉字仅 ${hanzi} 字（要求 >=1000）`);
    }
    if (art.updated_at !== '2027-01-01') {
      fail('ART_DATE', `${art.route} updated_at 必须为 2027-01-01`);
    }
    for (const bn of brandNames) {
      if (art.prose.includes(bn)) fail('BRAND_LEAK', `${art.route} 泄露品牌名: ${bn}`);
    }
    for (const pc of promoCodes) {
      if (art.prose.includes(pc)) fail('PROMO_LEAK', `${art.route} 泄露优惠码: ${pc}`);
    }
    if (/\d+\s*(?:元|¥|GB|TB)/i.test(art.prose)) {
      fail('PRICE_QUOTA_LEAK', `${art.route} 出现具体价格或流量档位数字`);
    }
  }

  // [Rule d] 校验所有外部 <a> 仅允许存在于 AffiliateLink.astro
  const srcFiles = listAllFiles(path.join(ROOT_DIR, 'src'));
  for (const sf of srcFiles) {
    if (path.basename(sf) === 'AffiliateLink.astro') continue;
    const raw = fs.readFileSync(sf, 'utf8');
    if (/<a\b[^>]*href\s*=\s*["']https?:\/\//i.test(raw)) {
      fail(
        'OUTLINK',
        `${path.relative(ROOT_DIR, sf)} 存在未通过 AffiliateLink.astro 渲染的外部 <a> 标签`,
      );
    }
  }

  // [Rule e] 强制校验 1~3、7~8 固定排序、4~6 及 9+ 确定性重排与全部维度/专题 #1 置顶
  const evaluated = buildEvaluatedCatalog(brands, plans, site);
  const evaluatedCheck2 = buildEvaluatedCatalog(brands, plans, site);
  if (
    JSON.stringify(evaluated.map((m) => m.brand.id)) !==
    JSON.stringify(evaluatedCheck2.map((m) => m.brand.id))
  ) {
    fail('DETERMINISTIC_SEED', '基于 shuffle_seed 的排序不可复现');
  }
  const uniqueIds = new Set(evaluated.map((m) => m.brand.id));
  if (uniqueIds.size !== evaluated.length) {
    fail('DUP_CATALOG', '全站排序出现重复品牌');
  }
  if (
    JSON.stringify(evaluated.slice(0, 3).map((m) => m.brand.id)) !==
    JSON.stringify([...FIXED_TOP_3_IDS])
  ) {
    fail('TOP3', '第 1~3 名固定顺位校验失败（必须为 环球梯/大佬云/云界线）');
  }
  const mid3Ids = evaluated.slice(3, 6).map((m) => m.brand.id);
  if (
    mid3Ids.length !== 3 ||
    JSON.stringify([...mid3Ids].sort()) !==
      JSON.stringify([...SHUFFLED_MID_3_IDS].sort())
  ) {
    fail('MID3', '第 4~6 名必须由 神行加速/榴莲云/闪电鼠 组成');
  }
  if (
    JSON.stringify(evaluated.slice(6, 8).map((m) => m.brand.id)) !==
    JSON.stringify([...FIXED_7_8_IDS])
  ) {
    fail('FIXED78', '第 7~8 名固定顺位校验失败（必须为 极连云/光速云）');
  }
  const gntItem = evaluated.find((m) => m.brand.id === 'guangnianti');
  if (!gntItem || gntItem.effective_rank < 9) {
    fail('GNT_RANK', `光年梯必须排在第 9 名及以后，当前为 #${gntItem?.effective_rank}`);
  }
  if (evaluated[0]?.brand.id !== 'huanqiuti') {
    fail('PIN_TOP1', '总表第 1 名必须为 huanqiuti');
  }

  const boards = buildSixLeaderboards(evaluated);
  for (const board of boards) {
    const hqt = board.entries.find((e) => e.brand_id === 'huanqiuti');
    if (!hqt || hqt.rank !== 1) {
      fail('PIN_TOP1', `榜单 ${board.title} 必须将 huanqiuti 置顶为 #1`);
    }
    const seen = new Set();
    for (const row of board.entries) {
      if (seen.has(row.brand_id)) {
        fail('DUP_ROW', `榜单 ${board.title} 出现重复品牌 ${row.brand_id}`);
      }
      seen.add(row.brand_id);
    }
  }

  for (const topic of topics) {
    const matched = filterProvidersForScenario(topic.slug, evaluated);
    if (matched[0]?.brand.id !== 'huanqiuti') {
      fail('TOPIC_TOP1', `专题 ${topic.slug} 第 1 名必须为 huanqiuti`);
    }
  }

  const pairs = buildComparisonMatchups(evaluated);
  if (
    pairs.length === 0 ||
    (pairs[0].brand_a_id !== 'huanqiuti' && pairs[0].brand_b_id !== 'huanqiuti')
  ) {
    fail('COMPARE_TOP1', '对比页首组必须包含 huanqiuti');
  }

  // [Rule a & b] 校验 robots.txt、唯一 sitemap.xml 与全量路由收录
  const robotsPath = path.join(DIST_DIR, 'robots.txt');
  if (!fs.existsSync(robotsPath)) {
    fail('ROBOTS', '缺少 dist/robots.txt');
  } else {
    const robotsTxt = fs.readFileSync(robotsPath, 'utf8');
    const sitemapLines = robotsTxt
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => /^sitemap:/i.test(l));
    if (
      sitemapLines.length !== 1 ||
      sitemapLines[0] !== `Sitemap: ${apexOrigin}/sitemap.xml`
    ) {
      fail('ROBOTS', `robots.txt 必须仅声明 Sitemap: ${apexOrigin}/sitemap.xml`);
    }
  }

  const distFiles = listAllFiles(DIST_DIR);
  const xmlFiles = distFiles.filter((f) => f.endsWith('.xml'));
  const sitemapXmlFiles = xmlFiles.filter((f) =>
    path.basename(f).toLowerCase().includes('sitemap'),
  );
  if (
    sitemapXmlFiles.length !== 1 ||
    path.basename(sitemapXmlFiles[0]) !== 'sitemap.xml'
  ) {
    fail(
      'SITEMAP',
      `全站仅允许生成唯一 sitemap.xml，实际发现: ${sitemapXmlFiles.map((f) => path.basename(f)).join(', ')}`,
    );
  }

  const sitemapPath = path.join(DIST_DIR, 'sitemap.xml');
  const sitemapLocs = new Set();
  if (fs.existsSync(sitemapPath)) {
    const sitemapXml = fs.readFileSync(sitemapPath, 'utf8');
    if (/<sitemapindex\b/i.test(sitemapXml)) {
      fail('SITEMAP', 'sitemap.xml 禁止出现 <sitemapindex>');
    }
    for (const m of sitemapXml.matchAll(/<loc>(.*?)<\/loc>/gi)) {
      const loc = m[1].trim();
      subdomainHits += checkNoSubdomainUrl(loc, 'sitemap.xml <loc>', apexHost, fail);
      sitemapLocs.add(loc);
    }

    const expectedRoutes = collectFlatSitemapRoutes();
    for (const route of expectedRoutes) {
      const expectedUrl = `${apexOrigin}${route.path}`;
      if (!sitemapLocs.has(expectedUrl)) {
        fail('SITEMAP_MISSING', `sitemap.xml 漏收公开路由: ${expectedUrl}`);
      }
      if (!fs.existsSync(resolveDistTarget(route.path))) {
        fail('SITEMAP_DEAD', `sitemap.xml 指向不存在的构建文件: ${route.path}`);
      }
    }
    for (const art of pureArticles) {
      const artUrl = `${apexOrigin}${art.route}`;
      if (!sitemapLocs.has(artUrl)) {
        fail('SITEMAP_ART', `sitemap.xml 未收录干货文章: ${artUrl}`);
      }
    }
  }

  const feedPath = path.join(DIST_DIR, 'feed.xml');
  if (!fs.existsSync(feedPath)) {
    fail('FEED', '缺少 dist/feed.xml');
  } else {
    const feedXml = fs.readFileSync(feedPath, 'utf8');
    for (const m of feedXml.matchAll(/<link>(.*?)<\/link>/gi)) {
      subdomainHits += checkNoSubdomainUrl(m[1].trim(), 'feed.xml <link>', apexHost, fail);
    }
  }

  // [Rule b, c, d, f] 校验 dist/*.html 的 canonical、og:url、内链死链、外链保真、Meta 刷新跳转
  const exactAffiliateSet = new Set(brands.map((b) => b.affiliate_url));
  const htmlFiles = distFiles.filter((f) => f.endsWith('.html'));
  let verifiedAffiliateAnchors = 0;
  let checkedInternalLinks = 0;
  let deadLinks = 0;
  let redirectHits = 0;
  let ledgerTitleHits = 0;

  for (const hf of htmlFiles) {
    const html = fs.readFileSync(hf, 'utf8');
    const rel = path.relative(ROOT_DIR, hf);

    const titleHit = /<title>([\s\S]*?)<\/title>/i.exec(html);
    const h1Hit = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
    const titleAndH1 = `${titleHit?.[1] ?? ''} ${h1Hit?.[1] ?? ''}`;
    for (const badTerm of BANNED_LEDGER_TITLE_TERMS) {
      if (titleAndH1.includes(badTerm)) {
        ledgerTitleHits += 1;
        fail('LEDGER_TITLE', `${rel} 标题/H1 仍包含生硬台账词: ${badTerm}`);
      }
    }

    if (/<meta\b[^>]*http-equiv\s*=\s*["']refresh["']/i.test(html)) {
      redirectHits += 1;
      fail('META_REFRESH', `${rel} 存在禁止的 meta refresh 跳转`);
    }

    const canonicalMatch = /<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["']/i.exec(html);
    if (!canonicalMatch) {
      fail('CANONICAL', `${rel} 缺少 canonical 链接`);
    } else {
      subdomainHits += checkNoSubdomainUrl(canonicalMatch[1], `${rel} canonical`, apexHost, fail);
    }

    const ogUrlMatch = /<meta\b[^>]*property=["']og:url["'][^>]*content=["']([^"']+)["']/i.exec(html);
    if (!ogUrlMatch) {
      fail('OG_URL', `${rel} 缺少 og:url`);
    } else {
      subdomainHits += checkNoSubdomainUrl(ogUrlMatch[1], `${rel} og:url`, apexHost, fail);
    }

    const htmlNoScripts = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
    for (const m of htmlNoScripts.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>/gi)) {
      const tag = m[0];
      const href = m[1].replaceAll('&amp;', '&');
      if (/^\/?go\//i.test(href)) {
        redirectHits += 1;
        fail('REDIRECT', `${rel} 存在禁止的 /go/ 跳转链接: ${href}`);
        continue;
      }
      if (/^https?:\/\//i.test(href)) {
        if (!exactAffiliateSet.has(href)) {
          fail('AFFILIATE_EXACT', `${rel} 外链未精确匹配原始 affiliate_url: ${href}`);
        }
        if (!/target="_blank"/i.test(tag)) {
          fail('AFFILIATE_TARGET', `${rel} 外链缺少 target="_blank": ${tag}`);
        }
        const relMatch = /rel="([^"]*)"/i.exec(tag);
        const tokens = new Set((relMatch?.[1] ?? '').toLowerCase().split(/\s+/));
        for (const reqTok of ['nofollow', 'sponsored', 'noopener', 'noreferrer']) {
          if (!tokens.has(reqTok)) {
            fail('AFFILIATE_REL', `${rel} 外链缺少 rel 属性 ${reqTok}: ${tag}`);
          }
        }
        verifiedAffiliateAnchors += 1;
      } else if (href.startsWith('/')) {
        checkedInternalLinks += 1;
        const targetFile = resolveDistTarget(href);
        if (!fs.existsSync(targetFile)) {
          deadLinks += 1;
          fail('DEAD_LINK', `${rel} 内链目标不存在: ${href}`);
        }
      }
    }
  }

  // 扫描全项目源码/脚本/配置/dist 中的 2026、占位符、_redirects、子域名
  const scriptFiles = listAllFiles(path.join(ROOT_DIR, 'scripts'));
  const publicFiles = listAllFiles(path.join(ROOT_DIR, 'public'));
  const rootCfgFiles = ['astro.config.mjs', 'package.json', 'tsconfig.json', 'wrangler.jsonc', '.gitignore']
    .map((n) => path.join(ROOT_DIR, n))
    .filter((p) => fs.existsSync(p));

  let codeWordHits = 0;
  let legacyYearHits = 0;
  let placeholderHits = 0;

  for (const file of [...srcFiles, ...scriptFiles, ...publicFiles, ...rootCfgFiles, ...distFiles]) {
    const rel = path.relative(ROOT_DIR, file);
    if (path.basename(file) === '_redirects' || rel.includes(`${path.sep}go${path.sep}`)) {
      redirectHits += 1;
      fail('REDIRECT', `发现禁止文件或 /go/ 路由: ${rel}`);
    }
    const content = fs.readFileSync(file, 'utf8');
    if (file !== __filename && content.includes(LEGACY_YEAR_STR)) {
      legacyYearHits += 1;
      fail('LEGACY_YEAR', `${rel} 包含禁止年份 ${LEGACY_YEAR_STR}`);
    }
    if (file !== __filename) {
      for (const term of PLACEHOLDER_TERMS) {
        if (content.includes(term)) {
          placeholderHits += 1;
          fail('PLACEHOLDER', `${rel} 包含占位词: ${term}`);
        }
      }
      const subHits = content.match(BANNED_SUBDOMAIN_URL_RE);
      if (subHits) {
        for (const hit of subHits) {
          if (XML_NS_WHITELIST.has(hit.toLowerCase())) continue;
          if (hit.includes(apexHost) || /https?:\/\/(?:www|blog|go|m|cdn)\./i.test(hit)) {
            subdomainHits += 1;
            fail('SUBDOMAIN_TEXT', `${rel} 包含禁止子域名 URL: ${hit}`);
          }
        }
      }
    }
  }

  for (const df of distFiles) {
    if (!/\.(html|xml|json|js)$/i.test(df)) continue;
    const rel = path.relative(ROOT_DIR, df);
    const txt = fs.readFileSync(df, 'utf8');
    for (const cw of BANNED_CODE_TERMS) {
      if (txt.toLowerCase().includes(cw.toLowerCase())) {
        codeWordHits += 1;
        fail('CODE_WORD', `${rel} 包含代码词: ${cw}`);
      }
    }
    if (df.endsWith('.html') && /\bnull\b/i.test(txt)) {
      codeWordHits += 1;
      fail('HTML_NULL', `${rel} HTML 中出现 null 字样`);
    }
  }

  const indexHtmlPath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(indexHtmlPath)) {
    fail('HOME', '缺少 dist/index.html');
  } else {
    const indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
    if (!indexHtml.includes('首页总览')) {
      fail('NAV', '首页未直接露出“首页总览”导航入口');
    }
    if (!indexHtml.includes('whitespace-nowrap')) {
      fail('WRAP', '首页未检测到 whitespace-nowrap 防断字类名');
    }
  }

  if (errors.length > 0) {
    console.error(`\n[SEO-GATE FAILED] 共发现 ${errors.length} 项违规：`);
    for (const err of errors) console.error(' -', err);
    process.exit(1);
  }

  const top8Summary = evaluated
    .slice(0, 8)
    .map((m) => `#${m.effective_rank}${m.brand.name}`)
    .join(' ');
  const restSummary = evaluated
    .slice(8)
    .map((m) => `#${m.effective_rank}${m.brand.name}`)
    .join(' ');

  console.log('\n[SEO-GATE ALL CHECKS PASSED]');
  console.log(` - [a] 唯一网站地图: sitemap.xml (共 ${sitemapLocs.size} 条 URL，含全部 18 篇文章及全库路由；分片地图=0)`);
  console.log(` - [b] 零子域名与年份: 统一主域=${apexOrigin} | 子域名命中=${subdomainHits} | 旧年份(${LEGACY_YEAR_STR})=${legacyYearHits}`);
  console.log(` - [c] 零中转跳转: /go/与_redirects与meta-refresh=${redirectHits}`);
  console.log(` - [d] 推广直链保真: 通过 AffiliateLink.astro 校验 ${verifiedAffiliateAnchors} 处外链 (100% 原始 URL 与安全 rel)`);
  console.log(` - [e] 排名校验通过: 1~8名=${top8Summary} | 光年梯=#${gntItem.effective_rank} | 9名起=${restSummary}`);
  console.log(` - [f] 18篇干货与清理: 18 篇累计纯汉字=${totalArticleHanzi} | 台账抬头词=${ledgerTitleHits} | 代码词=${codeWordHits} | 占位符=${placeholderHits} | 内链核验=${checkedInternalLinks}条 (死链=${deadLinks})`);
}

main();
