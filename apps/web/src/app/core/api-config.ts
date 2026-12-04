import { isPlatformServer } from '@angular/common';
import { InjectionToken, PLATFORM_ID, TransferState, inject, makeStateKey } from '@angular/core';

import { environment } from './environment';
import {
  type PublicRuntimeConfig,
  buildPublicRuntimeConfig,
  readServerApiBaseUrl,
} from './seo-config';

export const PUBLIC_RUNTIME_CONFIG_KEY = makeStateKey<PublicRuntimeConfig>(
  'TINKER_PUBLIC_RUNTIME_CONFIG',
);

function readProcessEnv(): Record<string, string | undefined> {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return proc?.env ?? {};
}

export const PUBLIC_RUNTIME_CONFIG = new InjectionToken<PublicRuntimeConfig>(
  'PUBLIC_RUNTIME_CONFIG',
  {
    providedIn: 'root',
    factory: () => {
      const platformId = inject(PLATFORM_ID);
      const transferState = inject(TransferState);

      const fallback: PublicRuntimeConfig = {
        publicApiBaseUrl: environment.apiBaseUrl,
        canonicalOrigin: environment.canonicalOrigin,
        indexingAllowed: !environment.noIndex,
      };

      if (isPlatformServer(platformId)) {
        const { config, warning } = buildPublicRuntimeConfig(readProcessEnv());
        if (warning) {
          console.warn(`[seo-config] ${warning}`);
        }
        transferState.set(PUBLIC_RUNTIME_CONFIG_KEY, config);
        return config;
      }

      return transferState.get(PUBLIC_RUNTIME_CONFIG_KEY, fallback);
    },
  },
);

export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => {
    const platformId = inject(PLATFORM_ID);
    if (isPlatformServer(platformId)) {
      return readServerApiBaseUrl(readProcessEnv());
    }
    return inject(PUBLIC_RUNTIME_CONFIG).publicApiBaseUrl;
  },
});
