# API Express. Contexte de construction : racine du monorepo.
FROM node:24.13.1-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
COPY apps/api/prisma apps/api/prisma
RUN npm ci --no-audit --no-fund --workspace @cocagne/api --workspace @cocagne/shared --ignore-scripts \
  && npm rebuild prisma @prisma/engines @prisma/client
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN npm run build --workspace @cocagne/shared \
  && npm run prisma:generate --workspace @cocagne/api \
  && npm run build --workspace @cocagne/api

FROM node:24.13.1-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
COPY apps/api/prisma apps/api/prisma
# Les scripts d'installation sont ignorés, sauf ceux de Prisma : ses moteurs doivent
# être téléchargés ici, l'image étant en lecture seule à l'exécution.
RUN npm ci --no-audit --no-fund --omit=dev --workspace @cocagne/api --workspace @cocagne/shared --ignore-scripts \
  && npm rebuild prisma @prisma/engines @prisma/client \
  && ./node_modules/.bin/prisma generate --schema apps/api/prisma/schema.prisma \
  && npm cache clean --force
COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/api/dist apps/api/dist
USER node
WORKDIR /app/apps/api
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=15s --retries=3 CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:3000/api/sante"]
# Les migrations ne sont pas lancées ici : l'API n'a pas les droits du propriétaire.
# Elles passent par la même image avec : node dist/outils/base.js (voir docker-compose.yml).
CMD ["node", "dist/serveur.js"]
