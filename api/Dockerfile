FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server.mjs .
RUN node --check server.mjs
FROM node:22-alpine
WORKDIR /app
COPY --from=build /app .
USER node
CMD ["node","server.mjs"]
