import type { Environment } from '../../types/relayapi'

export interface HeaderBarProps {
  onToggleSidebar?: () => void
  sidebarOpen?: boolean
  onReset?: () => void
  environments?: Environment[]
  activeEnvId?: string | null
  onSelectEnv?: (id: string | null) => void
  onOpenEnvModal?: () => void
  onOpenCurlImport?: () => void
}

const HeaderBar = ({
  onToggleSidebar,
  sidebarOpen = false,
  onReset,
  environments = [],
  activeEnvId = null,
  onSelectEnv,
  onOpenEnvModal,
  onOpenCurlImport,
}: HeaderBarProps) => {
  return (
    <header className="bg-white border-b border-gray-200 px-3 py-2.5 flex items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Toggle Sidebar"
          aria-expanded={sidebarOpen}
          className={`p-1.5 rounded border transition ${
            sidebarOpen
              ? 'border-gray-300 bg-gray-100 text-black'
              : 'border-gray-200 bg-white text-gray-600 hover:text-black hover:border-gray-300'
          }`}
          title="Toggle Sidebar"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <button
          type="button"
          onClick={onReset}
          className="focus:outline-none flex items-center gap-2 shrink-0 group"
          aria-label="Reset Request Form"
          title="Reset Request Form"
        >
          <svg
            className="w-7 h-7 shrink-0 group-hover:opacity-90 transition"
            viewBox="0 0 64 64"
            fill="none"
            aria-hidden="true"
          >
            <rect width="64" height="64" rx="14" fill="#ed1c24" />
            <path
              d="M35 12L17 35h13l-3 17 20-23H34l1-17z"
              fill="#ffffff"
              stroke="#ffffff"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
          <span className="text-lg font-bold tracking-tight text-gray-900">
            Relay<span className="text-[#ed1c24]">API</span>
          </span>
        </button>
      </div>

      <div className="flex items-center gap-2 flex-wrap justify-end">
        <button
          type="button"
          onClick={onOpenCurlImport}
          className="px-2.5 py-1.5 text-xs font-medium border border-gray-300 rounded-md text-gray-700 hover:border-black hover:text-black bg-white transition"
        >
          Import cURL
        </button>

        <select
          aria-label="Active Environment"
          value={activeEnvId ?? ''}
          onChange={(e) => onSelectEnv?.(e.target.value ? e.target.value : null)}
          className="px-2.5 py-1.5 text-xs border border-gray-300 rounded-md bg-white text-gray-800 focus:outline-none focus:border-black max-w-[160px]"
        >
          <option value="">No Environment</option>
          {environments.map((env) => (
            <option key={env.id} value={env.id}>
              {env.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={onOpenEnvModal}
          aria-label="Manage Environments"
          className="px-2.5 py-1.5 text-xs font-medium border border-gray-300 rounded-md text-gray-700 hover:border-[#ed1c24] hover:text-[#ed1c24] bg-white transition"
        >
          Environments
        </button>
      </div>
    </header>
  )
}

export default HeaderBar
