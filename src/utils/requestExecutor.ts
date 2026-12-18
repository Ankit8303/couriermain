import { v4 as uuidv4 } from 'uuid'
import type {
  RequestEntry,
  RequestTab,
  ResponseHeader,
  ResponseState,
} from '../types/relayapi'
import { buildAuthHeader } from './auth'
import { runTestScript } from './testRunner'
import { interpolateVariables } from './variables'

interface ProxyResponsePayload {
  status: number
  statusText: string
  headers: ResponseHeader[]
  bodyText: string
  isBase64: boolean
  contentType: string
  durationMs: number
  sizeBytes: number
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode(...chunk)
  }
  return btoa(binary)
}

export function buildResolvedRequestParts(
  tab: RequestTab,
  variables: Record<string, string>
): {
  finalUrl: string
  finalHeaders: Record<string, string>
  requestBody: string | undefined
  unresolvedVars: string[]
} {
  const unresolvedSet = new Set<string>()
  const urlInterp = interpolateVariables(tab.url, variables)
  for (const name of urlInterp.unresolved) unresolvedSet.add(name)

  const customHeaders: Record<string, string> = {}
  for (const row of tab.headers) {
    if (!row.enabled) continue
    const rawKey = row.key.trim()
    if (!rawKey) continue
    const keyInterp = interpolateVariables(rawKey, variables)
    const valInterp = interpolateVariables(row.value, variables)
    for (const name of keyInterp.unresolved) unresolvedSet.add(name)
    for (const name of valInterp.unresolved) unresolvedSet.add(name)
    const resolvedKey = keyInterp.result.trim()
    if (resolvedKey) {
      customHeaders[resolvedKey] = valInterp.result.trim()
    }
  }

  const authResult = buildAuthHeader(tab.auth, variables)
  for (const name of authResult.unresolved) unresolvedSet.add(name)
  const finalHeaders: Record<string, string> = {
    ...customHeaders,
    ...authResult.header,
  }

  let requestBody: string | undefined
  if (tab.method !== 'GET' && tab.body) {
    const bodyInterp = interpolateVariables(tab.body, variables)
    for (const name of bodyInterp.unresolved) unresolvedSet.add(name)
    requestBody = bodyInterp.result
  }

  const unresolvedVars = Array.from(unresolvedSet)
  const trimmedUrl = urlInterp.result.trim()
  const finalUrl = /^https?:\/\//i.test(trimmedUrl) ? trimmedUrl : `https://${trimmedUrl}`

  return {
    finalUrl,
    finalHeaders,
    requestBody,
    unresolvedVars,
  }
}

export function formatPrettyResponse(rawText: string, contentType: string): string {
  const trimmed = rawText.trim()
  const looksLikeJson =
    contentType.toLowerCase().includes('application/json') ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[')

  if (!looksLikeJson || !trimmed) {
    return rawText
  }

  try {
    return JSON.stringify(JSON.parse(rawText), null, 2)
  } catch {
    return rawText
  }
}

export async function executeTabRequest(params: {
  tab: RequestTab
  variables: Record<string, string>
  envVarsMap: Record<string, string>
  globalVarsMap: Record<string, string>
  signal: AbortSignal
  fetchImpl?: typeof fetch
}): Promise<{
  responseState: ResponseState
  historyEntry: RequestEntry | null
  envUpdates: Record<string, string>
  globalUpdates: Record<string, string>
}> {
  const { tab, variables, envVarsMap, globalVarsMap, signal, fetchImpl = fetch } = params
  const { finalUrl, finalHeaders, requestBody, unresolvedVars } = buildResolvedRequestParts(
    tab,
    variables
  )

  try {
    let status: number | null = null
    let statusText = ''
    let duration: number | null = null
    let sizeBytes: number | null = null
    let responseHeaders: ResponseHeader[] = []
    let rawText = ''
    let contentType = ''
    let imageDataUrl: string | undefined

    const start = performance.now()

    if (tab.useProxy) {
      const proxyResp = await fetchImpl('/api/proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: finalUrl,
          method: tab.method,
          headers: finalHeaders,
          body: requestBody,
        }),
        signal,
      })

      let payload: unknown = null
      try {
        payload = await proxyResp.json()
      } catch {
        payload = null
      }

      if (!proxyResp.ok) {
        const proxyError =
          payload &&
          typeof payload === 'object' &&
          'error' in payload &&
          typeof (payload as { error?: unknown }).error === 'string'
            ? (payload as { error: string }).error
            : `Proxy error (${proxyResp.status})`

        return {
          responseState: {
            rawText: '',
            prettyText: '',
            contentType: '',
            status: null,
            statusText: '',
            duration: Math.round(performance.now() - start),
            sizeBytes: null,
            headers: [],
            error: proxyError,
            unresolvedVars,
            testResults: [],
            proxied: true,
          },
          historyEntry: null,
          envUpdates: {},
          globalUpdates: {},
        }
      }

      const proxyPayload = payload as ProxyResponsePayload
      status = typeof proxyPayload.status === 'number' ? proxyPayload.status : 0
      statusText = proxyPayload.statusText ?? ''
      duration =
        typeof proxyPayload.durationMs === 'number'
          ? proxyPayload.durationMs
          : Math.round(performance.now() - start)
      sizeBytes = typeof proxyPayload.sizeBytes === 'number' ? proxyPayload.sizeBytes : null
      responseHeaders = Array.isArray(proxyPayload.headers) ? proxyPayload.headers : []
      contentType = proxyPayload.contentType ?? ''
      rawText = proxyPayload.bodyText ?? ''

      if (proxyPayload.isBase64) {
        imageDataUrl = `data:${contentType || 'image/png'};base64,${rawText}`
      }
    } else {
      const res = await fetchImpl(finalUrl, {
        method: tab.method,
        headers: finalHeaders,
        body: requestBody,
        signal,
      })

      const buffer = await res.arrayBuffer()
      duration = Math.round(performance.now() - start)
      sizeBytes = buffer.byteLength
      status = res.status
      statusText = res.statusText
      contentType = res.headers.get('Content-Type') || ''

      const collectedHeaders: ResponseHeader[] = []
      res.headers.forEach((value, key) => {
        collectedHeaders.push({ key, value })
      })
      responseHeaders = collectedHeaders

      if (contentType.toLowerCase().startsWith('image/')) {
        const base64 = arrayBufferToBase64(buffer)
        rawText = base64
        imageDataUrl = `data:${contentType};base64,${base64}`
      } else {
        rawText = new TextDecoder('utf-8').decode(buffer)
      }
    }

    const prettyText = imageDataUrl ? '' : formatPrettyResponse(rawText, contentType)
    const error =
      status !== null && status >= 400
        ? `HTTP ${status}: ${statusText || 'Request failed'}`
        : ''

    const testRun = runTestScript(tab.testScript, {
      status: status ?? 0,
      statusText,
      responseTime: duration ?? 0,
      bodyText: rawText,
      headers: responseHeaders,
      envVars: envVarsMap,
      globalVars: globalVarsMap,
    })

    const testResults = [...testRun.results]
    if (testRun.scriptError) {
      testResults.push({
        name: 'Test Script Execution',
        passed: false,
        error: testRun.scriptError,
      })
    }

    return {
      responseState: {
        rawText,
        prettyText,
        contentType,
        status,
        statusText,
        duration,
        sizeBytes,
        headers: responseHeaders,
        error,
        unresolvedVars,
        testResults,
        imageDataUrl,
        proxied: tab.useProxy,
      },
      historyEntry: {
        id: uuidv4(),
        url: finalUrl,
        method: tab.method,
        timestamp: new Date().toISOString(),
        body: tab.body,
        headers: tab.headers,
        params: tab.params,
        auth: tab.auth,
        testScript: tab.testScript,
        status,
      },
      envUpdates: testRun.envUpdates,
      globalUpdates: testRun.globalUpdates,
    }
  } catch (err: unknown) {
    const isAbort =
      (err instanceof DOMException && err.name === 'AbortError') ||
      (err instanceof Error && err.name === 'AbortError')

    return {
      responseState: {
        rawText: '',
        prettyText: '',
        contentType: '',
        status: null,
        statusText: '',
        duration: null,
        sizeBytes: null,
        headers: [],
        error: isAbort
          ? 'Request cancelled'
          : err instanceof Error
          ? err.message
          : 'Request failed',
        unresolvedVars,
        testResults: [],
        proxied: tab.useProxy,
      },
      historyEntry: null,
      envUpdates: {},
      globalUpdates: {},
    }
  }
}
