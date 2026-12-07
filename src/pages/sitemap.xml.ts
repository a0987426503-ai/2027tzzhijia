import {
  buildSingleFlatSitemapResponse,
  collectFlatSitemapRoutes,
} from '../lib/feed-sitemap.ts';

export function GET() {
  return buildSingleFlatSitemapResponse(collectFlatSitemapRoutes());
}
