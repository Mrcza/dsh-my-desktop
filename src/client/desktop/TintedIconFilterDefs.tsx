/**
 * Hidden SVG `<defs>` providing Snell's Law curved-bevel optical refraction +
 * RGB chromatic dispersion filters (`refract-crystal`, `refract-balanced`,
 * `refract-hc`, `refract-preview`).
 *
 * Mounted once inside `MyDesktopView` when `iconStyle === 'tinted'`, with a
 * lightweight preview-only variant (`LiquidGlassPreviewFilterDefs`) mounted in
 * `SettingsSection` so standalone DSH Settings `mode="page"` gets live optical
 * refraction as well.
 *
 * Never uses `display: none` so Chromium keeps filter definitions active.
 */
import type React from 'react'
import { useId, useMemo } from 'react'
import type { IconGlassTone } from '../../shared/background.ts'
import {
  LIQUID_GLASS_PREVIEW_PRESET,
  LIQUID_GLASS_REFRACTION_PRESETS,
  buildLiquidGlassRefractionVars,
  getLiquidGlassDispersionScales,
  getLiquidGlassDisplacementMapDataUri,
  supportsSvgBackdropRefraction,
  type LiquidGlassRefractionPreset,
  type LiquidGlassRefractionVars,
} from '../../shared/liquid-glass-optics.ts'

export type TintedIconFilterVars = LiquidGlassRefractionVars

export interface TintedIconFilterIds {
  readonly prefix: string
  readonly vars: TintedIconFilterVars
  readonly supportsRefraction: boolean
}

export interface LiquidGlassPreviewFilterIds {
  readonly prefix: string
  readonly vars: Readonly<Record<'--lp-tint-refract-preview', string>>
  readonly supportsRefraction: boolean
}

const HIDDEN_SVG_STYLE: React.CSSProperties = {
  position: 'fixed',
  width: 0,
  height: 0,
  overflow: 'hidden',
  pointerEvents: 'none',
}

function sanitizeSvgIdPrefix(rawId: string, namespace: string): string {
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '')
  return `${namespace}-${safeId || 'default'}`
}

/**
 * Generates sanitized, CSS-safe SVG filter IDs and matching `--lp-tint-refract-*`
 * vars. Strips React 19 `useId()` delimiters (such as `«...»`) that break
 * unquoted `url(#...)`.
 */
export function useTintedIconFilterIds(): TintedIconFilterIds {
  const rawId = useId()
  return useMemo(() => {
    const prefix = sanitizeSvgIdPrefix(rawId, 'dsh-tint')
    const supportsRefraction = supportsSvgBackdropRefraction()
    return {
      prefix,
      supportsRefraction,
      vars: buildLiquidGlassRefractionVars(prefix),
    }
  }, [rawId])
}

/**
 * Lightweight filter ID hook for `SettingsSection` so its miniature `tinted`
 * crystal tiles refract even when `MyDesktopView` is not mounted.
 */
export function useLiquidGlassPreviewFilterIds(): LiquidGlassPreviewFilterIds {
  const rawId = useId()
  return useMemo(() => {
    const prefix = sanitizeSvgIdPrefix(rawId, 'dsh-tint-preview')
    const supportsRefraction = supportsSvgBackdropRefraction()
    return {
      prefix,
      supportsRefraction,
      vars: {
        '--lp-tint-refract-preview': `url(#${prefix}-${LIQUID_GLASS_PREVIEW_PRESET.filterSuffix})`,
      },
    }
  }, [rawId])
}

function LiquidGlassRefractionFilter({
  prefix,
  preset,
  mapDataUri,
}: {
  readonly prefix: string
  readonly preset: LiquidGlassRefractionPreset
  readonly mapDataUri: string
}): React.ReactElement {
  const scales = getLiquidGlassDispersionScales(preset)
  return (
    <filter
      id={`${prefix}-${preset.filterSuffix}`}
      x="0"
      y="0"
      width="1"
      height="1"
      filterUnits="objectBoundingBox"
      primitiveUnits="objectBoundingBox"
      colorInterpolationFilters="sRGB"
    >
      <feImage
        href={mapDataUri}
        x="0"
        y="0"
        width="1"
        height="1"
        preserveAspectRatio="none"
        result="dispMap"
      />
      <feGaussianBlur
        in="SourceGraphic"
        stdDeviation={preset.blurStdDev}
        edgeMode="duplicate"
        result="softSource"
      />
      <feColorMatrix
        in="softSource"
        type="matrix"
        values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0 1"
        result="opaqueSource"
      />
      <feDisplacementMap
        in="opaqueSource"
        in2="dispMap"
        scale={scales.r}
        xChannelSelector="R"
        yChannelSelector="G"
        result="dispR"
      />
      <feColorMatrix
        in="dispR"
        type="matrix"
        values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
        result="chanR"
      />
      <feDisplacementMap
        in="opaqueSource"
        in2="dispMap"
        scale={scales.g}
        xChannelSelector="R"
        yChannelSelector="G"
        result="dispG"
      />
      <feColorMatrix
        in="dispG"
        type="matrix"
        values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
        result="chanG"
      />
      <feDisplacementMap
        in="opaqueSource"
        in2="dispMap"
        scale={scales.b}
        xChannelSelector="R"
        yChannelSelector="G"
        result="dispB"
      />
      <feColorMatrix
        in="dispB"
        type="matrix"
        values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
        result="chanB"
      />
      <feComposite
        in="chanR"
        in2="chanG"
        operator="arithmetic"
        k1="0"
        k2="1"
        k3="1"
        k4="0"
        result="rg"
      />
      <feComposite
        in="rg"
        in2="chanB"
        operator="arithmetic"
        k1="0"
        k2="1"
        k3="1"
        k4="0"
        result="recombined"
      />
      <feColorMatrix
        in="recombined"
        type="saturate"
        values={String(preset.saturation)}
        result="vibrant"
      />
      <feComposite in="vibrant" in2="softSource" operator="in" />
    </filter>
  )
}

export interface TintedIconFilterDefsProps {
  readonly prefix: string
  readonly oklchHue?: number
  readonly iconGlassTone: IconGlassTone
  readonly includeRefraction?: boolean
}

export function TintedIconFilterDefs({
  prefix,
  includeRefraction = true,
}: TintedIconFilterDefsProps): React.ReactElement | null {
  const mapDataUri = useMemo(
    () => (includeRefraction ? getLiquidGlassDisplacementMapDataUri() : ''),
    [includeRefraction],
  )

  if (!includeRefraction) return null

  return (
    <svg aria-hidden="true" focusable="false" style={HIDDEN_SVG_STYLE}>
      <defs>
        {LIQUID_GLASS_REFRACTION_PRESETS.map((preset) => (
          <LiquidGlassRefractionFilter
            key={preset.id}
            prefix={prefix}
            preset={preset}
            mapDataUri={mapDataUri}
          />
        ))}
      </defs>
    </svg>
  )
}

export interface LiquidGlassPreviewFilterDefsProps {
  readonly prefix: string
}

/**
 * Lightweight hidden SVG `<defs>` mounting only the compact preview refraction
 * filter for standalone Settings surfaces.
 */
export function LiquidGlassPreviewFilterDefs({
  prefix,
}: LiquidGlassPreviewFilterDefsProps): React.ReactElement {
  const mapDataUri = useMemo(() => getLiquidGlassDisplacementMapDataUri(), [])
  return (
    <svg aria-hidden="true" focusable="false" style={HIDDEN_SVG_STYLE}>
      <defs>
        <LiquidGlassRefractionFilter
          prefix={prefix}
          preset={LIQUID_GLASS_PREVIEW_PRESET}
          mapDataUri={mapDataUri}
        />
      </defs>
    </svg>
  )
}
