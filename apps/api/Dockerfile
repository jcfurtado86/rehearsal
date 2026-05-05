# syntax=docker/dockerfile:1.7

FROM oven/bun:1-alpine AS deps
WORKDIR /app

COPY bun.lock package.json ./
COPY apps/api/package.json apps/api/package.json
COPY packages/shared/package.json packages/shared/package.json

RUN bun install --frozen-lockfile --production

FROM oven/bun:1-alpine AS build
WORKDIR /app

COPY bun.lock package.json ./
COPY apps/api/package.json apps/api/package.json
COPY packages/shared/package.json packages/shared/package.json

RUN bun install --frozen-lockfile

COPY apps/api/tsconfig.json apps/api/tsconfig.json
COPY apps/api/tsconfig.build.json apps/api/tsconfig.build.json
COPY apps/api/src apps/api/src
COPY packages/shared/tsconfig.json packages/shared/tsconfig.json
COPY packages/shared/tsconfig.build.json packages/shared/tsconfig.build.json
COPY packages/shared/src packages/shared/src

RUN bun run --cwd packages/shared build
RUN bun run --cwd apps/api build

FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3001

RUN addgroup -S appgroup && adduser -S appuser -G appgroup

COPY --from=deps /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/packages/shared/dist ./packages/shared/dist

RUN printf '{\n  "name": "@talkora/shared",\n  "private": true,\n  "main": "./dist/index.js",\n  "types": "./dist/index.d.ts",\n  "exports": {\n    ".": {\n      "types": "./dist/index.d.ts",\n      "require": "./dist/index.js",\n      "default": "./dist/index.js"\n    },\n    "./types": {\n      "types": "./dist/types/index.d.ts",\n      "require": "./dist/types/index.js",\n      "default": "./dist/types/index.js"\n    },\n    "./utils": {\n      "types": "./dist/utils/index.d.ts",\n      "require": "./dist/utils/index.js",\n      "default": "./dist/utils/index.js"\n    }\n  }\n}\n' > /app/packages/shared/package.json

RUN chown -R appuser:appgroup /app

USER appuser
WORKDIR /app/apps/api

EXPOSE 3001

CMD ["node", "dist/server.js"]
