export const DEFAULT_CANONICAL_ORIGIN = 'https://tinkerindex.io';
export const DEFAULT_API_BASE_URL = 'http://localhost:3000/api/v1';

export interface PublicRuntimeConfig {
  publicApiBaseUrl: string;
  canonicalOrigin: string;
  indexingAllowed: boolean;
}

export type PublicSiteUrlValidation =
  { valid: true; origin: string } | { valid: false; reason: string };

export interface RuntimeIndexingResolution {
  indexingAllowed: boolean;
  canonicalOrigin: string;
  warning?: string;
}

function isIpv4Literal(hostname: string): boolean {
  const parts = hostname.split('.');
  if (parts.length !== 4) {
    return false;
  }
  return parts.every((part) => /^\d+$/.test(part) && Number(part) >= 0 && Number(part) <= 255);
}

function isPrivateOrLocalIpv4(hostname: string): boolean {
  if (!isIpv4Literal(hostname)) {
    return false;
  }
  const [a, b] = hostname.split('.').map((part) => Number(part));
  if (a === 127 || a === 10 || a === 0) {
    return true;
  }
  if (a === 172 && b >= 16 && b <= 31) {
    return true;
  }
  if (a === 192 && b === 168) {
    return true;
  }
  if (a === 169 && b === 254) {
    return true;
  }
  if (a === 100 && b >= 64 && b <= 127) {
    return true;
  }
  return false;
}

function isPrivateOrLocalHostname(rawHostname: string): string | null {
  const hostname = rawHostname.replace(/^\[|\]$/g, '').toLowerCase();

  if (!hostname) {
    return 'empty hostname';
  }
  if (hostname === 'localhost' || hostname.endsWith('.localhost')) {
    return 'localhost hostname is not allowed for production indexing';
  }
  if (
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.test') ||
    hostname.endsWith('.example') ||
    hostname.endsWith('.invalid')
  ) {
    return 'non-public domain suffix is not allowed for production indexing';
  }
  if (
    hostname.startsWith('staging.') ||
    hostname.includes('.staging.') ||
    hostname.includes('-staging.') ||
    hostname.startsWith('preview.') ||
    hostname.endsWith('.up.railway.app')
  ) {
    return 'staging or preview hostname is not allowed for production indexing';
  }
  if (isIpv4Literal(hostname)) {
    return isPrivateOrLocalIpv4(hostname)
      ? 'loopback or private IPv4 address is not allowed for production indexing'
      : 'bare IPv4 address is not allowed as a public production canonical origin';
  }
  if (
    hostname.includes(':') &&
    (hostname === '::1' ||
      hostname === '::' ||
      hostname.startsWith('fe80:') ||
      hostname.startsWith('fc') ||
      hostname.startsWith('fd') ||
      hostname.startsWith('::ffff:'))
  ) {
    return 'loopback or private IPv6 address is not allowed for production indexing';
  }
  if (hostname.includes(':')) {
    return 'bare IPv6 address is not allowed as a public production canonical origin';
  }
  if (!hostname.includes('.')) {
    return 'single-label hostname is not allowed as a public production canonical origin';
  }

  return null;
}

export function validatePublicProductionSiteUrl(
  rawUrl: string | undefined,
): PublicSiteUrlValidation {
  const trimmed = rawUrl?.trim();
  if (!trimmed) {
    return { valid: false, reason: 'PUBLIC_SITE_URL is not set' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: 'PUBLIC_SITE_URL is not a valid URL' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, reason: 'PUBLIC_SITE_URL must use https://' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'PUBLIC_SITE_URL must not contain credentials' };
  }

  if (parsed.search || parsed.hash) {
    return { valid: false, reason: 'PUBLIC_SITE_URL must not contain query parameters or hash' };
  }

  if (parsed.pathname !== '/' && parsed.pathname !== '') {
    return { valid: false, reason: 'PUBLIC_SITE_URL must be an origin without a path' };
  }

  const hostError = isPrivateOrLocalHostname(parsed.hostname);
  if (hostError) {
    return { valid: false, reason: hostError };
  }

  return { valid: true, origin: parsed.origin };
}

export function resolveRuntimeIndexingConfig(
  env: Record<string, string | undefined>,
): RuntimeIndexingResolution {
  const allowIndexingRequested = env['ALLOW_INDEXING']?.trim() === 'true';
  const siteUrlValidation = validatePublicProductionSiteUrl(env['PUBLIC_SITE_URL']);

  if (!allowIndexingRequested) {
    return {
      indexingAllowed: false,
      canonicalOrigin: siteUrlValidation.valid
        ? siteUrlValidation.origin
        : DEFAULT_CANONICAL_ORIGIN,
    };
  }

  if (!siteUrlValidation.valid) {
    return {
      indexingAllowed: false,
      canonicalOrigin: DEFAULT_CANONICAL_ORIGIN,
      warning: `ALLOW_INDEXING=true ignored because PUBLIC_SITE_URL is invalid (${siteUrlValidation.reason}); failing safe to non-indexable.`,
    };
  }

  return {
    indexingAllowed: true,
    canonicalOrigin: siteUrlValidation.origin,
  };
}

export function normalizeBaseUrl(rawUrl: string | undefined, fallback: string): string {
  const trimmed = rawUrl?.trim();
  if (!trimmed) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return fallback;
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return fallback;
  }
}

export function readServerApiBaseUrl(env: Record<string, string | undefined>): string {
  return normalizeBaseUrl(env['API_INTERNAL_URL'] || env['API_BASE_URL'], DEFAULT_API_BASE_URL);
}

export function readPublicApiBaseUrl(env: Record<string, string | undefined>): string {
  const explicitPublic = env['PUBLIC_API_BASE_URL']?.trim();
  if (explicitPublic) {
    return normalizeBaseUrl(explicitPublic, DEFAULT_API_BASE_URL);
  }

  const fallbackEnv = env['API_BASE_URL']?.trim();
  if (fallbackEnv) {
    try {
      const hostname = new URL(fallbackEnv).hostname.toLowerCase();
      if (!hostname.endsWith('.internal')) {
        return normalizeBaseUrl(fallbackEnv, DEFAULT_API_BASE_URL);
      }
    } catch {
      return DEFAULT_API_BASE_URL;
    }
  }

  return DEFAULT_API_BASE_URL;
}

export function buildTransferCacheOriginMap(
  serverApiBaseUrl: string,
  publicApiBaseUrl: string,
): Record<string, string> {
  try {
    const serverOrigin = new URL(serverApiBaseUrl).origin;
    const publicOrigin = new URL(publicApiBaseUrl).origin;
    return serverOrigin !== publicOrigin ? { [serverOrigin]: publicOrigin } : {};
  } catch {
    return {};
  }
}

export function buildPublicRuntimeConfig(env: Record<string, string | undefined>): {
  config: PublicRuntimeConfig;
  warning?: string;
} {
  const indexing = resolveRuntimeIndexingConfig(env);
  return {
    config: {
      publicApiBaseUrl: readPublicApiBaseUrl(env),
      canonicalOrigin: indexing.canonicalOrigin,
      indexingAllowed: indexing.indexingAllowed,
    },
    warning: indexing.warning,
  };
}
