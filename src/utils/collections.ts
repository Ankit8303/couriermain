import { v4 as uuidv4 } from 'uuid'
import type {
  Collection,
  CollectionFolder,
  RequestTab,
  SavedRequest,
  SaveRequestTarget,
} from '../types/relayapi'

export function buildSavedRequestFromTab(
  tab: RequestTab,
  id: string,
  name: string
): SavedRequest {
  return {
    id,
    name,
    method: tab.method,
    url: tab.url,
    params: tab.params,
    headers: tab.headers,
    body: tab.body,
    auth: tab.auth,
    testScript: tab.testScript,
    useProxy: tab.useProxy,
    updatedAt: new Date().toISOString(),
  }
}

export function findSavedRequestLocation(
  collections: Collection[],
  savedRequestId: string | null,
  collectionId: string | null,
  folderId: string | null
): boolean {
  if (!savedRequestId || !collectionId) return false
  const col = collections.find((c) => c.id === collectionId)
  if (!col) return false
  if (folderId) {
    const folder = col.folders.find((f) => f.id === folderId)
    return Boolean(folder?.requests.some((r) => r.id === savedRequestId))
  }
  return col.requests.some((r) => r.id === savedRequestId)
}

export function updateSavedRequestInCollections(
  collections: Collection[],
  collectionId: string,
  folderId: string | null,
  updatedReq: SavedRequest
): Collection[] {
  return collections.map((col) => {
    if (col.id !== collectionId) return col
    if (folderId) {
      return {
        ...col,
        folders: col.folders.map((folder) =>
          folder.id === folderId
            ? {
                ...folder,
                requests: folder.requests.map((r) =>
                  r.id === updatedReq.id ? updatedReq : r
                ),
              }
            : folder
        ),
      }
    }
    return {
      ...col,
      requests: col.requests.map((r) =>
        r.id === updatedReq.id ? updatedReq : r
      ),
    }
  })
}

export function saveRequestWithTarget(
  collections: Collection[],
  savedReq: SavedRequest,
  target: SaveRequestTarget
): { collections: Collection[]; collectionId: string; folderId: string | null } {
  let targetCollectionId = target.collectionId
  let targetFolderId = target.folderId

  // Remove any stale copy with the same id if moving/overwriting
  let nextCollections = collections.map((col) => ({
    ...col,
    requests: col.requests.filter((r) => r.id !== savedReq.id),
    folders: col.folders.map((folder) => ({
      ...folder,
      requests: folder.requests.filter((r) => r.id !== savedReq.id),
    })),
  }))

  if (target.newCollectionName) {
    const newColId = uuidv4()
    targetCollectionId = newColId
    let folders: CollectionFolder[] = []
    let requests: SavedRequest[] = []

    if (target.newFolderName) {
      const newFolderId = uuidv4()
      targetFolderId = newFolderId
      folders = [{ id: newFolderId, name: target.newFolderName, requests: [savedReq] }]
    } else {
      targetFolderId = null
      requests = [savedReq]
    }

    const newCol: Collection = {
      id: newColId,
      name: target.newCollectionName,
      requests,
      folders,
    }
    return {
      collections: [...nextCollections, newCol],
      collectionId: targetCollectionId,
      folderId: targetFolderId,
    }
  }

  nextCollections = nextCollections.map((col) => {
    if (col.id !== targetCollectionId) return col

    if (target.newFolderName) {
      const newFolderId = uuidv4()
      targetFolderId = newFolderId
      const newFolder: CollectionFolder = {
        id: newFolderId,
        name: target.newFolderName,
        requests: [savedReq],
      }
      return {
        ...col,
        folders: [...col.folders, newFolder],
      }
    }

    if (targetFolderId) {
      return {
        ...col,
        folders: col.folders.map((folder) =>
          folder.id === targetFolderId
            ? { ...folder, requests: [...folder.requests, savedReq] }
            : folder
        ),
      }
    }

    return {
      ...col,
      requests: [...col.requests, savedReq],
    }
  })

  return {
    collections: nextCollections,
    collectionId: targetCollectionId,
    folderId: targetFolderId,
  }
}

export function createCollectionInList(
  collections: Collection[],
  name: string
): Collection[] {
  return [...collections, { id: uuidv4(), name, requests: [], folders: [] }]
}

export function renameCollectionInList(
  collections: Collection[],
  id: string,
  name: string
): Collection[] {
  return collections.map((col) => (col.id === id ? { ...col, name } : col))
}

export function deleteCollectionInList(
  collections: Collection[],
  id: string
): Collection[] {
  return collections.filter((col) => col.id !== id)
}

export function createFolderInCollection(
  collections: Collection[],
  collectionId: string,
  name: string
): Collection[] {
  return collections.map((col) =>
    col.id === collectionId
      ? {
          ...col,
          folders: [...col.folders, { id: uuidv4(), name, requests: [] }],
        }
      : col
  )
}

export function deleteFolderInCollection(
  collections: Collection[],
  collectionId: string,
  folderId: string
): Collection[] {
  return collections.map((col) =>
    col.id === collectionId
      ? {
          ...col,
          folders: col.folders.filter((f) => f.id !== folderId),
        }
      : col
  )
}

export function deleteSavedRequestInCollections(
  collections: Collection[],
  collectionId: string,
  folderId: string | null,
  requestId: string
): Collection[] {
  return collections.map((col) => {
    if (col.id !== collectionId) return col
    if (folderId) {
      return {
        ...col,
        folders: col.folders.map((folder) =>
          folder.id === folderId
            ? {
                ...folder,
                requests: folder.requests.filter((r) => r.id !== requestId),
              }
            : folder
        ),
      }
    }
    return {
      ...col,
      requests: col.requests.filter((r) => r.id !== requestId),
    }
  })
}

function duplicateRequestInList(
  list: SavedRequest[],
  requestId: string
): SavedRequest[] {
  const idx = list.findIndex((r) => r.id === requestId)
  if (idx === -1) return list
  const source = list[idx]
  const copy: SavedRequest = {
    ...source,
    id: uuidv4(),
    name: `${source.name} (Copy)`,
    updatedAt: new Date().toISOString(),
  }
  return [...list.slice(0, idx + 1), copy, ...list.slice(idx + 1)]
}

export function duplicateSavedRequestInCollections(
  collections: Collection[],
  collectionId: string,
  folderId: string | null,
  requestId: string
): Collection[] {
  return collections.map((col) => {
    if (col.id !== collectionId) return col
    if (folderId) {
      return {
        ...col,
        folders: col.folders.map((folder) =>
          folder.id === folderId
            ? { ...folder, requests: duplicateRequestInList(folder.requests, requestId) }
            : folder
        ),
      }
    }
    return { ...col, requests: duplicateRequestInList(col.requests, requestId) }
  })
}

export function renameSavedRequestInCollections(
  collections: Collection[],
  collectionId: string,
  folderId: string | null,
  requestId: string,
  name: string
): Collection[] {
  return collections.map((col) => {
    if (col.id !== collectionId) return col
    if (folderId) {
      return {
        ...col,
        folders: col.folders.map((folder) =>
          folder.id === folderId
            ? {
                ...folder,
                requests: folder.requests.map((r) =>
                  r.id === requestId ? { ...r, name } : r
                ),
              }
            : folder
        ),
      }
    }
    return {
      ...col,
      requests: col.requests.map((r) =>
        r.id === requestId ? { ...r, name } : r
      ),
    }
  })
}

export function cloneImportedCollectionsWithFreshIds(
  imported: Collection[]
): Collection[] {
  return imported.map((col) => ({
    ...col,
    id: uuidv4(),
    requests: col.requests.map((r) => ({ ...r, id: uuidv4() })),
    folders: col.folders.map((f) => ({
      ...f,
      id: uuidv4(),
      requests: f.requests.map((r) => ({ ...r, id: uuidv4() })),
    })),
  }))
}
