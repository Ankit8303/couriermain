import { TEST_SNIPPETS } from '../../utils/testRunner'

export interface RequestTestEditorProps {
  value: string
  onChange: (nextScript: string) => void
}

const RequestTestEditor = ({ value, onChange }: RequestTestEditorProps) => {
  const handleAppendSnippet = (code: string) => {
    onChange(value.trim() ? `${value.trimEnd()}\n\n${code}` : code)
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="text-xs font-medium text-gray-700">
          Test Script (<code className="font-mono bg-gray-100 px-1 rounded">pm.test</code>)
        </span>
        <div className="flex flex-wrap items-center gap-1">
          {TEST_SNIPPETS.map((snippet) => (
            <button
              key={snippet.label}
              type="button"
              onClick={() => handleAppendSnippet(snippet.code)}
              className="px-2 py-1 text-[11px] font-medium border border-gray-300 rounded bg-gray-50 text-gray-700 hover:border-black hover:bg-white transition"
            >
              + {snippet.label}
            </button>
          ))}
        </div>
      </div>

      <textarea
        aria-label="Test Script"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`pm.test("Status code is 200", function () {\n  pm.expect(pm.response.code).to.equal(200);\n});`}
        rows={8}
        className="w-full px-3 py-2 text-xs font-mono border border-gray-300 rounded-md focus:outline-none focus:border-black"
      />
    </div>
  )
}

export default RequestTestEditor
