# Build từ thư mục gốc repo:  docker build -t frost-ember-server .
FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json* ./
COPY packages/shared/package.json packages/shared/
COPY packages/server/package.json packages/server/
RUN npm install --omit=dev -w @fe/server -w @fe/shared
COPY packages/shared packages/shared
COPY packages/server packages/server
WORKDIR /app/packages/server
ENV NODE_ENV=production PORT=2567
EXPOSE 2567
CMD ["npx", "tsx", "src/index.ts"]
