# syntax=docker/dockerfile:1
FROM node:26.13.1-bookworm-slim AS dependencies
WORKDIR /workspace

ENV NX_DAEMON=false NX_NO_CLOUD=true
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
RUN npm install --global pnpm@12.23.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/backend/package.json apps/backend/
COPY apps/frontend/package.json apps/frontend/
COPY prisma.config.ts ./
COPY apps/backend/prisma/schema.prisma apps/backend/prisma/
RUN --mount=type=cache,id=russmarket-pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir=/pnpm/store

FROM dependencies AS sources
COPY . .

FROM sources AS build
RUN pnpm build

FROM build AS backend-package
RUN --mount=type=cache,id=russmarket-pnpm,target=/pnpm/store \
    pnpm --filter @russmarket/backend deploy --prod --prefer-offline --store-dir=/pnpm/store /runtime

FROM dependencies AS migrate
COPY apps/backend/prisma/ apps/backend/prisma/
CMD ["pnpm", "db:migrate"]

FROM node:26.13.1-bookworm-slim AS backend
ENV NODE_ENV=production BACKEND_HOST=0.0.0.0 BACKEND_PORT=3000
WORKDIR /app
COPY --from=backend-package --chown=node:node /runtime/ ./
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]

FROM nginxinc/nginx-unprivileged:stable-alpine@sha256:f5116ed4606f3eb015dd4a8e28cb9b351476dc0ad4bc6e9f93b19cec130cdf03 AS frontend
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /workspace/apps/frontend/dist/ /usr/share/nginx/html/
EXPOSE 8080
