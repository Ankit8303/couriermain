import { useEffect, useState } from 'react'
import { v4 as uuidv4 } from 'uuid'
import {
  createEmptyKeyValueRow,
  type Environment,
  type KeyValueRow,
} from '../../types/relayapi'
import KeyValueEditor from '../common/KeyValueEditor'

export interface EnvironmentModalProps {
  open: boolean
  onClose: () => void
  environments: Environment[]
  activeEnvId: string | null
  globals: KeyValueRow[]
  onChangeEnvironments: (envs: Environment[]) => void
  onSelectActiveEnv: (id: string | null) => void
  onChangeGlobals: (globals: KeyValueRow[]) => void
}

const GLOBALS_TARGET = '__globals__'

const EnvironmentModal = ({
  open,
  onClose,
  environments,
  activeEnvId,
  globals,
  onChangeEnvironments,
  onSelectActiveEnv,
  onChangeGlobals,
}: EnvironmentModalProps) => {
  const [selectedId, setSelectedId] = useState<string>(GLOBALS_TARGET)
  const [newEnvName, setNewEnvName] = useState('')

  useEffect(() => {
    if (!open) return
    if (activeEnvId && environments.some((env) => env.id === activeEnvId)) {
      setSelectedId(activeEnvId)
    } else if (environments.length > 0) {
      setSelectedId((prev) =>
        prev === GLOBALS_TARGET || environments.some((env) => env.id === prev)
          ? prev
          : environments[0].id
      )
    } else {
      setSelectedId(GLOBALS_TARGET)
    }
  }, [open, activeEnvId, environments])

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

  const selectedEnv =
    selectedId === GLOBALS_TARGET
      ? null
      : environments.find((env) => env.id === selectedId) ?? null

  const handleCreateEnvironment = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = newEnvName.trim()
    if (!trimmed) return

    const created: Environment = {
      id: uuidv4(),
      name: trimmed,
      variables: [createEmptyKeyValueRow()],
    }
    onChangeEnvironments([...environments, created])
    setSelectedId(created.id)
    setNewEnvName('')
  }

  const handleRenameEnvironment = (id: string, name: string) => {
    onChangeEnvironments(
      environments.map((env) => (env.id === id ? { ...env, name } : env))
    )
  }

  const handleUpdateEnvVariables = (id: string, variables: KeyValueRow[]) => {
    onChangeEnvironments(
      environments.map((env) => (env.id === id ? { ...env, variables } : env))
    )
  }

  const handleDeleteEnvironment = (id: string) => {
    const remaining = environments.filter((env) => env.id !== id)
    onChangeEnvironments(remaining)
    if (activeEnvId === id) {
      onSelectActiveEnv(null)
    }
    if (selectedId === id) {
      setSelectedId(remaining[0]?.id ?? GLOBALS_TARGET)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Manage Environments"
      onClick={onClose}
    >
      <div
        className="bg-white text-black w-full max-w-3xl rounded-lg shadow-xl border border-gray-200 flex flex-col max-h-[85vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
          <h2 className="text-sm font-semibold">Manage Environments & Globals</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Environments Modal"
            className="px-2 py-1 text-gray-500 hover:text-black text-sm"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-col sm:flex-row flex-1 min-h-0">
          {/* Left selector list */}
          <div className="w-full sm:w-56 border-b sm:border-b-0 sm:border-r border-gray-200 bg-gray-50 p-3 flex flex-col gap-2 overflow-y-auto">
            <button
              type="button"
              onClick={() => setSelectedId(GLOBALS_TARGET)}
              className={`w-full text-left px-2.5 py-1.5 rounded text-xs font-medium transition ${
                selectedId === GLOBALS_TARGET
                  ? 'bg-[#ed1c24] text-white'
                  : 'text-gray-700 hover:bg-gray-200/70'
              }`}
            >
              Globals
            </button>

            <div className="border-t border-gray-200 pt-2 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 px-1">
                Environments
              </p>
              {environments.map((env) => {
                const isSelected = selectedId === env.id
                const isActive = activeEnvId === env.id
                return (
                  <button
                    key={env.id}
                    type="button"
                    onClick={() => setSelectedId(env.id)}
                    className={`w-full flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded text-xs transition ${
                      isSelected
                        ? 'bg-[#ed1c24] text-white font-medium'
                        : 'text-gray-700 hover:bg-gray-200/70'
                    }`}
                  >
                    <span className="truncate">{env.name || 'Untitled'}</span>
                    {isActive && (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded shrink-0 ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-green-100 text-green-700'
                        }`}
                      >
                        Active
                      </span>
                    )}
                  </button>
                )
              })}
              {environments.length === 0 && (
                <p className="text-xs text-gray-400 italic px-1 py-1">
                  No environments yet.
                </p>
              )}
            </div>

            <form onSubmit={handleCreateEnvironment} className="mt-auto pt-2 border-t border-gray-200 space-y-1.5">
              <input
                type="text"
                value={newEnvName}
                onChange={(e) => setNewEnvName(e.target.value)}
                placeholder="New environment..."
                aria-label="New environment name"
                className="w-full px-2 py-1 text-xs border border-gray-300 rounded bg-white focus:outline-none focus:border-black"
              />
              <button
                type="submit"
                className="w-full px-2.5 py-1 text-xs font-medium bg-black text-white rounded hover:bg-gray-800 transition"
              >
                + Add Environment
              </button>
            </form>
          </div>

          {/* Right editor */}
          <div className="flex-1 p-4 overflow-y-auto space-y-4">
            {selectedId === GLOBALS_TARGET || !selectedEnv ? (
              <>
                <div>
                  <h3 className="text-sm font-semibold">Global Variables</h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Available in all requests as{' '}
                    <code className="font-mono bg-gray-100 px-1 rounded">{'{{variable}}'}</code>.
                    Active environment variables override globals with the same key.
                  </p>
                </div>
                <KeyValueEditor
                  rows={globals}
                  onChange={onChangeGlobals}
                  keyPlaceholder="Variable name"
                  valuePlaceholder="Global value"
                  addLabel="Add Global Variable"
                  emptyMessage="No global variables defined."
                />
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-200">
                  <div className="flex-1 min-w-[180px]">
                    <label className="block text-[11px] font-medium text-gray-500 mb-1">
                      Environment Name
                    </label>
                    <input
                      type="text"
                      value={selectedEnv.name}
                      onChange={(e) => handleRenameEnvironment(selectedEnv.id, e.target.value)}
                      aria-label="Environment name"
                      className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:border-black"
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-4">
                    <button
                      type="button"
                      onClick={() =>
                        onSelectActiveEnv(
                          activeEnvId === selectedEnv.id ? null : selectedEnv.id
                        )
                      }
                      className={`px-3 py-1.5 text-xs font-medium rounded border transition ${
                        activeEnvId === selectedEnv.id
                          ? 'bg-green-600 text-white border-green-600 hover:bg-green-700'
                          : 'bg-white text-gray-700 border-gray-300 hover:border-black'
                      }`}
                    >
                      {activeEnvId === selectedEnv.id ? 'Active' : 'Set Active'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteEnvironment(selectedEnv.id)}
                      className="px-3 py-1.5 text-xs font-medium rounded border border-red-200 text-red-600 hover:bg-red-50 transition"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                <KeyValueEditor
                  rows={selectedEnv.variables}
                  onChange={(vars) => handleUpdateEnvVariables(selectedEnv.id, vars)}
                  keyPlaceholder="Variable name"
                  valuePlaceholder="Value"
                  addLabel="Add Variable"
                  emptyMessage="No variables in this environment yet."
                />
              </>
            )}
          </div>
        </div>

        <div className="px-4 py-2.5 border-t border-gray-200 bg-gray-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium bg-[#ed1c24] text-white rounded hover:bg-red-700 transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  )
}

export default EnvironmentModal
