import type { SWType } from '../../types'
import type { BuildSWOptions } from '../types'

export type AllResolveOptions = NonNullable<import('@rsbuild/core').EnvironmentConfig['resolve']>
export type Arrayable<T> = T | T[]

export interface ServiceWorkerOptions {
  define?: import('@rspack/core').DefinePluginOptions
  alias?: AllResolveOptions['alias']
  /**
   * This option is the prefixes option.
   * @default 'PUBLIC_'
   * @see https://rsbuild.rs/guide/advanced/env-vars#public-variables
   */
  envPrefix?: string | string[]
  plugins?: (swType: WorkerType) => import('@rsbuild/core').RsbuildPlugins
  /**
   * Will be converted to Rsbuild's `sourceMap` option.
   * @default false
   * @see https://rsbuild.rs/guide/advanced/source-maps
   */
  sourcemap?: boolean | 'inline' | 'hidden'
}

export type BuildServiceWorkerOptions<T extends SWType> = Omit<BuildSWOptions<T, 'rsbuild'>, 'define' | 'envDir' | 'envPrefix'> & ServiceWorkerOptions
