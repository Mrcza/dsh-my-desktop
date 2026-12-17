import test from 'node:test'
import assert from 'node:assert/strict'

import {
  parseFolderChildIndex,
  resolveFolderChildren,
  resolveReorderTargetIndex,
} from '../src/client/desktop/folder-child-index.ts'
import { reorderFolderChildren } from '../src/shared/index.ts'

function folderLayout(children) {
  return {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'folder', itemId: 'folder:f', title: 'F', col: 0, row: 0, children },
        ],
      },
    ],
  }
}

test('resolveFolderChildren hides unresolved apps while preserving raw folder.children indices', () => {
  const appsById = new Map([
    ['app:a', { itemId: 'app:a', title: 'A' }],
    ['app:b', { itemId: 'app:b', title: 'B' }],
    ['app:c', { itemId: 'app:c', title: 'C' }],
  ])
  const resolved = resolveFolderChildren(['app:a', 'app:ghost', 'app:b', 'app:c'], appsById)
  assert.deepEqual(
    resolved.map(({ app, rawIndex }) => [app.itemId, rawIndex]),
    [
      ['app:a', 0],
      ['app:b', 2],
      ['app:c', 3],
    ],
  )
})

test('parseFolderChildIndex accepts only non-negative decimal integers', () => {
  assert.equal(parseFolderChildIndex('0'), 0)
  assert.equal(parseFolderChildIndex('12'), 12)
  assert.equal(parseFolderChildIndex(null), null)
  assert.equal(parseFolderChildIndex(''), null)
  assert.equal(parseFolderChildIndex('-1'), null)
  assert.equal(parseFolderChildIndex('1.5'), null)
  assert.equal(parseFolderChildIndex('2abc'), null)
  assert.equal(parseFolderChildIndex('abc'), null)
})

test('resolveReorderTargetIndex rejects missing, out-of-range, fractional and current indices', () => {
  assert.equal(resolveReorderTargetIndex(3, 2, 4), 3)
  assert.equal(resolveReorderTargetIndex(0, 2, 4), 0)
  assert.equal(resolveReorderTargetIndex(2, 2, 4), null)
  assert.equal(resolveReorderTargetIndex(null, 2, 4), null)
  assert.equal(resolveReorderTargetIndex(4, 2, 4), null)
  assert.equal(resolveReorderTargetIndex(-1, 2, 4), null)
  assert.equal(resolveReorderTargetIndex(1.5, 2, 4), null)
})

test('dragging a visible child onto another visible child reorders the correct raw children', () => {
  const children = ['app:a', 'app:ghost', 'app:b', 'app:c']
  const appsById = new Map([
    ['app:a', { itemId: 'app:a' }],
    ['app:b', { itemId: 'app:b' }],
    ['app:c', { itemId: 'app:c' }],
  ])
  const resolved = resolveFolderChildren(children, appsById)
  const dragged = resolved.find(({ app }) => app.itemId === 'app:b')
  const hovered = resolved.find(({ app }) => app.itemId === 'app:c')
  assert.ok(dragged && hovered)

  // Old code would have passed the filtered visible index (1 instead of 2).
  assert.notEqual(dragged.rawIndex, 1)
  const target = resolveReorderTargetIndex(hovered.rawIndex, dragged.rawIndex, children.length)
  assert.equal(target, 3)

  const next = reorderFolderChildren(folderLayout(children), 'folder:f', dragged.rawIndex, target)
  const folder = next.pages[0].items[0]
  assert.equal(folder.kind, 'folder')
  assert.deepEqual(folder.children, ['app:a', 'app:ghost', 'app:c', 'app:b'])
})

test('dragging the first visible child onto the last visible child moves raw index 0 to 3', () => {
  const children = ['app:a', 'app:ghost', 'app:b', 'app:c']
  const appsById = new Map([
    ['app:a', { itemId: 'app:a' }],
    ['app:b', { itemId: 'app:b' }],
    ['app:c', { itemId: 'app:c' }],
  ])
  const resolved = resolveFolderChildren(children, appsById)
  const dragged = resolved[0]
  const hovered = resolved[resolved.length - 1]
  const target = resolveReorderTargetIndex(hovered.rawIndex, dragged.rawIndex, children.length)
  assert.equal(target, 3)
  const next = reorderFolderChildren(folderLayout(children), 'folder:f', dragged.rawIndex, target)
  const folder = next.pages[0].items[0]
  assert.equal(folder.kind, 'folder')
  assert.deepEqual(folder.children, ['app:ghost', 'app:b', 'app:c', 'app:a'])
})
