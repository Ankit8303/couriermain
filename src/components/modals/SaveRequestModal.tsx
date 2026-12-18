import { useEffect, useState } from 'react'
import type { Collection, SaveRequestTarget } from '../../types/relayapi'

export type { SaveRequestTarget }

export interface SaveRequestModalProps {
  open: boolean
  onClose: () => void
  initialName: string
  collections: Collection[]
  initialCollectionId: string | null
  initialFolderId: string | null
  onSave: (target: SaveRequestTarget) => void
}

const NEW_COLLECTION_VALUE = '__new_collection__'
const NEW_FOLDER_VALUE = '__new_folder__'

const SaveRequestModal = ({
  open,
  onClose,
  initialName,
  collections,
  initialCollectionId,
  initialFolderId,
  onSave,
}: SaveRequestModalProps) => {
  const [name, setName] = useState(initialName)
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>(NEW_COLLECTION_VALUE)
  const [newCollectionName, setNewCollectionName] = useState('')
  const [selectedFolderId, setSelectedFolderId] = useState<string>('')
  const [newFolderName, setNewFolderName] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setName(initialName || 'Untitled Request')
    setError('')
    setNewCollectionName('')
    setNewFolderName('')

    const matchingCollection =
      collections.find((c) => c.id === initialCollectionId) ?? collections[0]

    if (matchingCollection) {
      setSelectedCollectionId(matchingCollection.id)
      const matchingFolder = matchingCollection.folders.find(
        (f) => f.id === initialFolderId
      )
      setSelectedFolderId(matchingFolder ? matchingFolder.id : '')
    } else {
      setSelectedCollectionId(NEW_COLLECTION_VALUE)
      setSelectedFolderId('')
    }
  }, [open, initialName, initialCollectionId, initialFolderId, collections])

  useEffect(() => {
    if (!open) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) {
    return null
  }

  const isNewCollection = selectedCollectionId === NEW_COLLECTION_VALUE
  const isNewFolder = selectedFolderId === NEW_FOLDER_VALUE
  const activeCollection = isNewCollection
    ? null
    : collections.find((c) => c.id === selectedCollectionId) ?? null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Request name is required.')
      return
    }

    if (isNewCollection && !newCollectionName.trim()) {
      setError('New collection name is required.')
      return
    }

    if (isNewFolder && !newFolderName.trim()) {
      setError('New folder name is required.')
      return
    }

    onSave({
      name: trimmedName,
      collectionId: isNewCollection ? '' : selectedCollectionId,
      folderId: isNewCollection || isNewFolder || !selectedFolderId ? null : selectedFolderId,
      ...(isNewCollection ? { newCollectionName: newCollectionName.trim() } : {}),
      ...(isNewFolder ? { newFolderName: newFolderName.trim() } : {}),
    })
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Save Request"
      onClick={onClose}
    >
      <div
        className="bg-white text-black w-full max-w-md rounded-lg shadow-xl border border-gray-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
          <h2 className="text-sm font-semibold">Save Request</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Save Request Modal"
            className="px-2 py-1 text-gray-500 hover:text-black text-sm"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          <div>
            <label htmlFor="save-request-name" className="block text-xs font-medium text-gray-700 mb-1">
              Request Name
            </label>
            <input
              id="save-request-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Get User Profile"
              autoFocus
              className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:border-black"
            />
          </div>

          <div>
            <label htmlFor="save-request-collection" className="block text-xs font-medium text-gray-700 mb-1">
              Collection
            </label>
            <select
              id="save-request-collection"
              value={selectedCollectionId}
              onChange={(e) => {
                setSelectedCollectionId(e.target.value)
                setSelectedFolderId('')
              }}
              className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded bg-white focus:outline-none focus:border-black"
            >
              {collections.map((col) => (
                <option key={col.id} value={col.id}>
                  {col.name}
                </option>
              ))}
              <option value={NEW_COLLECTION_VALUE}>+ Create New Collection</option>
            </select>
          </div>

          {isNewCollection && (
            <div>
              <label htmlFor="save-new-collection" className="block text-xs font-medium text-gray-700 mb-1">
                New Collection Name
              </label>
              <input
                id="save-new-collection"
                type="text"
                value={newCollectionName}
                onChange={(e) => setNewCollectionName(e.target.value)}
                placeholder="e.g. Auth Service"
                className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:border-black"
              />
            </div>
          )}

          <div>
            <label htmlFor="save-request-folder" className="block text-xs font-medium text-gray-700 mb-1">
              Folder
            </label>
            <select
              id="save-request-folder"
              value={selectedFolderId}
              onChange={(e) => setSelectedFolderId(e.target.value)}
              className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded bg-white focus:outline-none focus:border-black"
            >
              <option value="">Root (No Folder)</option>
              {activeCollection?.folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                </option>
              ))}
              <option value={NEW_FOLDER_VALUE}>+ Create New Folder</option>
            </select>
          </div>

          {isNewFolder && (
            <div>
              <label htmlFor="save-new-folder" className="block text-xs font-medium text-gray-700 mb-1">
                New Folder Name
              </label>
              <input
                id="save-new-folder"
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="e.g. Users"
                className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:border-black"
              />
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-2.5 py-1.5">
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium border border-gray-300 rounded text-gray-700 hover:border-black"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-medium bg-[#ed1c24] text-white rounded hover:bg-red-700 transition"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default SaveRequestModal
