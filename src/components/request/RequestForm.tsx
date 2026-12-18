import { useEffect, useRef, useState } from 'react'
import type {
  HttpMethod,
  RequestEntry,
  RequestTab,
  ResponseState,
} from '../../types/relayapi'
import { mergeUrlWithParams, syncParamsFromUrlChange } from '../../utils/queryParams'
import { executeTabRequest } from '../../utils/requestExecutor'
import KeyValueEditor from '../common/KeyValueEditor'
import AuthHelper from './AuthHelper'
import RequestTestEditor from './RequestTestEditor'

export interface RequestFormProps {
  tab: RequestTab
  onChangeTab: (updater: (prev: RequestTab) => RequestTab) => void
  variables: Record<string, string>
  envVarsMap: Record<string, string>
  globalVarsMap: Record<string, string>
  isLoading: boolean
  onLoading: () => void
  onCancel: () => void
  abortControllerRef: React.MutableRefObject<AbortController | null>
  onResponse: (state: ResponseState) => void
  onSave: () => void
  onSaveAs: () => void
  onOpenCodeModal: () => void
  onApplyEnvUpdates: (
    envUpdates: Record<string, string>,
    globalUpdates: Record<string, string>
  ) => void
  onHistoryAdded: (entry: RequestEntry) => void
}

type BuilderTabId = 'params' | 'auth' | 'headers' | 'body' | 'tests'

const HTTP_METHODS: readonly HttpMethod[] = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH']

const RequestForm = ({
  tab,
  onChangeTab,
  variables,
  envVarsMap,
  globalVarsMap,
  isLoading,
  onLoading,
  onCancel,
  abortControllerRef,
  onResponse,
  onSave,
  onSaveAs,
  onOpenCodeModal,
  onApplyEnvUpdates,
  onHistoryAdded,
}: RequestFormProps) => {
  const [activeBuilderTab, setActiveBuilderTab] = useState<BuilderTabId>('params')
  const [bodyJsonError, setBodyJsonError] = useState('')
  const urlInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setBodyJsonError('')
  }, [tab.id])

  const enabledParamsCount = tab.params.filter(
    (row) => row.enabled && row.key.trim().length > 0
  ).length
  const enabledHeadersCount = tab.headers.filter(
    (row) => row.enabled && row.key.trim().length > 0
  ).length

  const handleBeautifyJson = () => {
    if (!tab.body.trim()) {
      setBodyJsonError('')
      return
    }
    try {
      const parsed = JSON.parse(tab.body)
      const formatted = JSON.stringify(parsed, null, 2)
      setBodyJsonError('')
      onChangeTab((prev) => ({
        ...prev,
        body: formatted,
        isDirty: true,
      }))
    } catch (err) {
      setBodyJsonError(err instanceof Error ? err.message : 'Invalid JSON syntax')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isLoading) return

    const controller = new AbortController()
    abortControllerRef.current = controller
    onLoading()

    try {
      const result = await executeTabRequest({
        tab,
        variables,
        envVarsMap,
        globalVarsMap,
        signal: controller.signal,
      })

      if (
        Object.keys(result.envUpdates).length > 0 ||
        Object.keys(result.globalUpdates).length > 0
      ) {
        onApplyEnvUpdates(result.envUpdates, result.globalUpdates)
      }

      onResponse(result.responseState)

      if (result.historyEntry) {
        onHistoryAdded(result.historyEntry)
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null
      }
    }
  }

  const handleFormKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      if (isLoading) return
      e.preventDefault()
      e.currentTarget.requestSubmit()
    }
  }

  return (
    <div className="flex flex-col justify-between h-full">
      <form onSubmit={handleSubmit} onKeyDown={handleFormKeyDown} className="space-y-4">
        {/* Top Request Bar */}
        <div className="space-y-2">
          <div className="flex flex-col sm:flex-row gap-2">
            <select
              aria-label="Method"
              value={tab.method}
              onChange={(e) =>
                onChangeTab((prev) => ({
                  ...prev,
                  method: e.target.value as HttpMethod,
                  isDirty: true,
                }))
              }
              className="sm:w-28 px-3 py-2 text-sm font-semibold border border-gray-300 rounded-md bg-white focus:outline-none focus:border-black shrink-0"
            >
              {HTTP_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <input
              ref={urlInputRef}
              type="text"
              aria-label="Request URL"
              value={tab.url}
              onChange={(e) => {
                const newUrl = e.target.value
                onChangeTab((prev) => ({
                  ...prev,
                  url: newUrl,
                  params: syncParamsFromUrlChange(newUrl, prev.params),
                  isDirty: true,
                }))
              }}
              placeholder="https://example.com/api or {{baseUrl}}/items"
              className="flex-1 min-w-0 px-3 py-2 text-sm font-mono border border-gray-300 rounded-md focus:outline-none focus:border-black"
              required
            />
          </div>

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Toggle Request Mode"
                aria-pressed={tab.useProxy}
                onClick={() =>
                  onChangeTab((prev) => ({
                    ...prev,
                    useProxy: !prev.useProxy,
                    isDirty: true,
                  }))
                }
                title={
                  tab.useProxy
                    ? 'Sending via /api/proxy (bypasses browser CORS)'
                    : 'Sending directly from browser (supports localhost)'
                }
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition ${
                  tab.useProxy
                    ? 'bg-gray-900 text-white border-gray-900 hover:bg-gray-800'
                    : 'bg-white text-gray-700 border-gray-300 hover:border-black'
                }`}
              >
                {tab.useProxy ? 'Proxy' : 'Direct'}
              </button>

              <button
                type="button"
                onClick={onSave}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition ${
                  tab.isDirty
                    ? 'border-[#ed1c24] text-[#ed1c24] bg-red-50 hover:bg-red-100'
                    : 'border-gray-300 text-gray-700 bg-white hover:border-black'
                }`}
              >
                Save
              </button>

              <button
                type="button"
                onClick={onSaveAs}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-gray-300 text-gray-700 bg-white hover:border-black transition"
              >
                Save As
              </button>

              <button
                type="button"
                onClick={onOpenCodeModal}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-gray-300 text-gray-700 bg-white hover:border-black transition"
              >
                Code
              </button>
            </div>

            {isLoading ? (
              <button
                key="cancel-request-btn"
                type="button"
                onClick={onCancel}
                className="px-5 py-1.5 text-sm font-medium rounded-md bg-gray-800 text-white hover:bg-black transition"
              >
                Cancel
              </button>
            ) : (
              <button
                key="send-request-btn"
                type="submit"
                className="px-5 py-1.5 text-sm font-medium rounded-md bg-[#ed1c24] text-white hover:bg-red-700 transition"
              >
                Send Request
              </button>
            )}
          </div>
        </div>

        {/* Builder Tabs */}
        <div
          role="tablist"
          aria-label="Request Builder Sections"
          className="flex items-center gap-1 border-b border-gray-200 overflow-x-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeBuilderTab === 'params'}
            onClick={() => setActiveBuilderTab('params')}
            className={`px-3 py-2 text-xs font-medium border-b-2 -mb-px flex items-center gap-1.5 shrink-0 transition ${
              activeBuilderTab === 'params'
                ? 'border-[#ed1c24] text-[#ed1c24]'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <span>Params</span>
            {enabledParamsCount > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-gray-100 text-gray-700">
                {enabledParamsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeBuilderTab === 'auth'}
            onClick={() => setActiveBuilderTab('auth')}
            className={`px-3 py-2 text-xs font-medium border-b-2 -mb-px flex items-center gap-1.5 shrink-0 transition ${
              activeBuilderTab === 'auth'
                ? 'border-[#ed1c24] text-[#ed1c24]'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <span>Authentication</span>
            {tab.auth.type !== 'none' && (
              <span className="w-1.5 h-1.5 rounded-full bg-green-500" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeBuilderTab === 'headers'}
            onClick={() => setActiveBuilderTab('headers')}
            className={`px-3 py-2 text-xs font-medium border-b-2 -mb-px flex items-center gap-1.5 shrink-0 transition ${
              activeBuilderTab === 'headers'
                ? 'border-[#ed1c24] text-[#ed1c24]'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <span>Headers</span>
            {enabledHeadersCount > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-gray-100 text-gray-700">
                {enabledHeadersCount}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeBuilderTab === 'body'}
            onClick={() => setActiveBuilderTab('body')}
            className={`px-3 py-2 text-xs font-medium border-b-2 -mb-px flex items-center gap-1.5 shrink-0 transition ${
              activeBuilderTab === 'body'
                ? 'border-[#ed1c24] text-[#ed1c24]'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <span>Body</span>
            {tab.method !== 'GET' && tab.body.trim().length > 0 && (
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeBuilderTab === 'tests'}
            onClick={() => setActiveBuilderTab('tests')}
            className={`px-3 py-2 text-xs font-medium border-b-2 -mb-px flex items-center gap-1.5 shrink-0 transition ${
              activeBuilderTab === 'tests'
                ? 'border-[#ed1c24] text-[#ed1c24]'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <span>Tests</span>
            {tab.testScript.trim().length > 0 && (
              <span className="w-1.5 h-1.5 rounded-full bg-purple-500" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Builder Tab Panels */}
        <div className="min-h-[220px]">
          {activeBuilderTab === 'params' && (
            <KeyValueEditor
              rows={tab.params}
              onChange={(nextParams) =>
                onChangeTab((prev) => ({
                  ...prev,
                  params: nextParams,
                  url: mergeUrlWithParams(prev.url, nextParams),
                  isDirty: true,
                }))
              }
              keyPlaceholder="Param Key"
              valuePlaceholder="Param Value"
              addLabel="Add Param"
              emptyMessage="No query parameters."
            />
          )}

          {activeBuilderTab === 'auth' && (
            <AuthHelper
              value={tab.auth}
              onChange={(auth) =>
                onChangeTab((prev) => ({
                  ...prev,
                  auth,
                  isDirty: true,
                }))
              }
              useProxy={tab.useProxy}
              variables={variables}
            />
          )}

          {activeBuilderTab === 'headers' && (
            <KeyValueEditor
              rows={tab.headers}
              onChange={(nextHeaders) =>
                onChangeTab((prev) => ({
                  ...prev,
                  headers: nextHeaders,
                  isDirty: true,
                }))
              }
              keyPlaceholder="Header Key"
              valuePlaceholder="Header Value"
              addLabel="Add Header"
              emptyMessage="No custom headers."
            />
          )}

          {activeBuilderTab === 'body' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="request-body-textarea"
                  className="text-xs font-medium text-gray-700"
                >
                  Request Body {tab.method === 'GET' ? '(disabled for GET)' : '(JSON / Raw)'}
                </label>
                <button
                  type="button"
                  onClick={handleBeautifyJson}
                  disabled={tab.method === 'GET'}
                  className="px-2.5 py-1 text-xs font-medium border border-gray-300 rounded text-gray-700 hover:border-black disabled:opacity-50 transition"
                >
                  Beautify JSON
                </button>
              </div>

              <textarea
                id="request-body-textarea"
                value={tab.body}
                onChange={(e) => {
                  if (bodyJsonError) setBodyJsonError('')
                  const nextBody = e.target.value
                  onChangeTab((prev) => ({
                    ...prev,
                    body: nextBody,
                    isDirty: true,
                  }))
                }}
                placeholder={`{\n  "key": "value"\n}`}
                disabled={tab.method === 'GET'}
                rows={8}
                className="w-full px-3 py-2 text-xs font-mono border border-gray-300 rounded-md focus:outline-none focus:border-black disabled:bg-gray-50 disabled:text-gray-400"
              />

              {bodyJsonError && (
                <p
                  role="alert"
                  className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-2.5 py-1.5"
                >
                  JSON syntax error: {bodyJsonError}
                </p>
              )}
            </div>
          )}

          {activeBuilderTab === 'tests' && (
            <RequestTestEditor
              value={tab.testScript}
              onChange={(nextScript) =>
                onChangeTab((prev) => ({
                  ...prev,
                  testScript: nextScript,
                  isDirty: true,
                }))
              }
            />
          )}
        </div>
      </form>
    </div>
  )
}

export default RequestForm
