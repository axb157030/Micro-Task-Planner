# Build context is the repository root (see docker-compose.yml) so ../shared is available.
FROM node:22-alpine AS build
WORKDIR /app/client

COPY client/package.json ./
RUN npm install

COPY shared /app/shared
COPY client ./
RUN npm run build

FROM nginx:1.27-alpine
COPY client/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/client/dist /usr/share/nginx/html
EXPOSE 80
