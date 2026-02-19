FROM node:20-alpine AS builder
WORKDIR /app

ARG VITE_API_URL
ARG VITE_WS_URL
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_WS_URL=$VITE_WS_URL

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build

# ── Production: use vite preview (no extra packages) ──
FROM node:20-alpine AS production
WORKDIR /app

# Only copy what's needed to run vite preview
COPY --from=builder /app/dist         ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/vite.config.js ./vite.config.js

EXPOSE 4173

# vite preview serves dist/ with SPA fallback built-in
CMD ["npx", "vite", "preview", "--host", "0.0.0.0", "--port", "4173"]
