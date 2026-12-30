import type { SWType } from '../../types'
import type { BuildContext } from './internal-types'
import { generateManifestEntries } from '../../utils/generate-manifest-entries'
import { deepMergeObject } from '../../utils/utils'
import { validateBuildSW } from '../../validation/build-validation-helper'
import { logPWAWorkboxResult } from '../builder/log-result'
import { prepareBundlerOptions } from '../builder/prepare-bundler-options'
import { runBundlerBuild } from '../builder/run-bundler-build'
import {
  extractOriginalEnvironmentData,
  prepareSWTargets,
  resolveSWNamesAndGlobIgnores,
} from '../builder/utils'

export async function internalBuildSW<T extends SWType>(
  context: BuildContext<T>,
  prepareBuilds: (context: BuildContext<T>) => Promise<any>[],
) {
  const optionsWithDefaults = await validateBuildSW(
    context.options,
    'rsbuild',
  )

  // clone mode, baseUrl, envDir, envPrefix, define and injectionPoint
  context.originalEnvironmentData = extractOriginalEnvironmentData(
    context.options,
  )

  deepMergeObject(
    context.options,
    optionsWithDefaults,
  )

  const {
    mode,
    workboxRuntimeCompatible,
    target,
    minify,
    chunkNames,
    manifest,
    enableSWKitLogs,
    ...injectManifest
  } = context.options

  context.resolvedSWTargets = prepareSWTargets(
    target!,
  )

  const {
    swSrc,
    swChunkName,
    swDest,
    classicSWDest,
    moduleSWDest,
  } = resolveSWNamesAndGlobIgnores(
    injectManifest,
    injectManifest.swSrc,
    false,
  )

  const {
    manifestEntries,
    warnings,
    count,
    size,
  } = await generateManifestEntries(
    injectManifest,
    // prevent manifest build when there is no injection point
    context.originalEnvironmentData.injectionPoint ? injectManifest.globDirectory! : undefined,
  )

  const {
    builds,
    filePathsMap,
    classicCircularDependencies,
    moduleCircularDependencies,
    classicSources,
    moduleSources,
  } = prepareBundlerOptions({
    mode: mode!,
    swType: context.options.swType!,
    swSrc,
    swChunkName,
    swDest,
    classicSWDest,
    moduleSWDest,
    classicSWSrc: '',
    classicSWChunkName: '',
    moduleSWSrc: '',
    moduleSWChunkName: '',
    inlineWorkboxRuntime: context.options.inlineWorkboxRuntime,
    minify: minify!,
    manifestEntries,
    target: context.resolvedSWTargets,
    workboxRuntimeCompatible: workboxRuntimeCompatible!,
    originalEnvironmentData: context.originalEnvironmentData,
    chunkNames,
    manifest,
    enableSWKitLogs,
  })

  context.builds = builds

  const buildResult = await runBundlerBuild(
    count,
    size,
    warnings,
    builds,
    filePathsMap,
    () => prepareBuilds(context),
  )

  // since the source code is the same, on dual build we pick classic ones
  const circularDependencies = classicCircularDependencies.length > 0
    ? classicCircularDependencies
    : moduleCircularDependencies
  // since the source code is the same, on dual build we pick classic ones
  const sources = classicSources.length > 0
    ? classicSources
    : moduleSources

  logPWAWorkboxResult(
    context.bundler,
    'buildSW',
    buildResult,
    performance.now() - context.start,
    context.options.logLevel!,
    context.options.bundlerLogLevel!,
    circularDependencies,
  )

  return Object.assign(
    {},
    buildResult,
    { sources },
  )
}
