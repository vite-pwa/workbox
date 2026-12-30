/** @type {Partial<import('@vite-pwa/workbox-build/config/types').WorkboxBuildConfiguration>} */
const config = {
  strategy: 'build-sw',
  generateSW: {
    cleanupOutdatedCaches: true,
    clientsClaim: true,
    globPatterns: ['**/*.{html,js,css,svg,png}'],
    swDest: 'sw.js',
    swType: 'classic-and-module',
    sourcemap: true,
    minify: false,
  },
  buildSW: {
    enableSWKitLogs: true,
    // bundlerLogLevel: {
    //   rsbuild: 'info',
    // },
    swSrc: './src/sw.js',
    swDest: 'sw.js',
    swType: 'classic-and-module',
    globPatterns: ['**/*.{html,js,css,svg,png}'],
    // injectionPoint: 'globalThis.__WB_MANIFEST',
    inlineWorkboxRuntime: false,
    sourcemap: true,
    minify: false,
    mode: 'production',
    manifest: true,
    target: {
      // classic: ['chrome56', 'safari11', 'firefox60'],
      module: 'esnext',
    },
    /** @type {import('@vite-pwa/workbox-build/build/types').CustomChunkCallback<'rsbuild'>} */
    customChunks: {
      'circular-dep-1': {
        test: /circular-dep-1\.js/,
        name: 'circular-dep-1',
        enforce: true,
        filename: `[name]-[contenthash:10].js`,
      },
      'circular-dep-2': {
        test: /circular-dep-2\.js/,
        name: 'circular-dep-2',
        enforce: true,
        filename: `[name]-[contenthash:10].js`,
      },
      'sw-helper': {
        test: /sw-helper\.js/,
        name: 'sw-helper',
        enforce: true,
        filename: `[name]-[contenthash:10].js`,
      },
    },
  },
}

export default config
