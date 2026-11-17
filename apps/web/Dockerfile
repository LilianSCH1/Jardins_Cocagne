# Interface Angular servie par Nginx non privilégié.
# Contexte de construction : racine du monorepo.
FROM node:24.13.1-alpine AS build
WORKDIR /app
ENV NG_CLI_ANALYTICS=false
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
RUN npm ci --no-audit --no-fund --workspace @cocagne/web --workspace @cocagne/shared --ignore-scripts
COPY packages/shared packages/shared
COPY apps/web apps/web
RUN npm run build --workspace @cocagne/shared && npm run build --workspace @cocagne/web

FROM nginx/nginx-unprivileged:1.30-alpine AS runtime
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist/jardins-cocagne/browser /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/healthz"]
