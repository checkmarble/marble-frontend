// Fails when packages that must move together have drifted apart. Run by CI (check.yaml).
import { readdirSync, readFileSync } from 'node:fs';

const read = (path) => readFileSync(path, 'utf8');
const json = (path) => JSON.parse(read(path));
const bare = (range) => range.replace(/^[\^~=]/, '');
const errors = [];

const manifests = ['package.json', ...readdirSync('packages').map((dir) => `packages/${dir}/package.json`)].flatMap(
  (path) => {
    try {
      return [{ path, ...json(path) }];
    } catch {
      return [];
    }
  },
);
const declared = manifests.flatMap(({ path, dependencies, devDependencies, overrides }) =>
  Object.entries({ ...dependencies, ...devDependencies, ...overrides }).map(([name, range]) => ({
    name,
    range,
    path,
  })),
);

const byName = Map.groupBy(declared, ({ name }) => name);
for (const [name, entries] of byName) {
  const versions = new Set(entries.map(({ range }) => bare(range)));
  if (versions.size > 1) errors.push(`${name} has several versions: ${entries.map((e) => `${e.range} (${e.path})`).join(', ')}`);
}

const families = [
  { why: 'react-dom throws on a react mismatch', match: (n) => n === 'react' || n === 'react-dom' },
  { why: 'addons match the core', match: (n) => n === 'storybook' || n.startsWith('@storybook/') },
  { why: '@playwright/test pins playwright exactly', match: (n) => n === 'playwright' || n === '@playwright/test' },
  { why: 'they must match', match: (n) => n === 'vitest' || n.startsWith('@vitest/') },
  {
    why: 'they pin @sentry/core exactly',
    match: (n) => ['@sentry/node', '@sentry/react', '@sentry/tanstackstart-react'].includes(n),
  },
];
for (const { why, match } of families) {
  const entries = declared.filter(({ name }) => match(name));
  const versions = new Set(entries.map(({ range }) => bare(range)));
  if (versions.size > 1) errors.push(`${[...new Set(entries.map((e) => e.name))].join(', ')} must share a version (${why}): ${[...versions].join(', ')}`);
}

const minor = (version) => version.split('.').slice(0, 2).join('.');
const reactMinor = minor(bare(byName.get('react')[0].range));
for (const { name, range, path } of declared.filter(({ name }) => /^@types\/react(-dom)?$/.test(name))) {
  if (minor(bare(range)) !== reactMinor) errors.push(`${name} ${range} (${path}) should match react ${reactMinor}.x`);
}

const biome = bare(byName.get('@biomejs/biome')[0].range);
if (!read('biome.json').includes(`schemas/${biome}/schema.json`)) errors.push(`biome.json $schema should point at ${biome}`);

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const bun = escapeRegExp(json('package.json').packageManager.replace('bun@', ''));
const bunPins = [
  ['.tool-versions', new RegExp(`^bun ${bun}$`, 'm')],
  ['Dockerfile', new RegExp(`oven/bun:${bun}\\n[^]*oven/bun:${bun}-distroless`)],
  ['Dockerfile.backoffice', new RegExp(`oven/bun:${bun}\\n[^]*oven/bun:${bun}-distroless`)],
  ...['check', 'e2e', 'compliance'].map((wf) => [`.github/workflows/${wf}.yaml`, new RegExp(`bun-version: ${bun}$`, 'm')]),
];
for (const [path, pattern] of bunPins) if (!pattern.test(read(path))) errors.push(`${path} should pin Bun ${bun}`);

const node = read('.tool-versions').match(/^nodejs (\S+)$/m)?.[1];
if (!read('mise.toml').includes(`node = "${node}"`)) errors.push(`mise.toml should pin Node ${node} like .tool-versions`);

// Known splits on main: a stale router-core for the router devtools, query-core for the query devtools, @sentry/core for the bundler plugins.
const allowedSplits = { '@tanstack/router-core': 2, '@tanstack/query-core': 2, '@sentry/core': 2 };
const lock = read('bun.lock');
for (const pkg of ['@tanstack/router-core', '@tanstack/query-core', '@sentry/core', 'react', 'react-dom', 'vite', 'playwright-core']) {
  const versions = new Set(
    [...lock.matchAll(new RegExp(`"${escapeRegExp(pkg)}@(\\d[^"]*)"`, 'g'))].map((m) => m[1]),
  );
  if (versions.size > (allowedSplits[pkg] ?? 1)) errors.push(`bun.lock resolves ${pkg} to ${[...versions].join(', ')}`);
}

if (errors.length) {
  console.error(`Dependency lockstep check failed:\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
