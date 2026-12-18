import { describe, expect, it, vi } from 'vitest'
import {
  createDefaultAuthConfig,
  createDefaultRequestTab,
  type RequestTab,
} from '../../types/relayapi'
import {
  buildResolvedRequestParts,
  executeTabRequest,
  formatPrettyResponse,
} from '../requestExecutor'

function makeTab(overrides: Partial<RequestTab> = {}): RequestTab {
  return createDefaultRequestTab({
    method: 'POST',
    url: 'https://{{host}}/items',
    headers: [
      { id: 'h1', key: 'X-Api-Key', value: '{{apiKey}}', enabled: true },
      { id: 'h2', key: 'X-Disabled', value: 'ignored', enabled: false },
    ],
    body: '{"token":"{{bodyToken}}"}',
    auth: {
      ...createDefaultAuthConfig(),
      type: 'bearer',
      bearerToken: '{{authToken}}',
    },
    useProxy: true,
    ...overrides,
  })
}

describe('buildResolvedRequestParts', () => {
  it('interpolates url, headers, auth, and body and collects unresolved variables', () => {
    const tab = makeTab()
    const parts = buildResolvedRequestParts(tab, {
      host: 'api.example.com',
      apiKey: 'secret-key',
    })

    expect(parts.finalUrl).toBe('https://api.example.com/items')
    expect(parts.finalHeaders).toEqual({
      'X-Api-Key': 'secret-key',
      Authorization: 'Bearer {{authToken}}',
    })
    expect(parts.requestBody).toBe('{"token":"{{bodyToken}}"}')
    expect(parts.unresolvedVars).toEqual(['authToken', 'bodyToken'])
  })

  it('prefixes https:// when scheme is omitted and skips body for GET requests', () => {
    const tab = makeTab({
      method: 'GET',
      url: 'localhost:3000/health',
      body: '{"ignored":true}',
      auth: createDefaultAuthConfig(),
      headers: [],
    })

    const parts = buildResolvedRequestParts(tab, {})

    expect(parts.finalUrl).toBe('https://localhost:3000/health')
    expect(parts.requestBody).toBeUndefined()
    expect(parts.unresolvedVars).toEqual([])
  })
})

describe('formatPrettyResponse', () => {
  it('formats valid JSON responses and leaves invalid or plain text unchanged', () => {
    expect(formatPrettyResponse('{"ok":true}', 'application/json')).toBe(
      '{\n  "ok": true\n}'
    )
    expect(formatPrettyResponse('not json', 'text/plain')).toBe('not json')
    expect(formatPrettyResponse('{broken', 'application/json')).toBe('{broken')
  })
})

describe('executeTabRequest', () => {
  it('executes via /api/proxy in Proxy mode, runs pm.test, and returns envUpdates', async () => {
    const tab = makeTab({
      method: 'GET',
      url: 'https://api.example.com/profile',
      headers: [],
      body: '',
      auth: createDefaultAuthConfig(),
      testScript: `
        pm.test("Status is 200", function () {
          pm.expect(pm.response.code).to.equal(200);
        });
        pm.environment.set("token", pm.response.json().token);
        pm.globals.set("lastUser", pm.response.json().user);
      `,
      useProxy: true,
    })

    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 200,
          statusText: 'OK',
          headers: [{ key: 'Content-Type', value: 'application/json' }],
          bodyText: JSON.stringify({ token: 'tok-99', user: 'ada' }),
          isBase64: false,
          contentType: 'application/json',
          durationMs: 42,
          sizeBytes: 31,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    )

    const controller = new AbortController()
    const result = await executeTabRequest({
      tab,
      variables: {},
      envVarsMap: {},
      globalVarsMap: {},
      signal: controller.signal,
      fetchImpl: mockFetch,
    })

    expect(mockFetch).toHaveBeenCalledTimes(1)
    expect(mockFetch.mock.calls[0][0]).toBe('/api/proxy')

    expect(result.responseState.status).toBe(200)
    expect(result.responseState.proxied).toBe(true)
    expect(result.responseState.duration).toBe(42)
    expect(result.responseState.sizeBytes).toBe(31)
    expect(result.responseState.error).toBe('')
    expect(result.responseState.testResults).toEqual([
      { name: 'Status is 200', passed: true },
    ])
    expect(result.envUpdates).toEqual({ token: 'tok-99' })
    expect(result.globalUpdates).toEqual({ lastUser: 'ada' })
    expect(result.historyEntry).not.toBeNull()
    expect(result.historyEntry?.status).toBe(200)
    expect(result.historyEntry?.url).toBe('https://api.example.com/profile')
  })

  it('preserves 404 status and body in Direct mode', async () => {
    const tab = makeTab({
      method: 'GET',
      url: 'https://api.example.com/missing',
      headers: [],
      body: '',
      auth: createDefaultAuthConfig(),
      testScript: '',
      useProxy: false,
    })

    const bodyJson = JSON.stringify({ error: 'Not found' })
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(bodyJson, {
        status: 404,
        statusText: 'Not Found',
        headers: { 'Content-Type': 'application/json' },
      })
    )

    const controller = new AbortController()
    const result = await executeTabRequest({
      tab,
      variables: {},
      envVarsMap: {},
      globalVarsMap: {},
      signal: controller.signal,
      fetchImpl: mockFetch,
    })

    expect(mockFetch).toHaveBeenCalledTimes(1)
    expect(mockFetch.mock.calls[0][0]).toBe('https://api.example.com/missing')

    expect(result.responseState.status).toBe(404)
    expect(result.responseState.statusText).toBe('Not Found')
    expect(result.responseState.rawText).toBe(bodyJson)
    expect(result.responseState.prettyText).toBe('{\n  "error": "Not found"\n}')
    expect(result.responseState.error).toBe('HTTP 404: Not Found')
    expect(result.responseState.proxied).toBe(false)
    expect(result.historyEntry?.status).toBe(404)
  })

  it('returns null historyEntry when proxy returns non-OK HTTP status', async () => {
    const tab = makeTab({
      method: 'GET',
      url: 'https://api.example.com/fail',
      useProxy: true,
    })

    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ error: 'Bad Gateway' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      })
    )

    const controller = new AbortController()
    const result = await executeTabRequest({
      tab,
      variables: {},
      envVarsMap: {},
      globalVarsMap: {},
      signal: controller.signal,
      fetchImpl: mockFetch,
    })

    expect(result.responseState.status).toBeNull()
    expect(result.responseState.error).toBe('Bad Gateway')
    expect(result.responseState.proxied).toBe(true)
    expect(result.historyEntry).toBeNull()
  })

  it('returns Request cancelled and null historyEntry on AbortError', async () => {
    const tab = makeTab({
      method: 'GET',
      url: 'https://api.example.com/slow',
      useProxy: false,
    })

    const abortErr = new DOMException('The operation was aborted.', 'AbortError')
    const mockFetch = vi.fn<typeof fetch>().mockRejectedValue(abortErr)

    const controller = new AbortController()
    const result = await executeTabRequest({
      tab,
      variables: {},
      envVarsMap: {},
      globalVarsMap: {},
      signal: controller.signal,
      fetchImpl: mockFetch,
    })

    expect(result.responseState.status).toBeNull()
    expect(result.responseState.error).toBe('Request cancelled')
    expect(result.historyEntry).toBeNull()
    expect(result.envUpdates).toEqual({})
    expect(result.globalUpdates).toEqual({})
  })
})
