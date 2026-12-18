import { describe, expect, it } from 'vitest'
import {
  createDefaultAuthConfig,
  createDefaultRequestTab,
  type Collection,
  type SavedRequest,
} from '../../types/relayapi'
import {
  buildSavedRequestFromTab,
  cloneImportedCollectionsWithFreshIds,
  createCollectionInList,
  createFolderInCollection,
  deleteCollectionInList,
  deleteFolderInCollection,
  deleteSavedRequestInCollections,
  duplicateSavedRequestInCollections,
  findSavedRequestLocation,
  renameCollectionInList,
  renameSavedRequestInCollections,
  saveRequestWithTarget,
  updateSavedRequestInCollections,
} from '../collections'

function makeSavedRequest(id: string, name: string): SavedRequest {
  return {
    id,
    name,
    method: 'GET',
    url: 'https://api.example.com/items',
    params: [],
    headers: [],
    body: '',
    auth: createDefaultAuthConfig(),
    testScript: '',
    useProxy: true,
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

function makeSampleCollections(): Collection[] {
  return [
    {
      id: 'col-1',
      name: 'Core API',
      requests: [makeSavedRequest('req-root-1', 'Get Status')],
      folders: [
        {
          id: 'folder-1',
          name: 'Users',
          requests: [makeSavedRequest('req-folder-1', 'List Users')],
        },
      ],
    },
  ]
}

describe('collections utilities', () => {
  it('builds a SavedRequest from a RequestTab', () => {
    const tab = createDefaultRequestTab({
      method: 'POST',
      url: 'https://api.example.com/users',
      body: '{"name":"Ada"}',
      testScript: 'pm.test("ok", () => {})',
      useProxy: false,
    })

    const saved = buildSavedRequestFromTab(tab, 'req-123', 'Create User')

    expect(saved.id).toBe('req-123')
    expect(saved.name).toBe('Create User')
    expect(saved.method).toBe('POST')
    expect(saved.url).toBe('https://api.example.com/users')
    expect(saved.body).toBe('{"name":"Ada"}')
    expect(saved.testScript).toBe('pm.test("ok", () => {})')
    expect(saved.useProxy).toBe(false)
    expect(typeof saved.updatedAt).toBe('string')
  })

  it('finds saved request locations in root and folders', () => {
    const collections = makeSampleCollections()

    expect(findSavedRequestLocation(collections, 'req-root-1', 'col-1', null)).toBe(true)
    expect(findSavedRequestLocation(collections, 'req-folder-1', 'col-1', 'folder-1')).toBe(true)
    expect(findSavedRequestLocation(collections, 'req-root-1', 'col-1', 'folder-1')).toBe(false)
    expect(findSavedRequestLocation(collections, 'missing', 'col-1', null)).toBe(false)
    expect(findSavedRequestLocation(collections, null, 'col-1', null)).toBe(false)
  })

  it('creates, renames, and deletes collections and folders immutably', () => {
    const initial = makeSampleCollections()

    const withNewCol = createCollectionInList(initial, 'Billing')
    expect(withNewCol).toHaveLength(2)
    expect(withNewCol[1].name).toBe('Billing')
    expect(initial).toHaveLength(1)

    const newColId = withNewCol[1].id
    const renamedCols = renameCollectionInList(withNewCol, newColId, 'Payments')
    expect(renamedCols[1].name).toBe('Payments')

    const withFolder = createFolderInCollection(renamedCols, newColId, 'Invoices')
    expect(withFolder[1].folders).toHaveLength(1)
    expect(withFolder[1].folders[0].name).toBe('Invoices')

    const folderId = withFolder[1].folders[0].id
    const withoutFolder = deleteFolderInCollection(withFolder, newColId, folderId)
    expect(withoutFolder[1].folders).toHaveLength(0)

    const withoutCol = deleteCollectionInList(withoutFolder, newColId)
    expect(withoutCol).toHaveLength(1)
  })

  it('updates, renames, duplicates, and deletes saved requests in root and folders', () => {
    const initial = makeSampleCollections()

    const updatedRoot = makeSavedRequest('req-root-1', 'Get Health')
    const afterUpdate = updateSavedRequestInCollections(
      initial,
      'col-1',
      null,
      updatedRoot
    )
    expect(afterUpdate[0].requests[0].name).toBe('Get Health')

    const afterRenameFolderReq = renameSavedRequestInCollections(
      afterUpdate,
      'col-1',
      'folder-1',
      'req-folder-1',
      'Fetch Users'
    )
    expect(afterRenameFolderReq[0].folders[0].requests[0].name).toBe('Fetch Users')

    const afterDupRoot = duplicateSavedRequestInCollections(
      afterRenameFolderReq,
      'col-1',
      null,
      'req-root-1'
    )
    expect(afterDupRoot[0].requests).toHaveLength(2)
    expect(afterDupRoot[0].requests[1].name).toBe('Get Health (Copy)')
    expect(afterDupRoot[0].requests[1].id).not.toBe('req-root-1')

    const afterDupFolder = duplicateSavedRequestInCollections(
      afterDupRoot,
      'col-1',
      'folder-1',
      'req-folder-1'
    )
    expect(afterDupFolder[0].folders[0].requests).toHaveLength(2)
    expect(afterDupFolder[0].folders[0].requests[1].name).toBe('Fetch Users (Copy)')

    const afterDeleteFolderReq = deleteSavedRequestInCollections(
      afterDupFolder,
      'col-1',
      'folder-1',
      'req-folder-1'
    )
    expect(afterDeleteFolderReq[0].folders[0].requests).toHaveLength(1)

    const afterDeleteRootReq = deleteSavedRequestInCollections(
      afterDeleteFolderReq,
      'col-1',
      null,
      'req-root-1'
    )
    expect(afterDeleteRootReq[0].requests).toHaveLength(1)
    expect(afterDeleteRootReq[0].requests[0].name).toBe('Get Health (Copy)')
  })

  it('saves requests to existing root, existing folder, new folder, and new collection targets', () => {
    const initial = makeSampleCollections()

    // Save into existing root
    const reqA = makeSavedRequest('req-a', 'Root Saved')
    const savedRoot = saveRequestWithTarget(initial, reqA, {
      name: 'Root Saved',
      collectionId: 'col-1',
      folderId: null,
    })
    expect(savedRoot.collectionId).toBe('col-1')
    expect(savedRoot.folderId).toBeNull()
    expect(savedRoot.collections[0].requests.some((r) => r.id === 'req-a')).toBe(true)

    // Move same request id into existing folder (deduplicates stale root copy)
    const movedToFolder = saveRequestWithTarget(savedRoot.collections, reqA, {
      name: 'Root Saved',
      collectionId: 'col-1',
      folderId: 'folder-1',
    })
    expect(movedToFolder.collectionId).toBe('col-1')
    expect(movedToFolder.folderId).toBe('folder-1')
    expect(movedToFolder.collections[0].requests.some((r) => r.id === 'req-a')).toBe(false)
    expect(
      movedToFolder.collections[0].folders[0].requests.some((r) => r.id === 'req-a')
    ).toBe(true)

    // Save into a new folder inside an existing collection
    const reqB = makeSavedRequest('req-b', 'Folder Created')
    const savedNewFolder = saveRequestWithTarget(movedToFolder.collections, reqB, {
      name: 'Folder Created',
      collectionId: 'col-1',
      folderId: null,
      newFolderName: 'Auth',
    })
    expect(savedNewFolder.collectionId).toBe('col-1')
    expect(savedNewFolder.folderId).toBeTruthy()
    const createdFolder = savedNewFolder.collections[0].folders.find(
      (f) => f.id === savedNewFolder.folderId
    )
    expect(createdFolder?.name).toBe('Auth')
    expect(createdFolder?.requests[0].id).toBe('req-b')

    // Save into a brand-new collection + brand-new folder
    const reqC = makeSavedRequest('req-c', 'Brand New')
    const savedNewCol = saveRequestWithTarget(savedNewFolder.collections, reqC, {
      name: 'Brand New',
      collectionId: '',
      folderId: null,
      newCollectionName: 'Notifications',
      newFolderName: 'Email',
    })
    expect(savedNewCol.collections).toHaveLength(2)
    expect(savedNewCol.collectionId).toBe(savedNewCol.collections[1].id)
    expect(savedNewCol.folderId).toBe(savedNewCol.collections[1].folders[0].id)
    expect(savedNewCol.collections[1].name).toBe('Notifications')
    expect(savedNewCol.collections[1].folders[0].name).toBe('Email')
    expect(savedNewCol.collections[1].folders[0].requests[0].id).toBe('req-c')
  })

  it('clones imported collections with fresh IDs for collections, folders, and requests', () => {
    const imported = makeSampleCollections()
    const cloned = cloneImportedCollectionsWithFreshIds(imported)

    expect(cloned).toHaveLength(1)
    expect(cloned[0].id).not.toBe(imported[0].id)
    expect(cloned[0].name).toBe(imported[0].name)
    expect(cloned[0].requests[0].id).not.toBe(imported[0].requests[0].id)
    expect(cloned[0].folders[0].id).not.toBe(imported[0].folders[0].id)
    expect(cloned[0].folders[0].requests[0].id).not.toBe(
      imported[0].folders[0].requests[0].id
    )
  })
})
