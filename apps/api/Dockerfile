# syntax=docker/dockerfile:1.7
FROM oven/bun:1-alpine AS base
WORKDIR /app

FROM base AS pruner
RUN apk add --no-cache libc6-compat
RUN bun add -g turbo
COPY . .
RUN bunx turbo prune api --docker

FROM base AS installer
COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/bun.lock ./bun.lock
RUN bun install --frozen-lockfile

FROM base AS runner
ENV NODE_ENV=production

COPY --from=installer /app/node_modules ./node_modules
COPY --from=pruner /app/out/full/ .

EXPOSE 3001

CMD ["bunx", "tsx", "apps/api/src/server.ts"]