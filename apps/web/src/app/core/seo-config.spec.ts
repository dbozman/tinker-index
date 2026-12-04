import {
  buildPublicRuntimeConfig,
  buildTransferCacheOriginMap,
  readPublicApiBaseUrl,
  readServerApiBaseUrl,
  resolveRuntimeIndexingConfig,
  validatePublicProductionSiteUrl,
} from './seo-config';

describe('seo-config', () => {
  it('disables indexing by default even when PUBLIC_SITE_URL is set', () => {
    const resolved = resolveRuntimeIndexingConfig({
      PUBLIC_SITE_URL: 'https://tinkerindex.io',
    });
    expect(resolved.indexingAllowed).toBe(false);
    expect(resolved.canonicalOrigin).toBe('https://tinkerindex.io');
  });

  it('rejects non-https, localhost, private IPs, and staging hosts when ALLOW_INDEXING=true', () => {
    const invalidUrls = [
      undefined,
      '',
      'http://tinkerindex.io',
      'https://localhost:4000',
      'https://127.0.0.1:4000',
      'https://10.0.0.5',
      'https://172.16.0.5',
      'https://192.168.1.10',
      'https://[::1]:4000',
      'https://staging.tinkerindex.io',
      'https://tinker-web.up.railway.app',
      'https://tinkerindex.io/subpath',
      'https://user:pass@tinkerindex.io',
    ];

    for (const url of invalidUrls) {
      expect(validatePublicProductionSiteUrl(url).valid).toBe(false);
      const resolved = resolveRuntimeIndexingConfig({
        ALLOW_INDEXING: 'true',
        PUBLIC_SITE_URL: url,
      });
      expect(resolved.indexingAllowed).toBe(false);
      expect(resolved.canonicalOrigin).toBe('https://tinkerindex.io');
      expect(resolved.warning).toBeTruthy();
    }
  });

  it('enables indexing only when ALLOW_INDEXING=true and PUBLIC_SITE_URL is a valid public https origin', () => {
    const resolved = resolveRuntimeIndexingConfig({
      ALLOW_INDEXING: 'true',
      PUBLIC_SITE_URL: 'https://tinkerindex.io/',
    });
    expect(resolved).toEqual({
      indexingAllowed: true,
      canonicalOrigin: 'https://tinkerindex.io',
    });
  });

  it('maps split internal and public API origins without leaking internal hostnames', () => {
    const env = {
      API_INTERNAL_URL: 'http://api.railway.internal:3000/api/v1/',
      PUBLIC_API_BASE_URL: 'https://api.tinkerindex.io/api/v1/',
      ALLOW_INDEXING: 'true',
      PUBLIC_SITE_URL: 'https://tinkerindex.io',
    };

    const serverUrl = readServerApiBaseUrl(env);
    const publicUrl = readPublicApiBaseUrl(env);

    expect(serverUrl).toBe('http://api.railway.internal:3000/api/v1');
    expect(publicUrl).toBe('https://api.tinkerindex.io/api/v1');
    expect(buildTransferCacheOriginMap(serverUrl, publicUrl)).toEqual({
      'http://api.railway.internal:3000': 'https://api.tinkerindex.io',
    });

    const { config } = buildPublicRuntimeConfig(env);
    expect(config).toEqual({
      publicApiBaseUrl: 'https://api.tinkerindex.io/api/v1',
      canonicalOrigin: 'https://tinkerindex.io',
      indexingAllowed: true,
    });
    expect(JSON.stringify(config)).not.toContain('railway.internal');
  });

  it('returns empty origin map when server and public API origins match', () => {
    expect(
      buildTransferCacheOriginMap('http://localhost:3000/api/v1', 'http://localhost:3000/api/v1'),
    ).toEqual({});
  });
});
