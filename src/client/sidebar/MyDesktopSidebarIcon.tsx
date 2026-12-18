/**
 * Sidebar navigation glyph registered in `sidebar.panellist` (`id: 'my-desktop'`).
 * Carries `data-my-desktop-entry="true"` so the non-destructive sidebar stylesheet
 * preserves this row while hiding every sibling panel row and the More menu.
 */
import type React from 'react'

export interface MyDesktopSidebarIconProps {
  /** Requested square edge in pixels (16 expanded, 18 collapsed rail). */
  readonly size?: number
  /** Whether MyDesktop is the active central panel. */
  readonly active?: boolean
}

/**
 * Crisp 2×2 continuous-squircle MyDesktop icon matching DSH's native sidebar glyph
 * stroke weight, transitioning cleanly to solid-accent fill when active.
 */
export function MyDesktopSidebarIcon({
  size = 16,
  active = false,
}: MyDesktopSidebarIconProps): React.ReactElement {
  const strokeWidth = active ? 1.7 : 1.6
  return (
    <span
      data-my-desktop-entry="true"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: size,
        height: size,
        lineHeight: 0,
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <rect
          x="2.25"
          y="2.25"
          width="6.5"
          height="6.5"
          rx="2.1"
          fill={active ? 'currentColor' : 'none'}
          fillOpacity={active ? 0.92 : 0}
          stroke="currentColor"
          strokeWidth={strokeWidth}
        />
        <rect
          x="11.25"
          y="2.25"
          width="6.5"
          height="6.5"
          rx="2.1"
          fill={active ? 'currentColor' : 'none'}
          fillOpacity={active ? 0.52 : 0}
          stroke="currentColor"
          strokeWidth={strokeWidth}
        />
        <rect
          x="2.25"
          y="11.25"
          width="6.5"
          height="6.5"
          rx="2.1"
          fill={active ? 'currentColor' : 'none'}
          fillOpacity={active ? 0.52 : 0}
          stroke="currentColor"
          strokeWidth={strokeWidth}
        />
        <rect
          x="11.25"
          y="11.25"
          width="6.5"
          height="6.5"
          rx="2.1"
          fill={active ? 'currentColor' : 'none'}
          fillOpacity={active ? 0.92 : 0}
          stroke="currentColor"
          strokeWidth={strokeWidth}
        />
      </svg>
    </span>
  )
}
