import { isomorphicGetEnv } from './isomorphic-env';

/** Logs outside production instead of throwing, so callers keep a fallback after it. */
export function assertNever(prefix: string, x: never): void {
  const env = isomorphicGetEnv('NODE_ENV') ?? isomorphicGetEnv('ENV') ?? 'development';
  if (env !== 'production') {
    console.error(`[AssertNever]: ${prefix}`, x);
  }
}
