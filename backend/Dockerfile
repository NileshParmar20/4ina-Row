FROM node:20-alpine AS base
WORKDIR /app
RUN apk add --no-cache wget

# ── Dependencies ──────────────────────────────────────
FROM base AS deps
COPY package*.json ./
RUN npm install --omit=dev

# ── Development / Runtime ─────────────────────────────
FROM base AS runtime
COPY --from=deps /app/node_modules ./node_modules
COPY . .

EXPOSE ${BACKEND_PORT:-3001}
CMD ["node", "src/app.js"]
