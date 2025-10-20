# Video Content Platform Monorepo

A full-stack video platform built with a Turborepo monorepo:

- `apps/web`: Next.js (App Router) UI with HLS playback
- `apps/apis`: NestJS API (Prisma/Postgres, Redis cache, rate limiting, RabbitMQ publisher)
- `apps/processor`: Node worker that consumes RabbitMQ and runs FFmpeg to generate thumbnail + HLS
- `packages/*`: shared configs and UI components
- `sample-videos`: sample video are provided for testing

## Architecture

![Architecture](./docs/architecture.jpg)

Key flows:

- Upload triggers a DB insert and a job to RabbitMQ. Processor consumes, generates HLS/thumbnail with FFmpeg, updates DB to READY. Web plays HLS via hls.js.
- API caches reads (LRU + Redis) and rate-limits requests.

## Prerequisites

- Node.js 18+ and npm
- FFmpeg (required by processor)
- Docker & Docker Compose (for local services)

## Setup: Services

All core services can be started via Docker Compose defined at `infra/docker-compose.yml`.

### PostgreSQL (mandatory)

- Default local connection: `postgresql://postgres:postgres@localhost:5432/vcp?schema=public`
- Start with Compose (recommended):
  - Compose exposes Postgres on port 5432 with user/password `postgres/postgres` and DB `vcp`.
- Migrations & Prisma Client:
  - Copy `apps/apis/.env.example` to `apps/apis/.env` and set `DATABASE_URL`.
  - Generate and migrate:
    - `npm run -w apps/apis prisma:generate`
    - `npm run -w apps/apis prisma:migrate`

### Redis (used for cache and rate limiting)

- Default local URL: `redis://localhost:6379` (via Compose)
- API will connect if `REDIS_URL` is set; otherwise, it falls back to in-memory LRU for caching and throttling.

### RabbitMQ (used for background processing)

- Default local URL: `amqp://guest:guest@localhost:5672` (via Compose, mgmt UI at http://localhost:15672)
- API publishes video processing jobs; Processor consumes and performs FFmpeg tasks.
- Safety: If an existing exchange named `video.topic` conflicts in type, services auto-fallback to `video.topic.v2` (topic) to prevent PRECONDITION_FAILED errors.

### Docker & Docker Compose

- Compose file: `infra/docker-compose.yml`
- Includes: Postgres, Redis, RabbitMQ (mgmt UI)
- Optional app containers are present but commented out; local dev typically runs apps via npm scripts.

### Storage

- Uploaded and processed data are stored in `apps/apis/storage`

## Environment

- API env template: `apps/apis/.env.example`
  - Includes: DATABASE_URL, JWT_SECRET, PORT, WEB_ORIGIN, REDIS_URL, throttling config, RabbitMQ config and fallback note.
- Processor env: reads RabbitMQ URL/queues, and `STORAGE_DIR` (defaults to `apps/apis/storage/videos`).
- Web env: `NEXT_PUBLIC_API_BASE` should point to the API base URL.

## Quickstart (Dev)

1. Install dependencies

```sh
npm install
```

2. Start infra services (in another terminal)

```sh
# from repo root
docker compose -f infra/docker-compose.yml up -d
```

3. Prepare database and Prisma

```sh
# API prisma client & migrations
npm run -w apps/apis prisma:generate
npm run -w apps/apis prisma:migrate
```

4. Start apps

```sh
npm run dev
```

By default:

- Web: http://localhost:3000
- APIs: http://localhost:4000
- Swagger: http://localhost:4000/docs

Processor

- Start the processor if you want background jobs to run automatically:

```sh
npm run -w apps/processor dev
```

Notes:

- Processor requires RabbitMQ; it will exit if `RABBITMQ_URL` is not set.
- FFmpeg must be installed and on PATH for thumbnail/HLS generation.

## API Documentation (Swagger/OpenAPI)

- Swagger is enabled in dev at `http://localhost:4000/docs`.

## Design decisions & trade-offs

- Asynchronous processing with RabbitMQ vs. DB polling
  - Chosen for scalability and reliability; queue depth becomes a natural autoscaling signal for processor workers. A dead-letter queue protects the system from poison messages. We added a safe fallback if the broker has a stale exchange definition.

- Caching: layered LRU + Redis
  - LRU reduces per-request deserialization and network overhead; Redis provides cross-instance consistency. We kept TTLs short and invalidate on write to balance freshness with load reduction.

- Rate limiting in Redis
  - Centralizes limits across instances; hardened to avoid nil TTL/limit issues and to start even if Redis is down (falls back to in-memory guard logic).

- Static asset serving vs. object storage
  - Dev uses local `/assets`; production should offload HLS segments to object storage with a CDN for global performance and lower API load.

- Idempotent processing
  - Processor checks status + filesystem before each step to avoid rework/corruption on retries or duplicate deliveries. Steps update DB state in order, then finalize metadata.

## Performance notes

- DB: indexes on frequent filters (e.g., video visibility, createdAt, title) and batched reads for listings.
- Processor: FFmpeg uses sensible defaults for HLS; prefetch on consumers is configurable; retries use a delayed queue to avoid hot-looping.
- Static: correct content-types for `.m3u8` and `.ts`; CORS enabled for dev origins.

## Troubleshooting

- RabbitMQ PRECONDITION_FAILED with `video.topic`
  - Executing into RabbitMQ container and execute `rabbitmqadmin delete exchange name=video.topic`.

- FFmpeg not found
  - Install FFmpeg and ensure it’s on PATH
- Processor Prisma Client
  - Processor bootstraps its local Prisma Client (see package scripts). If `npm run -w apps/processor prisma:generate` fails, ensure the API schema is available and dependencies installed.

## Monorepo scripts

- `npm run dev` — run web + APIs concurrently
- `npm run -w apps/apis prisma:generate` — generate Prisma client for API
- `npm run -w apps/apis prisma:migrate` — apply DB migrations
- `npm run -w apps/processor dev` — start worker

## Related docs

- See `CHALLENGES.md` for technical challenges, caching strategy, and scaling plan.
