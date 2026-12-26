import type { BuildResult, GenerateSWOptions, InjectManifestOptions, SWTarget, SWType } from '../types'
import type { LogLevel, RolldownLogLevel, ViteLogLevel } from '../utils/constants'

export interface BundlerLogLevel {
  rolldown?: RolldownLogLevel
  vite?: ViteLogLevel
  // rsbuild uses the same level as vite, but we can add a separate level if needed in the future:
  // https://rsbuild.rs/config/log-level#loglevel
  rsbuild?: ViteLogLevel
}

/**
 * Build result including the sw sources.
 */
export type BuildWithSourcesResult = BuildResult & {
  sources: Array<string>
}

export interface EnvironmentData {
  /**
   * @default 'info'
   */
  logLevel?: LogLevel
  /**
   * Granular control for underlying bundler `logLevel`.
   *
   * If you set `logLevel` to '`silent` then the underline bundler will also be `silent`.
   *
   * @default both to 'warn'
   */
  bundlerLogLevel?: BundlerLogLevel
  /**
   * If set to 'production', then an optimized service worker bundle that
   * excludes debugging info will be produced. If not explicitly configured
   * here, the `process.env.NODE_ENV` value will be used, and failing that, it
   * will fall back to `'production'`.
   * @default "production"
   */
  mode?: string | null
  /**
   * The base url for the service worker web manifest entries build check.
   * @experimental
   * @default '/'
   */
  baseUrl?: string
  define?: Record<string, any>
  /**
   * This option with Rsbuild bundler will be ignored.
   * @see https://vite.dev/config/shared-options#envdir
   * @see https://vite.dev/guide/env-and-mode#env-files
   */
  envDir?: string | false
  /**
   * Defines the prefix for environment variables that will be exposed to your client code via `import.meta.env.`:
   * - Vite and Rolldown use `VITE_` by default.
   * - Rsbuild uses `PUBLIC_` by default.
   * @default VITE_ or PUBLIC_ depending on the bundler
   * @see https://vite.dev/config/shared-options#envdir
   * @see https://vite.dev/guide/env-and-mode#env-files
   * @see https://rsbuild.rs/guide/advanced/env-vars#public-variables
   */
  envPrefix?: string | string[]

  /**
   * Specifies the separator style used for code splitting chunk names, assets, and entries.
   * By default, Vite and Rolldown use the `dash (-)` separator:
   * - chunkFileNames: `[name]-[hash].js`
   * - assetFileNames: `[name]-[hash].[ext]`
   * - entryFileNames: `[name]-[hash].js` (Note: The main Service Worker entry won't include the `-[hash]`)
   *
   * Switching to `dot (.)` makes it easier to programmatically extract the `[hash]` from the filename
   * (e.g., in backend environments). Enabling this changes the naming patterns to:
   * - chunkFileNames: `[name].[hash].js`
   * - assetFileNames: `[name].[hash].[ext]`
   * - entryFileNames: `[name].[hash].js` (Note: The main Service Worker entry won't include the `.[hash]`)
   *
   * @default 'dash'
   */
  chunkNames?: 'dash' | 'dot'
  /**
   * Enables the generation of the build manifest specifically for the Service Worker structure.
   *
   * The manifest naming follows the same architectural strategy as the Service Worker assets:
   * - `sw-manifest.json`: When using a single Service Worker strategy or when `workboxRuntimeCompatible` is enabled.
   * - `sw-manifest-classic.json`: When using a dual Service Worker build for the classic variant, or when `workboxRuntimeCompatible` is disabled.
   * - `sw-manifest-module.json`: When using a dual Service Worker build for the module variant, or when `workboxRuntimeCompatible` is disabled.
   *
   * The generated files will be emitted to the `.vite-pwa` subfolder within the build output directory,
   * matching Vite's standard manifest structure (containing only `file`, `name`, `src`, `isEntry`, and `imports`).
   *
   * If using the Rsbuild bundler, the manifest will match its manifest structure.
   *
   * @see https://vite.dev/guide/backend-integration.html
   * @see https://rsbuild.rs/config/output/manifest#outputmanifest
   * @default false
   */
  manifest?: boolean
}

/**
 * Defines a custom code chunk group.
 * Receives the module ID (file path) and returns the desired chunk name
 * or undefined if the module should stay in the default bundle.
 *
 * @see https://rolldown.rs/reference/TypeAlias.CodeSplittingNameFunction#type-alias-codesplittingnamefunction
 */
export type CustomChunkCallback<B extends 'vite' | 'rolldown' | 'rsbuild'>
  = B extends 'vite'
    ? import('vite').Rolldown.CodeSplittingNameFunction
    : B extends 'rolldown'
      ? import('rolldown').CodeSplittingNameFunction
      : B extends 'rsbuild'
        ? import('@rsbuild/core').SplitChunksConfig['cacheGroups']
        : never

export type CustomAlias<B extends 'vite' | 'rolldown' | 'rsbuild'>
  = B extends 'vite'
    ? NonNullable<import('vite').Rolldown.InputOptions['resolve']>['alias']
    : B extends 'rolldown'
      ? NonNullable<import('rolldown').InputOptions['resolve']>['alias']
      : B extends 'rsbuild'
        ? NonNullable<import('@rsbuild/core').EnvironmentConfig['resolve']>['alias']
        : never

export interface BuildSWOptions<
  T extends SWType,
  B extends 'vite' | 'rolldown' | 'rsbuild' = 'vite',
> extends InjectManifestOptions, EnvironmentData {
  alias?: CustomAlias<B>
  /**
   * The type of the service worker.
   *
   * @default classic
   */
  swType?: T
  /**
   * Whether the runtime code for the Workbox library should be included in the
   * top-level service worker, or split into a separate file that needs to be
   * deployed alongside the service worker. Keeping the runtime separate means
   * that users will not have to re-download the Workbox code each time your
   * top-level service worker changes.
   * @default false
   */
  inlineWorkboxRuntime?: boolean
  /**
   * When using `classic` or `module` and splitting workbox runtime (inlineWorkboxRuntime set to false), this flag controls the
   * name of the `workbox-**.js` chunk:
   * - when true, workbox will generate the same old asset name `workbox-<hash>.js` using `hex`
   * - when false, workbox will generate `workbox-classic-<hash>.js` or `workbox-module-<hash>.js` with modern Vite/Rolldown hash.
   *
   * When using `classic-and-module` (dual build), the build will use modern Vite/Rolldown hash regardless of the value of this flag.
   *
   * @default true
   */
  workboxRuntimeCompatible?: boolean
  /**
   * Service worker target build.
   * @default undefined
   * @see https://vite.dev/config/build-options#build-target
   */
  target?: SWTarget
  /**
   * Should minify the output?
   * - when specified it is preserved
   * - true when sourcemap is not set to false or mode is set to production
   * - otherwise false
   */
  minify?: boolean
  /**
   * Custom chunks support.
   *
   * This allows splitting specific modules into separate files via a callback.
   *
   * When used in 'classic' mode, static imports will be automatically added to `importScripts`.
   *
   * @example
   * ```ts
   * customChunks: (moduleId) => {
   *   if (moduleId.includes('node_modules/dexie')) {
   *     return 'dexie-lib';
   *   }
   * }
   * ```
   * @experimental
   * @see https://rolldown.rs/reference/TypeAlias.CodeSplittingNameFunction#type-alias-codesplittingnamefunction
   */
  customChunks?: CustomChunkCallback<B>
  /**
   * Enables `workbox-swkit` logs in the SW build (debug only):
   * - replaces `process.env.NODE_ENV` with `development` inside `workbox-swkit` modules
   * - exposes `import.meta.env.ENABLE_SWKIT_LOGS` at define
   * It also enables `workbox-swkit` assertions and increases the bundle size.
   */
  enableSWKitLogs?: boolean
}

export type BuildGenerateSWOptions<T extends SWType> = GenerateSWOptions<T> & EnvironmentData
