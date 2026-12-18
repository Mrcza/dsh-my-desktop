/**
 * Optional, lifecycle-safe bridge to DSH's `remote.pluginManager` namespace.
 *
 * Cordis guards nested remote namespaces behind an explicit inject of both
 * `remote` and `remote.pluginManager`. Reading `ctx.get('remote')?.pluginManager`
 * from an unscoped context throws:
 *
 *   cannot get property "remote.pluginManager" without inject
 *
 * This bridge declares that dependency on a child fiber (so MyDesktop still
 * loads when the Plugin Manager remote is absent or unauthorized), mirrors
 * the live namespace into a React-readable snapshot, and forwards
 * `plugin-manager/changed` notifications as immutable snapshot revisions.
 */
import type { DshClientContext, DshPluginManagerRemote } from '../dsh-types.ts'

/** Immutable snapshot consumed by `useSyncExternalStore`. */
export interface PluginManagerBridgeSnapshot {
  readonly pluginManager: DshPluginManagerRemote | undefined
  /** Monotonic notification counter; changes on availability and on every plugin-manager/changed event. */
  readonly revision: number
}

/** React-friendly handle to the optionally available Plugin Manager remote. */
export interface PluginManagerBridge {
  getSnapshot(): PluginManagerBridgeSnapshot
  subscribe(listener: () => void): () => void
  /** Permanently detach listeners; safe to call during plugin disposal. */
  dispose(): void
}

const EMPTY_SNAPSHOT: PluginManagerBridgeSnapshot = Object.freeze({
  pluginManager: undefined,
  revision: 0,
})

/**
 * Create and install the Plugin Manager remote bridge.
 *
 * The child `ctx.inject(['remote', 'remote.pluginManager'], ...)` fiber is
 * owned by the MyDesktop plugin fiber and unloads automatically with it.
 * @param ctx - Client Cordis context of the MyDesktop plugin.
 * @returns Snapshot handle for the discovery hook.
 */
export function createPluginManagerBridge(ctx: DshClientContext): PluginManagerBridge {
  let snapshot: PluginManagerBridgeSnapshot = EMPTY_SNAPSHOT
  let disposed = false
  const listeners = new Set<() => void>()

  const notify = (): void => {
    if (disposed) return
    for (const listener of [...listeners]) {
      try {
        listener()
      } catch (error) {
        console.error('[dsh-my-desktop] plugin-manager bridge listener failed:', error)
      }
    }
  }

  const publish = (pluginManager: DshPluginManagerRemote | undefined): void => {
    if (disposed) return
    if (snapshot.pluginManager === pluginManager && snapshot.revision > 0) return
    snapshot = Object.freeze({
      pluginManager,
      revision: snapshot.revision + 1,
    })
    notify()
  }

  const notifyChanged = (): void => {
    if (disposed) return
    snapshot = Object.freeze({
      pluginManager: snapshot.pluginManager,
      revision: snapshot.revision + 1,
    })
    notify()
  }

  ctx.inject(['remote', 'remote.pluginManager'], (scope) => {
    scope.effect(() => {
      if (disposed) return undefined
      const remote = scope.get('remote')
      // Both `remote` and `remote.pluginManager` are declared in this child
      // fiber's inject list, so Cordis permits this nested namespace read.
      const pluginManager = remote?.pluginManager
      publish(pluginManager)

      let disposeChanged: (() => void) | undefined
      try {
        if (remote && typeof remote.$on === 'function') {
          disposeChanged = remote.$on('plugin-manager/changed', notifyChanged)
        }
      } catch (error) {
        // Passive/non-answering clients reject forwarded-event subscriptions;
        // discovery still works, it simply refreshes on the next explicit load.
        console.warn('[dsh-my-desktop] plugin-manager change subscription unavailable:', error)
      }

      return () => {
        disposeChanged?.()
        publish(undefined)
      }
    }, 'my-desktop: plugin-manager remote bridge')
  })

  return {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      if (disposed) return () => {}
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    dispose: () => {
      if (disposed) return
      disposed = true
      listeners.clear()
      snapshot = EMPTY_SNAPSHOT
    },
  }
}
