# syntax=docker/dockerfile:1
# Build from the repository root: docker build --file apps/api/Dockerfile .
FROM node:24-alpine AS build
WORKDIR /repo
RUN npm install --global pnpm@10.33.0
COPY . .
# No dependency needs an install script; see pnpm-workspace.yaml.
RUN pnpm install --frozen-lockfile --ignore-scripts --filter "@senkiro/api..."
RUN pnpm --filter @senkiro/api build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
# The bundle holds every dependency. package.json only marks it as an ES module.
COPY --from=build /repo/apps/api/package.json ./
COPY --from=build /repo/LICENSE ./
COPY --from=build /repo/apps/api/drizzle ./drizzle
COPY --from=build /repo/apps/api/dist ./dist
USER node
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s CMD \
  ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 8787) + '/healthz').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "dist/main.js"]
