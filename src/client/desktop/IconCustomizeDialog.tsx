/**
 * Per-app appearance customization modal: custom display name, 10 handcrafted
 * iPadOS squircle palettes (plus Auto deterministic mode), live preview, and
 * one-click reset to defaults.
 */
import type React from 'react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type {
  DiscoveredApp,
  IconOverride,
  IconOverridesMap,
} from '../../shared/types.ts'
import { ICON_PALETTE } from '../../shared/icon-palette.ts'
import type { RenderFactorySlotFn } from '../dsh-types.ts'
import type { MyDesktopTranslateFn } from '../i18n/index.ts'
import { useFocusTrap } from '../a11y/useFocusTrap.ts'
import { AppIconVisual } from './AppIconTile.tsx'

export interface IconCustomizeDialogProps {
  readonly app: DiscoveredApp | null
  readonly currentOverride: IconOverride | undefined
  readonly colorScheme: 'light' | 'dark'
  readonly isZh: boolean
  readonly t: MyDesktopTranslateFn
  readonly renderFactorySlot?: RenderFactorySlotFn
  /** Opener to return focus to on close when the context-menu item is gone. */
  readonly returnFocusRef?: React.RefObject<HTMLElement | null>
  readonly onSave: (itemId: string, override: IconOverride | null) => void
  readonly onClose: () => void
}

/**
 * Portaled frosted-glass dialog for customizing one app icon's title and backdrop swatch.
 */
export function IconCustomizeDialog({
  app,
  currentOverride,
  colorScheme,
  isZh,
  t,
  renderFactorySlot,
  returnFocusRef,
  onSave,
  onClose,
}: IconCustomizeDialogProps): React.ReactElement | null {
  const titleId = useId()
  const inputId = useId()
  const formRef = useRef<HTMLFormElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [nameDraft, setNameDraft] = useState('')
  const [paletteDraft, setPaletteDraft] = useState<string | undefined>(undefined)
  // Trap Tab inside the dialog, focus the name field first and restore focus
  // to the invoking app tile on close (with the hook's activeElement fallback).
  useFocusTrap(app !== null, formRef, { initialFocusRef: inputRef, restoreFocusRef: returnFocusRef })

  const appId = app?.itemId ?? null
  const currentOverrideRef = useRef(currentOverride)
  currentOverrideRef.current = currentOverride

  useEffect(() => {
    if (!appId) return
    const latestOverride = currentOverrideRef.current
    setNameDraft(latestOverride?.customTitle ?? '')
    setPaletteDraft(latestOverride?.paletteId)
    const timer = setTimeout(() => {
      const input = inputRef.current
      if (!input) return
      const active = document.activeElement
      // The focus trap already focuses the name field. If focus has since
      // moved to another control inside the dialog (Tab), never steal it back.
      if (active !== input && formRef.current?.contains(active)) return
      input.focus()
      input.select()
    }, 30)
    return () => {
      clearTimeout(timer)
    }
  }, [appId])

  useEffect(() => {
    if (!app) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [app, onClose])

  const previewOverrides = useMemo<IconOverridesMap>(() => {
    if (!app) return {}
    const trimmed = nameDraft.trim()
    if (!trimmed && !paletteDraft) return {}
    return {
      [app.itemId]: {
        ...(trimmed ? { customTitle: trimmed } : {}),
        ...(paletteDraft ? { paletteId: paletteDraft } : {}),
      },
    }
  }, [app, nameDraft, paletteDraft])

  if (!app || typeof document === 'undefined') return null

  const previewLabel = nameDraft.trim() || app.title

  const handleSubmit = (event: React.FormEvent): void => {
    event.preventDefault()
    const trimmed = nameDraft.trim()
    if (!trimmed && !paletteDraft) {
      onSave(app.itemId, null)
    } else {
      onSave(app.itemId, {
        ...(trimmed ? { customTitle: trimmed } : {}),
        ...(paletteDraft ? { paletteId: paletteDraft } : {}),
      })
    }
    onClose()
  }

  const handleReset = (): void => {
    onSave(app.itemId, null)
    onClose()
  }

  return createPortal(
    <div
      className="dsh-lp-modal-backdrop"
      data-color-scheme={colorScheme}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <form
        ref={formRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="dsh-lp-modal dsh-lp-customize-modal"
        data-color-scheme={colorScheme}
        onSubmit={handleSubmit}
      >
        <div className="dsh-lp-modal-header">
          <h2 id={titleId} className="dsh-lp-modal-title">
            {t('customize.title')}
          </h2>
          <button
            type="button"
            className="dsh-lp-icon-close-btn"
            aria-label={t('customize.cancel')}
            onClick={onClose}
          >
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">
              <path
                d="M4 4l8 8M12 4l-8 8"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <div className="dsh-lp-customize-preview">
          <AppIconVisual
            app={app}
            overrides={previewOverrides}
            renderFactorySlot={renderFactorySlot}
            variant="full"
          />
          <span className="dsh-lp-tile-label" style={{ maxWidth: 200 }}>
            {previewLabel}
          </span>
        </div>

        <div className="dsh-lp-field">
          <label htmlFor={inputId} className="dsh-lp-field-label">
            {t('customize.nameLabel')}
          </label>
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            className="dsh-lp-input"
            maxLength={80}
            value={nameDraft}
            placeholder={t('customize.namePlaceholder')}
            onChange={(event) => {
              setNameDraft(event.target.value)
            }}
          />
        </div>

        <div className="dsh-lp-field">
          <span className="dsh-lp-field-label">{t('customize.paletteLabel')}</span>
          <div className="dsh-lp-palette-grid" role="group" aria-label={t('customize.paletteLabel')}>
            <button
              type="button"
              className="dsh-lp-palette-swatch dsh-lp-palette-auto"
              aria-pressed={paletteDraft === undefined}
              title={t('customize.paletteAuto')}
              onClick={() => {
                setPaletteDraft(undefined)
              }}
            >
              {isZh ? '自动' : 'Auto'}
            </button>
            {ICON_PALETTE.map((swatch) => {
              const label = isZh ? swatch.labelZh : swatch.labelEn
              return (
                <button
                  key={swatch.id}
                  type="button"
                  className="dsh-lp-palette-swatch"
                  style={{ background: swatch.gradient }}
                  aria-label={label}
                  aria-pressed={paletteDraft === swatch.id}
                  title={label}
                  onClick={() => {
                    setPaletteDraft(swatch.id)
                  }}
                />
              )
            })}
          </div>
          {app.iconUrl && (
            <p className="dsh-lp-note">{t('customize.customIconNote')}</p>
          )}
        </div>

        <div className="dsh-lp-modal-actions">
          <button
            type="button"
            className="dsh-lp-pill-btn dsh-lp-pill-btn--ghost"
            onClick={handleReset}
          >
            {t('customize.reset')}
          </button>
          <div className="dsh-lp-modal-actions-end">
            <button type="button" className="dsh-lp-pill-btn dsh-lp-pill-btn--subtle" onClick={onClose}>
              {t('customize.cancel')}
            </button>
            <button type="submit" className="dsh-lp-pill-btn dsh-lp-pill-btn--primary">
              {t('customize.save')}
            </button>
          </div>
        </div>
      </form>
    </div>,
    document.body,
  )
}
