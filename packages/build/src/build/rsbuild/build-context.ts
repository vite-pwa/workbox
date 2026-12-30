import type { SWType } from '../../types'
import type { Bundler } from '../builder/bundler-types'
import type { BuildGenerateSWOptions } from '../types'
import type {
  BaseContext,
  BuildContext,
  GenerateContext,
} from './internal-types'
import type { BuildServiceWorkerOptions } from './types'

function createBaseContext<
  B extends Bundler,
>(
  start: ReturnType<typeof performance.now>,
  bundler: B,
): BaseContext<B> {
  return {
    bundler,
    start,
    end: start,
    filePaths: [],
    tempFiles: [],
    tempFileWrites: [],
    builds: undefined!,
    originalEnvironmentData: undefined!,
    bundlerOptions: undefined!,
    classicBuild: undefined!,
    resolvedSWTargets: undefined!,
    warnings: {
      manifest: [],
      circular: [],
      customChunks: [],
    },
  }
}

export function createGenerateSWContext<
  T extends SWType,
>(
  buildStart: ReturnType<typeof performance.now>,
  options: BuildGenerateSWOptions<T>,
): GenerateContext<T> {
  return Object.assign(createBaseContext(buildStart, 'rsbuild'), {
    options,
  })
}

export function createBuildSWContext<
  T extends SWType,
>(
  buildStart: ReturnType<typeof performance.now>,
  options: BuildServiceWorkerOptions<T>,
): BuildContext<T> {
  return Object.assign(createBaseContext(buildStart, 'rsbuild'), {
    options,
    bundlerOptions: undefined!,
  })
}
