import fs from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { createRsbuild } from '@rsbuild/core'
import { it as base, describe, expect } from 'vitest'
import { RsbuildWorkboxPWAPlugin } from '../src/build/rsbuild'
import { createFixture } from './utils/rspack-utils'

const isWatchMode = process.env.VITEST_MODE === 'WATCH'

async function buildWithRsbuild(root: string, filenameHash: boolean) {
  const rsbuild = await createRsbuild({
    cwd: root,
    rsbuildConfig: {
      mode: 'production',
      source: {
        entry: {
          index: path.join(root, 'src/index.js'),
        },
      },
      output: {
        cleanDistPath: true,
        filenameHash,
        distPath: {
          root: 'dist',
          js: 'assets',
          css: 'assets',
        },
      },
      tools: {
        rspack: {
          plugins: [
            new RsbuildWorkboxPWAPlugin('generate-sw', {
              generateSW: {
                swDest: 'sw.js',
                swType: 'module',
                globPatterns: ['**/*.{js,css}'],
                inlineWorkboxRuntime: false,
                sourcemap: false,
                mode: 'development',
                logLevel: 'silent',
                bundlerLogLevel: { rsbuild: 'silent' },
              },
            }),
          ],
        },
      },
    },
  })

  const result = await rsbuild.build()
  try {
    return result.stats
  }
  finally {
    await result?.close?.()
  }
}

function extractPrecacheManifest(swContent: string) {
  const match = swContent.match(/precacheAndRoute\(\s*(\[[\s\S]*?\])\s*,/)
  expect(match, 'no se encontró precacheAndRoute manifest en sw.js').toBeTruthy()

  const normalized = match![1].replace(/\\"/g, '"')
  const entries: Array<{ url: string, revision: string | null }> = []

  for (const objMatch of normalized.matchAll(/\{[^{}]*\}/g)) {
    const block = objMatch[0]
    const urlMatch = block.match(/\burl\s*:\s*"([^"]+)"/)
    const revMatch = block.match(/\brevision\s*:\s*(null|"[^"]*")/)
    if (urlMatch && revMatch) {
      entries.push({
        url: urlMatch[1],
        revision: revMatch[1] === 'null' ? null : revMatch[1].slice(1, -1),
      })
    }
  }

  return entries
}

export const testRsbuild = base.extend<{
  sandbox: { root: string, dist: string }
}>({
  // eslint-disable-next-line no-empty-pattern
  sandbox: async ({}, use) => {
    await createFixture('rsbuild', use)
  },
}).skipIf(isWatchMode)

describe('rsbuild RsbuildWorkboxPWAPlugin (filenameHash)', () => {
  testRsbuild('sets revision to null when filenameHash is enabled', async ({ sandbox }) => {
    const stats = await buildWithRsbuild(sandbox.root, true)
    expect(stats?.hasErrors()).toBe(false)

    const swContent = await fs.readFile(path.join(sandbox.dist, 'sw.js'), 'utf8')

    const manifest = extractPrecacheManifest(swContent)
    expect(manifest).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          url: expect.stringMatching(/^assets\/index\.[a-z0-9]+\.js$/),
          revision: null,
        }),
      ]),
    )
  })

  testRsbuild('computes revision when filenameHash is disabled', async ({ sandbox }) => {
    const stats = await buildWithRsbuild(sandbox.root, false)
    expect(stats?.hasErrors()).toBe(false)

    const swContent = await fs.readFile(path.join(sandbox.dist, 'sw.js'), 'utf8')
    const manifest = extractPrecacheManifest(swContent)
    expect(manifest).toEqual(
      expect.arrayContaining([
        {
          url: 'assets/index.js',
          revision: expect.stringMatching(/^[a-f0-9]+$/),
        },
      ]),
    )
  })
})
