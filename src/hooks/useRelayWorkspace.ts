import { useEffect, useMemo, useRef, useState } from 'react'
import { v4 as uuidv4 } from 'uuid'
import {
  createDefaultAuthConfig,
  createDefaultRequestTab,
  createEmptyKeyValueRow,
  type Collection,
  type Environment,
  type HttpMethod,
  type KeyValueRow,
  type RequestEntry,
  type RequestTab,
  type ResponseState,
  type SavedRequest,
  type SaveRequestTarget,
} from '../types/relayapi'
import {
  buildSavedRequestFromTab,
  cloneImportedCollectionsWithFreshIds,
  createCollectionInList,
  createFolderInCollection,
  deleteCollectionInList,
  deleteFolderInCollection,
  deleteSavedRequestInCollections,
  duplicateSavedRequestInCollections,
  findSavedRequestLocation,
  renameCollectionInList,
  renameSavedRequestInCollections,
  saveRequestWithTarget,
  updateSavedRequestInCollections,
} from '../utils/collections'
import type { parseCurlCommand } from '../utils/curlParser'
import { syncParamsFromUrlChange } from '../utils/queryParams'
import { buildResolvedRequestParts } from '../utils/requestExecutor'
import {
  clearRequestHistory,
  exportCollectionsJson,
  loadActiveEnvId,
  loadActiveTabId,
  loadCollections,
  loadEnvironments,
  loadGlobals,
  loadOpenTabs,
  loadRequestHistory,
  loadSidebarOpen,
  parseImportedCollectionsJson,
  saveActiveEnvId,
  saveActiveTabId,
  saveCollections,
  saveEnvironments,
  saveGlobals,
  saveOpenTabs,
  saveRequestHistory,
  saveSidebarOpen,
} from '../utils/storage'
import { buildVariablesMap } from '../utils/variables'

export const EMPTY_RESPONSE_STATE: ResponseState = {
  rawText: '',
  prettyText: '',
  contentType: '',
  status: null,
  statusText: '',
  duration: null,
  sizeBytes: null,
  headers: [],
  error: '',
  unresolvedVars: [],
  testResults: [],
}

const VALID_METHODS: readonly HttpMethod[] = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH']

function normalizeHttpMethod(method: string): HttpMethod {
  const upper = method.toUpperCase()
  return (VALID_METHODS as readonly string[]).includes(upper)
    ? (upper as HttpMethod)
    : 'GET'
}

function mergeKeyValueUpdates(
  rows: KeyValueRow[],
  updates: Record<string, string>
): KeyValueRow[] {
  const next = rows.map((row) => ({ ...row }))
  for (const [key, value] of Object.entries(updates)) {
    const trimmed = key.trim()
    if (!trimmed) continue
    const existingIdx = next.findIndex((row) => row.key.trim() === trimmed)
    if (existingIdx >= 0) {
      next[existingIdx] = {
        ...next[existingIdx],
        value,
        enabled: true,
      }
    } else {
      next.push({
        id: uuidv4(),
        key: trimmed,
        value,
        enabled: true,
      })
    }
  }
  return next
}

export function useRelayWorkspace() {
  const [collections, setCollections] = useState<Collection[]>(() => loadCollections())
  const [environments, setEnvironments] = useState<Environment[]>(() => loadEnvironments())
  const [activeEnvId, setActiveEnvId] = useState<string | null>(() => loadActiveEnvId())
  const [globals, setGlobals] = useState<KeyValueRow[]>(() => loadGlobals())
  const [tabs, setTabs] = useState<RequestTab[]>(() => {
    const loaded = loadOpenTabs()
    return loaded.length > 0 ? loaded : [createDefaultRequestTab()]
  })
  const [activeTabId, setActiveTabId] = useState<string>(() => loadActiveTabId() ?? '')
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    loadSidebarOpen(typeof window !== 'undefined' ? window.innerWidth >= 768 : true)
  )
  const [history, setHistory] = useState<RequestEntry[]>(() => loadRequestHistory())

  const [responseByTabId, setResponseByTabId] = useState<Record<string, ResponseState>>({})
  const [loadingByTabId, setLoadingByTabId] = useState<Record<string, boolean>>({})
  const [showSheet, setShowSheet] = useState(false)

  const [envModalOpen, setEnvModalOpen] = useState(false)
  const [saveModalOpen, setSaveModalOpen] = useState(false)
  const [saveAsMode, setSaveAsMode] = useState(false)
  const [curlModalOpen, setCurlModalOpen] = useState(false)
  const [codeModalOpen, setCodeModalOpen] = useState(false)

  const abortControllerRef = useRef<AbortController | null>(null)
  const abortControllersByTabIdRef = useRef<Record<string, AbortController | null>>({})

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0]
  const resolvedActiveTabId = activeTab.id

  useEffect(() => {
    document.body.classList.toggle('bg-gray-900', showSheet)
  }, [showSheet])

  useEffect(() => {
    saveCollections(collections)
  }, [collections])

  useEffect(() => {
    saveEnvironments(environments)
  }, [environments])

  useEffect(() => {
    saveActiveEnvId(activeEnvId)
  }, [activeEnvId])

  useEffect(() => {
    saveGlobals(globals)
  }, [globals])

  useEffect(() => {
    saveOpenTabs(tabs)
  }, [tabs])

  useEffect(() => {
    saveActiveTabId(resolvedActiveTabId)
  }, [resolvedActiveTabId])

  useEffect(() => {
    saveSidebarOpen(sidebarOpen)
  }, [sidebarOpen])

  useEffect(() => {
    if (history.length === 0) {
      clearRequestHistory()
    } else {
      saveRequestHistory(history)
    }
  }, [history])

  useEffect(() => {
    abortControllerRef.current =
      abortControllersByTabIdRef.current[resolvedActiveTabId] ?? null
  }, [resolvedActiveTabId])

  const activeEnv = useMemo(
    () => environments.find((env) => env.id === activeEnvId) ?? null,
    [environments, activeEnvId]
  )

  const variables = useMemo(
    () => buildVariablesMap(globals, activeEnv),
    [globals, activeEnv]
  )
  const envVarsMap = useMemo(
    () => buildVariablesMap([], activeEnv),
    [activeEnv]
  )
  const globalVarsMap = useMemo(
    () => buildVariablesMap(globals, null),
    [globals]
  )

  const updateTabById = (
    tabId: string,
    updater: (prev: RequestTab) => RequestTab
  ) => {
    setTabs((prevTabs) =>
      prevTabs.map((tab) => (tab.id === tabId ? updater(tab) : tab))
    )
  }

  const handleSelectTab = (id: string) => {
    setActiveTabId(id)
  }

  const handleNewTab = () => {
    const created = createDefaultRequestTab()
    setTabs((prev) => [...prev, created])
    setActiveTabId(created.id)
  }

  const handleCloseTab = (id: string) => {
    abortControllersByTabIdRef.current[id]?.abort()
    delete abortControllersByTabIdRef.current[id]

    setResponseByTabId((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
    setLoadingByTabId((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })

    setTabs((prevTabs) => {
      const idx = prevTabs.findIndex((t) => t.id === id)
      const remaining = prevTabs.filter((t) => t.id !== id)
      if (remaining.length === 0) {
        const fresh = createDefaultRequestTab()
        setActiveTabId(fresh.id)
        return [fresh]
      }
      if (resolvedActiveTabId === id) {
        const nextTab = remaining[Math.min(idx, remaining.length - 1)]
        setActiveTabId(nextTab.id)
      }
      return remaining
    })
  }

  const handleResetActiveTab = () => {
    const targetId = resolvedActiveTabId
    abortControllersByTabIdRef.current[targetId]?.abort()
    abortControllersByTabIdRef.current[targetId] = null
    if (abortControllerRef.current) {
      abortControllerRef.current = null
    }

    setTabs((prev) =>
      prev.map((tab) =>
        tab.id === targetId ? createDefaultRequestTab({ id: targetId }) : tab
      )
    )
    setResponseByTabId((prev) => {
      const next = { ...prev }
      delete next[targetId]
      return next
    })
    setLoadingByTabId((prev) => ({ ...prev, [targetId]: false }))
    setShowSheet(false)
  }

  const handleCancelRequest = (tabId: string) => {
    const controller =
      abortControllersByTabIdRef.current[tabId] ?? abortControllerRef.current
    controller?.abort()
  }

  const handleRequestLoading = () => {
    const targetTabId = resolvedActiveTabId
    abortControllersByTabIdRef.current[targetTabId] = abortControllerRef.current
    setLoadingByTabId((prev) => ({ ...prev, [targetTabId]: true }))
    setResponseByTabId((prev) => ({
      ...prev,
      [targetTabId]: EMPTY_RESPONSE_STATE,
    }))
    setShowSheet(true)
  }

  const handleRequestResponse = (state: ResponseState) => {
    const targetTabId = resolvedActiveTabId
    abortControllersByTabIdRef.current[targetTabId] = null
    setLoadingByTabId((prev) => ({ ...prev, [targetTabId]: false }))
    setResponseByTabId((prev) => ({ ...prev, [targetTabId]: state }))
    setShowSheet(true)
  }

  const handleHistoryAdded = (entry: RequestEntry) => {
    setHistory((prev) => [entry, ...prev.slice(0, 49)])
  }

  const handleClearHistory = () => {
    setHistory([])
  }

  const handleToggleSidebar = () => {
    setSidebarOpen((prev) => !prev)
  }

  const handleApplyEnvUpdates = (
    envUpdates: Record<string, string>,
    globalUpdates: Record<string, string>
  ) => {
    if (Object.keys(envUpdates).length > 0 && activeEnvId) {
      setEnvironments((prev) =>
        prev.map((env) =>
          env.id === activeEnvId
            ? { ...env, variables: mergeKeyValueUpdates(env.variables, envUpdates) }
            : env
        )
      )
    }

    if (Object.keys(globalUpdates).length > 0) {
      setGlobals((prev) => mergeKeyValueUpdates(prev, globalUpdates))
    }
  }

  const handleSave = () => {
    const canUpdateInPlace = findSavedRequestLocation(
      collections,
      activeTab.savedRequestId,
      activeTab.collectionId,
      activeTab.folderId
    )

    if (canUpdateInPlace && activeTab.savedRequestId && activeTab.collectionId) {
      const updatedReq = buildSavedRequestFromTab(
        activeTab,
        activeTab.savedRequestId,
        activeTab.name
      )
      setCollections((prev) =>
        updateSavedRequestInCollections(
          prev,
          activeTab.collectionId!,
          activeTab.folderId,
          updatedReq
        )
      )
      updateTabById(activeTab.id, (prev) => ({ ...prev, isDirty: false }))
      return
    }

    setSaveAsMode(false)
    setSaveModalOpen(true)
  }

  const handleSaveAs = () => {
    setSaveAsMode(true)
    setSaveModalOpen(true)
  }

  const handleConfirmSaveRequest = (target: SaveRequestTarget) => {
    const requestId =
      !saveAsMode && activeTab.savedRequestId ? activeTab.savedRequestId : uuidv4()
    const savedReq = buildSavedRequestFromTab(activeTab, requestId, target.name)
    const result = saveRequestWithTarget(collections, savedReq, target)

    setCollections(result.collections)

    updateTabById(activeTab.id, (prev) => ({
      ...prev,
      name: target.name,
      savedRequestId: savedReq.id,
      collectionId: result.collectionId,
      folderId: result.folderId,
      isDirty: false,
    }))
  }

  const handleOpenSavedRequest = (
    req: SavedRequest,
    collectionId: string,
    folderId: string | null
  ) => {
    const existing = tabs.find((t) => t.savedRequestId === req.id)
    if (existing) {
      setActiveTabId(existing.id)
    } else {
      const opened = createDefaultRequestTab({
        name: req.name,
        savedRequestId: req.id,
        collectionId,
        folderId,
        isDirty: false,
        method: req.method,
        url: req.url,
        params:
          req.params.length > 0 ? req.params : [createEmptyKeyValueRow()],
        headers:
          req.headers.length > 0 ? req.headers : [createEmptyKeyValueRow()],
        body: req.body,
        auth: req.auth,
        testScript: req.testScript ?? '',
        useProxy: req.useProxy ?? true,
      })
      setTabs((prev) => [...prev, opened])
      setActiveTabId(opened.id)
    }

    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setSidebarOpen(false)
    }
  }

  const handleOpenHistoryEntry = (entry: RequestEntry) => {
    const parsedParams = syncParamsFromUrlChange(
      entry.url,
      entry.params ?? [createEmptyKeyValueRow()]
    )
    const opened = createDefaultRequestTab({
      name: entry.url,
      method: normalizeHttpMethod(entry.method),
      url: entry.url,
      params: parsedParams,
      headers:
        entry.headers && entry.headers.length > 0
          ? entry.headers
          : [createEmptyKeyValueRow()],
      body: entry.body ?? '',
      auth: entry.auth,
      testScript: entry.testScript ?? '',
      isDirty: false,
    })
    setTabs((prev) => [...prev, opened])
    setActiveTabId(opened.id)

    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setSidebarOpen(false)
    }
  }

  const handleCreateCollection = (name: string) => {
    setCollections((prev) => createCollectionInList(prev, name))
  }

  const handleRenameCollection = (id: string, name: string) => {
    setCollections((prev) => renameCollectionInList(prev, id, name))
  }

  const handleDeleteCollection = (id: string) => {
    setCollections((prev) => deleteCollectionInList(prev, id))
    setTabs((prev) =>
      prev.map((tab) =>
        tab.collectionId === id
          ? { ...tab, savedRequestId: null, collectionId: null, folderId: null }
          : tab
      )
    )
  }

  const handleCreateFolder = (collectionId: string, name: string) => {
    setCollections((prev) => createFolderInCollection(prev, collectionId, name))
  }

  const handleDeleteFolder = (collectionId: string, folderId: string) => {
    setCollections((prev) => deleteFolderInCollection(prev, collectionId, folderId))
    setTabs((prev) =>
      prev.map((tab) =>
        tab.collectionId === collectionId && tab.folderId === folderId
          ? { ...tab, savedRequestId: null, collectionId: null, folderId: null }
          : tab
      )
    )
  }

  const handleDeleteSavedRequest = (
    collectionId: string,
    folderId: string | null,
    requestId: string
  ) => {
    setCollections((prev) =>
      deleteSavedRequestInCollections(prev, collectionId, folderId, requestId)
    )
    setTabs((prev) =>
      prev.map((tab) =>
        tab.savedRequestId === requestId
          ? { ...tab, savedRequestId: null, collectionId: null, folderId: null }
          : tab
      )
    )
  }

  const handleDuplicateSavedRequest = (
    collectionId: string,
    folderId: string | null,
    requestId: string
  ) => {
    setCollections((prev) =>
      duplicateSavedRequestInCollections(prev, collectionId, folderId, requestId)
    )
  }

  const handleRenameSavedRequest = (
    collectionId: string,
    folderId: string | null,
    requestId: string,
    name: string
  ) => {
    setCollections((prev) =>
      renameSavedRequestInCollections(prev, collectionId, folderId, requestId, name)
    )
    setTabs((prev) =>
      prev.map((tab) =>
        tab.savedRequestId === requestId ? { ...tab, name } : tab
      )
    )
  }

  const handleExportCollections = () => {
    const json = exportCollectionsJson(collections)
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'relayapi-collections.json'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const handleImportCollections = (
    jsonText: string
  ): { ok: boolean; error?: string } => {
    try {
      const imported = parseImportedCollectionsJson(jsonText)
      const withFreshIds = cloneImportedCollectionsWithFreshIds(imported)
      setCollections((prev) => [...prev, ...withFreshIds])
      return { ok: true }
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to import collections.',
      }
    }
  }

  const handleImportCurl = (parsed: ReturnType<typeof parseCurlCommand>) => {
    const opened = createDefaultRequestTab({
      name: parsed.url,
      method: parsed.method,
      url: parsed.url,
      params: syncParamsFromUrlChange(parsed.url, [createEmptyKeyValueRow()]),
      headers:
        parsed.headers.length > 0 ? parsed.headers : [createEmptyKeyValueRow()],
      body: parsed.body,
      auth: parsed.auth
        ? { ...createDefaultAuthConfig(), ...parsed.auth }
        : undefined,
      isDirty: true,
    })
    setTabs((prev) => [...prev, opened])
    setActiveTabId(opened.id)
  }

  const snippetProps = useMemo(() => {
    const resolved = buildResolvedRequestParts(activeTab, variables)
    return {
      method: activeTab.method,
      url: resolved.finalUrl,
      headers: resolved.finalHeaders,
      body: resolved.requestBody,
    }
  }, [activeTab, variables])

  const activeResponseState =
    responseByTabId[resolvedActiveTabId] ?? EMPTY_RESPONSE_STATE
  const activeIsLoading = Boolean(loadingByTabId[resolvedActiveTabId])

  return {
    collections,
    environments,
    setEnvironments,
    activeEnvId,
    setActiveEnvId,
    globals,
    setGlobals,
    tabs,
    activeTabId,
    sidebarOpen,
    setSidebarOpen,
    history,
    responseByTabId,
    loadingByTabId,
    showSheet,
    setShowSheet,
    envModalOpen,
    setEnvModalOpen,
    saveModalOpen,
    setSaveModalOpen,
    saveAsMode,
    curlModalOpen,
    setCurlModalOpen,
    codeModalOpen,
    setCodeModalOpen,
    abortControllerRef,
    abortControllersByTabIdRef,
    activeTab,
    resolvedActiveTabId,
    activeEnv,
    variables,
    envVarsMap,
    globalVarsMap,
    snippetProps,
    activeResponseState,
    activeIsLoading,
    updateTabById,
    handleSelectTab,
    handleNewTab,
    handleCloseTab,
    handleResetActiveTab,
    handleCancelRequest,
    handleRequestLoading,
    handleRequestResponse,
    handleHistoryAdded,
    handleClearHistory,
    handleToggleSidebar,
    handleApplyEnvUpdates,
    handleSave,
    handleSaveAs,
    handleConfirmSaveRequest,
    handleOpenSavedRequest,
    handleOpenHistoryEntry,
    handleCreateCollection,
    handleRenameCollection,
    handleDeleteCollection,
    handleCreateFolder,
    handleDeleteFolder,
    handleDeleteSavedRequest,
    handleDuplicateSavedRequest,
    handleRenameSavedRequest,
    handleExportCollections,
    handleImportCollections,
    handleImportCurl,
  }
}
