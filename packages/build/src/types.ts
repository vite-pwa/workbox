import type { BroadcastCacheUpdateOptions } from '@vite-pwa/workbox-swkit/broadcast-update/types'
import type { CacheableResponseOptions } from '@vite-pwa/workbox-swkit/cacheable-response/types'
import type { RouteHandler, RouteMatchCallback, WorkboxPlugin } from '@vite-pwa/workbox-swkit/core/types'
import type { ExpirationPluginOptions } from '@vite-pwa/workbox-swkit/expiration/types'
import type { Parallel } from '@vite-pwa/workbox-swkit/precaching/types'
import type { HTTPMethod } from '@vite-pwa/workbox-swkit/routing/types'
import type { QueueOptions } from '@vite-pwa/workbox-swkit/types'
import type { BundlerLogLevel } from './build/types'
import type { LogLevel } from './utils/constants'

/**
 * Service worker build target.
 * @default undefined
 * @see https://vite.dev/config/build-options#build-target
 */
export type SWTargets = 'baseline-widely-available' | 'esnext' | string | string[]
/**
 * Service worker build targets:
 * - when building the classic service worker, the default target will be `['chrome56', 'safari11', 'firefox60']`.
 * - when building the module service worker, the default target will be `baseline-widely-available`.
 *
 * When using legacy Vite (Vite < 8) or using Rolldown, `baseline-widely-available` will be transformed
 * to `esnext` (no transformation: check Rolldown [target](https://rolldown.rs/reference/InputOptions.transform#target)).
 *
 * For the Rsbuild bundler, only default targets are converted to Browserslist queries (`overrideBrowserslist`):
 * - `'baseline-widely-available'` → `'baseline widely available'` (https://rsbuild.rs/guide/advanced/browserslist#baseline-queries).
 * - `'esnext'` → `'baseline newly available'`.
 * - Browser version targets (`<browser><version>`, e.g. `chrome56`, `safari11`, `firefox60`) → `<browser> <version>` (e.g. `chrome 56`).
 * - Consumer-supplied targets are preserved and forwarded as-is to Browserslist (invalid queries such as `es2020` will fail the build).
 *
 * You can specify custom targets per service worker build.
 *
 * @see https://vite.dev/config/build-options#build-target
 * @see https://rolldown.rs/reference/InputOptions.transform#target
 * @see https://rsbuild.rs/guide/advanced/browserslist
 */
export type SWTarget = SWTargets | {
  /**
   * Classic service worker build target.
   */
  classic?: SWTargets
  /**
   * Module service worker build target.
   */
  module?: SWTargets
}

export interface ManifestEntry {
  integrity?: string
  revision: string | null
  url: string
}

export type StrategyName
  = | 'CacheFirst'
    | 'CacheOnly'
    | 'NetworkFirst'
    | 'NetworkOnly'
    | 'StaleWhileRevalidate'

export interface RuntimeCaching {
  /**
   * This determines how the runtime route will generate a response.
   * To use one of the built-in {@link workbox-strategies}, provide its name,
   * like `'NetworkFirst'`.
   * Alternatively, this can be a {@link workbox-core.RouteHandler} callback
   * function with custom response logic.
   */
  handler: RouteHandler | StrategyName
  /**
   * The HTTP method to match against. The default value of `'GET'` is normally
   * sufficient, unless you explicitly need to match `'POST'`, `'PUT'`, or
   * another type of request.
   * @default "GET"
   */
  method?: HTTPMethod
  options?: {
    /**
     * Configuring this will add a
     * {@link workbox-background-sync.BackgroundSyncPlugin} instance to the
     * {@link workbox-strategies} configured in `handler`.
     */
    backgroundSync?: {
      name: string
      options?: QueueOptions
    }
    /**
     * Configuring this will add a
     * {@link workbox-broadcast-update.BroadcastUpdatePlugin} instance to the
     * {@link workbox-strategies} configured in `handler`.
     */
    broadcastUpdate?: {
      options: BroadcastCacheUpdateOptions
    }
    /**
     * Configuring this will add a
     * {@link workbox-cacheable-response.CacheableResponsePlugin} instance to
     * the {@link workbox-strategies} configured in `handler`.
     */
    cacheableResponse?: CacheableResponseOptions
    /**
     * If provided, this will set the `cacheName` property of the
     * {@link workbox-strategies} configured in `handler`.
     */
    cacheName?: string | null
    /**
     * Configuring this will add a
     * {@link workbox-expiration.ExpirationPlugin} instance to
     * the {@link workbox-strategies} configured in `handler`.
     */
    expiration?: ExpirationPluginOptions
    /**
     * If provided, this will set the `networkTimeoutSeconds` property of the
     * {@link workbox-strategies} configured in `handler`. Note that only
     * `'NetworkFirst'` and `'NetworkOnly'` support `networkTimeoutSeconds`.
     */
    networkTimeoutSeconds?: number
    /**
     * Configuring this allows the use of one or more Workbox plugins that
     * don't have "shortcut" options (like `expiration` for
     * {@link workbox-expiration.ExpirationPlugin}). The plugins provided here
     * will be added to the {@link workbox-strategies} configured in `handler`.
     */
    plugins?: Array<WorkboxPlugin>
    /**
     * Configuring this will add a
     * {@link workbox-precaching.PrecacheFallbackPlugin} instance to
     * the {@link workbox-strategies} configured in `handler`.
     */
    precacheFallback?: {
      fallbackURL: string
    }
    /**
     * Enabling this will add a
     * {@link workbox-range-requests.RangeRequestsPlugin} instance to
     * the {@link workbox-strategies} configured in `handler`.
     */
    rangeRequests?: boolean
    /**
     * Configuring this will pass along the `fetchOptions` value to
     * the {@link workbox-strategies} configured in `handler`.
     */
    fetchOptions?: RequestInit
    /**
     * Configuring this will pass along the `matchOptions` value to
     * the {@link workbox-strategies} configured in `handler`.
     */
    matchOptions?: CacheQueryOptions
  }
  /**
   * This match criteria determines whether the configured handler will
   * generate a response for any requests that don't match one of the precached
   * URLs. If multiple `RuntimeCaching` routes are defined, then the first one
   * whose `urlPattern` matches will be the one that responds.
   *
   * This value directly maps to the first parameter passed to
   * {@link workbox-routing.registerRoute}. It's recommended to use a
   * {@link workbox-core.RouteMatchCallback} function for greatest flexibility.
   */
  urlPattern: RegExp | string | RouteMatchCallback
}

export interface ManifestTransformResult {
  manifest: Array<ManifestEntry & { size: number }>
  warnings?: Array<string>
}

export type ManifestTransform = (
  manifestEntries: Array<ManifestEntry & { size: number }>,
) => Promise<ManifestTransformResult> | ManifestTransformResult

export interface BasePartial {
  /**
   * A list of entries to be precached, in addition to any entries that are
   * generated as part of the build configuration.
   */
  additionalManifestEntries?: Array<string | ManifestEntry>
  /**
   * Async generator that yields additional entries to be preached.
   * runs **after** `additionalManifestEntries` and glob patterns, but **before** `manifestTransforms`
   * If the same URL appears more than once (e.g. from both static array and generator),
   * a warning will be logged and the duplicate will be skipped.
   */
  additionalManifestEntriesGenerator?: () => AsyncGenerator<string | ManifestEntry, undefined, void>
  /**
   * Assets that match this will be assumed to be uniquely versioned via their
   * URL, and exempted from the normal HTTP cache-busting that's done when
   * populating the precache. While not required, it's recommended that if your
   * existing build process already inserts a `[hash]` value into each filename,
   * you provide a RegExp that will detect that, as it will reduce the bandwidth
   * consumed when precaching.
   */
  dontCacheBustURLsMatching?: RegExp
  /**
   * One or more functions which will be applied sequentially against the
   * generated manifest. If `modifyURLPrefix` or `dontCacheBustURLsMatching` are
   * also specified, their corresponding transformations will be applied first.
   */
  manifestTransforms?: Array<ManifestTransform>
  /**
   * This value can be used to determine the maximum size of files that will be
   * precached. This prevents you from inadvertently precaching very large files
   * that might have accidentally matched one of your patterns.
   * @default 2097152
   */
  maximumFileSizeToCacheInBytes?: number
  /**
   * Should `maximumFileSizeToCacheInBytes` exceeded throw an error?.
   * @default true
   */
  throwMaximumFileSizeToCacheInBytes?: boolean

  /**
   * An object mapping string prefixes to replacement string values. This can be
   * used to, e.g., remove or add a path prefix from a manifest entry if your
   * web hosting setup doesn't match your local filesystem setup. As an
   * alternative with more flexibility, you can use the `manifestTransforms`
   * option and provide a function that modifies the entries in the manifest
   * using whatever logic you provide.
   *
   * Example usage:
   *
   * ```
   * // Replace a '/dist/' prefix with '/', and also prepend
   * // '/static' to every URL.
   * modifyURLPrefix: {
   *   '/dist/': '/',
   *   '': '/static',
   * }
   * ```
   */
  modifyURLPrefix?: {
    [key: string]: string
  }
  /**
   * When true, throw an error listing all duplicate precache entry URLs.
   * @default false
   */
  failOnDuplicateManifestEntries?: boolean
}

export type SWType = 'classic' | 'module' | 'classic-and-module'

export interface GeneratePartial<T extends SWType> {
  /**
   * The type of the service worker.
   *
   * @default classic
   */
  swType?: T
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
   * An optional ID to be prepended to cache names. This is primarily useful for
   * local development where multiple sites may be served from the same
   * `http://localhost:port` origin.
   */
  cacheId?: string | null
  /**
   * Whether or not Workbox should attempt to identify and delete any precaches
   * created by older, incompatible versions.
   * @default false
   */
  cleanupOutdatedCaches?: boolean
  /**
   * Whether or not the service worker should [start controlling](https://developers.google.com/web/fundamentals/primers/service-workers/lifecycle#clientsclaim)
   * any existing clients as soon as it activates.
   * @default false
   */
  clientsClaim?: boolean
  /**
   * If a navigation request for a URL ending in `/` fails to match a precached
   * URL, this value will be appended to the URL and that will be checked for a
   * precache match. This should be set to what your web server is using for its
   * directory index.
   */
  directoryIndex?: string | null
  /**
   * @default false
   */
  disableDevLogs?: boolean
  // We can't use the @default annotation here to assign the value via AJV, as
  // an Array<RegExp> can't be serialized into JSON.
  /**
   * Any search parameter names that match against one of the RegExp in this
   * array will be removed before looking for a precache match. This is useful
   * if your users might request URLs that contain, for example, URL parameters
   * used to track the source of the traffic. If not provided, the default value
   * is `[/^utm_/, /^fbclid$/]`.
   *
   */
  ignoreURLParametersMatching?: Array<RegExp>
  /**
   * A callback function that allows you to modify the URL of a precached asset
   * before it's looked up in the cache.
   */
  urlManipulation?: (options: { url: URL }) => URL[]
  /**
   * Controls parallel precaching of assets during service worker installation.
   * When enabled, assets are fetched concurrently up to `concurrency` at a time
   * instead of one by one.
   *
   * Limiting concurrency prevents net::ERR_INSUFFICIENT_RESOURCES errors in Chrome
   * and reduces bandwidth impact on the main app during service worker installation.
   * @see https://github.com/GoogleChrome/workbox/issues/2528
   *
   * Defaults: { enabled: false, concurrency: 5 }
   */
  parallel?: Parallel
  /**
   * Whether to clean up search parameters from URLs.
   * @default true
   */
  cleanURLs?: boolean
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
   * If set to 'production', then an optimized service worker bundle that
   * excludes debugging info will be produced. If not explicitly configured
   * here, the `process.env.NODE_ENV` value will be used, and failing that, it
   * will fall back to `'production'`.
   * @default "production"
   */
  mode?: string | null
  /**
   * If specified, all
   * [navigation requests](https://developers.google.com/web/fundamentals/primers/service-workers/high-performance-loading#first_what_are_navigation_requests)
   * for URLs that aren't precached will be fulfilled with the HTML at the URL
   * provided. You must pass in the URL of an HTML document that is listed in
   * your precache manifest. This is meant to be used in a Single Page App
   * scenario, in which you want all navigations to use common
   * [App Shell HTML](https://developers.google.com/web/fundamentals/architecture/app-shell).
   * @default null
   */
  navigateFallback?: string | null
  /**
   * An optional array of regular expressions that restricts which URLs the
   * configured `navigateFallback` behavior applies to. This is useful if only a
   * subset of your site's URLs should be treated as being part of a
   * [Single Page App](https://en.wikipedia.org/wiki/Single-page_application).
   * If both `navigateFallbackDenylist` and `navigateFallbackAllowlist` are
   * configured, the denylist takes precedent.
   *
   * Note*: These RegExps may be evaluated against every destination URL during
   * a navigation. Avoid using
   * [complex RegExps](https://github.com/GoogleChrome/workbox/issues/3077),
   * or else your users may see delays when navigating your site.
   */
  navigateFallbackAllowlist?: Array<RegExp>
  /**
   * An optional array of regular expressions that restricts which URLs the
   * configured `navigateFallback` behavior applies to. This is useful if only a
   * subset of your site's URLs should be treated as being part of a
   * [Single Page App](https://en.wikipedia.org/wiki/Single-page_application).
   * If both `navigateFallbackDenylist` and `navigateFallbackAllowlist` are
   * configured, the denylist takes precedent.
   *
   * Note*: These RegExps may be evaluated against every destination URL during
   * a navigation. Avoid using
   * [complex RegExps](https://github.com/GoogleChrome/workbox/issues/3077),
   * or else your users may see delays when navigating your site.
   */
  navigateFallbackDenylist?: Array<RegExp>
  /**
   * Whether or not to enable
   * [navigation preload](https://developers.google.com/web/tools/workbox/modules/workbox-navigation-preload)
   * in the generated service worker. When set to true, you must also use
   * `runtimeCaching` to set up an appropriate response strategy that will match
   * navigation requests, and make use of the preloaded response.
   * @default false
   */
  navigationPreload?: boolean
  /**
   * Controls whether or not to include support for
   * [offline Google Analytics](https://developers.google.com/web/tools/workbox/guides/enable-offline-analytics).
   * When `true`, the call to `workbox-google-analytics`'s `initialize()` will
   * be added to your generated service worker. When set to an `Object`, that
   * object will be passed in to the `initialize()` call, allowing you to
   * customize the behavior.
   * @default false
   */
  // offlineGoogleAnalytics?: boolean | GoogleAnalyticsInitializeOptions
  /**
   * When using Workbox's build tools to generate your service worker, you can
   * specify one or more runtime caching configurations. These are then
   * translated to {@link workbox-routing.registerRoute} calls using the match
   * and handler configuration you define.
   *
   * For all of the options, see the {@link workbox-build.RuntimeCaching}
   * documentation. The example below shows a typical configuration, with two
   * runtime routes defined:
   *
   * @example
   * runtimeCaching: [{
   *   urlPattern: ({url}) => url.origin === 'https://api.example.com',
   *   handler: 'NetworkFirst',
   *   options: {
   *     cacheName: 'api-cache',
   *   },
   * }, {
   *   urlPattern: ({request}) => request.destination === 'image',
   *   handler: 'StaleWhileRevalidate',
   *   options: {
   *     cacheName: 'images-cache',
   *     expiration: {
   *       maxEntries: 10,
   *     },
   *   },
   * }]
   */
  runtimeCaching?: Array<RuntimeCaching>
  /**
   * Whether to add an unconditional call to [`skipWaiting()`](https://developers.google.com/web/fundamentals/primers/service-workers/lifecycle#skip_the_waiting_phase)
   * to the generated service worker. If `false`, then a `message` listener will
   * be added instead, allowing client pages to trigger `skipWaiting()` by
   * calling `postMessage({type: 'SKIP_WAITING'})` on a waiting service worker.
   * @default false
   */
  skipWaiting?: boolean
  /**
   * Whether to create a sourcemap for the generated service worker files.
   * - `false`: No sourcemap will be generated.
   * - `true`: A separate sourcemap file will be generated.
   * - `inline`: The sourcemap will be appended to the output file as a data URL.
   * - `hidden`: A separate sourcemap file will be generated, but the link to the sourcemap (`//# sourceMappingURL` comment) will not be included in the output file.
   *
   * @default false
   */
  sourcemap?: boolean | 'hidden' | 'inline'
}

// This needs to be set when using GetManifest or InjectManifest, but is
// optional when using GenerateSW if runtimeCaching is also used. This is
// enforced via runtime validation, and needs to be documented.
export interface RequiredGlobDirectoryPartial {
  /**
   * The local directory you wish to match `globPatterns` against. The path is
   * relative to the current directory.
   */
  globDirectory: string
}

export interface OptionalGlobDirectoryPartial {
  /**
   * The local directory you wish to match `globPatterns` against. The path is
   * relative to the current directory.
   */
  globDirectory?: string
}

export interface GlobPartial {
  /**
   * Determines whether or not symlinks are followed when generating the
   * precache manifest. For more information, see the definition of `followSymbolicLinks`
   * in the `glob` [documentation](https://superchupu.dev/tinyglobby).
   * @default true
   */
  globFollow?: boolean
  /**
   * A set of patterns matching files to always exclude when generating the
   * precache manifest. For more information, see the definition of `ignore` in
   * the `glob` [documentation](https://superchupu.dev/tinyglobby).
   */
  globIgnores?: Array<string>
  /**
   * Files matching any of these patterns will be included in the precache
   * manifest. For more information, see the
   * [tinyglobby](https://superchupu.dev/tinyglobby).
   */
  globPatterns?: Array<string>
  /**
   * If true, an error reading a directory when generating a precache manifest
   * will cause the build to fail. If false, the problematic directory will be
   * skipped. For more information, see the definition of `strict` in the `glob`
   * [documentation](https://superchupu.dev/tinyglobby).
   * @default true
   */
  globStrict?: boolean
  /**
   * If a URL is rendered based on some server-side logic, its contents may
   * depend on multiple files or on some other unique string value. The keys in
   * this object are server-rendered URLs. If the values are an array of
   * strings, they will be interpreted as `glob` patterns, and the contents of
   * any files matching the patterns will be used to uniquely version the URL.
   * If used with a single string, it will be interpreted as unique versioning
   * information that you've generated for a given URL.
   */
  templatedURLs?: {
    [key: string]: string | Array<string>
  }
}

export interface InjectPartial {
  /**
   * @default 'info'
   */
  logLevel?: LogLevel
  /**
   * Granular control for underlying bundler `logLevel`.
   *
   * If you set `logLevel` to '`silent` then the underline bundler logLevel will also be `silent`.
   *
   * @default `{ rolldown: 'warn', vite: 'warn' }`
   */
  bundlerLogLevel?: BundlerLogLevel
  /**
   * The string to find inside of the `swSrc` file. Once found, it will be
   * replaced by the generated precache manifest.
   * Set it to `null` or `false` to disable injection point.
   *
   * **NOTE**: calling `injectManifest` directly with `injectionPoint` set to `null` or `false` will fail.
   *
   * @default "self.__WB_MANIFEST"
   */
  injectionPoint?: string | null | false
  /**
   * The path and filename of the service worker file that will be read during
   * the build process, relative to the current working directory.
   */
  swSrc: string
}

export interface RequiredSWDestPartial {
  /**
   * The path and filename of the service worker file that will be created by
   * the build process, relative to the current working directory. It must end
   * in '.js'.
   */
  swDest: string
}

export type GenerateSWOptions<T extends SWType> = BasePartial
  & GlobPartial
  & GeneratePartial<T>
  & RequiredSWDestPartial
  & OptionalGlobDirectoryPartial

export type GetManifestOptions = BasePartial
  & GlobPartial
  & RequiredGlobDirectoryPartial

export type InjectManifestOptions = BasePartial
  & GlobPartial
  & InjectPartial
  & RequiredSWDestPartial
  & RequiredGlobDirectoryPartial

export interface SelfDestroyingOptions {
  /**
   * The path and filename of the service worker file that will be created by
   * the build process, relative to the current working directory. It must end
   * in '.js'.
   */
  swDest: string | string[]
}

export interface GetManifestResult {
  count: number
  manifestEntries: Array<ManifestEntry>
  size: number
  warnings: Array<string>
}

export type BuildResult = Omit<GetManifestResult, 'manifestEntries'> & {
  filePaths: Array<string>
}
