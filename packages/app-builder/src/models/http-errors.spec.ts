import { HttpError } from '@oazapfts/runtime';
import { describe, expect, it } from 'vitest';
import { fallbackOnForbidden } from './http-errors';

describe('fallbackOnForbidden', () => {
  it('replaces only a backend 403 with the fallback', async () => {
    const forbidden = new HttpError(403, null, new Headers());
    const unavailable = new HttpError(500, null, new Headers());

    await expect(Promise.reject(forbidden).catch(fallbackOnForbidden(null))).resolves.toBeNull();
    await expect(Promise.reject(unavailable).catch(fallbackOnForbidden(null))).rejects.toBe(unavailable);
  });
});
