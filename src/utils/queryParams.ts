import { v4 as uuidv4 } from 'uuid'
import { createEmptyKeyValueRow, type KeyValueRow } from '../types/relayapi'

const TEMPLATE_SPLIT_PATTERN = /(\{\{\s*[a-zA-Z0-9_.-]+\s*\}\})/g
const TEMPLATE_EXACT_PATTERN = /^\{\{\s*[a-zA-Z0-9_.-]+\s*\}\}$/

function splitUrlParts(url: string): { baseUrl: string; queryString: string; hash: string } {
  const hashIndex = url.indexOf('#')
  const withoutHash = hashIndex >= 0 ? url.slice(0, hashIndex) : url
  const hash = hashIndex >= 0 ? url.slice(hashIndex) : ''

  const queryIndex = withoutHash.indexOf('?')
  const baseUrl = queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash
  const queryString = queryIndex >= 0 ? withoutHash.slice(queryIndex + 1) : ''

  return { baseUrl, queryString, hash }
}

function safeDecodeQuerySegment(segment: string): string {
  if (!segment) return ''
  const parts = segment.split(TEMPLATE_SPLIT_PATTERN)
  return parts
    .map((part) => {
      if (!part) return ''
      if (TEMPLATE_EXACT_PATTERN.test(part)) {
        return part
      }
      const plusDecoded = part.replace(/\+/g, ' ')
      try {
        return decodeURIComponent(plusDecoded)
      } catch {
        return plusDecoded
      }
    })
    .join('')
}

function encodeQuerySegmentPreservingVars(segment: string): string {
  if (!segment) return ''
  const parts = segment.split(TEMPLATE_SPLIT_PATTERN)
  return parts
    .map((part) => {
      if (!part) return ''
      if (TEMPLATE_EXACT_PATTERN.test(part)) {
        return part
      }
      return encodeURIComponent(part)
    })
    .join('')
}

export function parseQueryParamsFromUrl(url: string): KeyValueRow[] {
  const { queryString } = splitUrlParts(url)
  if (!queryString) {
    return []
  }

  const rows: KeyValueRow[] = []
  for (const pair of queryString.split('&')) {
    if (!pair) continue
    const eqIndex = pair.indexOf('=')
    if (eqIndex === -1) {
      rows.push({
        id: uuidv4(),
        key: safeDecodeQuerySegment(pair),
        value: '',
        enabled: true,
      })
    } else {
      rows.push({
        id: uuidv4(),
        key: safeDecodeQuerySegment(pair.slice(0, eqIndex)),
        value: safeDecodeQuerySegment(pair.slice(eqIndex + 1)),
        enabled: true,
      })
    }
  }

  return rows
}

export function mergeUrlWithParams(currentUrl: string, params: KeyValueRow[]): string {
  const { baseUrl, hash } = splitUrlParts(currentUrl)

  const queryPairs: string[] = []
  for (const row of params) {
    if (!row.enabled) continue
    const trimmedKey = row.key.trim()
    if (!trimmedKey) continue
    const encodedKey = encodeQuerySegmentPreservingVars(trimmedKey)
    const encodedValue = encodeQuerySegmentPreservingVars(row.value)
    queryPairs.push(`${encodedKey}=${encodedValue}`)
  }

  if (queryPairs.length === 0) {
    return `${baseUrl}${hash}`
  }

  return `${baseUrl}?${queryPairs.join('&')}${hash}`
}

export function syncParamsFromUrlChange(newUrl: string, prevParams: KeyValueRow[]): KeyValueRow[] {
  const parsed = parseQueryParamsFromUrl(newUrl)
  const prevEnabled = prevParams.filter((row) => row.enabled)
  const prevDisabled = prevParams.filter((row) => !row.enabled)

  const syncedEnabled = parsed.map((row, index) => ({
    ...row,
    id: prevEnabled[index]?.id ?? row.id,
  }))

  const combined = [...syncedEnabled, ...prevDisabled]
  if (combined.length === 0) {
    return [createEmptyKeyValueRow()]
  }

  return combined
}
