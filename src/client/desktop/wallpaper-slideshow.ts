/**
 * Reactive ephemeral wallpaper & preset slideshow runtime for `dsh-my-desktop`.
 *
 * Coordinates live rotation across `MyDesktopView` and `WallpaperControls`
 * without writing to Host Config on every timer tick. Supports:
 * - Curated bundled wallpapers (`default`, `builtin-whale-chan`, `builtin-liang-wufeng`)
 * - Dynamic color/atmosphere presets (with optional palette cycling)
 * - Uploaded local library wallpapers (synced automatically with `WallpaperControls`)
 * - Pause / Resume, manual Skip ("Next now"), and direct Jump-to-ID
 * - Automatic pausing when desktop is inactive or browser tab is hidden
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import {
  WALLPAPER_API_PATH,
  type BackgroundConfig,
  type BackgroundPreset,
  type PresetPaletteId,
  type WallpaperLibraryItem,
  type WallpaperLibraryResponse,
  type WallpaperSlideshowSource,
} from '../../shared/types.ts'
import {
  CYCLABLE_PALETTE_IDS,
  advanceSlideshowStep,
  resolveSlideshowPlaylist,
} from '../../shared/preset-theme.ts'

export interface SlideshowRuntimeSnapshot {
  readonly active: boolean
  readonly source: WallpaperSlideshowSource | null
  readonly currentId: string | null
  readonly currentIndex: number
  readonly total: number
  readonly currentPalette: PresetPaletteId | null
  readonly paused: boolean
  readonly localLibrary: readonly WallpaperLibraryItem[]
  readonly localLibraryLoaded: boolean
}

type BusCommand =
  | { readonly kind: 'next' }
  | { readonly kind: 'jump'; readonly id: string }

interface BusInternal {
  snapshot: SlideshowRuntimeSnapshot
  readonly statusListeners: Set<() => void>
  readonly commandListeners: Set<(cmd: BusCommand) => void>
}

const INITIAL_SNAPSHOT: SlideshowRuntimeSnapshot = {
  active: false,
  source: null,
  currentId: null,
  currentIndex: 0,
  total: 0,
  currentPalette: null,
  paused: false,
  localLibrary: [],
  localLibraryLoaded: false,
}

const bus: BusInternal = {
  snapshot: INITIAL_SNAPSHOT,
  statusListeners: new Set(),
  commandListeners: new Set(),
}

function emitStatus(): void {
  for (const listener of [...bus.statusListeners]) {
    listener()
  }
}

function updateSnapshot(patch: Partial<SlideshowRuntimeSnapshot>): void {
  const prev = bus.snapshot
  const next: SlideshowRuntimeSnapshot = { ...prev, ...patch }
  if (
    prev.active === next.active &&
    prev.source === next.source &&
    prev.currentId === next.currentId &&
    prev.currentIndex === next.currentIndex &&
    prev.total === next.total &&
    prev.currentPalette === next.currentPalette &&
    prev.paused === next.paused &&
    prev.localLibrary === next.localLibrary &&
    prev.localLibraryLoaded === next.localLibraryLoaded
  ) {
    return
  }
  bus.snapshot = next
  emitStatus()
}

/** Shared ephemeral control bus connecting `MyDesktopView` and `WallpaperControls`. */
export const wallpaperSlideshowBus = {
  getSnapshot(): SlideshowRuntimeSnapshot {
    return bus.snapshot
  },
  subscribe(listener: () => void): () => void {
    bus.statusListeners.add(listener)
    return () => {
      bus.statusListeners.delete(listener)
    }
  },
  triggerNext(): void {
    for (const listener of [...bus.commandListeners]) {
      listener({ kind: 'next' })
    }
  },
  jumpToId(id: string): void {
    for (const listener of [...bus.commandListeners]) {
      listener({ kind: 'jump', id })
    }
  },
  togglePaused(): void {
    updateSnapshot({ paused: !bus.snapshot.paused })
  },
  setPaused(paused: boolean): void {
    updateSnapshot({ paused: Boolean(paused) })
  },
  notifyLibraryChanged(items: readonly WallpaperLibraryItem[]): void {
    updateSnapshot({
      localLibrary: items,
      localLibraryLoaded: true,
    })
  },
}

/** Subscribe to live slideshow status & library cache inside UI controls. */
export function useWallpaperSlideshowStatus(): SlideshowRuntimeSnapshot {
  return useSyncExternalStore(
    wallpaperSlideshowBus.subscribe,
    wallpaperSlideshowBus.getSnapshot,
    wallpaperSlideshowBus.getSnapshot,
  )
}

function libraryItemVersion(item: WallpaperLibraryItem): number {
  const ms = Date.parse(item.updatedAt)
  return Number.isFinite(ms) && ms > 0 ? Math.floor(ms) : 1
}

function parseLibraryPayload(raw: string): readonly WallpaperLibraryItem[] | null {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      (parsed as Partial<WallpaperLibraryResponse>).ok === true &&
      Array.isArray((parsed as Partial<WallpaperLibraryResponse>).items)
    ) {
      return (parsed as WallpaperLibraryResponse).items
    }
    return null
  } catch {
    return null
  }
}

export interface UseWallpaperSlideshowArgs {
  readonly config: BackgroundConfig
  readonly isDesktopActive: boolean
}

export interface UseWallpaperSlideshowResult {
  readonly activeBackground: BackgroundConfig
  readonly status: SlideshowRuntimeSnapshot
}

/**
 * Drive live wallpaper/preset slideshow playback over `config`, returning the
 * ephemeral `activeBackground` to render without persisting tick updates.
 */
export function useWallpaperSlideshow({
  config,
  isDesktopActive,
}: UseWallpaperSlideshowArgs): UseWallpaperSlideshowResult {
  const status = useWallpaperSlideshowStatus()
  const slideshow = config.slideshow
  const enabled = slideshow?.enabled === true
  const source = slideshow?.source ?? null
  const intervalSec = slideshow?.intervalSec ?? 300
  const order = slideshow?.order ?? 'sequential'
  const cyclePalettes = source === 'preset' && slideshow?.cyclePalettes === true
  const selectedIdsKey = slideshow?.selectedIds?.join(',') ?? ''

  const [documentHidden, setDocumentHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false,
  )

  useEffect(() => {
    if (typeof document === 'undefined') return undefined
    const onVisibilityChange = (): void => {
      setDocumentHidden(document.visibilityState === 'hidden')
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [])

  // Fetch local library once on demand when local slideshow is enabled and cache is empty.
  useEffect(() => {
    if (!enabled || source !== 'local' || status.localLibraryLoaded) return undefined
    if (typeof fetch !== 'function') return undefined
    const controller = new AbortController()
    let cancelled = false
    void fetch(`${WALLPAPER_API_PATH}?list=1`, {
      method: 'GET',
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) return
        const text = await res.text().catch(() => '')
        if (cancelled || controller.signal.aborted) return
        const items = parseLibraryPayload(text)
        if (items !== null) {
          wallpaperSlideshowBus.notifyLibraryChanged(items)
        }
      })
      .catch(() => {
        // Ignore offline/aborted transient errors.
      })
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [enabled, source, status.localLibraryLoaded])

  const playlist = useMemo(() => {
    if (!enabled || !slideshow) return []
    const localIds = status.localLibrary.map((item) => item.id)
    return resolveSlideshowPlaylist(slideshow, localIds)
  }, [enabled, slideshow?.source, selectedIdsKey, status.localLibrary])

  const playlistKey = playlist.join(',')

  const [currentIndex, setCurrentIndex] = useState(0)
  const [paletteIndex, setPaletteIndex] = useState(0)
  const [tickResetCounter, setTickResetCounter] = useState(0)

  const shuffleQueueRef = useRef<readonly number[]>([])
  const shuffleCursorRef = useRef(0)
  const currentIndexRef = useRef(currentIndex)
  currentIndexRef.current = currentIndex
  const playlistRef = useRef(playlist)
  playlistRef.current = playlist

  // Keep slide index valid when switching source or editing selectedIds.
  useEffect(() => {
    if (!enabled || playlist.length === 0) {
      setCurrentIndex(0)
      shuffleQueueRef.current = []
      shuffleCursorRef.current = 0
      return
    }
    const seedId =
      source === 'preset'
        ? config.preset
        : (config.wallpaperId ?? 'default')
    const matched = playlist.indexOf(seedId)
    const nextIdx = matched >= 0 ? matched : Math.min(currentIndexRef.current, playlist.length - 1)
    setCurrentIndex(nextIdx)
    shuffleQueueRef.current = []
    shuffleCursorRef.current = 0
  }, [enabled, source, playlistKey])

  const stepForward = (playlistLength: number): void => {
    if (playlistLength <= 1) return
    const result = advanceSlideshowStep({
      playlistLength,
      currentIndex: currentIndexRef.current,
      order,
      shuffleQueue: shuffleQueueRef.current,
      shuffleCursor: shuffleCursorRef.current,
    })
    shuffleQueueRef.current = result.shuffleQueue
    shuffleCursorRef.current = result.shuffleCursor
    setCurrentIndex(result.nextIndex)
    if (cyclePalettes) {
      setPaletteIndex((prev) => (prev + 1) % CYCLABLE_PALETTE_IDS.length)
    }
  }

  const stepRef = useRef(stepForward)
  stepRef.current = stepForward

  // Listen for manual next / jump commands from `WallpaperControls`.
  useEffect(() => {
    if (!enabled) return undefined
    const handleCommand = (cmd: BusCommand): void => {
      const list = playlistRef.current
      if (list.length === 0) return
      if (cmd.kind === 'next') {
        if (list.length === 1 && cyclePalettes) {
          setPaletteIndex((prev) => (prev + 1) % CYCLABLE_PALETTE_IDS.length)
        } else {
          stepRef.current(list.length)
        }
        setTickResetCounter((c) => c + 1)
        return
      }
      if (cmd.kind === 'jump') {
        const idx = list.indexOf(cmd.id)
        if (idx >= 0) {
          setCurrentIndex(idx)
          setTickResetCounter((c) => c + 1)
        }
      }
    }
    bus.commandListeners.add(handleCommand)
    return () => {
      bus.commandListeners.delete(handleCommand)
    }
  }, [enabled, cyclePalettes])

  // Auto-advance interval (paused when hidden, inactive, or user-paused).
  useEffect(() => {
    const canCycle = enabled && !status.paused && isDesktopActive && !documentHidden
    const hasMultiple = playlist.length >= 2 || (source === 'preset' && cyclePalettes)
    if (!canCycle || !hasMultiple) return undefined
    if (typeof window === 'undefined') return undefined

    const safeIntervalMs = Math.max(15_000, Math.floor(intervalSec * 1000))
    const timer = window.setInterval(() => {
      if (playlistRef.current.length >= 2) {
        stepRef.current(playlistRef.current.length)
      } else if (source === 'preset' && cyclePalettes) {
        setPaletteIndex((prev) => (prev + 1) % CYCLABLE_PALETTE_IDS.length)
      }
    }, safeIntervalMs)

    return () => {
      window.clearInterval(timer)
    }
  }, [enabled, status.paused, isDesktopActive, documentHidden, intervalSec, playlist.length, source, cyclePalettes, tickResetCounter])

  const safeIndex = playlist.length > 0 ? Math.min(currentIndex, playlist.length - 1) : 0
  const activeId = enabled && playlist.length > 0 ? playlist[safeIndex]! : null
  const activePalette: PresetPaletteId | null =
    enabled && source === 'preset' && cyclePalettes
      ? CYCLABLE_PALETTE_IDS[paletteIndex % CYCLABLE_PALETTE_IDS.length]!
      : null

  // Publish live status to `WallpaperControls`.
  useEffect(() => {
    if (!enabled) {
      updateSnapshot({
        active: false,
        source: null,
        currentId: null,
        currentIndex: 0,
        total: 0,
        currentPalette: null,
      })
      return
    }
    updateSnapshot({
      active: true,
      source,
      currentId: activeId,
      currentIndex: safeIndex,
      total: playlist.length,
      currentPalette: activePalette,
    })
  }, [enabled, source, activeId, safeIndex, playlist.length, activePalette])

  const activeBackground = useMemo<BackgroundConfig>(() => {
    if (!enabled || !activeId) return config

    if (source === 'curated') {
      return {
        ...config,
        mode: 'image',
        wallpaperId: activeId,
        imageVersion: 0,
      }
    }

    if (source === 'local') {
      const item = status.localLibrary.find((entry) => entry.id === activeId)
      if (!item) return config
      return {
        ...config,
        mode: 'image',
        wallpaperId: item.id,
        imageVersion: libraryItemVersion(item),
      }
    }

    // `source === 'preset'`
    return {
      ...config,
      mode: 'preset',
      preset: activeId as BackgroundPreset,
      ...(activePalette ? { presetPalette: activePalette } : {}),
    }
  }, [enabled, source, activeId, activePalette, status.localLibrary, config])

  return {
    activeBackground,
    status,
  }
}
