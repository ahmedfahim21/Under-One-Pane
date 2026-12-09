FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile
COPY assets/ assets/
COPY src/ src/
COPY scripts/build.mjs scripts/visitor-page.mjs scripts/asset-pack.mjs scripts/
ARG VERCEL_ANALYTICS_PATH
RUN pnpm build && pnpm prune --prod

FROM node:22-bookworm-slim
ENV NODE_ENV=production HOST=0.0.0.0 PORT=2567
WORKDIR /app
COPY --from=build /app/node_modules/ node_modules/
COPY --from=build /app/dist/ dist/
COPY package.json ./
COPY server/ server/
COPY src/ src/
RUN mkdir -p /app/data && chown node:node /app/data
USER node
CMD ["node", "--experimental-strip-types", "--disable-warning=ExperimentalWarning", "server/start.ts"]
