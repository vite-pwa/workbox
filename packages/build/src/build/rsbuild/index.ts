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
   * the host application files to disk before we run our RsBuild compiler.
   */
  apply(compiler: import('@rspack/core').Compiler) {
    const pluginName = RsbuildWorkboxPWAPlugin.pluginName

    // Rspack implements the exact same tapPromise 'afterEmit' hook as Webpack in Rust
    compiler.hooks.afterEmit.tapPromise(
      pluginName,
      async (compilation: import('@rspack/core').Compilation) => {
        try {
          await this.#executeStrategy(compiler)
        }
        catch (error: any) {
          // Pipes any async errors back to the Rspack CLI console UI
          compilation.errors.push(error)
        }
      },
    )
  }

  #prepareStrategyOptions<T extends SWType>(
    strategyOptions: StrategyOptions<T>,
    {
      cwd,
      outputPath,
    }: Required<RsbuildBuildContext<Strategy>>,
  ) {
    const data = Object.assign({}, strategyOptions) as StrategyOptions<T>
    data.globDirectory = data.globDirectory
      ? resolveFrom(cwd, data.globDirectory)
      : outputPath

    if (!('dontCacheBustURLsMatching' in strategyOptions)) {
      data.dontCacheBustURLsMatching = /assets[\\/]/
    }

    if ('swSrc' in data) {
      data.swSrc = resolveSWSrc(cwd, data.swSrc)
    }

    if ('swDest' in data) {
      data.swDest = resolveFrom(outputPath, data.swDest)
    }

    return data
  }

  /**
   * Triggers your internal, custom RsBuild compilation workflows.
   */
  async #executeStrategy(compiler: import('@rspack/core').Compiler) {
    const resolvedOptions = await loadConfiguration(
      this.#options as Partial<WorkboxBuildConfiguration<Strategy, T>>,
    )
    const { strategy, buildSW, generateSW, injectManifest, selfDestroying } = resolvedOptions
    const cwd = process.cwd()
    // everything is relative: workbox-build will use process.cwd() for swSrc/swDest
    const outputPath = path.relative(cwd, resolveOutputPath(compiler.options.output.path, cwd))
    const context = {
      cwd,
      outputPath,
      strategy: strategy ?? this.#strategy,
    } satisfies RsbuildBuildContext<Strategy>

    // We extract the host compiler output directory to use as the default globDirectory.

    switch (context.strategy) {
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
          ) as InjectManifestOptions,
        )
        break
      }

      default: {
        throw new Error(`[${RsbuildWorkboxPWAPlugin.pluginName}] Unsupported Workbox strategy: "${strategy}"`)
      }
    }
  }
}
