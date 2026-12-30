import type { SWType } from '../../types'
import type { GenerateContext } from './internal-types'
import { deepMergeObject } from '../../utils/utils'
import { validateGenerateSW } from '../../validation/validation-helper'
import { logPWAWorkboxResult } from '../builder/log-result'
import { prepareBundlerOptions } from '../builder/prepare-bundler-options'
import { prepareSWCode } from '../builder/prepare-sw-code'
import { runBundlerBuild } from '../builder/run-bundler-build'
import {
  extractOriginalEnvironmentData,
  prepareSWTargets,
  resolveSWNamesAndGlobIgnores,
} from '../builder/utils'

export async function internalGenerateSW<T extends SWType>(
  context: GenerateContext<T>,
  prepareBuilds: (context: GenerateContext<T>) => Promise<any>[],
) {
  const optionsWithDefaults = await validateGenerateSW(
    context.options,
  )

  // clone mode, baseUrl, envDir, envPrefix and define (GenerateSW doesn't have injectionOptions)
  context.originalEnvironmentData = extractOriginalEnvironmentData(
    context.options,
  )

  deepMergeObject(
    context.options,
    optionsWithDefaults,
  )

  const {
    classicSWSrc,
    classicSWChunkName,
    moduleSWSrc,
    moduleSWChunkName,
    swDest,
    classicSWDest,
    moduleSWDest,
  } = resolveSWNamesAndGlobIgnores(
    context.options,
    '',
    true,
  )

  const {
    target,
    chunkNames,
    manifest,
  } = context.options

  context.resolvedSWTargets = prepareSWTargets(
    target!,
  )

  const {
    count,
    size,
    warnings,
    swCode,
  } = await prepareSWCode(
    context.options,
    context.options.globDirectory,
  )

  const {
    builds,
    filePathsMap,
    classicCircularDependencies,
    moduleCircularDependencies,
  } = prepareBundlerOptions({
    mode: context.options.mode || 'production',
    swType: context.options.swType!,
    swSrc: '',
    swChunkName: '',
    swDest,
    classicSWDest,
    moduleSWDest,
    classicSWSrc: classicSWSrc!,
    classicSWChunkName: classicSWChunkName!,
    moduleSWSrc: moduleSWSrc!,
    moduleSWChunkName: moduleSWChunkName!,
    inlineWorkboxRuntime: context.options.inlineWorkboxRuntime,
    minify: context.options.minify!,
    manifestEntries: [],
    target: context.resolvedSWTargets,
    workboxRuntimeCompatible: context.options.workboxRuntimeCompatible!,
    generateSW: { swCode },
    originalEnvironmentData: context.originalEnvironmentData,
    chunkNames,
    manifest,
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

  logPWAWorkboxResult(
    context.bundler,
    'generateSW',
    buildResult,
    performance.now() - context.start,
    context.options.logLevel!,
    context.options.bundlerLogLevel!,
    circularDependencies,
  )

  return buildResult
}
