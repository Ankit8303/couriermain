import { useEffect, useState } from 'react'
import { generateCodeSnippet, type CodeLanguage } from '../../utils/codeGen'

export interface CodeSnippetModalProps {
  open: boolean
  onClose: () => void
  method: string
  url: string
  headers: Record<string, string>
  body?: string
}

const SNIPPET_TABS: { id: CodeLanguage; label: string }[] = [
  { id: 'curl', label: 'cURL' },
  { id: 'fetch', label: 'JavaScript (fetch)' },
  { id: 'python', label: 'Python (requests)' },
]

const CodeSnippetModal = ({
  open,
  onClose,
  method,
  url,
  headers,
  body,
}: CodeSnippetModalProps) => {
  const [language, setLanguage] = useState<CodeLanguage>('curl')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) return
    setCopied(false)
  }, [open, language])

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

  const snippet = generateCodeSnippet(language, {
    method,
    url,
    headers,
    body,
  })

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(snippet)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Code Snippet"
      onClick={onClose}
    >
      <div
        className="bg-white text-black w-full max-w-2xl rounded-lg shadow-xl border border-gray-200 overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
          <h2 className="text-sm font-semibold">Generate Code Snippet</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Code Snippet Modal"
            className="px-2 py-1 text-gray-500 hover:text-black text-sm"
          >
            ✕
          </button>
        </div>

        <div className="flex items-center justify-between px-4 pt-2 border-b border-gray-200 bg-gray-50">
          <div className="flex items-center gap-1" role="tablist" aria-label="Snippet Languages">
            {SNIPPET_TABS.map((tab) => {
              const isActive = language === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setLanguage(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium border-b-2 -mb-px transition ${
                    isActive
                      ? 'border-[#ed1c24] text-[#ed1c24]'
                      : 'border-transparent text-gray-600 hover:text-black'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="mb-1.5 px-3 py-1 text-xs font-medium bg-[#ed1c24] text-white rounded hover:bg-red-700 transition"
          >
            {copied ? 'Copied!' : 'Copy Snippet'}
          </button>
        </div>

        <div className="p-4 overflow-auto flex-1 bg-gray-900 text-gray-100">
          <pre className="text-xs font-mono whitespace-pre-wrap break-words">
            <code>{snippet}</code>
          </pre>
        </div>
      </div>
    </div>
  )
}

export default CodeSnippetModal
