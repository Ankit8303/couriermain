import { useRef, useState } from 'react'
import type {
  Collection,
  HttpMethod,
  SavedRequest,
} from '../../types/relayapi'

export interface CollectionsTreeProps {
  collections: Collection[]
  activeSavedRequestId: string | null
  searchQuery: string
  onOpenSavedRequest: (req: SavedRequest, collectionId: string, folderId: string | null) => void
  onCreateCollection: (name: string) => void
  onRenameCollection: (id: string, name: string) => void
  onDeleteCollection: (id: string) => void
  onCreateFolder: (collectionId: string, name: string) => void
  onDeleteFolder: (collectionId: string, folderId: string) => void
  onDeleteSavedRequest: (collectionId: string, folderId: string | null, requestId: string) => void
  onDuplicateSavedRequest: (collectionId: string, folderId: string | null, requestId: string) => void
  onRenameSavedRequest: (
    collectionId: string,
    folderId: string | null,
    requestId: string,
    name: string
  ) => void
  onExportCollections: () => void
  onImportCollections: (jsonText: string) => { ok: boolean; error?: string }
}

function getMethodBadgeClass(method: HttpMethod | string): string {
  switch (method.toUpperCase()) {
    case 'GET':
      return 'text-green-700 bg-green-100'
    case 'POST':
      return 'text-blue-700 bg-blue-100'
    case 'PUT':
      return 'text-amber-700 bg-amber-100'
    case 'DELETE':
      return 'text-red-700 bg-red-100'
    case 'PATCH':
      return 'text-purple-700 bg-purple-100'
    default:
      return 'text-gray-700 bg-gray-100'
  }
}

const CollectionsTree = ({
  collections,
  activeSavedRequestId,
  searchQuery,
  onOpenSavedRequest,
  onCreateCollection,
  onRenameCollection,
  onDeleteCollection,
  onCreateFolder,
  onDeleteFolder,
  onDeleteSavedRequest,
  onDuplicateSavedRequest,
  onRenameSavedRequest,
  onExportCollections,
  onImportCollections,
}: CollectionsTreeProps) => {
  const [expandedCollections, setExpandedCollections] = useState<Record<string, boolean>>({})
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({})

  const [creatingCollection, setCreatingCollection] = useState(false)
  const [newCollectionName, setNewCollectionName] = useState('')

  const [renamingCollectionId, setRenamingCollectionId] = useState<string | null>(null)
  const [renameCollectionValue, setRenameCollectionValue] = useState('')

  const [creatingFolderForColId, setCreatingFolderForColId] = useState<string | null>(null)
  const [newFolderName, setNewFolderName] = useState('')

  const [renamingRequestKey, setRenamingRequestKey] = useState<string | null>(null)
  const [renameRequestValue, setRenameRequestValue] = useState('')

  const [importMessage, setImportMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const normalizedQuery = searchQuery.trim().toLowerCase()

  const toggleCollection = (id: string) => {
    setExpandedCollections((prev) => ({
      ...prev,
      [id]: !(prev[id] ?? true),
    }))
  }

  const toggleFolder = (id: string) => {
    setExpandedFolders((prev) => ({
      ...prev,
      [id]: !(prev[id] ?? true),
    }))
  }

  const handleCreateCollectionSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = newCollectionName.trim()
    if (!trimmed) return
    onCreateCollection(trimmed)
    setNewCollectionName('')
    setCreatingCollection(false)
  }

  const handleRenameCollectionSubmit = (e: React.FormEvent, id: string) => {
    e.preventDefault()
    const trimmed = renameCollectionValue.trim()
    if (!trimmed) return
    onRenameCollection(id, trimmed)
    setRenamingCollectionId(null)
    setRenameCollectionValue('')
  }

  const handleCreateFolderSubmit = (e: React.FormEvent, collectionId: string) => {
    e.preventDefault()
    const trimmed = newFolderName.trim()
    if (!trimmed) return
    onCreateFolder(collectionId, trimmed)
    setExpandedCollections((prev) => ({ ...prev, [collectionId]: true }))
    setNewFolderName('')
    setCreatingFolderForColId(null)
  }

  const handleRenameRequestSubmit = (
    e: React.FormEvent,
    collectionId: string,
    folderId: string | null,
    requestId: string
  ) => {
    e.preventDefault()
    const trimmed = renameRequestValue.trim()
    if (!trimmed) return
    onRenameSavedRequest(collectionId, folderId, requestId, trimmed)
    setRenamingRequestKey(null)
    setRenameRequestValue('')
  }

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    try {
      const text = await file.text()
      const result = onImportCollections(text)
      if (result.ok) {
        setImportMessage({ ok: true, text: `Imported collections from ${file.name}.` })
      } else {
        setImportMessage({ ok: false, text: result.error || 'Failed to import collections.' })
      }
    } catch (err) {
      setImportMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to read file.',
      })
    }
  }

  const matchesSavedRequest = (req: SavedRequest) => {
    if (!normalizedQuery) return true
    return (
      req.name.toLowerCase().includes(normalizedQuery) ||
      req.url.toLowerCase().includes(normalizedQuery) ||
      req.method.toLowerCase().includes(normalizedQuery)
    )
  }

  const renderSavedRequestRow = (
    req: SavedRequest,
    collectionId: string,
    folderId: string | null
  ) => {
    const rowKey = `${collectionId}:${folderId ?? 'root'}:${req.id}`
    const isActive = activeSavedRequestId === req.id
    const isRenaming = renamingRequestKey === rowKey

    if (isRenaming) {
      return (
        <form
          key={rowKey}
          onSubmit={(e) => handleRenameRequestSubmit(e, collectionId, folderId, req.id)}
          className="flex items-center gap-1 px-2 py-1"
        >
          <input
            type="text"
            value={renameRequestValue}
            onChange={(e) => setRenameRequestValue(e.target.value)}
            aria-label="Rename saved request"
            autoFocus
            className="flex-1 min-w-0 px-2 py-0.5 text-xs border border-gray-300 rounded bg-white focus:outline-none focus:border-black"
          />
          <button
            type="submit"
            className="px-1.5 py-0.5 text-[11px] bg-[#ed1c24] text-white rounded"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => setRenamingRequestKey(null)}
            className="px-1 py-0.5 text-[11px] text-gray-500 hover:text-black"
          >
            ✕
          </button>
        </form>
      )
    }

    return (
      <div
        key={rowKey}
        className={`group flex items-center justify-between gap-1 px-2 py-1.5 rounded text-xs cursor-pointer transition ${
          isActive
            ? 'bg-red-50 text-[#ed1c24] font-medium'
            : 'text-gray-700 hover:bg-gray-200/70'
        }`}
      >
        <button
          type="button"
          onClick={() => onOpenSavedRequest(req, collectionId, folderId)}
          className="flex items-center gap-1.5 min-w-0 flex-1 text-left"
        >
          <span
            className={`px-1 py-0.5 rounded font-mono text-[10px] font-semibold shrink-0 ${getMethodBadgeClass(
              req.method
            )}`}
          >
            {req.method}
          </span>
          <span className="truncate">{req.name}</span>
        </button>

        <div className="flex items-center gap-0.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition shrink-0">
          <button
            type="button"
            title="Rename request"
            aria-label={`Rename ${req.name}`}
            onClick={() => {
              setRenamingRequestKey(rowKey)
              setRenameRequestValue(req.name)
            }}
            className="px-1 py-0.5 text-[11px] text-gray-500 hover:text-black rounded"
          >
            ✎
          </button>
          <button
            type="button"
            title="Duplicate request"
            aria-label={`Duplicate ${req.name}`}
            onClick={() => onDuplicateSavedRequest(collectionId, folderId, req.id)}
            className="px-1 py-0.5 text-[11px] text-gray-500 hover:text-black rounded"
          >
            ⧉
          </button>
          <button
            type="button"
            title="Delete request"
            aria-label={`Delete ${req.name}`}
            onClick={() => onDeleteSavedRequest(collectionId, folderId, req.id)}
            className="px-1 py-0.5 text-[11px] text-gray-400 hover:text-red-600 rounded"
          >
            ✕
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="px-2.5 py-2 border-b border-gray-200 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            setCreatingCollection((prev) => !prev)
            setNewCollectionName('')
          }}
          className="text-xs font-medium text-[#ed1c24] hover:underline"
        >
          + New Collection
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onExportCollections}
            className="px-2 py-1 text-[11px] border border-gray-300 rounded bg-white text-gray-700 hover:border-black transition"
          >
            Export
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2 py-1 text-[11px] border border-gray-300 rounded bg-white text-gray-700 hover:border-black transition"
          >
            Import
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFileChange}
            aria-label="Import collections JSON file"
            className="hidden"
          />
        </div>
      </div>

      {importMessage && (
        <div
          role={importMessage.ok ? 'status' : 'alert'}
          className={`mx-2.5 mt-2 px-2.5 py-1.5 rounded text-xs flex items-center justify-between gap-2 ${
            importMessage.ok
              ? 'bg-green-50 text-green-700 border border-green-200'
              : 'bg-red-50 text-red-700 border border-red-200'
          }`}
        >
          <span className="truncate">{importMessage.text}</span>
          <button
            type="button"
            onClick={() => setImportMessage(null)}
            className="text-[11px] shrink-0"
            aria-label="Dismiss import message"
          >
            ✕
          </button>
        </div>
      )}

      {creatingCollection && (
        <form
          onSubmit={handleCreateCollectionSubmit}
          className="p-2.5 border-b border-gray-200 bg-white space-y-1.5"
        >
          <input
            type="text"
            value={newCollectionName}
            onChange={(e) => setNewCollectionName(e.target.value)}
            placeholder="Collection name"
            aria-label="New collection name"
            autoFocus
            className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:border-black"
          />
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setCreatingCollection(false)}
              className="px-2 py-1 text-xs text-gray-600 hover:text-black"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-2.5 py-1 text-xs bg-[#ed1c24] text-white rounded hover:bg-red-700"
            >
              Create
            </button>
          </div>
        </form>
      )}

      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {collections.length === 0 ? (
          <p className="text-xs text-gray-400 italic px-2 py-4 text-center">
            No collections yet. Create one to organize saved requests.
          </p>
        ) : (
          collections.map((col) => {
            const colMatchesName =
              !normalizedQuery || col.name.toLowerCase().includes(normalizedQuery)
            const matchingRootRequests = colMatchesName
              ? col.requests
              : col.requests.filter(matchesSavedRequest)

            const matchingFolders = col.folders
              .map((folder) => {
                const folderMatches =
                  colMatchesName || folder.name.toLowerCase().includes(normalizedQuery)
                const reqs = folderMatches
                  ? folder.requests
                  : folder.requests.filter(matchesSavedRequest)
                return { folder, reqs, visible: folderMatches || reqs.length > 0 }
              })
              .filter((entry) => entry.visible)

            if (
              normalizedQuery &&
              !colMatchesName &&
              matchingRootRequests.length === 0 &&
              matchingFolders.length === 0
            ) {
              return null
            }

            const isExpanded = normalizedQuery
              ? true
              : expandedCollections[col.id] ?? true

            return (
              <div
                key={col.id}
                className="rounded border border-gray-200 bg-white overflow-hidden"
              >
                {renamingCollectionId === col.id ? (
                  <form
                    onSubmit={(e) => handleRenameCollectionSubmit(e, col.id)}
                    className="flex items-center gap-1 p-1.5 bg-gray-50"
                  >
                    <input
                      type="text"
                      value={renameCollectionValue}
                      onChange={(e) => setRenameCollectionValue(e.target.value)}
                      aria-label="Rename collection"
                      autoFocus
                      className="flex-1 min-w-0 px-2 py-0.5 text-xs border border-gray-300 rounded bg-white focus:outline-none focus:border-black"
                    />
                    <button
                      type="submit"
                      className="px-1.5 py-0.5 text-[11px] bg-[#ed1c24] text-white rounded"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setRenamingCollectionId(null)}
                      className="px-1 py-0.5 text-[11px] text-gray-500 hover:text-black"
                    >
                      ✕
                    </button>
                  </form>
                ) : (
                  <div className="group flex items-center justify-between gap-1 px-2 py-1.5 bg-gray-100/70">
                    <button
                      type="button"
                      onClick={() => toggleCollection(col.id)}
                      className="flex items-center gap-1.5 min-w-0 flex-1 text-left text-xs font-semibold text-gray-800"
                    >
                      <span className="text-[10px] text-gray-500 shrink-0">
                        {isExpanded ? '▾' : '▸'}
                      </span>
                      <span className="truncate">{col.name}</span>
                    </button>

                    <div className="flex items-center gap-0.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition shrink-0">
                      <button
                        type="button"
                        title="New folder"
                        aria-label={`Add folder to ${col.name}`}
                        onClick={() => {
                          setCreatingFolderForColId(col.id)
                          setNewFolderName('')
                        }}
                        className="px-1 py-0.5 text-[11px] text-gray-600 hover:text-[#ed1c24]"
                      >
                        +F
                      </button>
                      <button
                        type="button"
                        title="Rename collection"
                        aria-label={`Rename ${col.name}`}
                        onClick={() => {
                          setRenamingCollectionId(col.id)
                          setRenameCollectionValue(col.name)
                        }}
                        className="px-1 py-0.5 text-[11px] text-gray-500 hover:text-black"
                      >
                        ✎
                      </button>
                      <button
                        type="button"
                        title="Delete collection"
                        aria-label={`Delete ${col.name}`}
                        onClick={() => onDeleteCollection(col.id)}
                        className="px-1 py-0.5 text-[11px] text-gray-400 hover:text-red-600"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                )}

                {creatingFolderForColId === col.id && (
                  <form
                    onSubmit={(e) => handleCreateFolderSubmit(e, col.id)}
                    className="flex items-center gap-1 p-1.5 border-t border-gray-200 bg-gray-50"
                  >
                    <input
                      type="text"
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      placeholder="Folder name"
                      aria-label="New folder name"
                      autoFocus
                      className="flex-1 min-w-0 px-2 py-0.5 text-xs border border-gray-300 rounded bg-white focus:outline-none focus:border-black"
                    />
                    <button
                      type="submit"
                      className="px-1.5 py-0.5 text-[11px] bg-[#ed1c24] text-white rounded"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreatingFolderForColId(null)}
                      className="px-1 py-0.5 text-[11px] text-gray-500 hover:text-black"
                    >
                      ✕
                    </button>
                  </form>
                )}

                {isExpanded && (
                  <div className="p-1 space-y-1">
                    {matchingFolders.map(({ folder, reqs }) => {
                      const folderExpanded = normalizedQuery
                        ? true
                        : expandedFolders[folder.id] ?? true
                      return (
                        <div key={folder.id} className="pl-1">
                          <div className="group flex items-center justify-between gap-1 px-1.5 py-1 rounded hover:bg-gray-100">
                            <button
                              type="button"
                              onClick={() => toggleFolder(folder.id)}
                              className="flex items-center gap-1 min-w-0 flex-1 text-left text-xs font-medium text-gray-700"
                            >
                              <span className="text-[10px] text-gray-400">
                                {folderExpanded ? '▾' : '▸'}
                              </span>
                              <span className="truncate">{folder.name}</span>
                            </button>
                            <button
                              type="button"
                              title="Delete folder"
                              aria-label={`Delete folder ${folder.name}`}
                              onClick={() => onDeleteFolder(col.id, folder.id)}
                              className="px-1 py-0.5 text-[11px] text-gray-400 hover:text-red-600 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition"
                            >
                              ✕
                            </button>
                          </div>
                          {folderExpanded && (
                            <div className="pl-3 space-y-0.5 mt-0.5">
                              {reqs.map((req) =>
                                renderSavedRequestRow(req, col.id, folder.id)
                              )}
                              {reqs.length === 0 && (
                                <p className="text-[11px] text-gray-400 italic px-2 py-0.5">
                                  Empty folder
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })}

                    {matchingRootRequests.map((req) =>
                      renderSavedRequestRow(req, col.id, null)
                    )}

                    {matchingFolders.length === 0 && matchingRootRequests.length === 0 && (
                      <p className="text-[11px] text-gray-400 italic px-2 py-1">
                        No saved requests
                      </p>
                    )}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}

export default CollectionsTree
