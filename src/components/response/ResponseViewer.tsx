import hljs from 'highlight.js'
import 'highlight.js/styles/vs2015.css'
import { useEffect, useRef, useState } from 'react'
import type { ResponseState } from '../../types/relayapi'
import { formatByteSize } from '../../utils/variables'

export interface ResponseViewerProps {
  responseState: ResponseState
  isLoading: boolean
  onCancel?: () => void
}

type ViewerTabId = 'body' | 'headers' | 'tests'
type BodyViewMode = 'pretty' | 'raw' | 'preview'

function getStatusStyle(status: number): string {
  if (status >= 200 && status < 300) {
    return 'border-green-500/60 bg-green-950/40 text-green-300'
  }
  if (status >= 400 && status < 500) {
    return 'border-yellow-500/60 bg-yellow-950/40 text-yellow-300'
  }
  if (status >= 500) {
    return 'border-red-500/60 bg-red-950/40 text-red-300'
  }
  return 'border-gray-600 bg-gray-800 text-gray-200'
}

function detectLanguage(contentType: string, text: string): string {
  const lower = contentType.toLowerCase()
  if (lower.includes('json')) return 'json'
  if (lower.includes('html') || lower.includes('xml')) return 'xml'
  if (lower.includes('javascript') || lower.includes('ecmascript')) return 'javascript'
  if (lower.includes('css')) return 'css'
  const trimmed = text.trim()
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return 'json'
  if (trimmed.startsWith('<')) return 'xml'
  return 'plaintext'
}

function inferExtension(contentType: string): string {
  const lower = contentType.toLowerCase()
  if (lower.includes('json')) return 'json'
  if (lower.includes('html')) return 'html'
  if (lower.includes('xml')) return 'xml'
  if (lower.includes('csv')) return 'csv'
  if (lower.includes('png')) return 'png'
  if (lower.includes('jpeg') || lower.includes('jpg')) return 'jpg'
  if (lower.includes('gif')) return 'gif'
  if (lower.includes('webp')) return 'webp'
  if (lower.includes('svg')) return 'svg'
  return 'txt'
}

const ResponseViewer = ({ responseState, isLoading, onCancel }: ResponseViewerProps) => {
  const [activeTab, setActiveTab] = useState<ViewerTabId>('body')
  const [bodyView, setBodyView] = useState<BodyViewMode>('pretty')
  const [copied, setCopied] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const codeRef = useRef<HTMLElement>(null)

  const {
    rawText,
    prettyText,
    contentType,
    status,
    statusText,
    duration,
    sizeBytes,
    headers,
    error,
    unresolvedVars,
    testResults,
    imageDataUrl,
    proxied,
  } = responseState

  const displayPretty = prettyText || rawText
  const passedTests = testResults.filter((t) => t.passed).length
  const totalTests = testResults.length
  const hasMetadata =
    status !== null || duration !== null || Boolean(error) || unresolvedVars.length > 0
  const hasBody = Boolean(rawText || prettyText || imageDataUrl)
  const isHtml = contentType.toLowerCase().includes('text/html')

  useEffect(() => {
    if (imageDataUrl) {
      setBodyView('preview')
    } else {
      setBodyView('pretty')
    }
  }, [imageDataUrl, rawText, status])

  useEffect(() => {
    if (
      activeTab === 'body' &&
      bodyView === 'pretty' &&
      !imageDataUrl &&
      codeRef.current &&
      displayPretty
    ) {
      codeRef.current.removeAttribute('data-highlighted')
      codeRef.current.textContent = displayPretty
      if (displayPretty.length <= 200_000) {
        hljs.highlightElement(codeRef.current)
      }
    }
  }, [activeTab, bodyView, displayPretty, contentType, imageDataUrl])

  const handleCopy = async () => {
    const textToCopy = bodyView === 'raw' ? rawText : displayPretty
    if (!textToCopy) return
    try {
      await navigator.clipboard?.writeText(textToCopy)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopied(false)
    }
  }

  const handleDownload = () => {
    if (!hasBody) return
    const ext = inferExtension(contentType)
    const a = document.createElement('a')
    if (imageDataUrl) {
      a.href = imageDataUrl
      a.download = `response.${ext}`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      return
    }

    const blob = new Blob([rawText], { type: contentType || 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    a.href = url
    a.download = `response.${ext}`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const detectedLang = detectLanguage(contentType, displayPretty)

  return (
    <div className="flex flex-col justify-between h-full" ref={containerRef}>
      <div className="space-y-4 text-sm">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-[55vh] gap-4">
            <div className="flex items-center gap-2.5 text-gray-300 text-sm animate-pulse">
              <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                />
              </svg>
              <span>Sending request...</span>
            </div>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-1.5 text-xs font-medium rounded border border-gray-600 text-gray-200 hover:bg-gray-800 hover:border-gray-400 transition"
              >
                Cancel
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Metadata Section */}
            {hasMetadata && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {status !== null && (
                    <span
                      className={`px-2.5 py-1 rounded border font-medium ${getStatusStyle(status)}`}
                    >
                      Status: {status}
                      {statusText ? ` ${statusText}` : ''}
                    </span>
                  )}

                  {duration !== null && (
                    <span className="px-2.5 py-1 rounded border border-gray-700 bg-gray-800 text-gray-200">
                      Duration: {duration}ms
                    </span>
                  )}

                  {sizeBytes !== null && (
                    <span className="px-2.5 py-1 rounded border border-gray-700 bg-gray-800 text-gray-200">
                      Size: {formatByteSize(sizeBytes)}
                    </span>
                  )}

                  {proxied !== undefined && (
                    <span className="px-2.5 py-1 rounded border border-gray-700 bg-gray-800 text-gray-300 font-mono">
                      {proxied ? 'Proxied' : 'Direct'}
                    </span>
                  )}

                  {unresolvedVars.length > 0 && (
                    <span
                      role="status"
                      className="px-2.5 py-1 rounded border border-amber-500/60 bg-amber-950/40 text-amber-300"
                    >
                      Unresolved variables: {unresolvedVars.map((v) => `{{${v}}}`).join(', ')}
                    </span>
                  )}
                </div>

                {error && (
                  <div
                    role="alert"
                    className="bg-red-950/40 border border-[#ed1c24] text-red-300 px-3 py-2 rounded text-xs"
                  >
                    Error: {error}
                  </div>
                )}
              </div>
            )}

            {/* Tabs */}
            {hasMetadata || hasBody || headers.length > 0 || totalTests > 0 ? (
              <div className="space-y-3">
                <div
                  role="tablist"
                  aria-label="Response Sections"
                  className="flex items-center gap-1 border-b border-gray-700"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'body'}
                    onClick={() => setActiveTab('body')}
                    className={`px-3 py-2 text-xs font-medium border-b-2 -mb-px transition ${
                      activeTab === 'body'
                        ? 'border-[#5df464] text-[#5df464]'
                        : 'border-transparent text-gray-400 hover:text-gray-200'
                    }`}
                  >
                    Body
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'headers'}
                    onClick={() => setActiveTab('headers')}
                    className={`px-3 py-2 text-xs font-medium border-b-2 -mb-px transition ${
                      activeTab === 'headers'
                        ? 'border-[#5df464] text-[#5df464]'
                        : 'border-transparent text-gray-400 hover:text-gray-200'
                    }`}
                  >
                    Headers ({headers.length})
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'tests'}
                    onClick={() => setActiveTab('tests')}
                    className={`px-3 py-2 text-xs font-medium border-b-2 -mb-px transition ${
                      activeTab === 'tests'
                        ? 'border-[#5df464] text-[#5df464]'
                        : 'border-transparent text-gray-400 hover:text-gray-200'
                    }`}
                  >
                    Test Results ({passedTests}/{totalTests})
                  </button>
                </div>

                {/* Body Tab */}
                {activeTab === 'body' && (
                  <div className="space-y-2.5">
                    {hasBody ? (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div
                            className="inline-flex rounded border border-gray-700 bg-gray-800 p-0.5 text-xs"
                            role="group"
                            aria-label="Response Body Format"
                          >
                            {(['pretty', 'raw', 'preview'] as const).map((mode) => (
                              <button
                                key={mode}
                                type="button"
                                onClick={() => setBodyView(mode)}
                                className={`px-2.5 py-1 rounded capitalize transition ${
                                  bodyView === mode
                                    ? 'bg-gray-700 text-white font-medium'
                                    : 'text-gray-400 hover:text-gray-200'
                                }`}
                              >
                                {mode === 'pretty' ? 'Pretty' : mode === 'raw' ? 'Raw' : 'Preview'}
                              </button>
                            ))}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={handleCopy}
                              disabled={!displayPretty && !rawText}
                              className="text-xs px-3 py-1 rounded bg-white text-black hover:bg-gray-200 disabled:opacity-50 transition"
                            >
                              {copied ? 'Copied!' : 'Copy'}
                            </button>
                            <button
                              type="button"
                              onClick={handleDownload}
                              className="text-xs px-3 py-1 rounded border border-gray-600 text-gray-200 hover:border-gray-400 hover:bg-gray-800 transition"
                            >
                              Download
                            </button>
                          </div>
                        </div>

                        {bodyView === 'pretty' && (
                          imageDataUrl ? (
                            <div className="bg-gray-800 p-4 rounded-md border border-gray-700 text-xs text-gray-300">
                              Binary image response ({contentType || 'image'}). Switch to{' '}
                              <button
                                type="button"
                                onClick={() => setBodyView('preview')}
                                className="text-[#5df464] underline"
                              >
                                Preview
                              </button>{' '}
                              to view the image.
                            </div>
                          ) : (
                            <pre className="bg-gray-800 p-4 rounded-md border border-gray-700 shadow-md overflow-auto max-h-[55vh] whitespace-pre-wrap sm:whitespace-pre break-words text-xs">
                              <code ref={codeRef} className={`language-${detectedLang}`}>
                                {displayPretty}
                              </code>
                            </pre>
                          )
                        )}

                        {bodyView === 'raw' && (
                          <pre className="bg-gray-800 p-4 rounded-md border border-gray-700 shadow-md overflow-auto max-h-[55vh] whitespace-pre-wrap break-words font-mono text-xs text-gray-100">
                            {rawText}
                          </pre>
                        )}

                        {bodyView === 'preview' && (
                          imageDataUrl ? (
                            <div className="bg-gray-800 p-4 rounded-md border border-gray-700 flex items-center justify-center max-h-[55vh] overflow-auto">
                              <img
                                src={imageDataUrl}
                                alt="Response Preview"
                                className="max-w-full max-h-[48vh] object-contain rounded"
                              />
                            </div>
                          ) : isHtml ? (
                            <iframe
                              sandbox=""
                              srcDoc={rawText}
                              title="Response HTML Preview"
                              className="w-full h-[55vh] bg-white rounded border border-gray-700"
                            />
                          ) : (
                            <div className="bg-gray-800 p-4 rounded-md border border-gray-700 text-xs text-gray-400 italic">
                              Preview is available for HTML and image responses.
                            </div>
                          )
                        )}
                      </>
                    ) : (
                      <p className="text-gray-400 text-xs italic">
                        Response body is empty.
                      </p>
                    )}
                  </div>
                )}

                {/* Headers Tab */}
                {activeTab === 'headers' && (
                  headers.length === 0 ? (
                    <p className="text-gray-400 text-xs italic">
                      No response headers received.
                    </p>
                  ) : (
                    <div className="overflow-auto max-h-[55vh] rounded-md border border-gray-700 bg-gray-800">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-gray-900/60 text-gray-300 border-b border-gray-700">
                          <tr>
                            <th className="px-3 py-2 font-medium w-1/3">Header</th>
                            <th className="px-3 py-2 font-medium">Value</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-700/70 font-mono">
                          {headers.map((h, idx) => (
                            <tr key={`${h.key}-${idx}`} className="hover:bg-gray-700/40">
                              <td className="px-3 py-2 text-gray-200 align-top break-all">
                                {h.key}
                              </td>
                              <td className="px-3 py-2 text-gray-300 align-top break-all">
                                {h.value}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )
                )}

                {/* Test Results Tab */}
                {activeTab === 'tests' && (
                  totalTests === 0 ? (
                    <p className="text-gray-400 text-xs italic">
                      No test results. Add assertions in the Tests tab to run them with your request.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-xs px-3 py-2 rounded bg-gray-800 border border-gray-700">
                        <span className="font-medium text-gray-200">
                          {passedTests} / {totalTests} Passed
                        </span>
                        <span
                          className={
                            passedTests === totalTests ? 'text-green-400' : 'text-red-400'
                          }
                        >
                          {passedTests === totalTests ? 'All tests passed' : 'Some tests failed'}
                        </span>
                      </div>

                      <div className="space-y-2 max-h-[48vh] overflow-auto">
                        {testResults.map((result, idx) => (
                          <div
                            key={`${result.name}-${idx}`}
                            className={`p-3 rounded border text-xs space-y-1 ${
                              result.passed
                                ? 'bg-green-950/30 border-green-700/60 text-green-200'
                                : 'bg-red-950/30 border-red-700/60 text-red-200'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium">{result.name}</span>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                                  result.passed
                                    ? 'bg-green-600/30 text-green-300'
                                    : 'bg-red-600/30 text-red-300'
                                }`}
                              >
                                {result.passed ? 'PASS' : 'FAIL'}
                              </span>
                            </div>
                            {!result.passed && result.error && (
                              <p className="font-mono text-[11px] text-red-300 break-words">
                                {result.error}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                )}
              </div>
            ) : (
              <p className="text-gray-400 text-sm italic">
                Submit a request to see the response here.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default ResponseViewer
