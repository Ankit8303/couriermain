import { v4 as uuidv4 } from 'uuid'
import {
  createDefaultAuthConfig,
  createEmptyKeyValueRow,
  type AuthConfig,
  type Collection,
  type CollectionFolder,
  type Environment,
  type HttpMethod,
  type KeyValueRow,
  type RequestEntry,
  type RequestTab,
  type SavedRequest,
} from '../types/relayapi'

const STORAGE_KEYS = {
  collections: 'relayapi_collections',
  environments: 'relayapi_environments',
  activeEnvId: 'relayapi_active_env_id',
  globals: 'relayapi_globals',
  openTabs: 'relayapi_open_tabs',
  activeTabId: 'relayapi_active_tab_id',
  sidebarOpen: 'relayapi_sidebar_open',
  requestHistory: 'requestHistory',
} as const

const VALID_METHODS: readonly HttpMethod[] = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH']

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function normalizeMethod(value: unknown): HttpMethod {
  if (typeof value === 'string') {
    const upper = value.toUpperCase()
    if ((VALID_METHODS as readonly string[]).includes(upper)) {
      return upper as HttpMethod
    }
  }
  return 'GET'
}

function normalizeKeyValueRows(raw: unknown): KeyValueRow[] {
  if (!Array.isArray(raw)) return []
  const rows: KeyValueRow[] = []
  for (const item of raw) {
    if (!isRecord(item)) continue
    rows.push({
      id: typeof item.id === 'string' && item.id ? item.id : uuidv4(),
      key: typeof item.key === 'string' ? item.key : String(item.key ?? ''),
      value: typeof item.value === 'string' ? item.value : String(item.value ?? ''),
      enabled: typeof item.enabled === 'boolean' ? item.enabled : true,
    })
  }
  return rows
}

function normalizeAuthConfig(raw: unknown): AuthConfig {
  const defaults = createDefaultAuthConfig()
  if (!isRecord(raw)) return defaults
  const rawType = raw.type
  const type =
    rawType === 'none' || rawType === 'basic' || rawType === 'bearer' || rawType === 'oauth2'
      ? rawType
      : 'none'
  return {
    type,
    basicUser: typeof raw.basicUser === 'string' ? raw.basicUser : '',
    basicPass: typeof raw.basicPass === 'string' ? raw.basicPass : '',
    bearerToken: typeof raw.bearerToken === 'string' ? raw.bearerToken : '',
    oauthTokenUrl: typeof raw.oauthTokenUrl === 'string' ? raw.oauthTokenUrl : '',
    oauthClientId: typeof raw.oauthClientId === 'string' ? raw.oauthClientId : '',
    oauthClientSecret: typeof raw.oauthClientSecret === 'string' ? raw.oauthClientSecret : '',
    oauthAccessToken: typeof raw.oauthAccessToken === 'string' ? raw.oauthAccessToken : null,
  }
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore storage quota / private mode errors
  }
}

function normalizeSavedRequest(raw: unknown, strict = false): SavedRequest {
  if (!isRecord(raw)) {
    throw new Error('Invalid saved request entry.')
  }
  if (strict && typeof raw.name !== 'string') {
    throw new Error('Saved request is missing a valid "name" string.')
  }
  if (strict && typeof raw.url !== 'string') {
    throw new Error('Saved request is missing a valid "url" string.')
  }

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : uuidv4(),
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name : 'Untitled Request',
    method: normalizeMethod(raw.method),
    url: typeof raw.url === 'string' ? raw.url : 'https://',
    params: normalizeKeyValueRows(raw.params),
    headers: normalizeKeyValueRows(raw.headers),
    body: typeof raw.body === 'string' ? raw.body : '',
    auth: normalizeAuthConfig(raw.auth),
    testScript: typeof raw.testScript === 'string' ? raw.testScript : '',
    useProxy: typeof raw.useProxy === 'boolean' ? raw.useProxy : false,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  }
}

function normalizeCollectionFolder(raw: unknown, strict = false): CollectionFolder {
  if (!isRecord(raw)) {
    throw new Error('Invalid collection folder.')
  }
  if (strict && typeof raw.name !== 'string') {
    throw new Error('Collection folder is missing a valid "name" string.')
  }
  const rawRequests = Array.isArray(raw.requests) ? raw.requests : []
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : uuidv4(),
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name : 'Untitled Folder',
    requests: rawRequests.map((r) => normalizeSavedRequest(r, strict)),
  }
}

function normalizeCollection(raw: unknown, strict = false): Collection {
  if (!isRecord(raw)) {
    throw new Error('Invalid collection entry.')
  }
  if (strict && typeof raw.name !== 'string') {
    throw new Error('Collection is missing a valid "name" string.')
  }
  const rawRequests = Array.isArray(raw.requests) ? raw.requests : []
  const rawFolders = Array.isArray(raw.folders) ? raw.folders : []
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : uuidv4(),
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name : 'Untitled Collection',
    requests: rawRequests.map((r) => normalizeSavedRequest(r, strict)),
    folders: rawFolders.map((f) => normalizeCollectionFolder(f, strict)),
  }
}

export function loadCollections(): Collection[] {
  const parsed = readJson<unknown>(STORAGE_KEYS.collections, [])
  if (!Array.isArray(parsed)) return []
  const collections: Collection[] = []
  for (const item of parsed) {
    try {
      collections.push(normalizeCollection(item))
    } catch {
      // Skip malformed entry
    }
  }
  return collections
}

export function saveCollections(collections: Collection[]): void {
  writeJson(STORAGE_KEYS.collections, collections)
}

export function loadEnvironments(): Environment[] {
  const parsed = readJson<unknown>(STORAGE_KEYS.environments, [])
  if (!Array.isArray(parsed)) return []
  const envs: Environment[] = []
  for (const item of parsed) {
    if (!isRecord(item)) continue
    envs.push({
      id: typeof item.id === 'string' && item.id ? item.id : uuidv4(),
      name: typeof item.name === 'string' && item.name.trim() ? item.name : 'Environment',
      variables: normalizeKeyValueRows(item.variables),
    })
  }
  return envs
}

export function saveEnvironments(environments: Environment[]): void {
  writeJson(STORAGE_KEYS.environments, environments)
}

export function loadActiveEnvId(): string | null {
  try {
    const val = localStorage.getItem(STORAGE_KEYS.activeEnvId)
    return val ? val : null
  } catch {
    return null
  }
}

export function saveActiveEnvId(id: string | null): void {
  try {
    if (id === null) {
      localStorage.removeItem(STORAGE_KEYS.activeEnvId)
    } else {
      localStorage.setItem(STORAGE_KEYS.activeEnvId, id)
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadGlobals(): KeyValueRow[] {
  const parsed = readJson<unknown>(STORAGE_KEYS.globals, [])
  const rows = normalizeKeyValueRows(parsed)
  return rows.length > 0 ? rows : [createEmptyKeyValueRow()]
}

export function saveGlobals(globals: KeyValueRow[]): void {
  writeJson(STORAGE_KEYS.globals, globals)
}

export function loadOpenTabs(): RequestTab[] {
  const parsed = readJson<unknown>(STORAGE_KEYS.openTabs, [])
  if (!Array.isArray(parsed)) return []
  const tabs: RequestTab[] = []
  for (const item of parsed) {
    if (!isRecord(item)) continue
    const params = normalizeKeyValueRows(item.params)
    const headers = normalizeKeyValueRows(item.headers)
    tabs.push({
      id: typeof item.id === 'string' && item.id ? item.id : uuidv4(),
      name: typeof item.name === 'string' && item.name ? item.name : 'Untitled Request',
      savedRequestId: typeof item.savedRequestId === 'string' ? item.savedRequestId : null,
      collectionId: typeof item.collectionId === 'string' ? item.collectionId : null,
      folderId: typeof item.folderId === 'string' ? item.folderId : null,
      isDirty: typeof item.isDirty === 'boolean' ? item.isDirty : false,
      method: normalizeMethod(item.method),
      url: typeof item.url === 'string' ? item.url : 'https://',
      params: params.length > 0 ? params : [createEmptyKeyValueRow()],
      headers: headers.length > 0 ? headers : [createEmptyKeyValueRow()],
      body: typeof item.body === 'string' ? item.body : '',
      auth: normalizeAuthConfig(item.auth),
      testScript: typeof item.testScript === 'string' ? item.testScript : '',
      useProxy: typeof item.useProxy === 'boolean' ? item.useProxy : false,
    })
  }
  return tabs
}

export function saveOpenTabs(tabs: RequestTab[]): void {
  writeJson(STORAGE_KEYS.openTabs, tabs)
}

export function loadActiveTabId(): string | null {
  try {
    const val = localStorage.getItem(STORAGE_KEYS.activeTabId)
    return val ? val : null
  } catch {
    return null
  }
}

export function saveActiveTabId(id: string | null): void {
  try {
    if (id === null) {
      localStorage.removeItem(STORAGE_KEYS.activeTabId)
    } else {
      localStorage.setItem(STORAGE_KEYS.activeTabId, id)
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadSidebarOpen(defaultValue = true): boolean {
  try {
    const val = localStorage.getItem(STORAGE_KEYS.sidebarOpen)
    if (val === null) return defaultValue
    return val === 'true'
  } catch {
    return defaultValue
  }
}

export function saveSidebarOpen(open: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEYS.sidebarOpen, String(open))
  } catch {
    // Ignore storage errors
  }
}

export function loadRequestHistory(): RequestEntry[] {
  const parsed = readJson<unknown>(STORAGE_KEYS.requestHistory, [])
  if (!Array.isArray(parsed)) return []

  const entries: RequestEntry[] = []
  for (const item of parsed) {
    if (!isRecord(item)) continue
    if (typeof item.url !== 'string') continue

    const entry: RequestEntry = {
      id: typeof item.id === 'string' && item.id ? item.id : uuidv4(),
      url: item.url,
      method: typeof item.method === 'string' ? item.method : 'GET',
      timestamp: typeof item.timestamp === 'string' ? item.timestamp : new Date().toISOString(),
    }

    if (typeof item.body === 'string') {
      entry.body = item.body
    }
    if (Array.isArray(item.headers)) {
      entry.headers = normalizeKeyValueRows(item.headers)
    }
    if (Array.isArray(item.params)) {
      entry.params = normalizeKeyValueRows(item.params)
    }
    if (isRecord(item.auth)) {
      entry.auth = normalizeAuthConfig(item.auth)
    }
    if (typeof item.testScript === 'string') {
      entry.testScript = item.testScript
    }
    if (typeof item.status === 'number' || item.status === null) {
      entry.status = item.status
    }

    entries.push(entry)
  }
  return entries
}

export function saveRequestHistory(entries: RequestEntry[]): void {
  writeJson(STORAGE_KEYS.requestHistory, entries)
}

export function clearRequestHistory(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.requestHistory)
  } catch {
    // Ignore storage errors
  }
}

export function exportCollectionsJson(collections: Collection[]): string {
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      collections,
    },
    null,
    2
  )
}

export function parseImportedCollectionsJson(jsonText: string): Collection[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(jsonText)
  } catch {
    throw new Error('Invalid JSON file. Please select a valid RelayAPI collections export.')
  }

  let rawCollections: unknown
  if (Array.isArray(parsed)) {
    rawCollections = parsed
  } else if (isRecord(parsed) && Array.isArray(parsed.collections)) {
    rawCollections = parsed.collections
  } else {
    throw new Error('Invalid collections format. Expected an array or an object with a "collections" array.')
  }

  return (rawCollections as unknown[]).map((col) => normalizeCollection(col, true))
}
