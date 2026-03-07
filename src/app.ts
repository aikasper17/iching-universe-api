import AutoLoad, { AutoloadPluginOptions } from '@fastify/autoload';
import { FastifyPluginAsync } from 'fastify';
import path from 'path';
import { fileURLToPath } from 'url';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import adminRoutes from './routes/admin/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export type AppOptions = {} & Partial<AutoloadPluginOptions>;

const app: FastifyPluginAsync<AppOptions> = async (
    fastify,
    opts,
): Promise<void> => {
    // Setup custom validator compiler with isFileType keyword
    const ajv = new Ajv({
        removeAdditional: true,
        useDefaults: true,
        coerceTypes: true,
        allErrors: false,
    });

    // Add format support (email, uri, date-time, etc.)
    addFormats(ajv);

    // Add custom keyword for file type validation
    ajv.addKeyword({
        keyword: 'isFileType',
        schemaType: 'boolean',
        compile: (schema: any, parent: any) => {
            if (schema) {
                parent.type = 'file';
            }
            return () => true;
        },
    });

    fastify.setValidatorCompiler(({ schema }) => {
        return ajv.compile(schema);
    });

    // 自動載入 plugins
    void fastify.register(AutoLoad, {
        dir: path.join(__dirname, 'plugins'),
        options: opts,
    });

    // 自動載入 routes（排除 admin）
    void fastify.register(AutoLoad, {
        dir: path.join(__dirname, 'routes'),
        options: opts,
        ignorePattern: /admin/,
    });

    // 手動註冊 admin routes
    void fastify.register(adminRoutes, { prefix: '/admin' });
};

export default app;
