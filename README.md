# Getting Started with [Basic API](https://bitbucket.org/sourcekodecoltd/fastify-api-base/src/main/)
This project was bootstrapped with Fastify-CLI.

## The ECO system we mostly used.

- [Node.js 18](https://nodejs.org/en)
- [TypeScript](https://www.typescriptlang.org/)
- [Fastify](https://www.fastify.io/)
- [Prisma](https://www.prisma.io/)
- [AWS](https://aws.amazon.com/)

## Install pnpm in your computer

[pnpm](https://pnpm.io/) is a package manager for node.js.

you can find the [installation here](https://pnpm.io/installation).

## Getting Started

This system relies on MySQL 8.0 or above (can be replace by MongoDB) and redis,
you can host/dockerized them by your self or use free resources listed below:

- MySQL [PlanetScale](https://planetscale.com/)
- Redis [Redis Cloud](https://redis.com/redis-enterprise-cloud/overview/)
- MongoDB [Atlas](https://www.mongodb.com/atlas/database)

---

0. Install PNPM globally.
1. Run `pnpm i`.
2. Copy `.env.example` to `.env` with your real env config.
3. Run `pnpm run init:proj`.
4. Run `pnpm prisma db push`.
5. Run `pnpm prisma db seed`.
6. Run `pnpm run dev` to see if your api can be up without errors.
7. Visit http://localhost:3000/api-doc to see the API documents.

## Available Scripts

In the project directory, you can run:


### `pnpm i`

To install packages you need.

### `pnpm run init:proj`

To initial the cert. files and generate prisma model

### `pnpm prisma db push`

To sync your schema to db.

### `pnpm prisma db seed`

To seeds your plain db and create default admin password, you must pushed your prisma schema to db before seeds your db.

### `pnpm run dev`

To start the app in dev mode.\
Open [http://localhost:3000](http://localhost:3000) to view it in the browser.

### `pnpm serve`

For production mode

## Learn More

To learn Fastify, check out the [Fastify documentation](https://www.fastify.io/docs/latest/).

To learn Prisma, check out the [Prisma documentation](https://www.prisma.io/docs).