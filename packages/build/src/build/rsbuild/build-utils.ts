import type {
  RsbuildBuildOptions,
} from './internal-types'
import path from 'node:path'
import process from 'node:process'
import { createRsbuild, loadEnv as loadRsbuildEnv, rspack } from '@rsbuild/core'
import { errStyle } from '../../utils/colors'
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

  const { swChunkName } = options
  const customChunkName = options.customChunks

  return {
    name: (module, chunks, cacheGroupKey) => {
      const moduleId = module.identifier()
      if (workboxName) {
        const chunk = WORKBOX_SWKIT_RE.test(moduleId) ? workboxName : undefined
        if (chunk) {
          return chunk
        }
      }

      if (!customChunkName) {
        return undefined
      }

      const chunk = customChunkName(module, chunks, cacheGroupKey)
      if (!chunk) {
        return undefined
      }

      // Check customChunkName against swChunkName and workboxName to avoid conflicts.
      // If it matches any of them, we throw an error because the consumer can achieve
      // the exact same behavior by simply returning undefined or false from this callback,
      // which safely routes the module into the main Service Worker chunk (if imported there).
      // Or just lets Rolldown handle it if not being imported by the Service Worker.
      if (chunk === swChunkName || chunk === workboxName) {
        throw new Error([
          `\n${errStyle(['red', 'bold'], '[Vite PWA]')} ${errStyle('red', `Custom chunk name "${errStyle('yellow', chunk)}" conflicts with the Service Worker or Workbox runtime chunk names!`)}\n`,
          `  - To include "${errStyle('yellow', chunk)}" inside the SW chunk, simply return undefined or false from the customChunks callback.`,
          `  - If the "${errStyle('yellow', chunk)}" module is not being imported by the SW chunk, let Rolldown handle its optimization.`,
        ].join('\n'))
      }

      return undefined
    },
  }
}

function loadEnv(
  options: RsbuildBuildOptions,
  cwd?: string,
): ReturnType<typeof loadRsbuildEnv> {
  return loadRsbuildEnv({
    cwd,
    mode: options.mode,
    prefixes: resolveEnvPrefix(options.originalEnvironmentData.envPrefix ?? 'PUBLIC_'),
    processEnv: Object.assign({}, process.env) as Record<string, string>,
  })
}

function prepareDefine(
  options: RsbuildBuildOptions,
) {
  const original = options.originalEnvironmentData
  const mode = (options.mode || original.mode || 'production') as 'development' | 'production'
  const enableSWKitLogs = options.enableSWKitLogs === true
  const env = loadEnv(options)
  const isProduction = env.parsed.NODE_ENV === 'production'
  const builtInEnv = {
    MODE: mode,
    DEV: !isProduction,
    PROD: isProduction,
    SSR: false,
    BASE_URL: original.baseUrl || '/',
    ENABLE_SWKIT_LOGS: enableSWKitLogs,
  }

  const mergedEnv = Object.assign({}, builtInEnv, env.parsed)

  // Prepare the final DEFINE object
  const define: Record<string, any> = {
    // Process.env.NODE_ENV replacements (matching Vite's definePlugin)
    'process.env.NODE_ENV': JSON.stringify(env.parsed.NODE_ENV),
    'global.process.env.NODE_ENV': JSON.stringify(env.parsed.NODE_ENV),
    'globalThis.process.env.NODE_ENV': JSON.stringify(env.parsed.NODE_ENV),
  }

  // Static individual replacements for import.meta.env.KEY
  for (const [key, value] of Object.entries(mergedEnv)) {
    define[`import.meta.env.${key}`] = JSON.stringify(value)
  }

  // Full object replacement for import.meta.env
  define['import.meta.env'] = JSON.stringify(mergedEnv)

  // Apply User-Specific Defines (Last word)
  // We prioritize: User Define > User Env (.env) > Built-in Env
  if (original.define) {
    for (const [key, value] of Object.entries(original.define)) {
      // If it's already a string that looks serialized, keep it; otherwise, stringify.
      define[key] = typeof value === 'string' && (value.startsWith('"') || value.startsWith('\''))
        ? value
        : JSON.stringify(value)
    }
  }

  if (!options.generateSW) {
    if ('injectionPoint' in original) {
      const userInjectionPoint = original.injectionPoint

      if (typeof userInjectionPoint === 'string' && userInjectionPoint) {
        define[userInjectionPoint] = JSON.stringify(options.manifestEntries)
      }
      else {
        define['self.__WB_MANIFEST'] = JSON.stringify('undefined')
      }
    }
    else {
      define['self.__WB_MANIFEST'] = JSON.stringify(options.manifestEntries)
    }
  }
  else {
    define['self.__WB_MANIFEST'] = JSON.stringify('undefined')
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
    const match = ESBUILD_TARGET_RE.exec(target)
    return match ? [`${match[1]} ${match[2]}`] : []
  })
  return queries.length > 0 ? queries : undefined
}

function prepareOverrideBrowserslist(
  options: RsbuildBuildOptions,
): string[] | undefined {
  // use web-worker default targets
  if (options.swType === 'module') {
    return undefined
  }

  const targets = prepareSWTargets(options.target)
  return toBrowserslist([targets.classic].flat() as string[])
}

function prepareRspackPlugins(
  options: RsbuildBuildOptions,
): import('@rsbuild/core').ToolsConfig {
  const plugins: import('@rspack/core').Plugins = []
  if (options.generateSW) {
    const modules: Record<string, string> = {}
    modules[path.resolve(options.swSrc)] = options.generateSWCode
    plugins.push(new rspack.experiments.VirtualModulesPlugin(modules))
  }
  else if (options.customChunks) {
    // todo: circular deps plugin for rsbuild/respack
  }
  return { rspack: { plugins } }
}

export async function prepareRsbuildBuild(
  options: RsbuildBuildOptions,
): Promise<import('@rsbuild/core').BuildResult> {
  const { mode, define } = prepareDefine(options)
  const swDest = path.parse(path.resolve(options.swDest))
  const instance = await createRsbuild({
    config: {
      mode,
      // the host build already copies the public folder
      server: { publicDir: false },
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
          tools: prepareRspackPlugins(options),
          splitChunks: createSplitChunks(options),
          plugins: options.plugins,
          output: {
            sourceMap: createSourceMap(options),
            target: 'web-worker',
            cleanDistPath: false,
            minify: options.minify,
            module: options.swType === 'module',
            distPath: { root: swDest.dir, js: '' },
            filename: { js: `[name]${swDest.ext}` },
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
