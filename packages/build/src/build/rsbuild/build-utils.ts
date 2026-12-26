import type {
  RsbuildBuildOptions,
} from './internal-types'
import path from 'node:path'
import process from 'node:process'
import { createRsbuild, loadEnv as loadRsbuildEnv, rspack } from '@rsbuild/core'
import { normalizePath } from '../../utils/resolve-sw-names'
import { resolveEnvPrefix } from '../builder/env'
import { prepareManifestName } from '../builder/prepare-manifest-name'
import { prepareSWTargets, WORKBOX_SWKIT_RE } from '../builder/utils'

function createSourceMap(
  options: RsbuildBuildOptions,
): import('@rsbuild/core').OutputConfig['sourceMap'] {
  const sourcemap = options.sourcemap
  if (typeof sourcemap === 'boolean') {
    return sourcemap
  }
  if (sourcemap === 'inline') {
    return { js: 'inline-source-map' }
  }
  if (sourcemap === 'hidden') {
    return { js: 'hidden-source-map' }
  }

  return false
}

function createSplitChunks(
  options: RsbuildBuildOptions,
): import('@rsbuild/core').SplitChunksConfig | false {
  const sep = options.chunkNames === 'dot' ? '.' : '-'
  const workboxName = options.inlineWorkboxRuntime !== true
    ? (options.inlineWorkboxRuntime.workboxChunkName || (
        options.swType === 'classic'
          ? 'workbox-classic'
          : 'workbox-module'
      ))
    : undefined

  if (!workboxName && !options.customChunks) {
    return false
  }

  const cacheGroups: import('@rsbuild/core').SplitChunksConfig['cacheGroups'] = Object.assign(
    // Only split what has been requested: Rspack's default groups would emit extra chunks
    // (e.g. SWC helpers) that end up in the precache manifest on the next build.
    { default: false as const, defaultVendors: false as const },
    options.customChunks,
  )

  if (workboxName) {
    cacheGroups[workboxName] = {
      test: WORKBOX_SWKIT_RE,
      name: workboxName,
      enforce: true,
      filename: `[name]${sep}[contenthash:10].js`,
    }
  }

  return {
    minSize: 0,
    chunks: 'all',
    // filename: '[name].js',
    cacheGroups,
  }
}

function loadEnv(
  options: RsbuildBuildOptions,
  prefixes: string[],
  cwd?: string,
): ReturnType<typeof loadRsbuildEnv> {
  return loadRsbuildEnv({
    cwd,
    mode: options.mode,
    prefixes,
    processEnv: Object.assign({}, process.env) as Record<string, string>,
  })
}

function collectPrefixedEnv(
  env: ReturnType<typeof loadRsbuildEnv>,
  prefixes: string[],
): Record<string, string> {
  const result: Record<string, string> = {}
  const matchesPrefix = (key: string) => prefixes.some(prefix => key.startsWith(prefix))

  const rawPublicVars = (env as { rawPublicVars?: Record<string, string> }).rawPublicVars
  if (rawPublicVars && typeof rawPublicVars === 'object') {
    for (const [key, value] of Object.entries(rawPublicVars)) {
      if (typeof value === 'string' && matchesPrefix(key)) {
        result[key] = value
      }
    }
  }
  else if (env.parsed && typeof env.parsed === 'object') {
    for (const [key, value] of Object.entries(env.parsed)) {
      if (typeof value === 'string' && matchesPrefix(key)) {
        result[key] = value
      }
    }
  }

  for (const [key, value] of Object.entries(process.env)) {
    if (typeof value === 'string' && matchesPrefix(key)) {
      result[key] = value
    }
  }

  return result
}

function prepareDefine(
  options: RsbuildBuildOptions,
) {
  const original = options.originalEnvironmentData
  const mode = (options.mode || original.mode || 'production') as 'development' | 'production'
  const prefixes = resolveEnvPrefix(original.envPrefix ?? 'PUBLIC_')
  const env = loadEnv(options, prefixes)

  const resolvedNodeEnv = process.env.NODE_ENV || mode
  const isProduction = resolvedNodeEnv === 'production'
  const enableSWKitLogs = options.enableSWKitLogs === true

  const publicEnv = collectPrefixedEnv(env, prefixes)

  const builtInEnv = {
    MODE: mode,
    DEV: !isProduction,
    PROD: isProduction,
    SSR: false,
    BASE_URL: original.baseUrl || '/',
    ENABLE_SWKIT_LOGS: enableSWKitLogs,
  }

  const mergedEnv = Object.assign({}, builtInEnv, publicEnv)

  const define: Record<string, string> = {
    'process.env.NODE_ENV': JSON.stringify(resolvedNodeEnv),
    'global.process.env.NODE_ENV': JSON.stringify(resolvedNodeEnv),
    'globalThis.process.env.NODE_ENV': JSON.stringify(resolvedNodeEnv),
  }

  for (const [key, value] of Object.entries(mergedEnv)) {
    define[`import.meta.env.${key}`] = JSON.stringify(value)
  }
  define['import.meta.env'] = JSON.stringify(mergedEnv)

  if (original.define) {
    for (const [key, value] of Object.entries(original.define)) {
      define[key] = typeof value === 'string' ? value : JSON.stringify(value)
    }
  }

  if (!options.generateSW) {
    if ('injectionPoint' in original) {
      const userInjectionPoint = original.injectionPoint

      if (typeof userInjectionPoint === 'string' && userInjectionPoint) {
        define[userInjectionPoint] = JSON.stringify(options.manifestEntries)
      }
      else {
        define['self.__WB_MANIFEST'] = 'undefined'
      }
    }
    else {
      define['self.__WB_MANIFEST'] = JSON.stringify(options.manifestEntries)
    }
  }
  else {
    define['self.__WB_MANIFEST'] = 'undefined'
  }

  return { mode, define }
}

function prepareManifest(
  options: RsbuildBuildOptions,
): import('@rsbuild/core').ManifestObjectConfig | false {
  const filename = prepareManifestName(options)
  return filename ? { filename } : false
}

const ESBUILD_TARGET_RE = /^(chrome|edge|firefox|ios|opera|safari)(\d+(?:\.\d+)*)$/
// SWTargets with Vite/Rolldown, Rsbuild requires browser list targets:
// chrome56 => chrome 56
// Targets without a browserslist equivalent (`es2015`, `esnext`...) are ignored.
function toBrowserslist(targets: string[]): string[] | undefined {
  const queries = targets.flatMap((target) => {
    // https://rsbuild.rs/guide/advanced/browserslist#baseline-queries
    if (target === 'baseline-widely-available') {
      return ['baseline widely available']
    }
    const match = ESBUILD_TARGET_RE.exec(target)
    return match ? [`${match[1]} ${match[2]}`] : []
  })
  return queries.length > 0 ? queries : undefined
}

function prepareOverrideBrowserslist(
  options: RsbuildBuildOptions,
): string[] | undefined {
  const targets = prepareSWTargets(options.target)
  return toBrowserslist([options.swType === 'classic' ? targets.classic : targets.module].flat() as string[])
}

function createSwSourcesRspackPlugin(
  options: RsbuildBuildOptions,
): import('@rspack/core').RspackPluginInstance {
  const swSrcAbs = path.resolve(options.swSrc)

  return {
    name: 'vite-pwa:workbox-build:rsbuild:sw-sources',
    apply(compiler: import('@rspack/core').Compiler) {
      compiler.hooks.finishMake.tap('vite-pwa:workbox-build:rsbuild:sw-sources', (compilation) => {
        if (!compilation) {
          return
        }

        const seen = new Set(options.sources)

        for (const mod of compilation.modules) {
          const rawResource = (mod as { resource?: string }).resource
          if (!rawResource || rawResource.startsWith('\0')) {
            continue
          }

          const cleanResource = rawResource.split(/[?#]/, 1)[0]
          if (!cleanResource) {
            continue
          }

          if (options.generateSW && path.resolve(cleanResource) === swSrcAbs) {
            continue
          }

          const normalized = normalizePath(cleanResource)
          if (!seen.has(normalized)) {
            seen.add(normalized)
            options.sources.push(normalized)
          }
        }
      })
    },
  }
}

function prepareRspack(
  options: RsbuildBuildOptions,
): import('@rsbuild/core').ToolsConfig {
  const plugins: import('@rspack/core').Plugins = [
    createSwSourcesRspackPlugin(options),
  ]
  if (options.generateSW) {
    const modules: Record<string, string> = {}
    modules[path.resolve(options.swSrc)] = options.generateSWCode
    plugins.push(new rspack.experiments.VirtualModulesPlugin(modules))
  }

  if (options.detectCircularDeps) {
    plugins.push(
      new rspack.CircularCheckRspackPlugin({
        exclude: /node_modules/,
        failOnError: false,
        onDetected({ paths }) {
          options.circularDependencies.push(paths.map(normalizePath).join(' -> '))
        },
      }),
    )
  }

  return {
    rspack: {
      plugins,
      // `prepareDefine` already defines NODE_ENV, which can be different from `mode`
      optimization: { nodeEnv: false },
      ...(options.swType === 'module' && {
        output: {
          library: {
            type: 'modern-module',
          },
        },
      }),
    },
  }
}

function createEnableSWKitLogsRsbuildPlugin(): import('@rsbuild/core').RsbuildPlugin {
  return {
    name: 'vite-pwa:workbox-build:enable-swkit-logs-plugin',
    setup(api) {
      api.transform(
        { order: 'pre', test: WORKBOX_SWKIT_RE },
        ({ code }) => {
          return !code.includes('process.env.NODE_ENV')
            ? code
            : {
                code: code.replaceAll('process.env.NODE_ENV', JSON.stringify('development')),
                map: null,
              }
        },
      )
    },
  }
}

function prepareRsbuildPlugins(
  options: RsbuildBuildOptions,
): import('@rsbuild/core').RsbuildPlugins {
  const plugins = options.plugins ?? []
  if (options.enableSWKitLogs) {
    plugins.push(createEnableSWKitLogsRsbuildPlugin())
  }
  return plugins
}

export async function prepareRsbuildBuild(
  options: RsbuildBuildOptions,
): Promise<import('@rsbuild/core').BuildResult> {
  const { mode, define } = prepareDefine(options)
  const swDest = path.parse(path.resolve(options.swDest))
  const sep = options.chunkNames === 'dot' ? '.' : '-'
  const workboxName = options.inlineWorkboxRuntime !== true
    ? options.inlineWorkboxRuntime.workboxChunkName
    : undefined
  const instance = await createRsbuild({
    config: {
      mode,
      logLevel: options.logLevel,
      // the host build already copies the public folder
      server: { publicDir: false },
      // also required here: Rsbuild uses the root option to clean `.rsbuild` (DEBUG=rsbuild),
      // and dual builds run in parallel using the same folder
      output: { cleanDistPath: false },
      environments: {
        web: {
          resolve: {
            alias: options.alias,
          },
          source: {
            define,
            entry: {
              // absolute: rspack resolves `src/sw.js` as a package
              [swDest.name]: path.resolve(options.swSrc),
            },
          },
          tools: prepareRspack(options),
          splitChunks: createSplitChunks(options),
          plugins: prepareRsbuildPlugins(options),
          output: {
            sourceMap: createSourceMap(options),
            target: 'web-worker',
            cleanDistPath: false,
            minify: options.minify,
            module: options.swType === 'module',
            distPath: { root: swDest.dir, js: '' },
            // chunks are siblings of the SW: importScripts must resolve them relative to it,
            // otherwise the SW can't be deployed under a base path
            assetPrefix: './',
            // filename: { js: `[name]${swDest.ext}` },
            filename: {
              js: ({ chunk }) => {
                if (chunk?.name === swDest.name) {
                  return `[name]${swDest.ext}`
                }
                // Rspack bug: with `modern-module`, `contenthash` ignores the names of the imported
                // chunks, so a chunk can change while keeping its name. The workbox chunk is safe,
                // it doesn't import other chunks.
                const hash = options.swType === 'module' && chunk?.name !== workboxName
                  ? 'fullhash'
                  : 'contenthash'
                return `[name]${sep}[${hash}:10].js`
              },
            },
            manifest: prepareManifest(options),
            overrideBrowserslist: prepareOverrideBrowserslist(options),
          },
        },
      },
    },
  })

  const result = await instance.build()
  await result.close()

  const info = result.stats?.toJson({
    all: false,
    assets: true,
    cachedAssets: true,
  })

  if (info) {
    const compilations = info.children ?? [info]
    const emittedFiles = compilations.flatMap(c =>
      (c.assets ?? []).map(asset => asset.name),
    )
    for (const file of emittedFiles) {
      options.filePaths.push(path.resolve(swDest.dir, file))
    }
  }

  return result
}
