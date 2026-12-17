/**
 * Raw-index helpers for a folder's child list.
 *
 * `folder.children` can contain app ids that no longer resolve to a
 * discovered app. Those entries are hidden from the modal grid, but every grid
 * index (data attributes, pending drag index, reorder arguments) must still
 * refer to the ORIGINAL `folder.children` array so reordering moves the right
 * child.
 */
export interface ResolvedFolderChild<App> {
  readonly app: App
  readonly rawIndex: number
}

export function resolveFolderChildren<App>(
  childIds: readonly string[],
  appsById: ReadonlyMap<string, App>,
): readonly ResolvedFolderChild<App>[] {
  const resolved: ResolvedFolderChild<App>[] = []
  for (let rawIndex = 0; rawIndex < childIds.length; rawIndex += 1) {
    const childId = childIds[rawIndex]
    if (childId === undefined) continue
    const app = appsById.get(childId)
    if (app !== undefined) resolved.push({ app, rawIndex })
  }
  return resolved
}

export function parseFolderChildIndex(value: string | null): number | null {
  if (value === null || !/^[0-9]+$/.test(value)) return null
  const parsed = Number.parseInt(value, 10)
  return Number.isSafeInteger(parsed) ? parsed : null
}

/**
 * The raw index a drag should reorder onto, or null when the hovered cell is
 * absent, out of range, or the child already being dragged.
 */
export function resolveReorderTargetIndex(
  hoveredRawIndex: number | null,
  currentRawIndex: number,
  childCount: number,
): number | null {
  if (hoveredRawIndex === null) return null
  if (!Number.isInteger(hoveredRawIndex)) return null
  if (hoveredRawIndex < 0 || hoveredRawIndex >= childCount) return null
  if (hoveredRawIndex === currentRawIndex) return null
  return hoveredRawIndex
}
