# Build context is the repository root (see docker-compose.yml) so ../shared is available.
FROM node:22-alpine
WORKDIR /app/server

COPY server/package.json ./
RUN npm install --omit=dev

COPY shared /app/shared
COPY server/src ./src

ENV NODE_ENV=production
USER node
EXPOSE 3001
CMD ["node", "src/index.js"]
