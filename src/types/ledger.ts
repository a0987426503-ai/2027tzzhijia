export type ArchCategory =
  | 'dedicated'
  | 'dedicated_bgp'
  | 'transit_direct'
  | 'portal_line';

export type DeviceLimitMode =
  | 'unlimited'
  | 'gte_5'
  | 'gte_3'
  | 'lt_3'
  | 'portal_rule';

export type ClientCompatMode = 'universal' | 'official_only' | 'portal_client';

export type RefundRuleMode =
  | 'explicit_refund'
  | 'conditional_refund'
  | 'no_refund'
  | 'portal_policy';

export type BillingPeriod = 'month' | 'year' | 'one_time' | 'quarter';

export type QuotaResetMode =
  | 'monthly_reset'
  | 'annual_total'
  | 'lifetime_quota'
  | 'unverified';

export interface ProviderEntry {
  id: string;
  slug: string;
  rank: number;
  name: string;
  featured: boolean;
  featured_order: number | null;
  affiliate_url: string;
  promo_code: string | null;
  launched_year: number | null;
  min_monthly_price: number | null;
  plans_summary: string;
  line_type_raw: string;
  line_category: ArchCategory;
  protocols_raw: string;
  protocols: string[];
  device_limit_type: DeviceLimitMode;
  client_support: ClientCompatMode;
  refund_policy: RefundRuleMode;
  data_updated_at: string;
  highlight_summary: string;
}

export interface TariffPlan {
  id: string;
  brand_id: string;
  name: string;
  period: BillingPeriod;
  price: number;
  currency: 'CNY';
  data_gb: number | null;
  data_period: QuotaResetMode;
  is_primary_monthly: boolean;
  note: string | null;
}

export interface ComputedTariff extends TariffPlan {
  monthly_equivalent_gb: number | null;
  effective_monthly_price: number | null;
  price_per_gb: number | null;
  period_label: string;
  quota_period_label: string;
}

export interface ScenarioTopic {
  id: string;
  slug: string;
  title: string;
  keyword_level: number;
  target_keywords: string[];
  summary: string;
  updated_at: string;
}

export interface ArticleSectionBlock {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface ArticleMatrixTable {
  caption: string;
  columns: string[];
  rows: string[][];
}

export interface FaqEntry {
  q: string;
  a: string;
}

export interface ClientAppGuide {
  id: string;
  slug: string;
  name: string;
  title: string;
  aliases: string[];
  platforms: string[];
  supported_protocols: string[];
  target_keywords: string[];
  summary: string;
  core_takeaway: string;
  sections: ArticleSectionBlock[];
  comparison_table?: ArticleMatrixTable;
  setup_steps_outline: string[];
  faqs: FaqEntry[];
  updated_at: string;
}

export interface EditorialGuidePost {
  id: string;
  slug: string;
  title: string;
  keyword_level: number;
  category: string;
  target_keywords: string[];
  status: 'published';
  summary: string;
  core_takeaway: string;
  sections: ArticleSectionBlock[];
  comparison_table?: ArticleMatrixTable;
  key_questions: string[];
  action_steps: string[];
  faqs: FaqEntry[];
  related_client_slugs: string[];
  updated_at: string;
}

export interface WalkthroughGuide {
  id: string;
  slug: string;
  title: string;
  client_slug: string;
  keyword_level: number;
  target_keywords: string[];
  difficulty: '入门' | '进阶';
  status: 'published';
  summary: string;
  core_takeaway: string;
  sections: ArticleSectionBlock[];
  comparison_table?: ArticleMatrixTable;
  outline: string[];
  faqs: FaqEntry[];
  updated_at: string;
}

export interface TroubleshootManual {
  id: string;
  slug: string;
  title: string;
  category: string;
  target_keywords: string[];
  summary: string;
  core_takeaway: string;
  sections: ArticleSectionBlock[];
  comparison_table?: ArticleMatrixTable;
  steps: string[];
  faqs: FaqEntry[];
  updated_at: string;
}

export interface LedgerSiteConfig {
  site_id: string;
  site_name: string;
  site_tagline: string;
  domain: string;
  base_url: string;
  language: string;
  default_year: number;
  data_updated_at: string;
  shuffle_seed: number;
  ui_meta: {
    badge_text: string;
    nav_home_label: string;
    anchor_heading: string;
    anchor_subheading: string;
    next_step_heading: string;
    next_step_subheading: string;
    disclosure_title: string;
  };
  disclosure: {
    neutrality_statement: string;
    affiliate_disclosure: string;
    methodology_note: string;
    no_fabrication_policy: string;
    footer_disclaimer: string;
  };
}

export type TierBandKey = 'low' | 'medium' | 'high';

export interface TierCriterion {
  code: string;
  label: string;
  detail: string;
  impact: 'solid' | 'rising' | 'verify';
}

export interface TierAssessmentResult {
  level: TierBandKey;
  label: string;
  short_label: string;
  score: number;
  reasons: TierCriterion[];
}

export interface ScoreBreakdown {
  line: number;
  protocol: number;
  transparency: number;
  cost_efficiency: number;
  device: number;
  client: number;
  freshness: number;
  discount: number;
}

export interface ScoreProfile {
  total: number;
  breakdown: ScoreBreakdown;
}

export interface EvaluatedProvider {
  brand: ProviderEntry;
  plans: ComputedTariff[];
  primary_monthly: ComputedTariff | null;
  cheapest_monthly: ComputedTariff | null;
  cheapest_annual: ComputedTariff | null;
  onetime_plans: ComputedTariff[];
  high_traffic_plans: ComputedTariff[];
  best_price_per_gb: number | null;
  has_promo: boolean;
  has_modern_protocol: boolean;
  is_dedicated_line: boolean;
  is_annual_friendly: boolean;
  is_budget_friendly: boolean;
  is_high_traffic: boolean;
  risk: TierAssessmentResult;
  score: ScoreProfile;
  line_category_label: string;
  device_limit_label: string;
  client_support_label: string;
  refund_policy_label: string;
  tenure_years: number | null;
  effective_rank: number;
}

export interface LedgerOverviewMetrics {
  total_brands: number;
  featured_brands: number;
  total_plans: number;
  verified_monthly_brands: number;
  median_min_monthly_price: number;
  min_monthly_price: number;
  max_monthly_price: number;
  dedicated_line_count: number;
  dedicated_bgp_count: number;
  transit_direct_count: number;
  portal_line_count: number;
  onetime_plan_brands: number;
  annual_plan_brands: number;
  promo_code_brands: number;
  low_risk_count: number;
  medium_risk_count: number;
  high_risk_count: number;
  avg_total_score: number;
  top_total_score: number;
}

export interface BoardEntry {
  rank: number;
  brand_id: string;
  brand_slug: string;
  brand_name: string;
  value: number;
  unit: string;
  note: string;
  tier_label: string;
  affiliate_url: string;
  promo_code: string | null;
}

export interface RankingMatrixBoard {
  key: string;
  title: string;
  subtitle: string;
  entries: BoardEntry[];
}

export interface MatchupPair {
  pair: string;
  brand_a_id: string;
  brand_b_id: string;
  title: string;
}

export interface NavCrumb {
  name: string;
  url: string;
}

export interface AnchorJumpItem {
  id: string;
  label: string;
}

export type StructuredSchemaObject = Record<string, unknown>;
