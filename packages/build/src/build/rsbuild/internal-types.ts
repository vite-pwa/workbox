import type { SWType } from '../../types'
import type { ViteLogLevel } from '../../utils/constants'
import type { GeneratedAsset } from '../builder/build-context'
import type {
  Bundler,
  BundlerOptions,
  ClassicBuild,
  OriginalEnvironmentData,
  ResolvedSWTargets,
} from '../builder/bundler-types'
import type { BuildGenerateSWOptions, CustomChunkCallback } from '../types'
import type {
  AllResolveOptions,
  BuildServiceWorkerOptions,
} from './types'

export interface RsbuildBuildOptions extends BundlerOptions {
  logLevel: ViteLogLevel
  plugins?: import('@rsbuild/core').RsbuildPlugins
  define?: import('@rspack/core').DefinePluginOptions
  alias?: AllResolveOptions['alias']
  /**
   * Env variables starting with `envPrefix` will be exposed to your client code via import.meta.env.
   *
   * @default 'VITE_'
   *
   * @see https://vite.dev/config/shared-options#envprefix
   * @see https://vite.dev/guide/env-and-mode#env-files
   */
  envPrefix?: string | string[]
  sourcemap?: boolean | 'inline' | 'hidden'
  generateSW: boolean
  customChunks?: CustomChunkCallback<'rsbuild'>
}

export interface BaseContext<
  B extends Bundler,
> {
  bundler: B
  start: ReturnType<typeof performance.now>
  end: ReturnType<typeof performance.now>
  filePaths: GeneratedAsset[]
  tempFiles: string[]
  tempFileWrites: Promise<void>[]
  builds: BundlerOptions[]
  originalEnvironmentData: OriginalEnvironmentData
  resolvedSWTargets: ResolvedSWTargets
  classicBuild: ClassicBuild
  bundlerOptions: RsbuildBuildOptions[]
  warnings: {
    manifest: string[]
    circular: string[]
    customChunks: string[]
  }
}

export interface GenerateContext<
  T extends SWType,
> extends BaseContext<'rsbuild'> {
  options: BuildGenerateSWOptions<T>
}

export interface BuildContext<
  T extends SWType,
> extends BaseContext<'rsbuild'> {
  options: BuildServiceWorkerOptions<T>
}
