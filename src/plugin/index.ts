import path from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import { ArtifactBusStore } from '../core/store.js'
import { createTools } from './tools.js'

export const name = 'dsh-artifact-bus'
export const inject = ['tools']

export * from '../core/types.js'
export { ArtifactBusStore } from '../core/store.js'

export async function apply(ctx: Context): Promise<void> {
  const baseDir =
    process.env.DSH_ARTIFACT_BUS_HOME ??
    path.join(process.env.DSH_HOME ?? process.cwd(), 'storages', 'dsh-artifact-bus')
  const inputRoots = (process.env.DSH_ARTIFACT_BUS_INPUT_ROOTS ?? '')
    .split(path.delimiter)
    .map((entry) => entry.trim())
    .filter(Boolean)
  const maxArtifactBytes = process.env.DSH_ARTIFACT_BUS_MAX_BYTES
    ? Number(process.env.DSH_ARTIFACT_BUS_MAX_BYTES)
    : undefined
  const maxTotalBytes = process.env.DSH_ARTIFACT_BUS_MAX_TOTAL_BYTES
    ? Number(process.env.DSH_ARTIFACT_BUS_MAX_TOTAL_BYTES)
    : undefined

  const fiber = (ctx as { fiber?: { isDisposed?: boolean; uid?: number | null; signal?: AbortSignal } }).fiber
  if (fiber?.isDisposed || fiber?.signal?.aborted || fiber?.uid === null) return

  const bus = new ArtifactBusStore({
    baseDir,
    inputRoots,
    maxArtifactBytes: Number.isFinite(maxArtifactBytes) ? maxArtifactBytes : undefined,
    maxTotalBytes: Number.isFinite(maxTotalBytes) ? maxTotalBytes : undefined,
  })

  const host = ctx as unknown as {
    provide?: (key: string, value: unknown) => void
    tools?: { register: (tool: unknown) => (() => void) | void }
    effect?: (callback: () => (() => void) | void, label?: string) => void
  }

  if (typeof host.provide === 'function') {
    host.provide('perrylinkArtifactBus', bus)
  }

  const registerTools = () => {
    const disposers = createTools({ bus, fiberSignal: fiber?.signal }).map((tool) => host.tools?.register(tool))
    return () => {
      for (let i = disposers.length - 1; i >= 0; i -= 1) {
        const dispose = disposers[i]
        if (typeof dispose === 'function') dispose()
      }
    }
  }

  if (typeof host.effect === 'function') host.effect(registerTools, 'dsh-artifact-bus: tools')
  else registerTools()
}
