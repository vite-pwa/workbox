import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { expect, it, vi } from 'vitest'
import { detectRolldown, detectVite } from '../src/build/builder/detector'

const { resolve } = vi.hoisted(() => ({ resolve: vi.fn() }))

vi.mock('node:module', () => ({
  findPackageJSON: undefined,
  createRequire: vi.fn(() => ({ resolve })),
}))

vi.mock('node:fs', () => ({ readFileSync: vi.fn() }))

it('resolves Vite from the detector when findPackageJSON is unavailable', async () => {
  resolve.mockReturnValueOnce('/mock/vite/package.json')
  vi.mocked(readFileSync).mockReturnValueOnce(JSON.stringify({ name: 'vite', version: '8.0.0' }))

  await expect(detectVite()).resolves.toBe(true)
  expect(createRequire).toHaveBeenCalledWith(new URL('../src/build/builder/detector.ts', import.meta.url).href)
  expect(resolve).toHaveBeenCalledWith('vite/package.json')
})

it('checks Vite+ when require.resolve cannot find standalone Rolldown', async () => {
  resolve.mockImplementationOnce(() => {
    throw Object.assign(new Error('Cannot find rolldown'), { code: 'MODULE_NOT_FOUND' })
  }).mockReturnValueOnce('/mock/vite/package.json')
  vi.mocked(readFileSync).mockReturnValueOnce(JSON.stringify({
    name: '@voidzero-dev/vite-plus-core',
    bundledVersions: { rolldown: '1.1.3' },
  }))

  await expect(detectRolldown()).resolves.toBe(true)
  expect(resolve).toHaveBeenCalledWith('rolldown/package.json')
  expect(resolve).toHaveBeenLastCalledWith('vite/package.json')
})
