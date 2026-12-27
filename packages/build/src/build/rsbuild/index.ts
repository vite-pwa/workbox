import type {
  SelfDestroyingStrategyOptions,
  Strategy,
  WorkboxBuildConfiguration,
} from '../../config/types'
import type { InjectManifestOptions, SWType } from '../../types'
import type { BuildGenerateSWOptions } from '../types'
import type { BuildServiceWorkerOptions, RsbuildWorkboxBuildConfiguration } from './types'
import path from 'node:path'
import process from 'node:process'
import { loadConfiguration } from '../../config'
import {
  resolveFrom,
  resolveOutputPath,
  resolveSWSrc,
} from '../../utils/resolve-paths'

type StrategyOptions<T extends SWType>
  = | BuildServiceWorkerOptions<T>
    | BuildGenerateSWOptions<T>
    | InjectManifestOptions

interface RsbuildBuildContext<S extends Strategy> {
  strategy: S
  cwd?: string
  outputPath?: string
}

/**
 * [Rsbuild plugin](https://rsbuild.rs/plugins/dev/core#plugin-api) for Workbox build strategies.
 *
 * This plugin builds the service workers using Rsbuild.
 */
export class RsbuildWorkboxPWAPlugin<
  S extends Strategy,
  T extends SWType = 'classic',
> {
  static pluginName = 'RsbuildWorkboxPWAPlugin'

  #strategy: S
  #options: Partial<RsbuildWorkboxBuildConfiguration<S, T>>

  constructor(
    strategy: S,
    options: Partial<RsbuildWorkboxBuildConfiguration<S, T>> = {},
  ) {
    this.#strategy = strategy
    this.#options = options
  }

  /**
   * Rspack plugin interface.
   * Hooks into 'afterEmit' to guarantee that Rspack has finished writing
   * the host application files to disk before we run our Rsbuild compiler.
   */
  apply(compiler: import('@rspack/core').Compiler) {
    const pluginName = RsbuildWorkboxPWAPlugin.pluginName

    // Rspack implements the exact same tapPromise 'afterEmit' hook as Webpack in Rust
    compiler.hooks.afterEmit.tapPromise(
      pluginName,
      async (compilation: import('@rspack/core').Compilation) => {
        try {
          await this.#executeStrategy(compiler, compilation)
        }
        catch (error: any) {
          // Pipes any async errors back to the Rspack CLI console UI
          compilation.errors.push(error)
        }
      },
    )
  }

  #buildDefaultCacheBustRegex(
    compilation: import('@rspack/core').Compilation,
  ): RegExp | undefined {
    const hashed = compilation.getAssets()
      .filter(asset => asset.info.immutable)
      .map(asset => asset.name
        .replaceAll('\\', '/')
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))

    return hashed.length > 0
      ? new RegExp(`^(?:${hashed.join('|')})$`)
      : undefined
  }

  #prepareStrategyOptions<T extends SWType>(
    strategyOptions: StrategyOptions<T>,
    {
      cwd,
      outputPath,
    }: Required<RsbuildBuildContext<Strategy>>,
    compilation: import('@rspack/core').Compilation,
  ) {
    const data = Object.assign({}, strategyOptions) as StrategyOptions<T>
    const outputDir = path.resolve(cwd, outputPath)

    data.globDirectory = data.globDirectory
      ? resolveFrom(cwd, data.globDirectory)
      : outputPath

    const usesOutputDir = path.resolve(cwd, data.globDirectory) === outputDir

    if (
      usesOutputDir
      && strategyOptions.dontCacheBustURLsMatching === undefined
    ) {
      const regex = this.#buildDefaultCacheBustRegex(compilation)
      if (regex) {
        data.dontCacheBustURLsMatching = regex
      }
    }

    if ('swSrc' in data && data.swSrc) {
      data.swSrc = resolveSWSrc(cwd, data.swSrc)
    }

    if ('swDest' in data && data.swDest) {
      const resolvedSwDest = path.resolve(cwd, data.swDest)
      const normalizedOutputDir = outputDir.endsWith(path.sep) ? outputDir : `${outputDir}${path.sep}`
      const isInsideOutputDir = resolvedSwDest === outputDir || resolvedSwDest.startsWith(normalizedOutputDir)

      if (!isInsideOutputDir) {
        data.swDest = resolveFrom(outputPath, data.swDest)
      }
    }
    else {
      data.swDest = resolveFrom(outputPath, 'sw.js')
    }

    return data
  }

  /**
   * Triggers your internal, custom Rsbuild compilation workflows.
   */
  async #executeStrategy(
    compiler: import('@rspack/core').Compiler,
    compilation: import('@rspack/core').Compilation,
  ) {
    const resolvedOptions = await loadConfiguration(
      this.#options as Partial<WorkboxBuildConfiguration<Strategy, T>>,
    )
    const { strategy, buildSW, generateSW, injectManifest, selfDestroying } = resolvedOptions
    const cwd = process.cwd()
    // everything is relative: workbox-build will use process.cwd() for swSrc/swDest
    const outputPath = path.relative(cwd, resolveOutputPath(compiler.options.output.path, cwd))
    const resolvedStrategy = strategy ?? this.#strategy
    const context = {
      cwd,
      outputPath,
      strategy: resolvedStrategy,
    } satisfies RsbuildBuildContext<Strategy>

    switch (resolvedStrategy) {
      case 'self-destroy-sw': {
        const { selfDestroyingSW: runSelfDestroyingSW } = await import('../../self-destroying-sw')

        await runSelfDestroyingSW(
          selfDestroying as SelfDestroyingStrategyOptions,
        )
        break
      }

      case 'build-sw': {
        const { buildSW: runBuildSW } = await import('../rsbuild/build-sw')

        await runBuildSW(
          this.#prepareStrategyOptions(
            (buildSW ?? {}) as BuildServiceWorkerOptions<T>,
            context,
            compilation,
          ) as BuildServiceWorkerOptions<T>,
        )
        break
      }

      case 'generate-sw': {
        const { generateSW: runGenerateSW } = await import('../rsbuild/generate-sw')

        await runGenerateSW(
          this.#prepareStrategyOptions(
            (generateSW ?? {}) as BuildGenerateSWOptions<T>,
            context,
            compilation,
          ) as BuildGenerateSWOptions<T>,
        )
        break
      }

      case 'inject-manifest': {
        const { injectManifest: runInjectManifest } = await import('../../inject-manifest')

        await runInjectManifest(
          this.#prepareStrategyOptions(
            (injectManifest ?? {}) as InjectManifestOptions,
            context,
            compilation,
          ) as InjectManifestOptions,
        )
        break
      }

      default: {
        throw new Error(`[${RsbuildWorkboxPWAPlugin.pluginName}] Unsupported Workbox strategy: "${resolvedStrategy}"`)
      }
    }
  }
}
