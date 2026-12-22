FROM docker:cli AS docker-cli

FROM node:22-bookworm-slim

COPY --from=docker-cli /usr/local/bin/docker /usr/local/bin/docker

RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    bash \
    git \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./

COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json

RUN npm ci

COPY apps/api ./apps/api

WORKDIR /app/apps/api

EXPOSE 5000

CMD ["npm", "start"]