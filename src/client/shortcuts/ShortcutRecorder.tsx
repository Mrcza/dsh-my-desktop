/**
 * Dedicated shortcut recorder, conflict confirmation dialog, and one-click
 * bidirectional Restore Defaults UI for `my-desktop.open`.
 *
 * Mirrors DSH's `packages/client/ui-shortcuts/src/client/Editor.tsx` capture
 * semantics (IME/AltGraph/Dead-key guards, macOS/Windows desktop 2-key chords,
 * `ctx.shortcuts.recording(true/false)` guaranteed cleanup), delegates conflict
 * classification & restoration planning to `src/shared/shortcut-restore.ts`,
 * and applies sequential `edit(op, revision)` transactions with fresh revisions.
 */
import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { classifyShortcutCandidate } from '../../shared/shortcut-restore.ts'
import {
  MY_DESKTOP_SHORTCUT_ID,
  type BindingIssue,
  type DisplacedShortcutRecord,
  type ShortcutBinding,
  type ShortcutConflictCandidate,
  type ShortcutModifier,
} from '../../shared/types.ts'
import type {
  DshShortcutCatalogEntry,
  DshShortcutConfigSnapshot,
  DshShortcutsService,
} from '../dsh-types.ts'
import type { MyDesktopTranslateFn } from '../i18n/index.ts'
import { useEscapeLayer } from '../a11y/useEscapeLayer.ts'
import { useFocusTrap } from '../a11y/useFocusTrap.ts'
import { formatShortcutKeys } from './shortcut-controller.ts'
import {
  commitShortcutBindingTransaction,
  restoreShortcutDefaultsTransaction,
} from './shortcut-transaction.ts'

export interface ShortcutRecorderProps {
  readonly shortcuts: DshShortcutsService | undefined
  readonly displacedShortcuts: readonly DisplacedShortcutRecord[]
  readonly onSaveDisplacedShortcuts: (
    records: readonly DisplacedShortcutRecord[],
  ) => void | boolean | Promise<void | boolean>
  /** Optional external toast dispatcher (e.g. MyDesktop desktop store toast). */
  readonly onNotify?: (message: string, tone?: 'info' | 'success' | 'error') => void
  readonly colorScheme?: 'light' | 'dark'
  readonly t: MyDesktopTranslateFn
}

interface PendingConflictPrompt {
  readonly candidate: ShortcutBinding
  readonly keysLabel: string
  readonly conflicts: readonly ShortcutConflictCandidate[]
}

interface LocalFeedback {
  readonly tone: 'error' | 'success' | 'info'
  readonly text: string
}

const EMPTY_CATALOG: readonly DshShortcutCatalogEntry[] = []
const FALLBACK_CONFIG: DshShortcutConfigSnapshot = {
  revision: '',
  sequence: 0,
  status: 'loading',
  error: null,
  usingDefaults: true,
}

const MODIFIER_CODE_RE = /^(Control|Alt|Shift|Meta)(Left|Right)$/u

function issueMessage(issue: BindingIssue, t: MyDesktopTranslateFn): string {
  switch (issue) {
    case 'reserved':
      return t('shortcut.invalidReserved')
    case 'unsupported-browser':
      return t('shortcut.invalidBrowser')
    case 'modifier-required':
      return t('shortcut.invalidModifier')
    case 'unsupported-key':
      return t('shortcut.invalidKey')
  }
}

const NOOP_SHORTCUT_UNSUBSCRIBE = (): void => {}
const getEmptyCatalog = (): readonly DshShortcutCatalogEntry[] => EMPTY_CATALOG
const getFallbackConfig = (): DshShortcutConfigSnapshot => FALLBACK_CONFIG

/**
 * Interactive shortcut recorder with conflict confirmation and bidirectional defaults restore.
 */
export function ShortcutRecorder({
  shortcuts,
  displacedShortcuts,
  onSaveDisplacedShortcuts,
  onNotify,
  colorScheme = 'dark',
  t,
}: ShortcutRecorderProps): React.ReactElement {
  const subscribeCatalog = useCallback(
    (listener: () => void) =>
      shortcuts ? shortcuts.catalog.subscribe(listener) : NOOP_SHORTCUT_UNSUBSCRIBE,
    [shortcuts],
  )
  const getCatalogSnapshot = useCallback(
    () => (shortcuts ? shortcuts.catalog.getSnapshot() : EMPTY_CATALOG),
    [shortcuts],
  )
  const subscribeConfig = useCallback(
    (listener: () => void) =>
      shortcuts ? shortcuts.config.subscribe(listener) : NOOP_SHORTCUT_UNSUBSCRIBE,
    [shortcuts],
  )
  const getConfigSnapshot = useCallback(
    () => (shortcuts ? shortcuts.config.getSnapshot() : FALLBACK_CONFIG),
    [shortcuts],
  )

  const catalog = useSyncExternalStore(subscribeCatalog, getCatalogSnapshot, getEmptyCatalog)
  const config = useSyncExternalStore(subscribeConfig, getConfigSnapshot, getFallbackConfig)

  const [isRecording, setIsRecording] = useState(false)
  const [busy, setBusy] = useState(false)
  const [livePreviewKeys, setLivePreviewKeys] = useState<readonly string[]>([])
  const [feedback, setFeedback] = useState<LocalFeedback | null>(null)
  const [pendingConflict, setPendingConflict] = useState<PendingConflictPrompt | null>(null)

  const mountedRef = useRef(true)
  const recordingActiveRef = useRef(false)
  const startingRecordingRef = useRef(false)
  const composingRef = useRef(false)
  const recordingKeyDownRef = useRef<((event: KeyboardEvent) => void) | null>(null)
  const busyRef = useRef(false)
  const toastTimerRef = useRef<number | null>(null)
  const recorderBtnRef = useRef<HTMLButtonElement | null>(null)
  const conflictRef = useRef<HTMLDivElement | null>(null)
  useFocusTrap(pendingConflict !== null, conflictRef)

  const selfEntry = catalog.find((row) => row.id === MY_DESKTOP_SHORTCUT_ID)
  const runtime = shortcuts?.runtime ?? 'web'
  const platform = shortcuts?.platform ?? 'macos'
  const desktopChords = runtime === 'desktop' && (platform === 'macos' || platform === 'windows')

  const showFeedback = useCallback(
    (text: string, tone: LocalFeedback['tone'], autoClearMs?: number): void => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current)
        toastTimerRef.current = null
      }
      if (mountedRef.current) {
        setFeedback({ text, tone })
      }
      if (tone !== 'error') {
        onNotify?.(text, tone)
      }
      if (autoClearMs && autoClearMs > 0) {
        toastTimerRef.current = window.setTimeout(() => {
          toastTimerRef.current = null
          if (mountedRef.current) {
            setFeedback((prev) => (prev?.text === text ? null : prev))
          }
        }, autoClearMs)
      }
    },
    [onNotify],
  )

  /** Idempotently release native accelerator suppression (`recording(false)`). */
  const stopRecording = useCallback(async (): Promise<void> => {
    const wasActive = recordingActiveRef.current
    recordingActiveRef.current = false
    if (mountedRef.current) {
      setIsRecording(false)
      setLivePreviewKeys([])
    }
    if (wasActive && shortcuts) {
      try {
        await shortcuts.recording(false)
      } catch {
        // Native window or bridge may already be disposed.
      }
    }
  }, [shortcuts])

  // Guarantee recording(false) and timer cleanup on unmount.
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current)
        toastTimerRef.current = null
      }
      if (recordingActiveRef.current && shortcuts) {
        recordingActiveRef.current = false
        void shortcuts.recording(false).catch(() => {
          // Ignore teardown error after window/bridge close.
        })
      }
    }
  }, [shortcuts])

  const commitBinding = useCallback(
    async (
      candidate: ShortcutBinding,
      conflicts: readonly ShortcutConflictCandidate[],
    ): Promise<void> => {
      if (!shortcuts || busyRef.current) return
      busyRef.current = true
      if (mountedRef.current) setBusy(true)
      try {
        await stopRecording()
        const outcome = await commitShortcutBindingTransaction({
          shortcuts,
          candidate,
          conflicts,
          displaced: displacedShortcuts,
          onSaveDisplacedShortcuts,
          selfCommandId: MY_DESKTOP_SHORTCUT_ID,
        })
        if (!outcome.ok) {
          if (outcome.rollbackFailures.length > 0) {
            console.warn('[dsh-my-desktop] shortcut rollback was incomplete:', outcome.rollbackFailures)
          }
          showFeedback(t('shortcut.saveFailed'), 'error')
          return
        }
        if (mountedRef.current) setPendingConflict(null)
        showFeedback(t('shortcut.saved'), 'success', 3600)
      } catch {
        showFeedback(t('shortcut.saveFailed'), 'error')
      } finally {
        busyRef.current = false
        if (mountedRef.current) setBusy(false)
      }
    },
    [shortcuts, stopRecording, displacedShortcuts, onSaveDisplacedShortcuts, showFeedback, t],
  )

  const handleCapturedCandidate = useCallback(
    (candidate: ShortcutBinding): void => {
      if (!shortcuts || busyRef.current) return
      let described: ReturnType<DshShortcutsService['describeBinding']>
      try {
        described = shortcuts.describeBinding(candidate)
      } catch {
        showFeedback(t('shortcut.invalidKey'), 'error')
        void stopRecording()
        return
      }

      const classification = classifyShortcutCandidate(
        described,
        shortcuts.catalog.getSnapshot(),
        shortcuts.fixedCatalog.getSnapshot(),
        MY_DESKTOP_SHORTCUT_ID,
      )

      switch (classification.kind) {
        case 'invalid':
          showFeedback(issueMessage(classification.issue, t), 'error')
          void stopRecording()
          return
        case 'fixed': {
          const names = classification.conflictLabels.join(' / ')
          showFeedback(t('shortcut.fixedError', { names }), 'error')
          void stopRecording()
          return
        }
        case 'editable-conflict': {
          const keysLabel = formatShortcutKeys(described.keys, shortcuts.platform)
          void stopRecording()
          if (mountedRef.current) {
            setFeedback(null)
            setPendingConflict({
              candidate,
              keysLabel,
              conflicts: classification.conflicts,
            })
          }
          return
        }
        case 'clear': {
          if (shortcuts.config.getSnapshot().status !== 'ready') {
            showFeedback(t('shortcut.saveFailed'), 'error')
            void stopRecording()
            return
          }
          void commitBinding(candidate, [])
          return
        }
      }
    },
    [shortcuts, showFeedback, stopRecording, commitBinding, t],
  )

  const captureHandlerRef = useRef(handleCapturedCandidate)
  captureHandlerRef.current = handleCapturedCandidate

  // Key capture listener active strictly while `isRecording === true`.
  useEffect(() => {
    if (!isRecording || !shortcuts || typeof document === 'undefined') return undefined

    let composing = false
    composingRef.current = false
    let dead = false
    let blocked = false
    let pending: ShortcutBinding | null = null
    const held = new Set<string>()

    const resetCapture = (): void => {
      composing = false
      composingRef.current = false
      pending = null
      held.clear()
      blocked = false
      dead = false
      if (mountedRef.current) setLivePreviewKeys([])
    }

    const onCompStart = (): void => {
      composing = true
      if (desktopChords) resetCapture()
      composingRef.current = true
    }
    const onCompEnd = (): void => {
      composing = false
      composingRef.current = false
    }

    const onKeyDown = (event: KeyboardEvent): void => {
      if (document.activeElement !== recorderBtnRef.current) return
      if (composing || event.isComposing || event.keyCode === 229 || event.getModifierState('AltGraph')) {
        if (desktopChords) resetCapture()
        return
      }

      // Allow bare Tab / Shift+Tab to move focus away cleanly and stop recording.
      if (
        event.key === 'Tab' &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.metaKey
      ) {
        resetCapture()
        void stopRecording()
        return
      }

      // Bare Esc cancels recording cleanly.
      if (
        event.key === 'Escape' &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.metaKey &&
        !event.shiftKey
      ) {
        event.preventDefault()
        event.stopPropagation()
        if (!event.repeat && !busyRef.current) {
          void stopRecording()
        }
        return
      }

      const commandDeadKey =
        runtime === 'web' &&
        platform === 'macos' &&
        event.code === 'KeyN' &&
        event.metaKey &&
        event.altKey &&
        !event.ctrlKey &&
        !event.shiftKey
      if (event.key === 'Dead' && !commandDeadKey) {
        if (desktopChords) resetCapture()
        dead = true
        return
      }
      if (dead) {
        dead = false
        return
      }

      event.preventDefault()
      event.stopPropagation()
      if (busyRef.current || event.repeat) return

      const modifiers: ShortcutModifier[] = []
      if (event.ctrlKey) modifiers.push('control')
      if (event.altKey) modifiers.push('alt')
      if (event.shiftKey) modifiers.push('shift')
      if (event.metaKey) modifiers.push('meta')

      if (MODIFIER_CODE_RE.test(event.code)) {
        if (desktopChords && pending !== null) {
          resetCapture()
        }
        return
      }

      if (desktopChords) {
        held.add(event.code)
        if (blocked) return
        if (held.size > 2) {
          blocked = true
          pending = null
          showFeedback(t('shortcut.invalidKey'), 'error')
          return
        }
      }

      try {
        const extraCodes = desktopChords ? [...held].filter((code) => code !== event.code) : []
        const rawCandidate: ShortcutBinding = {
          code: event.code,
          ...(extraCodes[0] !== undefined ? { secondCode: extraCodes[0] } : {}),
          modifiers,
        }
        const described = shortcuts.describeBinding(rawCandidate)
        if (described.issue !== null || described.binding === null) {
          pending = null
          blocked = desktopChords
          if (mountedRef.current) {
            setLivePreviewKeys([])
          }
          showFeedback(
            described.issue !== null ? issueMessage(described.issue, t) : t('shortcut.invalidKey'),
            'error',
          )
          return
        }
        pending = described.binding
        if (mountedRef.current) {
          setLivePreviewKeys(described.keys)
          setFeedback(null)
        }
      } catch {
        blocked = desktopChords
        pending = null
        showFeedback(t('shortcut.invalidKey'), 'error')
      }
    }

    const onKeyUp = (event: KeyboardEvent): void => {
      if (document.activeElement !== recorderBtnRef.current) return
      held.delete(event.code)
      if (desktopChords) {
        event.preventDefault()
        event.stopPropagation()
      }
      const modifierOfCode = event.code.replace(/(Left|Right)$/u, '').toLowerCase()
      const ready =
        pending !== null &&
        (pending.code === event.code ||
          pending.secondCode === event.code ||
          pending.modifiers.some((mod) => mod === modifierOfCode))
          ? pending
          : null

      if (ready !== null) {
        pending = null
        blocked = desktopChords
      }
      // macOS can omit character keyup while Meta is held.
      if (
        desktopChords &&
        (held.size === 0 || (platform === 'macos' && /^Meta(Left|Right)$/u.test(event.code)))
      ) {
        held.clear()
        blocked = false
      }
      if (ready !== null) {
        captureHandlerRef.current(ready)
      }
    }

    const onBlur = (): void => {
      resetCapture()
      void stopRecording()
    }

    const onFocusIn = (event: FocusEvent): void => {
      if (event.target !== recorderBtnRef.current) {
        resetCapture()
        void stopRecording()
      }
    }

    recordingKeyDownRef.current = onKeyDown
    document.addEventListener('compositionstart', onCompStart, true)
    document.addEventListener('compositionend', onCompEnd, true)
    document.addEventListener('keydown', onKeyDown, true)
    document.addEventListener('keyup', onKeyUp, true)
    document.addEventListener('focusin', onFocusIn, true)
    window.addEventListener('blur', onBlur)
    return () => {
      recordingKeyDownRef.current = null
      composingRef.current = false
      document.removeEventListener('compositionstart', onCompStart, true)
      document.removeEventListener('compositionend', onCompEnd, true)
      document.removeEventListener('keydown', onKeyDown, true)
      document.removeEventListener('keyup', onKeyUp, true)
      document.removeEventListener('focusin', onFocusIn, true)
      window.removeEventListener('blur', onBlur)
    }
  }, [isRecording, shortcuts, runtime, platform, desktopChords, stopRecording, showFeedback, t])

  // Register recording mode and conflict modal on the unified LIFO Escape stack
  // so parent drawers (e.g. SettingsDrawer) never close when Escape cancels recording
  // or dismisses the conflict modal.
  useEscapeLayer(isRecording, (event) => {
    if (composingRef.current) return true
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) {
      recordingKeyDownRef.current?.(event)
      return true
    }
    if (!event.repeat && !busyRef.current) {
      void stopRecording()
    }
    return true
  })

  useEscapeLayer(pendingConflict !== null, () => {
    if (!busyRef.current) {
      setPendingConflict(null)
    }
    return true
  })

  const handleStartRecording = async (): Promise<void> => {
    if (!shortcuts || busyRef.current || startingRecordingRef.current || recordingActiveRef.current) {
      return
    }
    startingRecordingRef.current = true
    setFeedback(null)
    setPendingConflict(null)
    try {
      await shortcuts.recording(true)
      if (!mountedRef.current) {
        void shortcuts.recording(false).catch(() => {})
        return
      }
      recordingActiveRef.current = true
      setIsRecording(true)
      recorderBtnRef.current?.focus({ preventScroll: true })
    } catch {
      recordingActiveRef.current = false
      if (mountedRef.current) setIsRecording(false)
      showFeedback(t('shortcut.saveFailed'), 'error')
    } finally {
      startingRecordingRef.current = false
    }
  }

  const handleRestoreDefaults = async (): Promise<void> => {
    if (!shortcuts || busyRef.current) return
    busyRef.current = true
    if (mountedRef.current) {
      setBusy(true)
      setPendingConflict(null)
    }
    try {
      await stopRecording()
      const currentCatalog = shortcuts.catalog.getSnapshot()
      const outcome = await restoreShortcutDefaultsTransaction({
        shortcuts,
        displaced: displacedShortcuts,
        onSaveDisplacedShortcuts,
        selfCommandId: MY_DESKTOP_SHORTCUT_ID,
      })
      if (!outcome.ok || outcome.ledgerStatus === 'failed') {
        if (outcome.rollbackFailures.length > 0) {
          console.warn('[dsh-my-desktop] shortcut rollback was incomplete:', outcome.rollbackFailures)
        }
        showFeedback(t('shortcut.saveFailed'), 'error')
        return
      }

      if (outcome.restoredCommandIds.length > 0) {
        const labelById = new Map(currentCatalog.map((row) => [row.id, row.label]))
        const restoredLabels = outcome.restoredCommandIds.map((id) => labelById.get(id) ?? id)
        showFeedback(
          t('shortcut.restoredWithDisplaced', { names: restoredLabels.join(' / ') }),
          'success',
          4800,
        )
      } else {
        showFeedback(t('shortcut.restored'), 'success', 3600)
      }
    } catch {
      showFeedback(t('shortcut.saveFailed'), 'error')
    } finally {
      busyRef.current = false
      if (mountedRef.current) setBusy(false)
    }
  }

  const currentKeys = selfEntry?.keys ?? []
  const canRestore = Boolean(selfEntry?.modified || displacedShortcuts.length > 0)
  const serviceReady = Boolean(shortcuts) && config.status === 'ready'

  const conflictLabelSummary = pendingConflict
    ? pendingConflict.conflicts.map((item) => item.label).join(' / ')
    : ''

  return (
    <div
      className="dsh-lp-shortcut-card"
      data-color-scheme={colorScheme}
      data-shortcut-modal={isRecording ? 'shortcut-edit' : undefined}
    >
      <div className="dsh-lp-shortcut-row">
        <div className="dsh-lp-shortcut-info">
          <div className="dsh-lp-shortcut-label">{t('shortcut.sectionTitle')}</div>
          <div className="dsh-lp-shortcut-desc">{t('shortcut.sectionDesc')}</div>
        </div>

        <div className="dsh-lp-shortcut-keycaps" aria-label={t('shortcut.current')}>
          {isRecording ? (
            <span className="dsh-lp-shortcut-recording-pill">
              {livePreviewKeys.length > 0
                ? formatShortcutKeys(livePreviewKeys, platform)
                : t('shortcut.recording')}
            </span>
          ) : currentKeys.length > 0 ? (
            currentKeys.map((token, index) => (
              <kbd
                key={`${token}-${index}`}
                className={token === '+' ? 'dsh-lp-kbd-sep' : 'dsh-lp-kbd'}
              >
                {token}
              </kbd>
            ))
          ) : (
            <span className="dsh-lp-shortcut-unassigned">{t('shortcut.unassigned')}</span>
          )}
        </div>
      </div>

      <div className="dsh-lp-shortcut-actions">
        <button
          ref={recorderBtnRef}
          type="button"
          className={
            isRecording
              ? 'dsh-lp-pill-btn dsh-lp-pill-btn--subtle is-recording'
              : 'dsh-lp-pill-btn dsh-lp-pill-btn--primary'
          }
          disabled={!isRecording && (!serviceReady || busy)}
          onBlur={() => {
            if (recordingActiveRef.current) {
              void stopRecording()
            }
          }}
          onClick={() => {
            if (isRecording) {
              void stopRecording()
            } else {
              void handleStartRecording()
            }
          }}
        >
          {isRecording ? t('shortcut.cancelRecording') : t('shortcut.change')}
        </button>

        <button
          type="button"
          className="dsh-lp-pill-btn dsh-lp-pill-btn--subtle"
          disabled={!serviceReady || busy || !canRestore}
          onClick={() => {
            void handleRestoreDefaults()
          }}
        >
          {t('shortcut.restoreDefaults')}
        </button>
      </div>

      {displacedShortcuts.length > 0 && (
        <div className="dsh-lp-shortcut-displaced-note">
          {t('shortcut.displacedNote', { count: displacedShortcuts.length })}
        </div>
      )}

      {feedback !== null && (
        <div
          className={`dsh-lp-inline-notice is-${feedback.tone}`}
          role={feedback.tone === 'error' ? 'alert' : 'status'}
        >
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Portaled viewport-centered confirmation dialog when recorded shortcut conflicts */}
      {pendingConflict !== null && typeof document !== 'undefined' && createPortal(
        <div
          className="dsh-lp-modal-backdrop is-conflict"
          data-color-scheme={colorScheme}
          role="presentation"
          onPointerDown={(event) => {
            if (event.target === event.currentTarget && !busy) {
              setPendingConflict(null)
            }
          }}
        >
          <div
            ref={conflictRef}
            className="dsh-lp-modal dsh-lp-conflict-modal"
            role="alertdialog"
            aria-modal="true"
            aria-label={t('shortcut.conflictTitle')}
            onClick={(event) => {
              event.stopPropagation()
            }}
          >
            <h3 className="dsh-lp-conflict-title">{t('shortcut.conflictTitle')}</h3>
            <p className="dsh-lp-conflict-body">
              {t('shortcut.conflictBody', {
                keys: pendingConflict.keysLabel,
                label: conflictLabelSummary,
              })}
            </p>
            <div className="dsh-lp-conflict-actions">
              <button
                type="button"
                className="dsh-lp-pill-btn dsh-lp-pill-btn--subtle"
                disabled={busy}
                onClick={() => {
                  setPendingConflict(null)
                }}
              >
                {t('shortcut.conflictCancel')}
              </button>
              <button
                type="button"
                className="dsh-lp-pill-btn dsh-lp-pill-btn--primary"
                disabled={busy}
                onClick={() => {
                  void commitBinding(pendingConflict.candidate, pendingConflict.conflicts)
                }}
              >
                {t('shortcut.conflictConfirm')}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  )
}
