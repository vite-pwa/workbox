/* eslint-disable no-console */
import type { BuildResult } from '../../types'
import type { LogLevel } from '../../utils/constants'
import type { BundlerLogLevel } from '../types'
import type { Bundler } from './bundler-types'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { styleText } from 'node:util'
import pkg from '../../../package.json' with { type: 'json' }
import { warnStyle } from '../../utils/colors'
import { normalizePath } from '../../utils/resolve-sw-names'
import { collectVersionInfo } from './detector'
import { BundlerNames } from './utils'

const version = pkg.version

export function logPWAWorkboxResult(
  bundler: Bundler,
  strategy: string,
  buildResult: BuildResult,
  totalTime: number,
  logLevel: LogLevel,
  bundlersLogLevel: BundlerLogLevel,
  circularDependencies: string[],
  root: string = process.cwd(),
) {
  if (logLevel === 'silent')
    return

  const { count, size, filePaths, warnings } = buildResult

  const currentBundlerLogLevel = bundlersLogLevel[bundler] || 'info'

  console.info(`\n${styleText(['cyan', 'bold'], `Vite PWA v${version} [${collectVersionInfo(bundler, BundlerNames[bundler])}]`)}`)
  console.info(`${styleText('dim', 'strategy')}  ${styleText('magenta', strategy)}`)

  // Precaching Summary
  console.info(`${styleText('dim', 'precache')}  ${styleText('green', `${count} entries`)} ${styleText('dim', `(${(size / 1024).toFixed(2)} KiB)`)}`)

  if (currentBundlerLogLevel !== 'info' && currentBundlerLogLevel !== 'debug') {
    // Files generated table
    console.info(`\n${styleText('green', '✓')} files generated:`)

    // Single pass to collect data and calculate max lengths
    const { files, maxP, maxS } = filePaths.reduce((acc, fp) => {
      const np = normalizePath(path.relative(root, fp))
      const sizeStr = `${(fs.statSync(fp).size / 1024).toFixed(2)} kB`

      acc.files.push({ np, size: sizeStr })
      acc.maxP = Math.max(acc.maxP, np.length)
      acc.maxS = Math.max(acc.maxS, sizeStr.length)

      return acc
    }, { files: [] as { np: string, size: string }[], maxP: 0, maxS: 0 })

    for (const { np, size } of files) {
      const isMap = np.endsWith('.map')
      const line = `  ${np.padEnd(maxP)} ${size.padStart(maxS)}`

      if (isMap) {
        console.info(`${styleText('dim', line)} ${styleText('dim', '│ map')}`)
      }
      else {
        // We only bold the size for primary files
        console.info(`${styleText('dim', line.slice(0, maxP + 3))}${styleText('bold', line.slice(maxP + 3))}`)
      }
    }
  }

  // Warnings are always shown unless silent
  if (warnings && warnings.length > 0) {
    console.warn(warnStyle('yellow', `\n${warnStyle('bold', '[Vite PWA] Warnings:')}\n${warnings.join('\n')}\n`))
  }

  if (circularDependencies && circularDependencies.length > 0) {
    const isRsbuild = bundler === 'rsbuild'
    const bundlerLabel = isRsbuild ? BundlerNames.rsbuild : BundlerNames.rolldown
    const behaviorNote = isRsbuild
      ? `${bundlerLabel} keeps circular modules in separate split chunks instead of flattening them, which can affect runtime evaluation order,`
      : `${bundlerLabel} might attempt to flatten these modules, but due to the highly experimental nature`

    console.warn([
      `\n${warnStyle(['yellow', 'bold'], '[Vite PWA]')} ${warnStyle('yellow', 'Highly Experimental Warning:')}\n`,
      ...circularDependencies.map(message => `  ${warnStyle('yellow', message)}`),
      `  ${warnStyle(['yellow', 'bold'], 'Note:')} ${behaviorNote}`,
      ...(isRsbuild
        ? [`  and due to the highly experimental nature of custom chunks, ${warnStyle(['yellow', 'bold'], 'YOU MUST REVIEW')} the final asset outputs manually to verify everything is correct.`]
        : [`  of custom chunks, ${warnStyle(['yellow', 'bold'], 'YOU MUST REVIEW')} the final asset outputs manually to verify everything is correct.`]),
      `  ${warnStyle(['yellow', 'bold'], 'CRITICAL:')} Always thoroughly test the generated service worker in a local or staging environment`,
      `  before deploying this build to production!\n`,
    ].join('\n'))
  }

  console.info(`\n${styleText('green', `✓ built in ${totalTime.toFixed(4)}ms`)}`)
}
