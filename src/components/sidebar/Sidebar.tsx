import { useState } from 'react'
import type {
  Collection,
  RequestEntry,
  SavedRequest,
} from '../../types/relayapi'
import CollectionsTree from './CollectionsTree'
import HistoryPanel from './HistoryPanel'

export interface SidebarProps {
  open: boolean
  onClose: () => void
  collections: Collection[]
  activeSavedRequestId: string | null
  history: RequestEntry[]
  onOpenSavedRequest: (req: SavedRequest, collectionId: string, folderId: string | null) => void
  onOpenHistoryEntry: (entry: RequestEntry) => void
  onClearHistory: () => void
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

type SidebarTab = 'collections' | 'history'

const Sidebar = ({
  open,
  onClose,
  collections,
  activeSavedRequestId,
  history,
  onOpenSavedRequest,
  onOpenHistoryEntry,
  onClearHistory,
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
}: SidebarProps) => {
  const [activeTab, setActiveTab] = useState<SidebarTab>('collections')
  const [searchQuery, setSearchQuery] = useState('')

  if (!open) {
    return null
  }

  return (
    <>
      <div
        className="md:hidden fixed inset-0 z-30 bg-black/40"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        aria-label="Workspace Sidebar"
        className="fixed inset-y-0 left-0 z-40 w-72 max-w-[85vw] bg-gray-50 border-r border-gray-200 flex flex-col shadow-xl md:static md:z-auto md:flex md:w-72 md:shrink-0 md:shadow-none"
      >
        {/* Top bar */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-gray-200 bg-white">
          <div className="flex items-center gap-1" role="tablist" aria-label="Sidebar Views">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'collections'}
              onClick={() => setActiveTab('collections')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition ${
                activeTab === 'collections'
                  ? 'bg-[#ed1c24] text-white'
                  : 'text-gray-600 hover:text-black hover:bg-gray-100'
              }`}
            >
              Collections
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'history'}
              onClick={() => setActiveTab('history')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition ${
                activeTab === 'history'
                  ? 'bg-[#ed1c24] text-white'
                  : 'text-gray-600 hover:text-black hover:bg-gray-100'
              }`}
            >
              History
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Sidebar"
            className="md:hidden px-1.5 py-0.5 text-sm text-gray-500 hover:text-black"
          >
            ✕
          </button>
        </div>

        {/* Search input */}
        <div className="p-2.5 border-b border-gray-200 bg-gray-50">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search requests..."
            aria-label="Search requests"
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-gray-300 rounded focus:outline-none focus:border-black"
          />
        </div>

        {/* Body */}
        {activeTab === 'collections' ? (
          <CollectionsTree
            collections={collections}
            activeSavedRequestId={activeSavedRequestId}
            searchQuery={searchQuery}
            onOpenSavedRequest={onOpenSavedRequest}
            onCreateCollection={onCreateCollection}
            onRenameCollection={onRenameCollection}
            onDeleteCollection={onDeleteCollection}
            onCreateFolder={onCreateFolder}
            onDeleteFolder={onDeleteFolder}
            onDeleteSavedRequest={onDeleteSavedRequest}
            onDuplicateSavedRequest={onDuplicateSavedRequest}
            onRenameSavedRequest={onRenameSavedRequest}
            onExportCollections={onExportCollections}
            onImportCollections={onImportCollections}
          />
        ) : (
          <HistoryPanel
            history={history}
            searchQuery={searchQuery}
            onOpenHistoryEntry={onOpenHistoryEntry}
            onClearHistory={onClearHistory}
          />
        )}
      </aside>
    </>
  )
}

export default Sidebar
