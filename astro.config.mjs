// @ts-check
import { defineConfig } from 'astro/config';

import cloudflare from '@astrojs/cloudflare';

const separateOutputTargets = () => ({
  name: 'wrangler-separate-output-targets',
  hooks: {
    'astro:config:setup': ({ config, updateConfig }) => {
      const clientDir = new URL('./client/', config.outDir);
      const serverDir = new URL('../.cloudflare/', config.outDir);
      updateConfig({
        build: {
          client: clientDir,
          server: serverDir,
          serverEntry: 'worker.mjs'
        }
      });
    }
  }
});

// Use Cloudflare adapter with SSR output split into dedicated client/server directories
export default defineConfig({
  output: 'server',
  adapter: cloudflare(),
  integrations: [separateOutputTargets()]
});
