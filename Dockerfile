FROM node:24.22.0-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json ./
COPY scripts ./scripts
COPY docs/api-contract-baseline.json ./docs/api-contract-baseline.json
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:24.22.0-bookworm-slim AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=7014
WORKDIR /app
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./
COPY --chown=node:node ops/check-worker.mjs ./ops/check-worker.mjs
RUN mkdir -p /app/.data/storage-cleanup && chown -R node:node /app/.data
USER node
EXPOSE 7014
CMD ["node", "dist/main.js"]
