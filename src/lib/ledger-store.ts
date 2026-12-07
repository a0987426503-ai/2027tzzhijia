import brandsJson from '../data/brands.json' with { type: 'json' };
import clientsJson from '../data/clients.json' with { type: 'json' };
import issuesJson from '../data/issues.json' with { type: 'json' };
import plansJson from '../data/plans.json' with { type: 'json' };
import postsJson from '../data/posts.json' with { type: 'json' };
import siteJson from '../data/site.json' with { type: 'json' };
import topicsJson from '../data/topics.json' with { type: 'json' };
import tutorialsJson from '../data/tutorials.json' with { type: 'json' };

import type {
  ClientAppGuide,
  EditorialGuidePost,
  EvaluatedProvider,
  LedgerSiteConfig,
  ProviderEntry,
  ScenarioTopic,
  TariffPlan,
  TroubleshootManual,
  WalkthroughGuide,
} from '../types/ledger.ts';
import {
  buildComparisonMatchups,
  buildEvaluatedCatalog,
  buildSixLeaderboards,
  computeCatalogStats,
  filterProvidersForScenario,
} from './benchmark-calc.ts';
import { getApexHost, getApexOrigin } from './domain-anchor.ts';

const resolvedOrigin = getApexOrigin();
const resolvedHost = getApexHost();
const rawSite = siteJson as LedgerSiteConfig;

export const ledgerSite: LedgerSiteConfig = {
  ...rawSite,
  domain: resolvedHost,
  base_url: resolvedOrigin,
};

export const rawProviderList = brandsJson as ProviderEntry[];
export const rawTariffList = plansJson as TariffPlan[];
export const topicCatalog = topicsJson as ScenarioTopic[];
export const clientManuals = clientsJson as ClientAppGuide[];
export const troubleshootGuides = issuesJson as TroubleshootManual[];
export const guideArticles = postsJson as EditorialGuidePost[];
export const walkthroughList = tutorialsJson as WalkthroughGuide[];

export const evaluatedCatalog = buildEvaluatedCatalog(
  rawProviderList,
  rawTariffList,
  ledgerSite,
);

export const featuredSixProviders = evaluatedCatalog
  .filter((item) => item.brand.featured)
  .sort(
    (a, b) =>
      (a.brand.featured_order ?? 99) - (b.brand.featured_order ?? 99),
  );

export const topBenchmarkProvider = evaluatedCatalog[0];

export const ledgerStats = computeCatalogStats(evaluatedCatalog, rawTariffList);

export const sixLeaderboards = buildSixLeaderboards(evaluatedCatalog);

export const matchupPairs = buildComparisonMatchups(evaluatedCatalog);

export function getProviderBySlug(slug: string): EvaluatedProvider | undefined {
  return evaluatedCatalog.find((e) => e.brand.slug === slug);
}

export function getProviderById(id: string): EvaluatedProvider | undefined {
  return evaluatedCatalog.find((e) => e.brand.id === id);
}

export function getTopicBySlug(slug: string): ScenarioTopic | undefined {
  return topicCatalog.find((t) => t.slug === slug);
}

export function getProvidersByTopic(topicSlug: string): EvaluatedProvider[] {
  return filterProvidersForScenario(topicSlug, evaluatedCatalog);
}
