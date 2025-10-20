# Build stage
FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json turbo.json ./
COPY apps ./apps
COPY packages ./packages
RUN npm ci
RUN npm run -w apps/apis build

# Runtime stage
FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/apps/apis/dist ./apps/apis/dist
COPY --from=builder /app/apps/apis/package.json ./apps/apis/package.json
RUN npm --workspace apps/apis install --omit=dev
EXPOSE 4000
CMD ["node", "apps/apis/dist/main.js"]
