FROM node:22.23.4-bookworm-slim AS build
WORKDIR /app
# better-sqlite3 may compile from source (no prebuilt for every platform).
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22.23.4-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production POLIFONIA_DATA=/data PORT=3000
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/dist dist
COPY --from=build /app/drizzle drizzle
COPY --from=build /app/src/server src/server
COPY --from=build /app/src/rooms.ts src/rooms.ts
# The export writes section titles in the interface language.
COPY --from=build /app/src/web/translations.ts src/web/translations.ts
# `polifonia reset-password <email>` (docs/v1.md §3).
RUN printf '#!/bin/sh\nexec node /app/src/server/cli.ts "$@"\n' > /usr/local/bin/polifonia && chmod +x /usr/local/bin/polifonia
VOLUME /data
EXPOSE 3000
CMD ["node", "src/server/main.ts"]
