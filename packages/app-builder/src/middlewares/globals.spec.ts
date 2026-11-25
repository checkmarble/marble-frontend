import { isForbiddenError } from '@app-builder/models/http-errors';
import { HttpError } from '@oazapfts/runtime';
import { describe, expect, it } from 'vitest';
import { convertForbiddenHttpErrorMiddleware } from './globals';

type ServerMiddleware = (ctx: { next: () => Promise<unknown> }) => Promise<unknown>;
const runMiddleware = (next: () => Promise<unknown>) =>
  (convertForbiddenHttpErrorMiddleware.options.server as unknown as ServerMiddleware)({ next });

describe('convertForbiddenHttpErrorMiddleware', () => {
  it('rethrows only a backend 403 as an error the browser can recognize from its message', async () => {
    const error = await runMiddleware(() => Promise.reject(new HttpError(403, null, new Headers()))).catch(
      (e: unknown) => e,
    );
    const notFound = new HttpError(404, null, new Headers());

    expect(error).not.toBeInstanceOf(HttpError);
    expect(isForbiddenError(error)).toBe(true);
    await expect(runMiddleware(() => Promise.reject(notFound))).rejects.toBe(notFound);
  });
});
