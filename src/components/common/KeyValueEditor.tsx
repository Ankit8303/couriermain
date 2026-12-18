import { createEmptyKeyValueRow, type KeyValueRow } from '../../types/relayapi'

export interface KeyValueEditorProps {
  rows: KeyValueRow[]
  onChange: (rows: KeyValueRow[]) => void
  keyPlaceholder?: string
  valuePlaceholder?: string
  addLabel?: string
  emptyMessage?: string
  compact?: boolean
}

const KeyValueEditor = ({
  rows,
  onChange,
  keyPlaceholder = 'Key',
  valuePlaceholder = 'Value',
  addLabel = 'Add Row',
  emptyMessage,
  compact = false,
}: KeyValueEditorProps) => {
  const handleToggle = (id: string) => {
    onChange(
      rows.map((row) => (row.id === id ? { ...row, enabled: !row.enabled } : row))
    )
  }

  const handleFieldChange = (id: string, field: 'key' | 'value', nextValue: string) => {
    onChange(
      rows.map((row) => (row.id === id ? { ...row, [field]: nextValue } : row))
    )
  }

  const handleRemove = (id: string) => {
    onChange(rows.filter((row) => row.id !== id))
  }

  const handleAdd = () => {
    onChange([...rows, createEmptyKeyValueRow()])
  }

  const inputSizeClass = compact ? 'px-2 py-1 text-xs' : 'px-3 py-1.5 text-sm'

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      {rows.length === 0 && emptyMessage && (
        <p className="text-xs text-gray-400 italic py-1">{emptyMessage}</p>
      )}

      {rows.map((row) => (
        <div key={row.id} className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={row.enabled}
            onChange={() => handleToggle(row.id)}
            aria-label="Enable row"
            className="h-4 w-4 accent-[#ed1c24] rounded cursor-pointer shrink-0"
          />
          <input
            type="text"
            value={row.key}
            onChange={(e) => handleFieldChange(row.id, 'key', e.target.value)}
            placeholder={keyPlaceholder}
            className={`w-1/2 border border-gray-300 rounded font-mono focus:outline-none focus:border-black ${inputSizeClass} ${
              row.enabled ? 'bg-white text-black' : 'bg-gray-50 text-gray-400'
            }`}
          />
          <input
            type="text"
            value={row.value}
            onChange={(e) => handleFieldChange(row.id, 'value', e.target.value)}
            placeholder={valuePlaceholder}
            className={`w-1/2 border border-gray-300 rounded font-mono focus:outline-none focus:border-black ${inputSizeClass} ${
              row.enabled ? 'bg-white text-black' : 'bg-gray-50 text-gray-400'
            }`}
          />
          <button
            type="button"
            onClick={() => handleRemove(row.id)}
            aria-label="Remove row"
            className="px-1.5 py-1 text-xs text-gray-400 hover:text-red-600 transition shrink-0"
          >
            ✕
          </button>
        </div>
      ))}

      <button
        type="button"
        onClick={handleAdd}
        className="text-[#ed1c24] hover:underline text-xs font-medium pt-0.5"
      >
        + {addLabel}
      </button>
    </div>
  )
}

export default KeyValueEditor
