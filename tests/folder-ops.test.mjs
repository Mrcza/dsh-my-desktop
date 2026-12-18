import test from 'node:test'
import assert from 'node:assert/strict'

import {
  CANONICAL_GRID_COLS,
  CANONICAL_GRID_ROWS,
  addAppToFolder,
  canMergeIntoTarget,
  dissolveSingleChildFolders,
  extractAppFromFolder,
  findAppInFolders,
  mergeAppsIntoFolder,
  renameFolder,
  reorderFolderChildren,
  validateLayoutInvariants,
} from '../src/shared/index.ts'

function app(id, col, row) {
  return { kind: 'app', itemId: `panel:${id}`, col, row }
}

function folder(id, title, col, row, children) {
  return { kind: 'folder', itemId: `folder:${id}`, title, col, row, children }
}

function widget(id, size, col, row) {
  return { kind: 'widget', itemId: `widget:demo:${id}`, widgetId: 'demo:w', size, col, row }
}

test('mergeAppsIntoFolder creates folder at exact target (col,row), removes dragged app, and prunes empty trailing page', () => {
  const layout = {
    version: 1,
    pages: [
      { id: 'page-1', items: [app('a', 2, 1), app('b', 0, 0)] },
      { id: 'page-2', items: [app('c', 0, 0)] },
    ],
  }

  const merged = mergeAppsIntoFolder(layout, 'panel:c', 'panel:a', '  Productivity  ', () => 'u1')
  assert.equal(validateLayoutInvariants(merged).valid, true)
  assert.equal(merged.pages.length, 1) // page-2 vacated and pruned!

  const created = merged.pages[0].items.find((i) => i.itemId === 'folder:u1')
  assert.deepEqual(created, {
    kind: 'folder',
    itemId: 'folder:u1',
    title: 'Productivity',
    col: 2,
    row: 1,
    children: ['panel:a', 'panel:c'],
  })
  assert.equal(merged.pages[0].items.some((i) => i.itemId === 'panel:a'), false)
  assert.equal(merged.pages[0].items.some((i) => i.itemId === 'panel:c'), false)
})

test('mergeAppsIntoFolder strictly rejects widgets, folders, self-merges, and unknown IDs', () => {
  const layout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          app('a', 0, 0),
          folder('f1', 'Tools', 1, 0, ['panel:x', 'panel:y']),
          widget('w1', '2x2', 2, 0),
        ],
      },
    ],
  }

  assert.equal(mergeAppsIntoFolder(layout, 'panel:a', 'panel:a', 'X', () => '1'), layout)
  assert.equal(mergeAppsIntoFolder(layout, 'widget:demo:w1', 'panel:a', 'X', () => '1'), layout)
  assert.equal(mergeAppsIntoFolder(layout, 'panel:a', 'widget:demo:w1', 'X', () => '1'), layout)
  assert.equal(mergeAppsIntoFolder(layout, 'folder:f1', 'panel:a', 'X', () => '1'), layout)
  assert.equal(mergeAppsIntoFolder(layout, 'panel:a', 'folder:f1', 'X', () => '1'), layout)
  assert.equal(mergeAppsIntoFolder(layout, 'panel:missing', 'panel:a', 'X', () => '1'), layout)

  assert.equal(canMergeIntoTarget(layout, 'panel:a', 'folder:f1'), 'add-to-folder')
  assert.equal(canMergeIntoTarget(layout, 'widget:demo:w1', 'folder:f1'), null)
  assert.equal(canMergeIntoTarget(layout, 'folder:f1', 'panel:a'), null)
  assert.equal(canMergeIntoTarget(layout, 'panel:x', 'folder:f1'), null) // already in f1
  assert.equal(canMergeIntoTarget(layout, 'panel:x', 'panel:a'), 'create-folder')
})

test('addAppToFolder appends deduplicated child, rejects widgets/folders, and dissolves 1-child source folder', () => {
  const layout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          folder('src', 'Source', 0, 0, ['panel:a', 'panel:b']),
          folder('dst', 'Dest', 1, 0, ['panel:c', 'panel:d']),
          app('e', 2, 0),
          widget('w1', '2x1', 3, 0),
        ],
      },
    ],
  }

  // Reject widget & folder into folder
  assert.equal(addAppToFolder(layout, 'widget:demo:w1', 'folder:dst'), layout)
  assert.equal(addAppToFolder(layout, 'folder:src', 'folder:dst'), layout)
  // Duplicate child is a clean no-op
  assert.equal(addAppToFolder(layout, 'panel:c', 'folder:dst'), layout)

  // Add desktop app e into dst
  const step1 = addAppToFolder(layout, 'panel:e', 'folder:dst')
  assert.equal(validateLayoutInvariants(step1).valid, true)
  const dst1 = step1.pages[0].items.find((i) => i.itemId === 'folder:dst')
  assert.deepEqual(dst1.children, ['panel:c', 'panel:d', 'panel:e'])
  assert.equal(step1.pages[0].items.some((i) => i.itemId === 'panel:e'), false)

  // Move panel:a from 2-child folder:src into folder:dst -> folder:src auto-dissolves to panel:b at (0,0)!
  const step2 = addAppToFolder(step1, 'panel:a', 'folder:dst')
  assert.equal(validateLayoutInvariants(step2).valid, true)
  assert.equal(step2.pages[0].items.some((i) => i.itemId === 'folder:src'), false)
  const dissolvedB = step2.pages[0].items.find((i) => i.itemId === 'panel:b')
  assert.deepEqual(dissolvedB, { kind: 'app', itemId: 'panel:b', col: 0, row: 0 })
  const dst2 = step2.pages[0].items.find((i) => i.itemId === 'folder:dst')
  assert.deepEqual(dst2.children, ['panel:c', 'panel:d', 'panel:e', 'panel:a'])
  assert.deepEqual(findAppInFolders(step2, 'panel:a'), {
    pageIndex: 0,
    folderId: 'folder:dst',
    childIndex: 3,
  })
})

test('renameFolder trims input and enforces non-empty fallback', () => {
  const layout = {
    version: 1,
    pages: [{ id: 'page-1', items: [folder('f1', 'Original', 0, 0, ['panel:a', 'panel:b'])] }],
  }

  const renamed = renameFolder(layout, 'folder:f1', '  Dev Tools  ')
  assert.equal(renamed.pages[0].items[0].title, 'Dev Tools')

  // Blank title retains existing title when no explicit fallback is given
  const blankKeep = renameFolder(renamed, 'folder:f1', '   ')
  assert.equal(blankKeep.pages[0].items[0].title, 'Dev Tools')

  // Blank title uses explicit fallback when supplied
  const blankFallback = renameFolder(renamed, 'folder:f1', '   ', '新建文件夹')
  assert.equal(blankFallback.pages[0].items[0].title, '新建文件夹')
})

test('reorderFolderChildren moves children deterministically and rejects invalid indices', () => {
  const layout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [folder('f1', 'Apps', 0, 0, ['panel:a', 'panel:b', 'panel:c', 'panel:d'])],
      },
    ],
  }

  const forward = reorderFolderChildren(layout, 'folder:f1', 0, 2)
  assert.deepEqual(forward.pages[0].items[0].children, ['panel:b', 'panel:c', 'panel:a', 'panel:d'])

  const backward = reorderFolderChildren(forward, 'folder:f1', 3, 1)
  assert.deepEqual(backward.pages[0].items[0].children, ['panel:b', 'panel:d', 'panel:c', 'panel:a'])

  assert.equal(reorderFolderChildren(layout, 'folder:f1', -1, 2), layout)
  assert.equal(reorderFolderChildren(layout, 'folder:f1', 0, 99), layout)
  assert.equal(reorderFolderChildren(layout, 'folder:f1', 1, 1), layout)
  assert.equal(reorderFolderChildren(layout, 'folder:f1', 0.5, 2), layout)
})

test('extractAppFromFolder places app onto desktop, reflows explicit drop target, and auto-dissolves 1-child folder', () => {
  const layout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          app('x', 0, 0),
          folder('f1', 'Tools', 1, 0, ['panel:a', 'panel:b', 'panel:c']),
        ],
      },
    ],
  }

  // Extract from 3-child folder without explicit dropTarget -> lands on next free slot (2,0)
  const step1 = extractAppFromFolder(layout, 'folder:f1', 'panel:c')
  assert.equal(validateLayoutInvariants(step1).valid, true)
  const f1 = step1.pages[0].items.find((i) => i.itemId === 'folder:f1')
  assert.deepEqual(f1.children, ['panel:a', 'panel:b'])
  const extractedC = step1.pages[0].items.find((i) => i.itemId === 'panel:c')
  assert.deepEqual({ col: extractedC.col, row: extractedC.row }, { col: 2, row: 0 })

  // Extract from remaining 2-child folder directly onto the folder's own (1,0) coordinate:
  // folder auto-dissolves to panel:a at (1,0), and extracted panel:b placed at (1,0) reflows panel:a cleanly!
  const step2 = extractAppFromFolder(step1, 'folder:f1', 'panel:b', {
    pageIndex: 0,
    col: 1,
    row: 0,
  })
  assert.equal(validateLayoutInvariants(step2).valid, true)
  assert.equal(step2.pages[0].items.some((i) => i.itemId === 'folder:f1'), false)
  assert.equal(step2.pages[0].items.length, 4)
  const placedB = step2.pages[0].items.find((i) => i.itemId === 'panel:b')
  assert.deepEqual({ col: placedB.col, row: placedB.row }, { col: 1, row: 0 })
})

test('extractAppFromFolder overflows onto a new page when source page is completely full', () => {
  const items = []
  let idx = 0
  for (let row = 0; row < CANONICAL_GRID_ROWS; row += 1) {
    for (let col = 0; col < CANONICAL_GRID_COLS; col += 1) {
      if (row === 0 && col === 0) {
        items.push(folder('f1', 'Full', 0, 0, ['panel:k1', 'panel:k2']))
      } else {
        items.push(app(`s${idx}`, col, row))
      }
      idx += 1
    }
  }
  const full = { version: 1, pages: [{ id: 'page-1', items }] }
  const extracted = extractAppFromFolder(full, 'folder:f1', 'panel:k2')

  assert.equal(validateLayoutInvariants(extracted).valid, true)
  assert.equal(extracted.pages.length, 2)
  assert.equal(extracted.pages[0].items.some((i) => i.itemId === 'folder:f1'), false)
  assert.deepEqual(extracted.pages[1].items, [{ kind: 'app', itemId: 'panel:k2', col: 0, row: 0 }])
})

test('dissolveSingleChildFolders dissolves 1-child folders, drops 0-child folders, and deduplicates children', () => {
  const malformed = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          folder('empty', 'Empty', 0, 0, []),
          folder('single', 'One', 1, 0, ['panel:solo']),
          folder('dup', 'Dup', 2, 0, ['panel:only', 'panel:only']),
          folder('valid', 'Valid', 3, 0, ['panel:a', 'panel:b', 'panel:a']),
        ],
      },
    ],
  }

  const normalized = dissolveSingleChildFolders(malformed)
  assert.equal(validateLayoutInvariants(normalized).valid, true)
  assert.deepEqual(normalized.pages[0].items, [
    { kind: 'app', itemId: 'panel:solo', col: 1, row: 0 },
    { kind: 'app', itemId: 'panel:only', col: 2, row: 0 },
    {
      kind: 'folder',
      itemId: 'folder:valid',
      title: 'Valid',
      col: 3,
      row: 0,
      children: ['panel:a', 'panel:b'],
    },
  ])
})
