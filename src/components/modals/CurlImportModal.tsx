import { useEffect, useState } from 'react'
import { parseCurlCommand } from '../../utils/curlParser'

export interface CurlImportModalProps {
  open: boolean
  onClose: () => void
  onImport: (parsed: ReturnType<typeof parseCurlCommand>) => void
}

const CurlImportModal = ({ open, onClose, onImport }: CurlImportModalProps) => {
  const [curlText, setCurlText] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setCurlText('')
    setError('')
  }, [open])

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      const parsed = parseCurlCommand(curlText)
      onImport(parsed)
      setCurlText('')
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse cURL command.')
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Import cURL Command"
      onClick={onClose}
    >
      <div
        className="bg-white text-black w-full max-w-lg rounded-lg shadow-xl border border-gray-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
          <h2 className="text-sm font-semibold">Import cURL</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Import cURL Modal"
            className="px-2 py-1 text-gray-500 hover:text-black text-sm"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          <div>
            <label htmlFor="curl-import-textarea" className="block text-xs font-medium text-gray-700 mb-1">
              Paste cURL command
            </label>
            <textarea
              id="curl-import-textarea"
              value={curlText}
              onChange={(e) => {
                setCurlText(e.target.value)
                if (error) setError('')
              }}
              placeholder={`curl -X POST https://api.example.com/items \\\n  -H "Content-Type: application/json" \\\n  -d '{"name":"RelayAPI"}'`}
              rows={6}
              autoFocus
              className="w-full px-3 py-2 text-xs font-mono border border-gray-300 rounded focus:outline-none focus:border-black"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-2.5 py-1.5">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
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
              Import
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default CurlImportModal
