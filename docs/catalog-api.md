# Catalog API (Milestones 2b & 3b)

Public read-only NestJS endpoints for the DIY project catalog.

Base path: `/api/v1`  
OpenAPI UI (local): `http://localhost:3000/api/docs`

## Data model (MVP)

```text
Category 1---* Project *---1 Source
                 |  \
                 |   *---? Creator
                 |
                 +---* Tag (via ProjectTag)
                 +---* Tool (via ProjectTool)
                 +---* Material (via ProjectMaterial)
```

Key fields on `Project`:

- Unique SEO slug
- `status` publication state machine (public APIs expose `PUBLISHED` only)
- Difficulty / cost (cents) / duration (minutes) with per-field `Provenance`
- `searchText` for PostgreSQL full-text search
- `isDemo` for seed/demo records
- Optional media attribution placeholders (no R2 yet)

## Endpoints

| Method | Path                | Description                                                             |
| ------ | ------------------- | ----------------------------------------------------------------------- |
| GET    | `/projects`         | Paginated published projects                                            |
| GET    | `/projects/:slug`   | Published project detail                                                |
| GET    | `/categories`       | Categories with published counts                                        |
| GET    | `/categories/:slug` | Category + paginated published projects (`CategoryDetailResponse`)      |
| GET    | `/search`           | Keyword + structured filters                                            |
| GET    | `/tools`            | Tools appearing on at least one published project (`ToolOption[]`)      |
| GET    | `/seo/sitemap`      | Eligible published project & category slugs + DB `updatedAt` timestamps |

### Pagination

Query params:

- `page` (default `1`)
- `pageSize` (default `12`, max `50`)

Response meta:

```json
{
  "page": 1,
  "pageSize": 12,
  "totalItems": 42,
  "totalPages": 4
}
```

### Search / filter (`GET /search`)

| Param                           | Meaning                                                |
| ------------------------------- | ------------------------------------------------------ |
| `q`                             | Keyword full-text query                                |
| `category`                      | Category slug                                          |
| `difficulty`                    | `BEGINNER` \| `INTERMEDIATE` \| `ADVANCED` \| `EXPERT` |
| `minCostCents` / `maxCostCents` | Cost bounds                                            |
| `maxMinutes`                    | Maximum estimated duration                             |
| `tools`                         | Comma-separated tool slugs (AND)                       |
| `sort`                          | See sorting                                            |

### Sorting

- `publishedAt_desc` (default)
- `title_asc`
- `estimatedCost_asc` / `estimatedCost_desc`
- `estimatedMinutes_asc` / `estimatedMinutes_desc`

Secondary sort is always `slug asc` for stable pagination.

### Sitemap feed (`GET /seo/sitemap`)

Query params:

- `includeDemo`: `'true' | 'false'` (optional, default `'false'`)

Behavior:

- Returns `{ projects, categories }` containing only `PUBLISHED` projects (`{ slug, updatedAt, publishedAt, isDemo }`) and categories that have at least one eligible published project (`{ slug, updatedAt }`).
- `isDemo: true` records are excluded by default unless `includeDemo=true` is passed explicitly.
- Category `updatedAt` uses the maximum of the category's DB `updatedAt` and the latest eligible published project's DB `updatedAt` (never synthesized with `new Date()`).
- Zero editorial/admin data is exposed.

## SSR & Browser Environment Variables (`apps/web`, Deployment-Ready for M6 Railway)

`apps/web` separates internal server-to-API connectivity from public browser-to-API connectivity using Angular 21 `HTTP_TRANSFER_CACHE_ORIGIN_MAP`, avoiding a custom `/api/v1` reverse proxy in `server.ts` while preventing duplicate client hydration fetches.

| Variable               | Scope                         | Default (Local)                                                             | Purpose                                                                                                                                                                                                                           |
| ---------------------- | ----------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `API_INTERNAL_URL`     | SSR server only               | falls back to `API_BASE_URL`                                                | Private server-side API base URL (e.g. `http://api.railway.internal:3000/api/v1` on Railway). Never serialized into browser HTML or `TransferState`.                                                                              |
| `PUBLIC_API_BASE_URL`  | Browser + `TransferState`     | falls back to non-internal `API_BASE_URL` or `http://localhost:3000/api/v1` | Public browser-accessible API base URL (e.g. `https://api.tinkerindex.io/api/v1`). Mapped to `API_INTERNAL_URL` origin via `HTTP_TRANSFER_CACHE_ORIGIN_MAP`.                                                                      |
| `API_BASE_URL`         | Fallback                      | `http://localhost:3000/api/v1`                                              | Shared local-dev default when split URLs are not needed. Rejected for browser use if its host ends in `.internal`.                                                                                                                |
| `ALLOW_INDEXING`       | SSR runtime gate              | unset (`false`)                                                             | Must equal `'true'` **and** `PUBLIC_SITE_URL` must pass strict validation for search indexing (`index, follow`) and `Allow: /` in `/robots.txt`.                                                                                  |
| `PUBLIC_SITE_URL`      | SSR canonical origin          | `https://tinkerindex.io` (non-indexable fallback)                           | Must be a valid `https://` public production origin (rejects `http://`, `localhost`, loopback/private IPs, `.local`, `.internal`, `staging`/`preview`/`*.up.railway.app` hosts). Invalid values fail safe to `noindex, nofollow`. |
| `SITEMAP_INCLUDE_DEMO` | `/sitemap.xml` server handler | unset (`false`)                                                             | Explicit local-dev override to pass `?includeDemo=true` to `GET /api/v1/seo/sitemap`. Leave unset in production.                                                                                                                  |

## Local verification

```bash
pnpm db:migrate:deploy
pnpm db:seed
pnpm dev:api
```

Examples:

```bash
curl 'http://localhost:3000/api/v1/projects?page=1&pageSize=5'
curl 'http://localhost:3000/api/v1/projects/demo-led-shelf-lighting'
curl 'http://localhost:3000/api/v1/categories'
curl 'http://localhost:3000/api/v1/categories/electronics?page=1&pageSize=12'
curl 'http://localhost:3000/api/v1/tools'
curl 'http://localhost:3000/api/v1/seo/sitemap'
curl 'http://localhost:3000/api/v1/search?q=ESP32&category=electronics'
```

Draft demo slug `demo-draft-router-table-fence` must return `404` on public endpoints.
