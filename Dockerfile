FROM node:18 as builder
WORKDIR /app
COPY . /app

ENV NODE_OPTIONS=--max_old_space_size=2048
RUN npm install -g pnpm
RUN pnpm install
RUN pnpm prisma generate
RUN pnpm run build:ts
RUN rm -rf src Dockerfile docker-compose.yml

FROM node:18 as app

WORKDIR /app

RUN npm install -g pnpm

COPY --from=builder /app /app

EXPOSE 80

CMD ["pnpm", "run", "serve"]
