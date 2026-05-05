# syntax=docker/dockerfile:1.7
FROM oven/bun:1-alpine AS base
WORKDIR /app

FROM base AS pruner
RUN apk add --no-cache libc6-compat
RUN bun add -g turbo
COPY . .
RUN turbo prune admin-panel --docker

FROM base AS installer
COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/bun.lock ./bun.lock
RUN bun install --frozen-lockfile

FROM base AS builder
ARG VITE_API_URL=http://api:3001/api
ENV VITE_API_URL=$VITE_API_URL

COPY --from=installer /app/node_modules ./node_modules
COPY --from=pruner /app/out/full/ .
RUN bun run --cwd apps/admin-panel build

FROM nginx:1.27-alpine AS runner
COPY --from=builder /app/apps/admin-panel/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
