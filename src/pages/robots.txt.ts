import { toAbsoluteCanonical } from '../lib/feed-sitemap.ts';

export function GET() {
  const content = [
    'User-agent: Googlebot',
    'Allow: /',
    '',
    'User-agent: Bingbot',
    'Allow: /',
    '',
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${toAbsoluteCanonical('/sitemap.xml')}`,
    '',
  ].join('\n');

  return new Response(content, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
