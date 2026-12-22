# syntax=docker/dockerfile:1

# Susu backend image. Three stages share one base:
#   build      installs every dependency, generates the Prisma client and
#              compiles the app to dist/
#   prod-deps  installs runtime dependencies only (Prisma CLI included, for
#              migrations)
#   runtime    the slim final image: dist/, prod node_modules, the Prisma
#              schema and migrations, running as the unprivileged node user
#
# Build from backend/:   docker build -t susu-backend .
# Run:                   docker run --env-file .env -p 4000:4000 susu-backend
# The entrypoint applies pending migrations, then starts the app.

ARG NODE_VERSION=22

FROM node:${NODE_VERSION}-bookworm-slim AS base
# Prisma's migration engine links against OpenSSL.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM base AS build
# The postinstall hook runs `prisma generate`, which needs the schema and config.
COPY package.json package-lock.json prisma7.config.ts ./
COPY prisma ./prisma
RUN npm ci
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN npm run build

FROM base AS prod-deps
COPY package.json package-lock.json prisma7.config.ts ./
COPY prisma ./prisma
RUN npm ci --omit=dev && npm cache clean --force

FROM base AS runtime
ENV NODE_ENV=production \
  PORT=4000
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json prisma7.config.ts ./
COPY --chown=node:node prisma ./prisma
COPY --chown=node:node --chmod=755 docker-entrypoint.sh ./
USER node
EXPOSE 4000
# For local Docker runs. Render ignores this and uses healthCheckPath instead.
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 4000) + '/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"
ENTRYPOINT ["./docker-entrypoint.sh"]
