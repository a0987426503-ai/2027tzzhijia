import siteConfig from '../data/site.json' with { type: 'json' };

/**
 * 单一真源主域名解析器：
 * 1. 优先读取部署环境变量 SITE_URL 或 SITE_DOMAIN；
 * 2. 回退读取 src/data/site.json 中的 base_url / domain；
 * 3. 无正式域名时安全使用合规占位主域名 SAFE_APEX_ORIGIN（零子域名，确保构建不报错）。
 */
export const SAFE_APEX_ORIGIN = 'https://2027jichangceping.example';

const DISALLOWED_SUBDOMAIN_RE = /^(?:www|blog|go|m|cdn)\./i;

export function sanitizeApexOrigin(candidate: string | undefined | null): string | null {
  if (typeof candidate !== 'string') return null;
  const trimmed = candidate.trim();
  if (!trimmed) return null;
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(normalized);
    if (DISALLOWED_SUBDOMAIN_RE.test(parsed.hostname)) {
      throw new Error(`禁止使用子域名: ${parsed.hostname}`);
    }
    return parsed.origin;
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('禁止使用子域名')) {
      throw err;
    }
    return null;
  }
}

export function getApexOrigin(): string {
  const envOrigin =
    sanitizeApexOrigin(process.env.SITE_URL) ??
    sanitizeApexOrigin(process.env.SITE_DOMAIN);
  if (envOrigin) return envOrigin;

  const cfg = siteConfig as { base_url?: string; domain?: string };
  return (
    sanitizeApexOrigin(cfg.base_url) ??
    sanitizeApexOrigin(cfg.domain) ??
    SAFE_APEX_ORIGIN
  );
}

export function getApexHost(): string {
  return new URL(getApexOrigin()).host;
}
