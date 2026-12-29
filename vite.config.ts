/// <reference types="vitest/config" />
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

import { deploymentPlugin, readDeployment } from './scripts/deployment.ts';
import { guidePages, listGuidePaths } from './scripts/guide-pages.ts';
import { thirdPartyNotices } from './scripts/third-party-notices.ts';
import { welcomePages } from './scripts/welcome-pages.ts';

const COMFY_DEV_TARGET = 'http://127.0.0.1:8188';

const PROFILING_MODE = 'profiling';

const COMPILED_SOURCES = /[\\/]src[\\/](?:components|hooks)[\\/].*\.tsx?$/;

const GATEWAY_MODE = 'gateway';

const NOT_FOUND = 404;

const SITE_PAGES = ['index.html', 'app/index.html', 'guide/index.html'];

function buildInfo(root: string): { version: string; commit: string | null } {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version?: unknown };
  const version = typeof pkg.version === 'string' ? pkg.version : '0.0.0';
  try {
    const commit = execFileSync('git', ['rev-parse', '--short=12', 'HEAD'], { cwd: root })
      .toString()
      .trim();
    return { version, commit };
  } catch {
    return { version, commit: null };
  }
}

function ownLicense(root: string): Plugin {
  return {
    name: 'kisara:own-license',
    apply: 'build',
    generateBundle() {
      const source = readFileSync(join(root, 'LICENSE'), 'utf8');
      this.emitFile({ type: 'asset', fileName: 'LICENSE.txt', source });
    },
  };
}

const GATEWAY_PAGES = ['gateway.html', 'gateway-entry.html'];

function gatewayPagesOnly(): Plugin {
  return {
    name: 'kisara-gateway-pages-only',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = (request.url ?? '/').split(/[?#]/u)[0] ?? '/';
        const page = request.headers.accept?.includes('text/html') === true;
        if (!page || GATEWAY_PAGES.includes(path.slice(1))) {
          next();
          return;
        }
        response.statusCode = NOT_FOUND;
        response.setHeader('Content-Type', 'text/plain; charset=utf-8');
        response.end(`This server serves only ${GATEWAY_PAGES.join(' and ')}.`);
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const profiling = mode === PROFILING_MODE;
  const gateway = mode === GATEWAY_MODE;
  const root = fileURLToPath(new URL('.', import.meta.url));
  const deployment = readDeployment(
    root,
    process.env.VITEST ? join(root, 'tests/fixtures/deployment') : process.env.KISARA_DEPLOYMENT,
  );
  const split = (deployment?.settings.gatewayOrigin ?? null) !== null;
  if (gateway && !split) {
    throw new Error(
      'Set gatewayOrigin in KISARA_DEPLOYMENT to build or serve the gateway separately.',
    );
  }
  const pages = split ? SITE_PAGES : [...SITE_PAGES, ...GATEWAY_PAGES];
  const notices = thirdPartyNotices(root);
  return {
    define: {
      __KISARA_BUILD__: JSON.stringify(buildInfo(root)),
      __KISARA_DEPLOYMENT__: JSON.stringify(deployment?.settings ?? null),
    },
    ...(gateway ? { publicDir: 'src/gateway/public' } : {}),
    ...(gateway ? { cacheDir: 'node_modules/.vite-gateway' } : {}),
    plugins: [
      react(),
      babel({ include: COMPILED_SOURCES, presets: [reactCompilerPreset()] }),
      tailwindcss(),
      notices.main,
      deploymentPlugin(deployment),
      ownLicense(fileURLToPath(new URL('.', import.meta.url))),
      ...(gateway
        ? []
        : [
            ...welcomePages(root, deployment, listGuidePaths(root)),
            guidePages(root, deployment?.settings.appOrigin),
          ]),
      ...(gateway ? [gatewayPagesOnly()] : []),
    ],
    worker: { plugins: () => [notices.worker] },
    resolve: {
      alias: [
        { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
        { find: /^onnxruntime-web\/webgpu$/, replacement: 'onnxruntime-web/wasm' },
        ...(profiling ? [{ find: /^react-dom\/client$/, replacement: 'react-dom/profiling' }] : []),
      ],
    },
    build: profiling
      ? {
          outDir: 'dist-profiling',
          rolldownOptions: { input: pages, output: { keepNames: true } },
        }
      : gateway
        ? {
            outDir: 'dist-gateway',
            rolldownOptions: { input: GATEWAY_PAGES },
          }
        : { rolldownOptions: { input: pages } },
    server: {
      port: 5173,
      strictPort: true,
      hmr: false,
      proxy: {
        '/comfy/ws': {
          target: COMFY_DEV_TARGET,
          ws: true,
          changeOrigin: true,
          headers: { Origin: COMFY_DEV_TARGET },
          rewrite: (path) => path.replace(/^\/comfy/, ''),
        },
        '/comfy': {
          target: COMFY_DEV_TARGET,
          changeOrigin: true,
          headers: { Origin: COMFY_DEV_TARGET },
          rewrite: (path) => path.replace(/^\/comfy/, ''),
        },
      },
    },
    test: {
      environment: 'node',
      pool: 'vmForks',
      include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
      setupFiles: [
        'tests/setup/no-network.ts',
        'tests/setup/store-guard.ts',
        'tests/setup/locale.ts',
        'tests/setup/tab-ui.ts',
        'tests/setup/target-stores.ts',
        'tests/setup/comfy-port.ts',
        'tests/setup/async-wait.ts',
        'tests/setup/web-locks.ts',
        'tests/setup/web-streams.ts',
      ],
      testTimeout: 15_000,
      reporters: ['dot'],
      silent: 'passed-only',
      diff: { expand: false, truncateThreshold: 40, printBasicPrototype: false },
      execArgv: ['--expose-gc'],
      experimental: { fsModuleCache: true },
    },
  };
});
