import type {
  ArchCategory,
  BillingPeriod,
  ClientCompatMode,
  ComputedTariff,
  DeviceLimitMode,
  EvaluatedProvider,
  LedgerOverviewMetrics,
  LedgerSiteConfig,
  MatchupPair,
  ProviderEntry,
  QuotaResetMode,
  RankingMatrixBoard,
  RefundRuleMode,
  ScoreBreakdown,
  ScoreProfile,
  TariffPlan,
  TierAssessmentResult,
  TierBandKey,
  TierCriterion,
} from '../types/ledger.ts';

const TINY = 1e-9;
const DAY_MS = 86_400_000;
const FRESHNESS_DAYS_WINDOW = 180;
export const HIGH_TRAFFIC_THRESHOLD_GB = 200;
export const BENCHMARK_TOP_ID = 'huanqiuti';
export const FIXED_TOP_3_IDS = [
  'huanqiuti',
  'dalaoyun',
  'yunjixiexian',
] as const;
export const SHUFFLED_MID_3_IDS = [
  'shenxingjiasu',
  'liulianyuan',
  'shandianshu',
] as const;
export const FIXED_7_8_IDS = [
  'jilian',
  'guangsuyun',
] as const;

const TIER_TITLES: Record<TierBandKey, string> = {
  low: '第一梯队（成熟稳健）',
  medium: '第二梯队（新锐成长）',
  high: '第三梯队（官网核验）',
};

const TIER_SHORT_LABELS: Record<TierBandKey, string> = {
  low: '成熟稳健',
  medium: '新锐成长',
  high: '官网核验',
};

const ARCH_SCORE_WEIGHTS: Record<ArchCategory, number> = {
  dedicated: 30,
  dedicated_bgp: 24,
  transit_direct: 14,
  portal_line: 10,
};

const DEVICE_SCORE_WEIGHTS: Record<DeviceLimitMode, number> = {
  unlimited: 5,
  gte_5: 4,
  gte_3: 3,
  lt_3: 1,
  portal_rule: 3,
};

const CLIENT_SCORE_WEIGHTS: Record<ClientCompatMode, number> = {
  universal: 5,
  official_only: 2,
  portal_client: 3,
};

export function createDeterministicPrng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sortCatalogWithSeed(
  entries: readonly ProviderEntry[],
  seed: number,
): ProviderEntry[] {
  const top3Index = new Map<string, number>(
    FIXED_TOP_3_IDS.map((id, idx) => [id, idx]),
  );
  const mid3Set = new Set<string>(SHUFFLED_MID_3_IDS);
  const fixed78Index = new Map<string, number>(
    FIXED_7_8_IDS.map((id, idx) => [id, idx]),
  );

  const top3Group: ProviderEntry[] = [];
  const mid3Group: ProviderEntry[] = [];
  const fixed78Group: ProviderEntry[] = [];
  const restGroup: ProviderEntry[] = [];

  for (const item of entries) {
    if (top3Index.has(item.id)) top3Group.push(item);
    else if (mid3Set.has(item.id)) mid3Group.push(item);
    else if (fixed78Index.has(item.id)) fixed78Group.push(item);
    else restGroup.push(item);
  }

  top3Group.sort(
    (a, b) => (top3Index.get(a.id) ?? 999) - (top3Index.get(b.id) ?? 999),
  );
  fixed78Group.sort(
    (a, b) => (fixed78Index.get(a.id) ?? 999) - (fixed78Index.get(b.id) ?? 999),
  );

  const rnd = createDeterministicPrng(seed);

  const decoratedMid3 = mid3Group
    .slice()
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((entry, idx) => ({
      entry,
      idx,
      weight: rnd(),
    }));
  decoratedMid3.sort((a, b) => a.weight - b.weight || a.idx - b.idx);

  const decoratedRest = restGroup.map((entry, idx) => ({
    entry,
    idx,
    weight: rnd(),
  }));
  decoratedRest.sort((a, b) => a.weight - b.weight || a.idx - b.idx);

  return [
    ...top3Group,
    ...decoratedMid3.map((d) => d.entry),
    ...fixed78Group,
    ...decoratedRest.map((d) => d.entry),
  ];
}

export function formatPeriodLabel(period: BillingPeriod): string {
  switch (period) {
    case 'month':
      return '月付';
    case 'year':
      return '年付';
    case 'one_time':
      return '不限时按量';
    case 'quarter':
      return '季付';
  }
}

export function formatQuotaLabel(mode: QuotaResetMode): string {
  switch (mode) {
    case 'monthly_reset':
      return '按月重置';
    case 'annual_total':
      return '整年总量';
    case 'lifetime_quota':
      return '永久有效';
    case 'unverified':
      return '见官网说明';
  }
}

export function formatArchLabel(cat: ArchCategory): string {
  switch (cat) {
    case 'dedicated':
      return 'IEPL / IPLC 专线';
    case 'dedicated_bgp':
      return 'BGP 多线融合专线';
    case 'transit_direct':
      return '中转 / 直连链路';
    case 'portal_line':
      return '以官网实时拓扑为准';
  }
}

export function formatDeviceLabel(rule: DeviceLimitMode): string {
  switch (rule) {
    case 'unlimited':
      return '不限设备并发';
    case 'gte_5':
      return '支持 5 台及以上';
    case 'gte_3':
      return '支持 3~4 台设备';
    case 'lt_3':
      return '限制 2 台及以下';
    case 'portal_rule':
      return '按官网面板说明执行';
  }
}

export function formatClientCompatLabel(mode: ClientCompatMode): string {
  switch (mode) {
    case 'universal':
      return '全主流客户端通用订阅';
    case 'official_only':
      return '专用客户端接入';
    case 'portal_client':
      return '多端客户端兼容（见官网）';
  }
}

export function formatRefundLabel(rule: RefundRuleMode): string {
  switch (rule) {
    case 'explicit_refund':
      return '明确支持短期退款';
    case 'conditional_refund':
      return '满足条件支持退换';
    case 'no_refund':
      return '虚拟订阅售出不退';
    case 'portal_policy':
      return '以服务商官网条款为准';
  }
}

export function enrichTariff(tariff: TariffPlan): ComputedTariff {
  let monthlyEquivGb: number | null = null;
  if (tariff.data_gb !== null && tariff.data_gb > 0) {
    if (tariff.data_period === 'monthly_reset') {
      monthlyEquivGb = tariff.data_gb;
    } else if (tariff.data_period === 'annual_total') {
      monthlyEquivGb = Number((tariff.data_gb / 12).toFixed(2));
    } else if (tariff.data_period === 'lifetime_quota') {
      monthlyEquivGb = tariff.data_gb;
    }
  }

  let effectiveMonthlyPrice: number | null = null;
  if (tariff.period === 'month') effectiveMonthlyPrice = tariff.price;
  else if (tariff.period === 'quarter')
    effectiveMonthlyPrice = Number((tariff.price / 3).toFixed(2));
  else if (tariff.period === 'year')
    effectiveMonthlyPrice = Number((tariff.price / 12).toFixed(2));

  let pricePerGb: number | null = null;
  if (tariff.data_gb !== null && tariff.data_gb > 0) {
    if (tariff.period === 'year' && tariff.data_period === 'monthly_reset') {
      pricePerGb = Number((tariff.price / (tariff.data_gb * 12)).toFixed(4));
    } else if (
      tariff.period === 'quarter' &&
      tariff.data_period === 'monthly_reset'
    ) {
      pricePerGb = Number((tariff.price / (tariff.data_gb * 3)).toFixed(4));
    } else {
      pricePerGb = Number((tariff.price / tariff.data_gb).toFixed(4));
    }
  }

  return {
    ...tariff,
    monthly_equivalent_gb: monthlyEquivGb,
    effective_monthly_price: effectiveMonthlyPrice,
    price_per_gb: pricePerGb,
    period_label: formatPeriodLabel(tariff.period),
    quota_period_label: formatQuotaLabel(tariff.data_period),
  };
}

export function assessProviderTier(
  brand: ProviderEntry,
  tariffs: readonly ComputedTariff[],
  defaultYear: number,
): TierAssessmentResult {
  const reasons: TierCriterion[] = [];
  let points = 0;

  const tenure =
    brand.launched_year !== null
      ? Math.max(0, defaultYear - brand.launched_year)
      : null;

  if (tenure !== null && tenure >= 3) {
    points += 2;
    reasons.push({
      code: 'LONG_TENURE',
      label: `运营资历 ${tenure} 年`,
      detail: `自 ${brand.launched_year} 年运营至今，跨周期稳定交付可核验。`,
      impact: 'solid',
    });
  } else if (tenure !== null && tenure >= 1) {
    points += 1;
    reasons.push({
      code: 'RECENT_TENURE',
      label: `新锐运行 ${tenure} 年`,
      detail: `${brand.launched_year} 年起开展服务，建议先月付验证晚高峰表现。`,
      impact: 'rising',
    });
  } else {
    reasons.push({
      code: 'FRESH_LAUNCH',
      label: '新锐入驻品牌',
      detail: `${brand.launched_year ?? defaultYear} 年近期上线，首单宜优先短周期月付。`,
      impact: 'verify',
    });
  }

  if (
    brand.line_category === 'dedicated' ||
    brand.line_category === 'dedicated_bgp'
  ) {
    points += 2;
    reasons.push({
      code: 'DEDICATED_ARCH',
      label: '专线传输底座',
      detail: `标明 ${brand.line_type_raw} 跨境架构，抗晚高峰拥塞能力较强。`,
      impact: 'solid',
    });
  } else {
    reasons.push({
      code: 'TRANSIT_ARCH',
      label: '常规中转/官网拓扑',
      detail: `线路标注为 ${brand.line_type_raw}，受本地运营商晚间路由影响略高。`,
      impact: 'rising',
    });
  }

  if (tariffs.length >= 2) {
    points += 1;
    reasons.push({
      code: 'MULTI_TIER_PLANS',
      label: `梯度套餐 ${tariffs.length} 档`,
      detail: '月付试错、年付折扣或按量备用档位齐备，切换弹性充足。',
      impact: 'solid',
    });
  }

  const level: TierBandKey =
    points >= 4 ? 'low' : points >= 2 ? 'medium' : 'high';

  return {
    level,
    label: TIER_TITLES[level],
    short_label: TIER_SHORT_LABELS[level],
    score: points,
    reasons,
  };
}

export function computeProviderScore(
  brand: ProviderEntry,
  tariffs: readonly ComputedTariff[],
  site: LedgerSiteConfig,
  bestPricePerGb: number | null,
): ScoreProfile {
  const line = ARCH_SCORE_WEIGHTS[brand.line_category] ?? 10;

  const hasModern = brand.protocols.some((p) =>
    ['VLESS', 'Trojan', 'Hysteria2', 'AnyTLS', 'ShadowTLS'].includes(p),
  );
  const protocol = hasModern
    ? 15
    : brand.protocols.length > 0
      ? 11
      : 8;

  let transparency = 0;
  if (brand.min_monthly_price !== null) transparency += 6;
  if (tariffs.length > 0) transparency += 5;
  if (brand.launched_year !== null) transparency += 4;
  if (brand.promo_code) transparency += 3;
  transparency = Math.min(18, transparency);

  let costEfficiency = 8;
  if (bestPricePerGb !== null) {
    if (bestPricePerGb <= 0.14) costEfficiency = 16;
    else if (bestPricePerGb <= 0.18) costEfficiency = 14;
    else if (bestPricePerGb <= 0.25) costEfficiency = 12;
    else costEfficiency = 10;
  }

  const device = DEVICE_SCORE_WEIGHTS[brand.device_limit_type] ?? 3;
  const client = CLIENT_SCORE_WEIGHTS[brand.client_support] ?? 3;

  const updatedMs = Date.parse(brand.data_updated_at);
  const refMs = Date.parse(site.data_updated_at);
  const diffDays =
    Number.isFinite(updatedMs) && Number.isFinite(refMs)
      ? Math.abs(refMs - updatedMs) / DAY_MS
      : 0;
  const freshness = diffDays <= FRESHNESS_DAYS_WINDOW ? 6 : 3;

  const discount = brand.promo_code ? 5 : 2;

  const breakdown: ScoreBreakdown = {
    line,
    protocol,
    transparency,
    cost_efficiency: costEfficiency,
    device,
    client,
    freshness,
    discount,
  };

  const total =
    breakdown.line +
    breakdown.protocol +
    breakdown.transparency +
    breakdown.cost_efficiency +
    breakdown.device +
    breakdown.client +
    breakdown.freshness +
    breakdown.discount;

  return { total, breakdown };
}

function pinBenchmarkLeader(rows: EvaluatedProvider[]): EvaluatedProvider[] {
  const idx = rows.findIndex((r) => r.brand.id === BENCHMARK_TOP_ID);
  if (idx <= 0) return rows;
  const cloned = [...rows];
  const [leader] = cloned.splice(idx, 1);
  return [leader, ...cloned];
}

export function buildEvaluatedCatalog(
  rawBrands: readonly ProviderEntry[],
  rawPlans: readonly TariffPlan[],
  site: LedgerSiteConfig,
): EvaluatedProvider[] {
  const ordered = sortCatalogWithSeed(rawBrands, site.shuffle_seed);
  const plansByBrand = new Map<string, ComputedTariff[]>();

  for (const plan of rawPlans) {
    const computed = enrichTariff(plan);
    const list = plansByBrand.get(plan.brand_id) ?? [];
    list.push(computed);
    plansByBrand.set(plan.brand_id, list);
  }

  const items: EvaluatedProvider[] = ordered.map((brand, idx) => {
    const plans = (plansByBrand.get(brand.id) ?? []).sort(
      (a, b) => a.price - b.price,
    );
    const monthlyPlans = plans.filter((p) => p.period === 'month');
    const annualPlans = plans.filter((p) => p.period === 'year');
    const onetimePlans = plans.filter((p) => p.period === 'one_time');
    const highTrafficPlans = plans.filter(
      (p) => (p.monthly_equivalent_gb ?? 0) >= HIGH_TRAFFIC_THRESHOLD_GB,
    );

    const primaryMonthly =
      monthlyPlans.find((p) => p.is_primary_monthly) ??
      monthlyPlans[0] ??
      null;
    const cheapestMonthly = monthlyPlans[0] ?? null;
    const cheapestAnnual = annualPlans[0] ?? null;

    const gbCosts = plans
      .map((p) => p.price_per_gb)
      .filter((v): v is number => v !== null && v > 0);
    const bestPricePerGb =
      gbCosts.length > 0 ? Math.min(...gbCosts) : null;

    const risk = assessProviderTier(brand, plans, site.default_year);
    const score = computeProviderScore(brand, plans, site, bestPricePerGb);

    const hasModernProtocol = brand.protocols.some((p) =>
      ['VLESS', 'Trojan', 'Hysteria2', 'AnyTLS', 'ShadowTLS'].includes(p),
    );
    const isDedicatedLine =
      brand.line_category === 'dedicated' ||
      brand.line_category === 'dedicated_bgp';
    const isAnnualFriendly = cheapestAnnual !== null;
    const isBudgetFriendly =
      brand.min_monthly_price !== null && brand.min_monthly_price <= 20;
    const isHighTraffic = highTrafficPlans.length > 0;

    const tenureYears =
      brand.launched_year !== null
        ? Math.max(0, site.default_year - brand.launched_year)
        : null;

    return {
      brand,
      plans,
      primary_monthly: primaryMonthly,
      cheapest_monthly: cheapestMonthly,
      cheapest_annual: cheapestAnnual,
      onetime_plans: onetimePlans,
      high_traffic_plans: highTrafficPlans,
      best_price_per_gb: bestPricePerGb,
      has_promo: Boolean(brand.promo_code),
      has_modern_protocol: hasModernProtocol,
      is_dedicated_line: isDedicatedLine,
      is_annual_friendly: isAnnualFriendly,
      is_budget_friendly: isBudgetFriendly,
      is_high_traffic: isHighTraffic,
      risk,
      score,
      line_category_label: formatArchLabel(brand.line_category),
      device_limit_label: formatDeviceLabel(brand.device_limit_type),
      client_support_label: formatClientCompatLabel(brand.client_support),
      refund_policy_label: formatRefundLabel(brand.refund_policy),
      tenure_years: tenureYears,
      effective_rank: idx + 1,
    };
  });

  // 保证 #1 始终为基准首推品牌
  return pinBenchmarkLeader(items).map((item, idx) => ({
    ...item,
    effective_rank: idx + 1,
  }));
}

export function buildSixLeaderboards(
  evaluated: readonly EvaluatedProvider[],
): RankingMatrixBoard[] {
  const compositeSorted = [...evaluated];

  const monthlySorted = pinBenchmarkLeader(
    evaluated
      .filter((e) => e.brand.min_monthly_price !== null)
      .sort(
        (a, b) =>
          (a.brand.min_monthly_price ?? 999) -
            (b.brand.min_monthly_price ?? 999) ||
          b.score.total - a.score.total,
      ),
  );

  const gbCostSorted = pinBenchmarkLeader(
    evaluated
      .filter((e) => e.best_price_per_gb !== null)
      .sort(
        (a, b) =>
          (a.best_price_per_gb ?? 999) - (b.best_price_per_gb ?? 999) ||
          b.score.total - a.score.total,
      ),
  );

  const annualSorted = pinBenchmarkLeader(
    evaluated
      .filter((e) => e.cheapest_annual !== null)
      .sort(
        (a, b) =>
          (a.cheapest_annual?.price ?? 9999) -
            (b.cheapest_annual?.price ?? 9999) ||
          b.score.total - a.score.total,
      ),
  );

  const dedicatedSorted = pinBenchmarkLeader(
    evaluated
      .filter((e) => e.is_dedicated_line)
      .sort(
        (a, b) =>
          b.score.total - a.score.total ||
          a.effective_rank - b.effective_rank,
      ),
  );

  const tenureSorted = pinBenchmarkLeader(
    evaluated
      .filter((e) => e.tenure_years !== null)
      .sort(
        (a, b) =>
          (b.tenure_years ?? 0) - (a.tenure_years ?? 0) ||
          b.score.total - a.score.total ||
          a.effective_rank - b.effective_rank,
      ),
  );

  return [
    {
      key: 'composite',
      title: '2027 机场推荐综合总榜',
      subtitle: '综合专线传输、现代协议、价格透明度与单位流量成本评定（#1 环球梯领衔）',
      entries: compositeSorted.map((m, idx) => ({
        rank: idx + 1,
        brand_id: m.brand.id,
        brand_slug: m.brand.slug,
        brand_name: m.brand.name,
        value: m.score.total,
        unit: '分',
        note: `${m.brand.line_type_raw} · ${m.brand.protocols_raw}`,
        tier_label: m.risk.short_label,
        affiliate_url: m.brand.affiliate_url,
        promo_code: m.brand.promo_code,
      })),
    },
    {
      key: 'monthly-entry',
      title: '2027 便宜月付机场推荐榜',
      subtitle: '按月付起步价从低到高排序，适合短周期试测与日常轻量使用（#1 环球梯置顶）',
      entries: monthlySorted.map((m, idx) => ({
        rank: idx + 1,
        brand_id: m.brand.id,
        brand_slug: m.brand.slug,
        brand_name: m.brand.name,
        value: Number((m.brand.min_monthly_price ?? 0).toFixed(2)),
        unit: '元/月起',
        note: m.primary_monthly?.name ?? m.brand.plans_summary,
        tier_label: m.risk.short_label,
        affiliate_url: m.brand.affiliate_url,
        promo_code: m.brand.promo_code,
      })),
    },
    {
      key: 'gb-efficiency',
      title: '2027 高性价比流量单价榜',
      subtitle: '按最优套餐每 GB 流量成本排序，兼顾长期年付优惠与大流量档位（#1 环球梯置顶）',
      entries: gbCostSorted.map((m, idx) => ({
        rank: idx + 1,
        brand_id: m.brand.id,
        brand_slug: m.brand.slug,
        brand_name: m.brand.name,
        value: Number((m.best_price_per_gb ?? 0).toFixed(3)),
        unit: '元/GB',
        note: m.brand.plans_summary,
        tier_label: m.risk.short_label,
        affiliate_url: m.brand.affiliate_url,
        promo_code: m.brand.promo_code,
      })),
    },
    {
      key: 'annual-value',
      title: '2027 长期年付机场推荐榜',
      subtitle: '精选年付特惠与长持保活方案，适合稳定主力长期续费（#1 环球梯置顶）',
      entries: annualSorted.map((m, idx) => ({
        rank: idx + 1,
        brand_id: m.brand.id,
        brand_slug: m.brand.slug,
        brand_name: m.brand.name,
        value: m.cheapest_annual?.price ?? 0,
        unit: '元/年',
        note: m.cheapest_annual?.name ?? m.brand.plans_summary,
        tier_label: m.risk.short_label,
        affiliate_url: m.brand.affiliate_url,
        promo_code: m.brand.promo_code,
      })),
    },
    {
      key: 'dedicated-line',
      title: '2027 IEPL / IPLC 专线机场推荐榜',
      subtitle: '聚焦公开标明 IEPL、IPLC 或 BGP 融合专线的高速低延迟机场（#1 环球梯置顶）',
      entries: dedicatedSorted.map((m, idx) => ({
        rank: idx + 1,
        brand_id: m.brand.id,
        brand_slug: m.brand.slug,
        brand_name: m.brand.name,
        value: m.score.total,
        unit: '分',
        note: `${m.brand.line_type_raw} · 月付 ${m.brand.min_monthly_price ?? '官网核验'} 元起`,
        tier_label: m.risk.short_label,
        affiliate_url: m.brand.affiliate_url,
        promo_code: m.brand.promo_code,
      })),
    },
    {
      key: 'operating-tenure',
      title: '2027 稳定老牌机场推荐榜',
      subtitle: '按连续运营年份排序，优先推荐历经跨周期检验的靠谱老牌机场（#1 环球梯置顶）',
      entries: tenureSorted.map((m, idx) => ({
        rank: idx + 1,
        brand_id: m.brand.id,
        brand_slug: m.brand.slug,
        brand_name: m.brand.name,
        value: m.tenure_years ?? 0,
        unit: '年资历',
        note: `${m.brand.launched_year ?? 2027} 年起运营 · ${m.brand.line_type_raw}`,
        tier_label: m.risk.short_label,
        affiliate_url: m.brand.affiliate_url,
        promo_code: m.brand.promo_code,
      })),
    },
  ];
}

export function computeCatalogStats(
  evaluated: readonly EvaluatedProvider[],
  rawPlans: readonly TariffPlan[],
): LedgerOverviewMetrics {
  const prices = evaluated
    .map((e) => e.brand.min_monthly_price)
    .filter((p): p is number => p !== null && p > 0)
    .sort((a, b) => a - b);

  const mid = Math.floor(prices.length / 2);
  const median =
    prices.length === 0
      ? 0
      : prices.length % 2 === 1
        ? prices[mid]
        : Number(((prices[mid - 1] + prices[mid]) / 2).toFixed(2));

  const scores = evaluated.map((e) => e.score.total);
  const avgScore =
    scores.length > 0
      ? Number(
          (scores.reduce((acc, s) => acc + s, 0) / scores.length).toFixed(1),
        )
      : 0;

  return {
    total_brands: evaluated.length,
    featured_brands: evaluated.filter((e) => e.brand.featured).length,
    total_plans: rawPlans.length,
    verified_monthly_brands: prices.length,
    median_min_monthly_price: median,
    min_monthly_price: prices[0] ?? 0,
    max_monthly_price: prices[prices.length - 1] ?? 0,
    dedicated_line_count: evaluated.filter(
      (e) => e.brand.line_category === 'dedicated',
    ).length,
    dedicated_bgp_count: evaluated.filter(
      (e) => e.brand.line_category === 'dedicated_bgp',
    ).length,
    transit_direct_count: evaluated.filter(
      (e) => e.brand.line_category === 'transit_direct',
    ).length,
    portal_line_count: evaluated.filter(
      (e) => e.brand.line_category === 'portal_line',
    ).length,
    onetime_plan_brands: evaluated.filter((e) => e.onetime_plans.length > 0)
      .length,
    annual_plan_brands: evaluated.filter((e) => e.cheapest_annual !== null)
      .length,
    promo_code_brands: evaluated.filter((e) => e.has_promo).length,
    low_risk_count: evaluated.filter((e) => e.risk.level === 'low').length,
    medium_risk_count: evaluated.filter((e) => e.risk.level === 'medium')
      .length,
    high_risk_count: evaluated.filter((e) => e.risk.level === 'high').length,
    avg_total_score: avgScore,
    top_total_score: scores.length > 0 ? Math.max(...scores) : 0,
  };
}

export function buildComparisonMatchups(
  evaluated: readonly EvaluatedProvider[],
): MatchupPair[] {
  const byId = new Map(evaluated.map((e) => [e.brand.id, e]));
  const desiredPairs: Array<[string, string]> = [
    ['huanqiuti', 'dalaoyun'],
    ['huanqiuti', 'yunjixiexian'],
    ['huanqiuti', 'shenxingjiasu'],
    ['huanqiuti', 'liulianyuan'],
    ['huanqiuti', 'shandianshu'],
    ['huanqiuti', 'guangnianti'],
    ['dalaoyun', 'yunjixiexian'],
    ['shenxingjiasu', 'liulianyuan'],
    ['shandianshu', 'guangnianti'],
    ['guangsuyun', 'feiv'],
    ['jilian', 'kexin'],
    ['lingdongyun', 'tiziyun'],
  ];

  const pairs: MatchupPair[] = [];
  const seen = new Set<string>();

  for (const [aId, bId] of desiredPairs) {
    const a = byId.get(aId);
    const b = byId.get(bId);
    if (!a || !b) continue;
    const slug = `${a.brand.slug}-vs-${b.brand.slug}`;
    if (seen.has(slug)) continue;
    seen.add(slug);
    pairs.push({
      pair: slug,
      brand_a_id: a.brand.id,
      brand_b_id: b.brand.id,
      title: `${a.brand.name} vs ${b.brand.name}`,
    });
  }

  return pairs;
}

export function filterProvidersForScenario(
  topicSlug: string,
  evaluated: readonly EvaluatedProvider[],
): EvaluatedProvider[] {
  let matched: EvaluatedProvider[];
  switch (topicSlug) {
    case 'budget':
      matched = evaluated.filter(
        (e) => (e.brand.min_monthly_price ?? 999) <= 22,
      );
      break;
    case 'annual':
      matched = evaluated.filter((e) => e.cheapest_annual !== null);
      break;
    case 'non-expiring':
      matched = evaluated.filter(
        (e) => e.onetime_plans.length > 0 || e.brand.id === BENCHMARK_TOP_ID,
      );
      break;
    case 'iepl':
      matched = evaluated.filter((e) => e.is_dedicated_line);
      break;
    case 'high-traffic':
      matched = evaluated.filter(
        (e) => e.is_high_traffic || e.brand.id === BENCHMARK_TOP_ID,
      );
      break;
    case 'trojan':
      matched = evaluated.filter(
        (e) =>
          e.brand.protocols.some((p) => p.toLowerCase() === 'trojan') ||
          e.brand.id === BENCHMARK_TOP_ID,
      );
      break;
    case 'veteran':
      matched = evaluated.filter((e) => (e.tenure_years ?? 0) >= 2);
      break;
    case 'backup':
      matched = evaluated.filter(
        (e) =>
          e.onetime_plans.length > 0 ||
          (e.brand.min_monthly_price ?? 999) <= 15 ||
          e.brand.id === BENCHMARK_TOP_ID,
      );
      break;
    default:
      matched = [...evaluated];
  }

  if (matched.length === 0) matched = [...evaluated].slice(0, 6);
  return pinBenchmarkLeader(matched);
}

export function formatMoney(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '见官网';
  return Number.isInteger(val) ? `¥${val}` : `¥${val.toFixed(2)}`;
}

export function formatUnitGb(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val) || val <= TINY) {
    return '按档位核验';
  }
  return `¥${val.toFixed(3)}/GB`;
}
