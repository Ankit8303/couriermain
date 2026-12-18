import { v4 as uuidv4 } from 'uuid'

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'

export type AuthType = 'none' | 'basic' | 'bearer' | 'oauth2'

export interface KeyValueRow {
  id: string
  key: string
  value: string
  enabled: boolean
}

export interface AuthConfig {
  type: AuthType
  basicUser: string
  basicPass: string
  bearerToken: string
  oauthTokenUrl: string
  oauthClientId: string
  oauthClientSecret: string
  oauthAccessToken: string | null
}

export interface RequestTab {
  id: string
  name: string
  savedRequestId: string | null
  collectionId: string | null
  folderId: string | null
  isDirty: boolean
  method: HttpMethod
  url: string
  params: KeyValueRow[]
  headers: KeyValueRow[]
  body: string
  auth: AuthConfig
  testScript: string
  useProxy: boolean
}

export interface SavedRequest {
  id: string
  name: string
  method: HttpMethod
  url: string
  params: KeyValueRow[]
  headers: KeyValueRow[]
  body: string
  auth: AuthConfig
  testScript?: string
  useProxy?: boolean
  updatedAt: string
}

export interface CollectionFolder {
  id: string
  name: string
  requests: SavedRequest[]
}

export interface Collection {
  id: string
  name: string
  requests: SavedRequest[]
  folders: CollectionFolder[]
}

export interface SaveRequestTarget {
  name: string
  collectionId: string
  folderId: string | null
  newCollectionName?: string
  newFolderName?: string
}

export interface RequestEntry {
  id: string
  url: string
  method: HttpMethod | string
  timestamp: string
  body?: string
  headers?: KeyValueRow[]
  params?: KeyValueRow[]
  auth?: AuthConfig
  testScript?: string
  status?: number | null
}

export interface Environment {
  id: string
  name: string
  variables: KeyValueRow[]
}

export interface ResponseHeader {
  key: string
  value: string
}

export interface TestResult {
  name: string
  passed: boolean
  error?: string
}

export interface ResponseState {
  rawText: string
  prettyText: string
  contentType: string
  status: number | null
  statusText: string
  duration: number | null
  sizeBytes: number | null
  headers: ResponseHeader[]
  error: string
  unresolvedVars: string[]
  testResults: TestResult[]
  imageDataUrl?: string
  proxied?: boolean
}

export function createEmptyKeyValueRow(): KeyValueRow {
  return {
    id: uuidv4(),
    key: '',
    value: '',
    enabled: true,
  }
}

export function createDefaultAuthConfig(): AuthConfig {
  return {
    type: 'none',
    basicUser: '',
    basicPass: '',
    bearerToken: '',
    oauthTokenUrl: '',
    oauthClientId: '',
    oauthClientSecret: '',
    oauthAccessToken: null,
  }
}

export function createDefaultRequestTab(partial?: Partial<RequestTab>): RequestTab {
  const defaultAuth = createDefaultAuthConfig()
  return {
    id: uuidv4(),
    name: 'Untitled Request',
    savedRequestId: null,
    collectionId: null,
    folderId: null,
    isDirty: false,
    method: 'GET',
    url: 'https://',
    params: [createEmptyKeyValueRow()],
    headers: [createEmptyKeyValueRow()],
    body: '',
    ...partial,
    auth: partial?.auth ? { ...defaultAuth, ...partial.auth } : defaultAuth,
    testScript: partial?.testScript ?? '',
    useProxy: partial?.useProxy ?? true,
  }
}
