import type { HttpMethod, RequestEntry } from '../../types/relayapi'

export interface HistoryPanelProps {
  history: RequestEntry[]
  searchQuery: string
  onOpenHistoryEntry: (entry: RequestEntry) => void
  onClearHistory: () => void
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

function formatTimeAgo(timestamp: string): string {
  const then = new Date(timestamp).getTime()
  if (Number.isNaN(then)) return ''
  const diffSec = Math.max(0, Math.floor((Date.now() - then) / 1000))
  if (diffSec < 60) return `${diffSec}s ago`
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`
  return new Date(timestamp).toLocaleDateString()
}

const HistoryPanel = ({
  history,
  searchQuery,
  onOpenHistoryEntry,
  onClearHistory,
}: HistoryPanelProps) => {
  const normalizedQuery = searchQuery.trim().toLowerCase()

  const filteredHistory = history.filter((entry) => {
    if (!normalizedQuery) return true
    return (
      entry.url.toLowerCase().includes(normalizedQuery) ||
      entry.method.toLowerCase().includes(normalizedQuery)
    )
  })

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="px-2.5 py-2 border-b border-gray-200 flex items-center justify-between">
        <span className="text-xs font-medium text-gray-600">
          Recent ({filteredHistory.length})
        </span>
        {history.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="text-xs text-[#ed1c24] hover:underline"
          >
            Clear History
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {history.length === 0 ? (
          <p className="text-xs text-gray-400 italic px-2 py-4 text-center">
            No requests made yet.
          </p>
        ) : filteredHistory.length === 0 ? (
          <p className="text-xs text-gray-400 italic px-2 py-4 text-center">
            No matching history.
          </p>
        ) : (
          filteredHistory.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => onOpenHistoryEntry(entry)}
              className="w-full text-left p-2 rounded border border-gray-200 bg-white hover:border-black transition space-y-1"
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold ${getMethodBadgeClass(
                      entry.method
                    )}`}
                  >
                    {entry.method}
                  </span>
                  {typeof entry.status === 'number' && (
                    <span className="font-mono text-gray-500">{entry.status}</span>
                  )}
                </div>
                <span className="text-gray-400">{formatTimeAgo(entry.timestamp)}</span>
              </div>
              <div className="text-xs text-gray-700 font-mono truncate">
                {entry.url}
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  )
}

export default HistoryPanel
