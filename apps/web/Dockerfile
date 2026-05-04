# syntax=docker/dockerfile:1.7
FROM oven/bun:1-alpine AS base
WORKDIR /app

FROM base AS pruner
COPY . .
RUN bunx turbo prune novo-frontend --docker

FROM base AS builder
ARG VITE_APP_BACKEND=http://api:3001
ARG VITE_DEBUG_AI_MODE=true
ENV VITE_APP_BACKEND=$VITE_APP_BACKEND
ENV VITE_DEBUG_AI_MODE=$VITE_DEBUG_AI_MODE

COPY --from=pruner /app/out/full/ .
COPY --from=pruner /app/out/bun.lock ./bun.lock
RUN bun install --frozen-lockfile
RUN bun run --cwd apps/web build

FROM nginx:1.27-alpine AS runner
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
