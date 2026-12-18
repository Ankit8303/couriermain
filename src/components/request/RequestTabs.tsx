import type { HttpMethod, RequestTab } from '../../types/relayapi'

export interface RequestTabsProps {
  tabs: RequestTab[]
  activeTabId: string
  onSelectTab: (id: string) => void
  onCloseTab: (id: string) => void
  onNewTab: () => void
}

function getMethodColorClass(method: HttpMethod): string {
  switch (method) {
    case 'GET':
      return 'bg-green-100 text-green-700'
    case 'POST':
      return 'bg-blue-100 text-blue-700'
    case 'PUT':
      return 'bg-amber-100 text-amber-700'
    case 'DELETE':
      return 'bg-red-100 text-red-700'
    case 'PATCH':
      return 'bg-purple-100 text-purple-700'
    default:
      return 'bg-gray-100 text-gray-700'
  }
}

const RequestTabs = ({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onNewTab,
}: RequestTabsProps) => {
  return (
    <div
      role="tablist"
      aria-label="Request Tabs"
      className="flex items-center overflow-x-auto border-b border-gray-200 bg-gray-50 px-2 pt-1.5 gap-1 shrink-0"
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTabId
        return (
          <div
            key={tab.id}
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectTab(tab.id)}
            className={`group flex items-center gap-1.5 px-2.5 py-1.5 rounded-t-md border border-b-0 cursor-pointer select-none shrink-0 text-xs transition ${
              isActive
                ? 'bg-white border-gray-200 text-black font-medium -mb-px pb-[7px]'
                : 'bg-gray-100/70 border-transparent text-gray-600 hover:bg-gray-200/70 hover:text-black'
            }`}
          >
            <span
              className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold uppercase ${getMethodColorClass(
                tab.method
              )}`}
            >
              {tab.method}
            </span>
            <span className="max-w-[140px] truncate">{tab.name}</span>
            {tab.isDirty && (
              <span
                className="w-2 h-2 rounded-full bg-orange-500 shrink-0"
                title="Unsaved changes"
                aria-label="Unsaved changes"
              />
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onCloseTab(tab.id)
              }}
              aria-label={`Close ${tab.name}`}
              className="ml-0.5 px-1 rounded text-gray-400 hover:text-red-600 hover:bg-gray-200/60 transition"
            >
              ✕
            </button>
          </div>
        )
      })}

      <button
        type="button"
        onClick={onNewTab}
        aria-label="New Request Tab"
        title="New Request Tab"
        className="px-2.5 py-1.5 text-sm font-medium text-gray-600 hover:text-[#ed1c24] hover:bg-gray-200/60 rounded shrink-0 transition"
      >
        +
      </button>
    </div>
  )
}

export default RequestTabs
