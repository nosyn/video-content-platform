# Project Challenges, Caching Strategy, and Scaling Plan

## Technical challenges and solutions

### 1) Video processing orchestration (from uploads to HLS streaming)

- Challenge: Converting uploaded MP4s into HLS with thumbnails, surfacing processing status in the UI, and ensuring the processor can be run separately and safely reprocess or resume work.
- Solution:
  - Implemented a background processor that listens on RabbitMQ and performs a deterministic pipeline: VALIDATING → TRANSCODING → METADATA → READY/FAILED.
  - Outputs written to a per-video directory `storage/videos/{id}/processed/hls/index.m3u8`; thumbnail at `thumbnail.jpg`.
  - The API serves static assets under `/assets`, and the web app uses hls.js for playback.
  - Idempotency guarded by status checks and filesystem existence; retries with a delayed retry queue and final DLQ.

### 2) Idempotent processing with partial outputs and retries

- Challenge: Messages can be delivered more than once and workers can crash mid-pipeline, leaving partial outputs (e.g., `thumbnail.jpg` exists but HLS folder is incomplete). Naively re-running could corrupt outputs or flip statuses incorrectly.
- Solution:
  - Made the processor idempotent per videoId by checking DB status and filesystem state before each step. If `READY` and expected files exist, skip processing.
  - On start of each step, update `processingStep` in the DB, then perform the work. If a retry occurs, the step detection avoids redoing completed work.
  - Wrapped processing in try/catch and used a retry queue with backoff. After max retries, the message is dead-lettered, preserving diagnostics without infinite loops.
  - Ensured writes are ordered (DB status transitions → I/O → DB finalize) to keep observable state consistent for the UI.

### 3) HLS path correctness and content-type negotiation

- Challenge: FFmpeg emits relative segment paths in `.m3u8`; serving them under `/assets/{id}/processed/hls/` requires paths to be correct and content-types accurate. Early attempts mis-served `.ts` as `application/octet-stream`, breaking some players and causing 404s when base paths were off by one directory.
- Solution:
  - Normalized the output structure to `{base}/{id}/processed/hls/index.m3u8` and served `/assets` from the APIs with the correct static root so manifest-relative segment references resolve naturally.
  - Ensured the server sets `Content-Type` `application/vnd.apple.mpegurl` for `.m3u8` (via static server or explicit header configuration) to keep players happy.
  - Added lightweight checks in the watch page and processor logs to confirm the computed URLs (thumbnail and HLS) match the served static paths.

## Caching strategy

We use a layered cache in the API to reduce DB traffic and improve responsiveness:

- Layers:
  - In-memory LRU (per-instance) for hot keys with short TTL to minimize JSON parse and network costs.
  - Redis (shared) for cross-instance consistency and higher capacity.

- Typical cached data:
  - Video metadata by id
  - Lists (home feed, search results) if appropriate with careful TTLs

- TTLs:
  - LRU defaults to ~60 seconds (configurable). Redis keys use the same TTL.
  - Authentication/session-related data can have shorter TTLs.

- Invalidation patterns:
  - On write/update paths (upload finish, metadata edit, like/comment mutations), directly delete affected keys (video:{id}, lists that include the id when feasible) and clear LRU selectively.
  - For broad changes or hard-to-track list invalidation, fall back to short TTLs instead of complex fan-out invalidations.
  - Cache stampede mitigation by short TTLs and per-instance LRU; future improvement could add request coalescing.

- Metrics:
  - Basic counters (hits, misses, sets, deletes) exposed via a cache service to inform tuning.

## Scaling plan for 10x traffic

Application tier

- Scale API horizontally behind a load balancer; use Redis-backed caches and rate limiting to keep coordination externalized.
- Ensure statelessness in the API; all file serving and state coordination via DB/Redis/object storage.
- Use p95/p99 tracing to find slow endpoints and add focused DB indexes.

Media pipeline

- Processor workers are horizontally scalable consumers; increase worker replicas and set consumer prefetch appropriately.
- Split responsibilities if needed: separate thumbnailer and transcoder queues/routing keys for more granular scaling.
- Consider offloading heavy FFmpeg tasks to a containerized job runner or serverless batch (e.g., k8s Jobs) when spikes occur.

Data and storage

- PostgreSQL: add read replicas and connection pooling (PgBouncer); move heavy read endpoints to read replicas.
- Use more specific DB indexes (title, visibility, createdAt) and avoid N+1 patterns.
- Move video files and HLS segments from local disk to an object store (S3/GCS) with a CDN in front for global performance.

Messaging

- Keep RabbitMQ HA-ready; shard by queues/routing keys if needed. Monitor DLQ and retry rates.
- Tighten message payloads and add tracing headers to correlate jobs with API requests.

Caching and CDN

- Introduce an edge CDN for `/assets` and static segments. Configure long-lived cache-control headers for HLS `.ts` segments and moderate TTLs for playlist `.m3u8`.
- Promote Redis to a managed, multi-AZ setup with proper persistence and monitoring.

Observability and reliability

- Add structured logs around processing (done) and API timing. Aggregate logs centrally (ELK/Datadog).
- Add health checks and readiness probes for API and processor; expose a cache metrics endpoint.
- SLOs for availability and latency; autoscaling based on CPU/queue depth and request rate.

Operational playbooks

- Runbook to purge or rename conflicted RabbitMQ exchanges (now mitigated by fallback).
- DLQ inspection and replay tooling.
- Data backfills and reprocessing jobs guarded by idempotency checks.

With these steps, the system can handle 10x traffic by horizontally scaling stateless components, offloading heavy media to scalable workers and object storage, and minimizing DB pressure with targeted caches and replicas.
