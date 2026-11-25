import { FORBIDDEN_ERROR_MESSAGE, isForbiddenHttpError } from '@app-builder/models/http-errors';
import { setRequestServerFn } from '@app-builder/utils/logger.server';
import { isRedirect } from '@tanstack/react-router';
import { createMiddleware } from '@tanstack/react-start';

export const convertRedirectErrorToExceptionMiddleware = createMiddleware({ type: 'function' }).server(
  async ({ next }) => {
    const result = await next();
    if ('error' in result && isRedirect(result.error)) {
      throw result.error;
    }
    return result;
  },
);

// Only an error's message reaches the browser, so a backend 403 is rethrown as FORBIDDEN_ERROR_MESSAGE.
export const convertForbiddenHttpErrorMiddleware = createMiddleware({ type: 'function' }).server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (isForbiddenHttpError(error)) throw new Error(FORBIDDEN_ERROR_MESSAGE);
    throw error;
  }
});

export const serverFnLoggingMiddleware = createMiddleware({ type: 'function' }).server(
  async ({ next, serverFnMeta }) => {
    setRequestServerFn(serverFnMeta.name);
    return next();
  },
);
