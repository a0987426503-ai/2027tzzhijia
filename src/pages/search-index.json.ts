import {
  clientManuals,
  evaluatedCatalog,
  guideArticles,
  topicCatalog,
  troubleshootGuides,
  walkthroughList,
} from '../lib/ledger-store.ts';

export function GET() {
  const docs = [
    ...evaluatedCatalog.map((item) => ({
      type: 'provider',
      title: `#${item.effective_rank} ${item.brand.name} 2027 机场评测与套餐解析`,
      url: `/reviews/${item.brand.slug}/`,
      summary: item.brand.highlight_summary,
      tags: [item.brand.line_type_raw, ...item.brand.protocols, item.risk.short_label],
    })),
    ...topicCatalog.map((topic) => ({
      type: 'topic',
      title: topic.title,
      url: `/recommend/${topic.slug}/`,
      summary: topic.summary,
      tags: topic.target_keywords,
    })),
    ...guideArticles.map((post) => ({
      type: 'guide',
      title: post.title,
      url: `/guides/${post.slug}/`,
      summary: post.summary,
      tags: post.target_keywords,
    })),
    ...walkthroughList.map((tut) => ({
      type: 'tutorial',
      title: tut.title,
      url: `/guides/${tut.slug}/`,
      summary: tut.summary,
      tags: tut.target_keywords,
    })),
    ...clientManuals.map((c) => ({
      type: 'client',
      title: c.title,
      url: `/clients/${c.slug}/`,
      summary: c.summary,
      tags: [...c.platforms, ...c.supported_protocols],
    })),
    ...troubleshootGuides.map((i) => ({
      type: 'issue',
      title: i.title,
      url: `/issues/${i.slug}/`,
      summary: i.summary,
      tags: i.target_keywords,
    })),
  ];

  return new Response(JSON.stringify(docs, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
