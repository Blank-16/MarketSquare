FROM node:24-alpine AS dependencies
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile

FROM node:24-alpine AS build
WORKDIR /app
RUN corepack enable
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
# Supplied as a named build context (assets=../assets) because the build context is ./frontend.
COPY --from=assets frontend_assets ./public/assets/frontend_assets
RUN find public/assets -type f ! \( -iname '*.png' -o -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.webp' -o -iname '*.avif' -o -iname '*.svg' \) -delete
ARG NEXT_PUBLIC_API_BASE_URL
ENV NEXT_PUBLIC_API_BASE_URL=${NEXT_PUBLIC_API_BASE_URL}
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build

FROM node:24-alpine AS runtime
RUN addgroup -S marketplace && adduser -S marketplace -G marketplace
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV KEEP_ALIVE_TIMEOUT=65000
COPY --from=build --chown=marketplace:marketplace /app/.next/standalone ./
COPY --from=build --chown=marketplace:marketplace /app/.next/static ./.next/static
COPY --from=build --chown=marketplace:marketplace /app/public ./public
USER marketplace
EXPOSE 3000
CMD ["node", "server.js"]
