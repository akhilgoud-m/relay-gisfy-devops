FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY index.html app.jsx ./
RUN npm run build
FROM nginx:alpine
COPY --from=build /app/index.html /app/bundle.js /usr/share/nginx/html/
COPY web.conf /etc/nginx/conf.d/default.conf
