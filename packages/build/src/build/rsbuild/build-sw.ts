import type { SWType } from '../../types'
import type { BuildWithSourcesResult } from '../types'
import type { BuildContext } from './internal-types'
import type { BuildServiceWorkerOptions, ServiceWorkerOptions } from './types'
import { createBuildSWContext } from './build-context'

async function prepareBuildSWPlugins(
  plugins: ServiceWorkerOptions['plugins'],
  swType: WorkerType,
  asyncFlatten: typeof import('../builder/utils')['asyncFlatten'],
): Promise<import('@rsbuild/core').RsbuildPlugins> {
  const pluginsFactoryResult = plugins ? plugins(swType) : []
  const pluginsArray = Array.isArray(pluginsFactoryResult)
    ? pluginsFactoryResult
    : [pluginsFactoryResult]
  return plugins ? await asyncFlatten(pluginsArray) : []
}

function prepareRsbuildBuilds<T extends SWType>(
  context: BuildContext<T>,
  options: BuildServiceWorkerOptions<T>,
  prepareRsbuildBuild: typeof import('./build-utils')['prepareRsbuildBuild'],
  asyncFlatten: typeof import('../builder/utils')['asyncFlatten'],
): Promise<any>[] {
  const { logLevel: ll, bundlerLogLevel } = options
  const logLevel = ll === 'silent'
    ? 'silent'
    : bundlerLogLevel!.rsbuild!
  const withCustomChunks = !!options.customChunks

  return context.builds.map(async (b) => {
    b.detectCircularDeps = withCustomChunks ? true : undefined
    return await prepareBuildSWPlugins(
      options.plugins,
      b.swType,
      asyncFlatten,
    ).then((plugins) => {
      return prepareRsbuildBuild(Object.assign(b, {
        customChunks: options.customChunks,
        logLevel,
        alias: options.alias,
        plugins,
        envPrefix: options.envPrefix,
        sourcemap: options.sourcemap,
        generateSW: false,
      }))
    })
  })
}

export async function buildSW<T extends SWType>(
  options: BuildServiceWorkerOptions<T>,
): Promise<BuildWithSourcesResult> {
  const buildStart = performance.now()

  const [
    internalBuildSW,
    prepareRsbuildBuild,
    asyncFlatten,
  ] = await Promise.all([
    import('./internal-build-sw').then(({ internalBuildSW }) => internalBuildSW),
    import('./build-utils').then(({ prepareRsbuildBuild }) => prepareRsbuildBuild),
    import('../builder/utils').then(({ asyncFlatten }) => asyncFlatten),
  ])

  return await internalBuildSW(
    createBuildSWContext(
      buildStart,
      options,
    ),
    context => prepareRsbuildBuilds(
      context,
      options,
      prepareRsbuildBuild,
      asyncFlatten,
    ),
  )
}
