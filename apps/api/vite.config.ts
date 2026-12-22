import { defineConfig } from 'vite';

/** Bundles the server with its dependencies, so the image needs Node and one directory. */
export default defineConfig({
  ssr: { noExternal: true, target: 'node' },
  build: {
    ssr: 'src/main.ts',
    target: 'node24',
    outDir: 'dist',
    // Loaded by `pg` only if someone installs or runs them.
    rollupOptions: { external: ['pg-native', 'cloudflare:sockets'] },
  },
});
