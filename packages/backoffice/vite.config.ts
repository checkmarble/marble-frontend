import tailwindcss from '@tailwindcss/vite';
import { devtools } from '@tanstack/devtools-vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { nitro } from 'nitro/vite';
import { defineConfig, type Plugin } from 'vite';
import viteTsConfigPaths from 'vite-tsconfig-paths';

const isTest = !!process.env['VITEST'];

// Prevent Rollup from trying to parse native .node binaries (e.g. fsevents)
const externalNativeModules: Plugin = {
  name: 'external-native-modules',
  enforce: 'pre',
  resolveId(id) {
    if (id.endsWith('.node')) return { id, external: true };
  },
};

// TanStack Start reads the server fn ID from the URL up to the first `/`, so paths are dot-separated.
const generateReadableServerFnId = ({ filename, functionName }: { filename: string; functionName: string }) =>
  `${filename
    .replace(/^src\//, '')
    .replace(/\.[jt]sx?$/, '')
    .replaceAll('/', '.')}--${functionName.replace('_createServerFn_handler', '')}`;

const plugins = [
  ...(isTest
    ? []
    : [
        devtools(),
        tanstackStart({ serverFns: { generateFunctionId: generateReadableServerFnId } }),
        nitro({
          config: {
            preset: 'node-server',
            // Rolldown must retain Nitro's side-effect import that installs SSR fetch routing.
            moduleSideEffects: ['\0virtual:#nitro-internal-pollyfills'],
            // Keep the CommonJS debug implementation used by Sentry's instrumentation.
            alias: { debug: 'debug' },
          },
        }),
      ]),
  externalNativeModules,
  tailwindcss(),
  viteTsConfigPaths(),
  viteReact(),
] as Plugin[];

const config = defineConfig({
  plugins,
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react/jsx-runtime',
      'react/jsx-dev-runtime',
      '@tanstack/history',
      '@tanstack/router-core',
      '@tanstack/router-core/isServer',
      '@tanstack/router-core/ssr/client',
      '@tanstack/router-core/ssr/server',
      'h3-v2',
      'seroval',
    ],
  },
  environments: {
    client: {
      resolve: {
        dedupe: ['react', 'react-dom'],
      },
      build: {
        assetsInlineLimit: (filePath) => (filePath.endsWith('.svg') ? false : undefined),
      },
    },
    ssr: {
      resolve: {
        dedupe: ['react', 'react-dom'],
      },
      optimizeDeps: {
        include: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
      },
      build: {
        assetsInlineLimit: (filePath) => (filePath.endsWith('.svg') ? false : undefined),
      },
    },
  },
});

export default config;
