/**
 * Workspace display-name resolution shared with DSH's sidebar conventions.
 *
 * Mirrors `workspaceDisplayTitle` from DSH's workspace-controller: a workspace
 * still carrying the automatic first-use title `default-workspace` reads as the
 * localized default name; every other stored title reads verbatim. The locale
 * fallback table mirrors DSH's `workspace.defaultName` common-namespace strings.
 */

export const DEFAULT_WORKSPACE_DIRECTORY = 'default-workspace'

const DEFAULT_WORKSPACE_NAMES: Readonly<Record<string, string>> = {
  de: 'Standardarbeitsbereich',
  en: 'Default workspace',
  es: 'Espacio de trabajo predeterminado',
  fr: 'Espace de travail par défaut',
  ja: 'デフォルトワークスペース',
  pt: 'Espaço de trabalho padrão',
  ru: 'Рабочая область по умолчанию',
  zh: '默认工作区',
}

/** Localized "default workspace" label for a locale id (e.g. `zh-CN`, `en-US`). */
export function defaultWorkspaceName(localeId: string | undefined): string {
  const primary = (localeId ?? 'en').toLowerCase().split(/[-_]/u)[0] ?? 'en'
  return DEFAULT_WORKSPACE_NAMES[primary] ?? DEFAULT_WORKSPACE_NAMES.en ?? 'Default workspace'
}

/**
 * Resolve the user-visible workspace title.
 * @param title - Stored workspace title (may be blank).
 * @param fallbackLabel - Path basename used only when the title is blank.
 * @param localeId - Active DSH locale id, used for the local default-name fallback.
 * @param localizedDefault - Optional host-provided `workspace.defaultName` translation.
 */
export function resolveWorkspaceDisplayTitle(
  title: string | undefined,
  fallbackLabel: string,
  localeId: string | undefined,
  localizedDefault?: string,
): string {
  const defaultName = localizedDefault?.trim() || defaultWorkspaceName(localeId)
  const trimmedTitle = title?.trim() ?? ''
  const candidate = trimmedTitle.length > 0 ? trimmedTitle : fallbackLabel.trim()
  return candidate === DEFAULT_WORKSPACE_DIRECTORY ? defaultName : candidate
}
