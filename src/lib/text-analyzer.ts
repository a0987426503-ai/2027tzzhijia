import type {
  ClientAppGuide,
  EditorialGuidePost,
  TroubleshootManual,
  WalkthroughGuide,
} from '../types/ledger.ts';

export function extractGuideProse(post: EditorialGuidePost): string {
  const parts: string[] = [
    post.title,
    post.summary,
    post.core_takeaway,
    ...post.key_questions,
    ...post.action_steps,
  ];
  for (const s of post.sections) {
    parts.push(s.heading, ...s.paragraphs);
    if (s.bullets) parts.push(...s.bullets);
  }
  if (post.comparison_table) {
    parts.push(
      post.comparison_table.caption,
      ...post.comparison_table.columns,
      ...post.comparison_table.rows.flat(),
    );
  }
  for (const f of post.faqs) parts.push(f.q, f.a);
  return parts.join('\n');
}

export function extractWalkthroughProse(t: WalkthroughGuide): string {
  const parts: string[] = [t.title, t.summary, t.core_takeaway, ...t.outline];
  for (const s of t.sections) {
    parts.push(s.heading, ...s.paragraphs);
    if (s.bullets) parts.push(...s.bullets);
  }
  if (t.comparison_table) {
    parts.push(
      t.comparison_table.caption,
      ...t.comparison_table.columns,
      ...t.comparison_table.rows.flat(),
    );
  }
  for (const f of t.faqs) parts.push(f.q, f.a);
  return parts.join('\n');
}

export function extractClientProse(c: ClientAppGuide): string {
  const parts: string[] = [
    c.title,
    c.summary,
    c.core_takeaway,
    ...c.setup_steps_outline,
  ];
  for (const s of c.sections) {
    parts.push(s.heading, ...s.paragraphs);
    if (s.bullets) parts.push(...s.bullets);
  }
  if (c.comparison_table) {
    parts.push(
      c.comparison_table.caption,
      ...c.comparison_table.columns,
      ...c.comparison_table.rows.flat(),
    );
  }
  for (const f of c.faqs) parts.push(f.q, f.a);
  return parts.join('\n');
}

export function extractIssueProse(issue: TroubleshootManual): string {
  const parts: string[] = [
    issue.title,
    issue.summary,
    issue.core_takeaway,
    ...issue.steps,
  ];
  for (const s of issue.sections) {
    parts.push(s.heading, ...s.paragraphs);
    if (s.bullets) parts.push(...s.bullets);
  }
  if (issue.comparison_table) {
    parts.push(
      issue.comparison_table.caption,
      ...issue.comparison_table.columns,
      ...issue.comparison_table.rows.flat(),
    );
  }
  for (const f of issue.faqs) parts.push(f.q, f.a);
  return parts.join('\n');
}

export function countReadableChars(raw: string): number {
  return raw.replace(/\s+/g, '').length;
}

export function countHanziChars(raw: string): number {
  const matches = raw.match(/[\u4e00-\u9fff]/g);
  return matches ? matches.length : 0;
}
