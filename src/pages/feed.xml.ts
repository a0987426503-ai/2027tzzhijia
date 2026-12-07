import {
  collectFlatSitemapRoutes,
  formatRfc822Date,
  sanitizeXmlText,
  toAbsoluteCanonical,
} from '../lib/feed-sitemap.ts';
import { ledgerSite } from '../lib/ledger-store.ts';

export function GET() {
  const routes = collectFlatSitemapRoutes();
  const baseOrigin = ledgerSite.base_url.replace(/\/$/, '');

  const itemsXml = routes
    .map((entry) => {
      const link = toAbsoluteCanonical(entry.path);
      const itemTitle =
        entry.path === '/'
          ? `${ledgerSite.site_name} 首页总览`
          : `${ledgerSite.site_name} · ${entry.path}`;
      const pubDate = formatRfc822Date(entry.lastmod ?? ledgerSite.data_updated_at);
      return [
        '    <item>',
        `      <title>${sanitizeXmlText(itemTitle)}</title>`,
        `      <link>${sanitizeXmlText(link)}</link>`,
        `      <guid isPermaLink="true">${sanitizeXmlText(link)}</guid>`,
        `      <pubDate>${pubDate}</pubDate>`,
        `      <description>${sanitizeXmlText(ledgerSite.site_tagline)}</description>`,
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${sanitizeXmlText(ledgerSite.site_name)}</title>
    <link>${sanitizeXmlText(`${baseOrigin}/`)}</link>
    <atom:link href="${sanitizeXmlText(`${baseOrigin}/feed.xml`)}" rel="self" type="application/rss+xml" />
    <description>${sanitizeXmlText(ledgerSite.site_tagline)}</description>
    <language>zh-cn</language>
    <lastBuildDate>${formatRfc822Date(ledgerSite.data_updated_at)}</lastBuildDate>
${itemsXml}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
}
