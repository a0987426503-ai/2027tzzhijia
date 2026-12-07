import {
  clientManuals,
  evaluatedCatalog,
  guideArticles,
  ledgerSite,
  matchupPairs,
  topicCatalog,
  troubleshootGuides,
  walkthroughList,
} from './ledger-store.ts';

export interface SitemapRouteEntry {
  path: string;
  lastmod?: string;
  changefreq?: 'daily' | 'weekly' | 'monthly';
  priority?: string;
}

export function toAbsoluteCanonical(routePath: string): string {
  const baseOrigin = ledgerSite.base_url.replace(/\/$/, '');
  const normalized = routePath.startsWith('/') ? routePath : `/${routePath}`;
  return `${baseOrigin}${normalized}`;
}

export function sanitizeXmlText(val: string): string {
  return val
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function formatRfc822Date(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime())
    ? new Date(`${ledgerSite.data_updated_at}T00:00:00.000Z`).toUTCString()
    : parsed.toUTCString();
}

export function collectFlatSitemapRoutes(): SitemapRouteEntry[] {
  const updated = ledgerSite.data_updated_at;
  const routes: SitemapRouteEntry[] = [
    { path: '/', lastmod: updated, changefreq: 'daily', priority: '1.0' },
    { path: '/ranking/', lastmod: updated, changefreq: 'weekly', priority: '0.9' },
    { path: '/providers/', lastmod: updated, changefreq: 'weekly', priority: '0.9' },
    { path: '/compare/', lastmod: updated, changefreq: 'weekly', priority: '0.8' },
    { path: '/recommend/', lastmod: updated, changefreq: 'weekly', priority: '0.9' },
    { path: '/tier-list/', lastmod: updated, changefreq: 'weekly', priority: '0.8' },
    { path: '/database/', lastmod: updated, changefreq: 'weekly', priority: '0.8' },
    { path: '/guides/', lastmod: updated, changefreq: 'weekly', priority: '0.8' },
    { path: '/clients/', lastmod: updated, changefreq: 'weekly', priority: '0.8' },
    { path: '/issues/', lastmod: updated, changefreq: 'weekly', priority: '0.8' },
    { path: '/methodology/', lastmod: updated, changefreq: 'monthly', priority: '0.6' },
    { path: '/changelog/', lastmod: updated, changefreq: 'weekly', priority: '0.6' },
    { path: '/about/', lastmod: updated, changefreq: 'monthly', priority: '0.5' },
    { path: '/disclaimer/', lastmod: updated, changefreq: 'monthly', priority: '0.5' },
  ];

  for (const item of evaluatedCatalog) {
    routes.push({
      path: `/reviews/${item.brand.slug}/`,
      lastmod: item.brand.data_updated_at || updated,
      changefreq: 'weekly',
      priority: item.brand.featured ? '0.9' : '0.8',
    });
  }

  for (const topic of topicCatalog) {
    routes.push({
      path: `/recommend/${topic.slug}/`,
      lastmod: topic.updated_at || updated,
      changefreq: 'weekly',
      priority: '0.8',
    });
  }

  for (const pair of matchupPairs) {
    routes.push({
      path: `/compare/${pair.pair}/`,
      lastmod: updated,
      changefreq: 'weekly',
      priority: '0.7',
    });
  }

  for (const post of guideArticles) {
    routes.push({
      path: `/guides/${post.slug}/`,
      lastmod: post.updated_at || updated,
      changefreq: 'weekly',
      priority: '0.8',
    });
  }

  for (const tut of walkthroughList) {
    routes.push({
      path: `/guides/${tut.slug}/`,
      lastmod: tut.updated_at || updated,
      changefreq: 'weekly',
      priority: '0.8',
    });
  }

  for (const client of clientManuals) {
    routes.push({
      path: `/clients/${client.slug}/`,
      lastmod: client.updated_at || updated,
      changefreq: 'weekly',
      priority: '0.8',
    });
  }

  for (const issue of troubleshootGuides) {
    routes.push({
      path: `/issues/${issue.slug}/`,
      lastmod: issue.updated_at || updated,
      changefreq: 'weekly',
      priority: '0.8',
    });
  }

  const uniqueMap = new Map<string, SitemapRouteEntry>();
  for (const entry of routes) {
    if (!uniqueMap.has(entry.path)) uniqueMap.set(entry.path, entry);
  }
  return [...uniqueMap.values()];
}

export function buildSingleFlatSitemapResponse(
  entries: readonly SitemapRouteEntry[],
): Response {
  const urlElements = entries
    .map((entry) => {
      const loc = sanitizeXmlText(toAbsoluteCanonical(entry.path));
      const parts = [
        '  <url>',
        `    <loc>${loc}</loc>`,
        entry.lastmod ? `    <lastmod>${sanitizeXmlText(entry.lastmod)}</lastmod>` : null,
        entry.changefreq ? `    <changefreq>${entry.changefreq}</changefreq>` : null,
        entry.priority ? `    <priority>${entry.priority}</priority>` : null,
        '  </url>',
      ].filter(Boolean);
      return parts.join('\n');
    })
    .join('\n');

  const xmlBody = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlElements}
</urlset>
`;

  return new Response(xmlBody, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}
