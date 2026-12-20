# --- Stage 1: Build & AOT Compile ---
FROM oven/bun:1.5 AS builder
WORKDIR /usr/src/app

COPY package.json bun.lock ./
COPY packages/api/package.json ./packages/api/
COPY packages/frontend/package.json ./packages/frontend/
COPY packages/shared/package.json ./packages/shared/
COPY packages/workers/package.json ./packages/workers/
RUN bun install --frozen-lockfile

COPY packages/shared ./packages/shared
COPY packages/api ./packages/api
WORKDIR /usr/src/app/packages/api
RUN bun compile ./src/main.ts --outfile ./server

# --- Stage 2: Minimal Runtime Image ---
FROM debian:bookworm-slim AS runner
WORKDIR /usr/src/app

RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates libstdc++6 libgcc-s1 \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd -r app && useradd -r -g app app

COPY --from=public.ecr.aws/awsguru/aws-lambda-adapter:0.8.3 /lambda-adapter /opt/extensions/lambda-adapter

ENV PORT=3000
ENV NODE_ENV=production
EXPOSE 3000

COPY --from=builder /usr/src/app/packages/api/server ./server

USER app

ENTRYPOINT [ "/usr/src/app/server" ]
