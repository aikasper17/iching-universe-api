
/* eslint-disable max-len */
/* eslint-disable no-unused-vars */
import {Prisma, PrismaClient} from '@prisma/client';
// import {AsyncMemoIterator} from 'async';

declare module 'async' {
    function reduce<T, R, E = Error>(arr: T[] | IterableIterator<T>, memo: R, iterator: AsyncMemoIterator<T, R, E>): Promise<R>;
}

declare module 'fastify' {
    export interface FastifyInstance {
        prisma: PrismaClient<Prisma.PrismaClientOptions, 'query' | 'info' | 'warn' | 'error'>;
    }
    export interface FastifyRequest {
        contextBag: {[key: string]: any | any[]};
        prisma: PrismaClient<Prisma.PrismaClientOptions, 'query' | 'info' | 'warn' | 'error'>;
    }
    export interface FastifyReply {
        payload?: any,
    }
}

const fake = () => {};

export default fake;
