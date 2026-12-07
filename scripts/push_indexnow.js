import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getApexOrigin, sanitizeApexOrigin } from '../src/lib/domain-anchor.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

function parseCliFlags(argv) {
  const flags = {};
  for (const raw of argv) {
    if (!raw.startsWith('--')) continue;
    const eq = raw.indexOf('=');
    if (eq !== -1) {
      flags[raw.slice(2, eq)] = raw.slice(eq + 1);
    } else {
      flags[raw.slice(2)] = 'true';
    }
  }
  return flags;
}

function readPublicKeyFile() {
  if (!fs.existsSync(PUBLIC_DIR)) return '';
  const txtFile = fs
    .readdirSync(PUBLIC_DIR)
    .find((name) => /^[0-9a-f]{32}\.txt$/i.test(name));
  return txtFile ? fs.readFileSync(path.join(PUBLIC_DIR, txtFile), 'utf8').trim() : '';
}

function loadUrlsFromSingleSitemap(targetOrigin) {
  const buildOrigin = getApexOrigin();
  const cleanTarget = targetOrigin.replace(/\/$/, '');
  const sitemapFile = path.join(DIST_DIR, 'sitemap.xml');

  if (!fs.existsSync(sitemapFile)) {
    throw new Error(`未在 ${DIST_DIR} 找到 sitemap.xml，请先执行 npm run build。`);
  }

  const xml = fs.readFileSync(sitemapFile, 'utf8');
  if (/<sitemapindex\b/i.test(xml)) {
    throw new Error('检测到禁止的 <sitemapindex>，全站仅允许单一扁平 /sitemap.xml。');
  }

  const urls = new Set();
  for (const match of xml.matchAll(/<url\b[^>]*>([\s\S]*?)<\/url>/gi)) {
    const locHit = /<loc>(.*?)<\/loc>/i.exec(match[1]);
    if (!locHit) continue;
    const loc = locHit[1].trim();
    if (!loc || loc.endsWith('.xml')) continue;
    urls.add(
      loc.startsWith(buildOrigin)
        ? `${cleanTarget}${loc.slice(buildOrigin.length)}`
        : loc,
    );
  }

  if (urls.size === 0) {
    throw new Error(`从 ${sitemapFile} 未解析出任何可推送页面 URL。`);
  }
  return [...urls];
}

async function run() {
  const cli = parseCliFlags(process.argv.slice(2));
  const dryRun = cli['dry-run'] === 'true';

  const key = cli.key ?? process.env.INDEXNOW_KEY ?? readPublicKeyFile();
  const cliOrigin =
    sanitizeApexOrigin(cli['base-url']) ??
    sanitizeApexOrigin(cli.host) ??
    sanitizeApexOrigin(cli.domain);
  const envOrigin =
    sanitizeApexOrigin(process.env.SITE_URL) ??
    sanitizeApexOrigin(process.env.SITE_DOMAIN);
  const targetOrigin = cliOrigin ?? envOrigin ?? getApexOrigin();
  const host = new URL(targetOrigin).host;
  const endpoint = cli.endpoint ?? 'https://api.indexnow.org/IndexNow';

  if (!/^[a-z0-9-]{8,128}$/i.test(key)) {
    console.error('[IndexNow] Key 格式不合法（需 8~128 位字母/数字/连字符）。');
    process.exit(1);
  }

  const urlList = loadUrlsFromSingleSitemap(targetOrigin);
  const keyLocation = `${targetOrigin.replace(/\/$/, '')}/${key}.txt`;
  console.log(`[IndexNow] 统一主域名: ${host} | 可索引 URL: ${urlList.length} 条`);

  if (dryRun) {
    console.log(
      JSON.stringify(
        {
          mode: 'DRY_RUN',
          endpoint,
          host,
          keyLocation,
          totalUrls: urlList.length,
          sampleUrls: urlList.slice(0, 5),
        },
        null,
        2,
      ),
    );
    return;
  }

  const BATCH_SIZE = 10_000;
  for (let i = 0; i < urlList.length; i += BATCH_SIZE) {
    const chunk = urlList.slice(i, i + BATCH_SIZE);
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host, key, keyLocation, urlList: chunk }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`[IndexNow] HTTP ${res.status}: ${body}`);
    }
    console.log(`[IndexNow] 批次推送成功 (${chunk.length} 条) -> HTTP ${res.status}`);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
