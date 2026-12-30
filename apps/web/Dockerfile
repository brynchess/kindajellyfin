# Budowany z katalogu głównego repozytorium: docker build -f apps/web/Dockerfile .
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/core/package.json packages/core/
COPY apps/web/package.json apps/web/
RUN npm ci --no-audit --no-fund -w @kinda/web -w @kinda/core
COPY packages/core packages/core
COPY apps/web apps/web
RUN npm test && npm run build -w @kinda/web

FROM nginx:alpine
RUN apk add --no-cache --upgrade "busybox>=1.37.0-r34"
COPY apps/web/docker/default.conf /etc/nginx/conf.d/default.conf
COPY --chmod=755 apps/web/docker/jellyfin.sh /docker-entrypoint.d/40-jellyfin.sh
COPY --from=build --chmod=a+rX /app/apps/web/dist /usr/share/nginx/html
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO /dev/null http://127.0.0.1/config.json
