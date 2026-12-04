# Implementation plan

Phased milestones derived from [`architecture.md`](architecture.md) §16 and the setup engineering plan.

## Milestone overview

| ID  | Name                  | Acceptance                                                                |
| --- | --------------------- | ------------------------------------------------------------------------- |
| M1  | Repository foundation | `pnpm install`, lint, typecheck, test, and build succeed; stub apps start |
| M2a | Database + health     | Prisma migrations apply; `/health` and `/health/ready` report DB status   |
| M2b | Catalog API           | Seeded projects/categories returned from public GET APIs (complete)       |
| M3a | Design + home         | Local home renders via SSR with catalog content (complete)                |
| M3b | Public catalog UX     | Browse, detail, categories, search/filter + SEO metadata (complete)       |
| M4a | Admin auth            | Administrator can sign in (provider ADR first)                            |
| M4b | Editorial workflow    | Review, approve/reject/publish                                            |
| M5a | Agent intake          | Authenticated Hermes discovery submission + dedupe                        |
| M5b | Jobs + AI evaluation  | DB-backed jobs produce reviewable drafts                                  |
| M6  | Production deploy     | Railway + Cloudflare + R2 + CI/CD live                                    |
| M7  | Catalog launch        | 50–150 curated published projects                                         |

## Milestone 1 — Repository foundation (complete)

### In scope

- pnpm workspace monorepo
- `apps/web` Angular 21 hybrid SSR stub
- `apps/api` NestJS 12 stub with `/api/v1/health`
- `apps/worker` Nest application-context stub
- `packages/contracts` shared health type
- ESLint, Prettier, Vitest, GitHub Actions CI
- Docs: versions, conventions, ADRs, this plan

### Out of scope

- Prisma / PostgreSQL
- Domain catalog APIs
- Auth, R2, Cloudflare, Hermes, Playwright e2e
- Visual design system beyond a minimal shell

### Verification

```bash
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm dev:api    # GET /api/v1/health
pnpm dev:worker # logs ready
pnpm dev:web    # serves stub home
```

## Milestone 2a — Database + health (complete)

### In scope

- PostgreSQL via Docker Compose (`postgres:16-alpine`)
- Prisma 7 + `@prisma/adapter-pg` under `apps/api`
- Minimal `SchemaMeta` model and initial migration (no catalog domain model)
- Global Nest `PrismaModule` / `PrismaService` with connect lifecycle
- Liveness `GET /api/v1/health` and readiness `GET /api/v1/health/ready`
- Unit, e2e, and real PostgreSQL integration tests
- README + pnpm database scripts

### Out of scope

- Project/category/catalog APIs (Milestone 2b)
- Hermes, admin, R2, production Railway provisioning

### Verification

```bash
pnpm install
cp .env.example .env          # set real secrets locally (gitignored)
pnpm db:up:remote             # dedicated Postgres on Mac mini
pnpm db:tunnel                # localhost:5432 -> mini 127.0.0.1:5436
pnpm db:migrate:deploy
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm build
pnpm dev:api
# GET /api/v1/health        → 200
# GET /api/v1/health/ready  → 200 when DB is up
```

### Development database topology

- Preferred: Mac mini Docker Postgres bound to `127.0.0.1:5436`, accessed via SSH tunnel to laptop `localhost:5432`.
- Compose template: [`infra/mac-mini-db/`](../infra/mac-mini-db/).
- Do not reuse unrelated mini containers/volumes.

## Milestone 2b — Project catalog API (complete)

### In scope

- Prisma catalog models: Project, Category, Tag, Creator, Source, Tool, Material, join tables
- Public read APIs: projects, categories, search/filter/sort/pagination
- PostgreSQL full-text search via `searchText`
- Idempotent fictional demo seed (~14 published + 1 draft)
- OpenAPI at `/api/docs`
- Catalog docs in [`catalog-api.md`](catalog-api.md)

### Out of scope

- Angular catalog UI (Milestone 3)
- Admin auth / editorial write APIs
- Hermes / AI evaluation jobs
- R2 media storage

### Verification

```bash
pnpm db:tunnel
pnpm db:migrate:deploy
pnpm db:seed
pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build
pnpm dev:api
# GET /api/v1/projects
# GET /api/v1/projects/demo-led-shelf-lighting
# GET /api/v1/categories
# GET /api/v1/search?q=ESP32
# GET /api/v1/projects/demo-draft-router-table-fence → 404
```

## Milestone 3a — Design system & homepage (complete)

### In scope

- Initial SCSS design tokens and public homepage shell
- Global `SiteHeader` / `SiteFooter` with accessible mobile nav
- Homepage sections: hero, featured projects, categories, why, footer
- Typed catalog API client using `@tinker-index/contracts`
- SSR for `/` (no Postgres required at build time); prerender for `/about`
- Homepage SEO metadata (title, description, canonical, Open Graph)
- Local CORS for Angular dev/SSR origins on the Nest API
- Unit tests for home, cards, API client, and header

**Visual direction:** Public UI follows [`style-guide.md`](style-guide.md) (Maker Discovery). The temporary “Precision Workshop” token set was replaced in the M3a design refinement.

### Out of scope

- Project / category detail pages and catalog browse (Milestone 3b)
- Search/filter UI, auth, admin, Hermes, R2, Railway deploy

### Verification

```bash
pnpm db:tunnel
pnpm dev:api   # separate terminal
pnpm lint && pnpm typecheck && pnpm test && pnpm build
API_BASE_URL=http://localhost:3000/api/v1 node apps/web/dist/web/server/server.mjs
# curl -s http://localhost:4000 | grep -E 'Discover your next project|demo-|Electronics'
# curl -s http://localhost:4000/about | grep -E 'About|Tinker Index'
```

## Milestone 3b — Public catalog UX & SEO (complete)

### In scope

- Unified `/projects` catalog browse, keyword search, multi-facet filtering (`category`, `difficulty`, budget presets, duration presets, multi-select `tools` AND filter), sorting, pagination, URL state sync, and mobile filter drawer
- Project detail `/projects/:slug` with breadcrumbs, authorized/sanitized links & image handling, provenance badges, tools/materials/tags, creator & original source attribution, related projects, and demo exclusion (`noindex, nofollow` + JSON-LD suppression)
- Category directory `/categories` and canonical category landing pages `/categories/:slug` with pagination and sibling category links
- Semantic `NotFoundPage` (`**` and inline 404s) returning true HTTP `404` and `noindex, nofollow`; graceful `503` SSR handling when the API is unavailable
- Read-only `GET /api/v1/tools` and `GET /api/v1/seo/sitemap` endpoints + `CategoryDetailResponse`, `ToolOption`, `SitemapResponse` shared contracts
- Dynamic `/robots.txt` and `/sitemap.xml` Express handlers in `apps/web/src/server.ts`
- Runtime indexing gate (`ALLOW_INDEXING=true` + strict `PUBLIC_SITE_URL` `https://` public-host validation, fail-safe default `noindex, nofollow`), synchronized `<meta name="robots">` and `X-Robots-Tag` headers, Schema.org JSON-LD (`WebSite`, `Organization`, `CollectionPage`, `CreativeWork`, `BreadcrumbList`)
- Deployment-ready split SSR/browser API origins (`API_INTERNAL_URL` vs `PUBLIC_API_BASE_URL`) with Angular 21 `HTTP_TRANSFER_CACHE_ORIGIN_MAP` and zero duplicate hydration fetches

### Out of scope

- Admin UI / authentication (M4)
- Publishing workflows, Hermes intake, AI evaluation jobs (M4b/M5)
- Visitor accounts, recommendations, R2 media upload, ads/affiliates, Railway production deploy

### Verification

```bash
pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build
PORT=3000 node apps/api/dist/main.js
PORT=4000 API_INTERNAL_URL=http://127.0.0.1:3000/api/v1 PUBLIC_API_BASE_URL=http://localhost:3000/api/v1 node apps/web/dist/web/server/server.mjs
# Verify HTTP status, X-Robots-Tag, <meta name="robots">, canonicals, JSON-LD, /robots.txt, /sitemap.xml, and zero duplicate hydration requests
```
