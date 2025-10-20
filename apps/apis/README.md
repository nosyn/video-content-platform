# apis (NestJS)

Simple NestJS server for the Video Content Platform.

- GET /health → { status: 'ok' }
- GET /videos → list uploaded videos
- POST /videos/upload (multipart/form-data, field `file`) → upload a video
- GET /videos/:id/stream → stream the uploaded video (mp4)

Run locally:

1. Install deps at monorepo root: `npm install`
2. Dev: `npm run dev` (starts Next.js web on 3000 and NestJS on 3001)
