import type { InferOutput } from 'valibot'
import type { Bundler } from '../build/builder/bundler-types'
import type { BuildGenerateSWOptions } from '../build/types'
import type { SWType } from '../types'
import * as v from 'valibot'
import { AsyncBuildSWOptionsSchema } from './async-build-sw'
import { validateAsync } from './validation-helper'

export async function validateBuildSW<
  T extends SWType,
  BundlerOptions extends BuildGenerateSWOptions<T>,
>(
  options: BundlerOptions,
  bundler?: Bundler,
): Promise<InferOutput<typeof AsyncBuildSWOptionsSchema>> {
  const schema = v.pipeAsync(
    AsyncBuildSWOptionsSchema,
    v.forward(
      v.check(
        input => input.customChunks === undefined
          || (bundler === 'rsbuild'
            ? typeof input.customChunks !== 'function'
            : typeof input.customChunks === 'function'),
        bundler === 'rsbuild'
          ? 'customChunks must be a cache-groups object for Rsbuild'
          : 'customChunks must be a function for Vite and Rolldown',
      ),
      ['customChunks'],
    ),
  )
  return await validateAsync(schema, options, 'buildSW')
}
