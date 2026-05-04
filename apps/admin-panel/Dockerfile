# syntax=docker/dockerfile:1.7
FROM oven/bun:1-alpine AS base
WORKDIR /app

FROM base AS pruner
RUN apk add --no-cache libc6-compat
COPY . .
RUN bunx turbo prune admin-panel --docker

FROM base AS builder
ARG VITE_API_URL=http://api:3001/api
ENV VITE_API_URL=$VITE_API_URL

COPY --from=pruner /app/out/full/ .
COPY --from=pruner /app/out/bun.lock ./bun.lock
RUN bun install --frozen-lockfile
RUN bun run --cwd apps/admin-panel refine build

FROM nginx:1.27-alpine AS runner
COPY --from=builder /app/apps/admin-panel/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
