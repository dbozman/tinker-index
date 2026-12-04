import { HTTP_TRANSFER_CACHE_ORIGIN_MAP } from '@angular/common/http';
import { ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';

import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';
import {
  buildTransferCacheOriginMap,
  readPublicApiBaseUrl,
  readServerApiBaseUrl,
} from './core/seo-config';

function readProcessEnv(): Record<string, string | undefined> {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return proc?.env ?? {};
}

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    {
      provide: HTTP_TRANSFER_CACHE_ORIGIN_MAP,
      useFactory: () => {
        const env = readProcessEnv();
        return buildTransferCacheOriginMap(readServerApiBaseUrl(env), readPublicApiBaseUrl(env));
      },
    },
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
