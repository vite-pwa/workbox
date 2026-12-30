import type { BuildResult, SWType } from '../../types'
import type { BuildGenerateSWOptions } from '../types'
import type { GenerateContext } from './internal-types'
import { createGenerateSWContext } from './build-context'

function prepareRsbuildBuilds<T extends SWType>(
  context: GenerateContext<T>,
  options: BuildGenerateSWOptions<T>,
  prepareRsbuildBuild: typeof import('./build-utils')['prepareRsbuildBuild'],
): Promise<any>[] {
  const { logLevel: ll, bundlerLogLevel } = options
  const logLevel = ll === 'silent'
    ? 'silent'
    : bundlerLogLevel!.rsbuild!
  return context.builds.map((b) => {
    return prepareRsbuildBuild(Object.assign(b, {
      logLevel,
      sourcemap: options.sourcemap,
      generateSW: true,
    }))
  })
}

export async function generateSW<T extends SWType>(
  options: BuildGenerateSWOptions<T>,
): Promise<BuildResult> {
  const buildStart = performance.now()

  const [
    internalGenerateSW,
    prepareRsbuildBuild,
  ] = await Promise.all([
    import('./internal-generate-sw').then(({ internalGenerateSW }) => internalGenerateSW),
    import('./build-utils').then(({ prepareRsbuildBuild }) => prepareRsbuildBuild),
  ])

  return await internalGenerateSW(
    createGenerateSWContext(
      buildStart,
      options,
    ),
    context => prepareRsbuildBuilds(
      context,
      options,
      prepareRsbuildBuild,
    ),
  )
}
