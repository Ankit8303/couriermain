import type { Environment, KeyValueRow } from '../types/relayapi'

const VARIABLE_PATTERN = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g

export function buildVariablesMap(
  globals: KeyValueRow[],
  activeEnv: Environment | null
): Record<string, string> {
  const map: Record<string, string> = {}

  for (const row of globals) {
    if (!row.enabled) continue
    const trimmedKey = row.key.trim()
    if (!trimmedKey) continue
    map[trimmedKey] = row.value
  }

  if (activeEnv) {
    for (const row of activeEnv.variables) {
      if (!row.enabled) continue
      const trimmedKey = row.key.trim()
      if (!trimmedKey) continue
      map[trimmedKey] = row.value
    }
  }

  return map
}

export function interpolateVariables(
  text: string,
  vars: Record<string, string>
): { result: string; unresolved: string[] } {
  if (!text) {
    return { result: text, unresolved: [] }
  }

  const unresolvedSet = new Set<string>()
  const result = text.replace(VARIABLE_PATTERN, (match, name: string) => {
    if (Object.prototype.hasOwnProperty.call(vars, name)) {
      return vars[name]
    }
    unresolvedSet.add(name)
    return match
  })

  return {
    result,
    unresolved: Array.from(unresolvedSet),
  }
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 B'
  }
  if (bytes < 1024) {
    return `${Math.round(bytes)} B`
  }
  const kb = bytes / 1024
  if (kb < 1024) {
    return `${kb.toFixed(1)} KB`
  }
  const mb = kb / 1024
  return `${mb.toFixed(2)} MB`
}
