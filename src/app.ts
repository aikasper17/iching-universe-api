import AutoLoad, { AutoloadPluginOptions } from '@fastify/autoload';
import { FastifyPluginAsync } from 'fastify';
import fastifyStatic from '@fastify/static';
import path from 'path';
import { fileURLToPath } from 'url';
import { randomUUID } from 'crypto';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export type AppOptions = {
  genReqId: any,
  bodyLimit: number,
  maxParamLength: number,
  ignoreTrailingSlash: boolean,
  ajv?: any,
} & Partial<AutoloadPluginOptions>;

const options: AppOptions = {
  genReqId: randomUUID,
  // File upload limit: 1GB
  bodyLimit: 1024 * 1024 * 1024,
  maxParamLength: 10000,
  ignoreTrailingSlash: true,
};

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

  // Place here your custom code!

  // Do not touch the following lines

  // This loads all plugins defined in plugins
  // those should be support plugins that are reused
  // through your application
  void fastify.register(AutoLoad, {
    dir: path.join(__dirname, 'plugins'),
    options: opts,
  });

  void fastify.register(fastifyStatic, {
    root: path.join(__dirname, 'public'),
  });

  // This loads all plugins defined in routes
  // define your routes in one of these
  void fastify.register(AutoLoad, {
    dir: path.join(__dirname, 'routes'),
    options: opts,
  });

  fastify.setErrorHandler((error, request, reply) => {
    const {code, message, statusCode = 500} = error;
    const {headers} = request;
    const {payload} = reply;

    console.error(error);

    reply.log.error(
        {...error, headers},
        error && error.message,
    );

    if ([401, 403].includes(Number(statusCode))) {
      reply.status(statusCode).send({
        statusCode,
        code,
        message,
      });

      return;
    }

    const result = {
      statusCode,
      error: code,
      message: message || 'Internal Server Error',
      ...payload,
    };

    reply.status(statusCode).send(result);
  });
};

export default app;
export { app, options };
