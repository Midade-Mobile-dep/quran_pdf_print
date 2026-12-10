# ---- build ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Mushaf page fonts (~200MB) are not stored in git: fetch them once here (cached as its own layer).
COPY scripts/fetch-data.mjs scripts/
COPY public/data public/data
RUN node scripts/fetch-data.mjs

COPY . .
ARG VITE_STATS_URL
ENV VITE_STATS_URL=$VITE_STATS_URL
RUN npm run build

# ---- serve ----
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
