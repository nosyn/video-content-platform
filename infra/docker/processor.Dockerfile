FROM node:20-bullseye
RUN apt-get update && apt-get install -y ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json turbo.json ./
COPY apps ./apps
COPY packages ./packages
RUN npm ci
RUN npm run -w apps/processor build
ENV NODE_ENV=production
ENV PROCESS_INTERVAL_MS=3000
CMD ["node", "apps/processor/dist/index.js"]
