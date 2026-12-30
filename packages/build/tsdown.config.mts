import { fileURLToPath } from 'node:url'
import { defineConfig } from 'tsdown'
import {
  attw,
  workboxBanner as banner,
  cleanupJSTypes,
  fixTypesVersion,
  publint,
} from '../../tsdown-helper'

const cwd = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  entry: [
    './src/{index,types,generate-sw,get-manifest,inject-manifest,self-destroying-sw}.ts',
    './src/utils/resolve-sw-names.ts',
    './src/utils/colors.ts',
    './src/utils/generate-manifest-entries.ts',
    {
      'build/*': [
        './src/build/*.ts',
        '!./src/build/generate-sw.ts',
      ],
      'build/vite/*': [
        './src/build/vite/*.ts',
        '!./src/build/vite/build-context.ts',
        '!./src/build/vite/build-utils.ts',
        '!./src/build/vite/internal-types.ts',
      ],
      'build/vite/plugin/*': [
        './src/build/vite/plugin/*.ts',
        '!./src/build/vite/plugin/plugin-*.ts',
      ],
      'build/rolldown/*': [
        './src/build/rolldown/*.ts',
        '!./src/build/rolldown/build-context.ts',
        '!./src/build/rolldown/build-utils.ts',
        '!./src/build/rolldown/generate-manifest.ts',
        '!./src/build/rolldown/internal-types.ts',
      ],
      'build/rsbuild/*': [
        './src/build/rsbuild/*.ts',
        '!./src/build/rsbuild/build-context.ts',
        '!./src/build/rsbuild/build-utils.ts',
        '!./src/build/rsbuild/internal-build-sw.ts',
        '!./src/build/rsbuild/internal-generate-sw.ts',
        '!./src/build/rsbuild/internal-types.ts',
      ],
    },
    {
      'config/*': [
        './src/config/*.ts',
        '!./src/config/load-configuration.ts',
      ],
    },
    {
      'build/rspack/*': [
        './src/build/rspack/*.ts',
      ],
      'build/webpack/*': [
        './src/build/webpack/*.ts',
      ],
    },
  ],
  platform: 'node',
  clean: true,
  banner,
  outputOptions: {
    comments: {
      jsdoc: false,
      legal: false,
      annotation: false,
    },
  },
  attw,
  publint,
  deps: {
    neverBundle: [
      '@rsbuild/core',
      '@rspack/core',
      'magicast',
      'rolldown',
      'webpack',
      'rolldown',
      'vite',
    ],
  },
  exports: fixTypesVersion,
  hooks: {
    'build:done': async () => {
      await cleanupJSTypes(cwd)
    },
  },
})
