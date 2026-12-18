import dns from 'node:dns/promises'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  executeProxyRequest,
  isPrivateOrReservedIp,
  validateTargetUrl,
} from '../proxyCore'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('isPrivateOrReservedIp', () => {
  it('detects private and reserved IPv4 addresses', () => {
    const privateIps = [
      '127.0.0.1',
      '10.0.0.1',
      '172.16.0.1',
      '192.168.1.1',
      '169.254.169.254',
      '100.64.0.1',
      '0.0.0.0',
    ]

    for (const ip of privateIps) {
      expect(isPrivateOrReservedIp(ip), `expected ${ip} to be private/reserved`).toBe(true)
    }
  })

  it('allows public IPv4 addresses', () => {
    const publicIps = ['8.8.8.8', '172.32.0.1', '192.169.0.1']

    for (const ip of publicIps) {
      expect(isPrivateOrReservedIp(ip), `expected ${ip} to be public`).toBe(false)
    }
  })

  it('detects private and reserved IPv6 addresses', () => {
    const privateIpv6 = ['::1', '::', 'fc00::1', 'fe80::1', '::ffff:127.0.0.1']

    for (const ip of privateIpv6) {
      expect(isPrivateOrReservedIp(ip), `expected ${ip} to be private/reserved`).toBe(true)
    }
  })

  it('allows public IPv6 addresses', () => {
    expect(isPrivateOrReservedIp('2606:4700:4700::1111')).toBe(false)
  })
})

describe('validateTargetUrl', () => {
  it('blocks non-http/https schemes such as file:// and ftp://', async () => {
    const fileRes = await validateTargetUrl('file:///etc/passwd', false)
    expect(fileRes).toEqual({
      ok: false,
      status: 400,
      error: 'Only http and https URLs are allowed',
    })

    const ftpRes = await validateTargetUrl('ftp://example.com/file.txt', true)
    expect(ftpRes).toEqual({
      ok: false,
      status: 400,
      error: 'Only http and https URLs are allowed',
    })
  })

  it('blocks localhost, .local, .internal, and private IPs when allowPrivateNetwork is false', async () => {
    const blockedUrls = [
      'http://localhost:3000/api',
      'http://sub.localhost/api',
      'http://service.local/api',
      'http://metadata.internal/latest',
      'http://127.0.0.1:8080/health',
      'http://192.168.1.1/admin',
      'http://[::1]:8080/',
    ]

    for (const target of blockedUrls) {
      const res = await validateTargetUrl(target, false)
      expect(res.ok, `expected ${target} to be blocked`).toBe(false)
      if (!res.ok) {
        expect(res.status).toBe(403)
      }
    }
  })

  it('blocks hostnames whose DNS resolves to a private IP when allowPrivateNetwork is false', async () => {
    vi.spyOn(dns, 'lookup').mockResolvedValueOnce([
      { address: '10.0.0.5', family: 4 },
    ] as unknown as Awaited<ReturnType<typeof dns.lookup>>)

    const res = await validateTargetUrl('https://rebind.example.com/data', false)
    expect(res).toEqual({
      ok: false,
      status: 403,
      error: 'Blocked private or internal IP address',
    })
  })

  it('allows http://localhost:3000 when allowPrivateNetwork is true', async () => {
    const res = await validateTargetUrl('http://localhost:3000/api', true)
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.url.toString()).toBe('http://localhost:3000/api')
    }
  })
})

describe('executeProxyRequest', () => {
  it('forwards method and sanitized headers while stripping host, origin, and referer', async () => {
    let capturedUrl = ''
    let capturedInit: RequestInit | undefined

    const fetchMock: typeof fetch = async (input, init) => {
      capturedUrl = String(input)
      capturedInit = init
      return new Response(JSON.stringify({ ok: true }), {
        status: 201,
        statusText: 'Created',
        headers: {
          'content-type': 'application/json',
          'x-custom': 'value',
        },
      })
    }

    const result = await executeProxyRequest(
      {
        url: 'https://8.8.8.8/items',
        method: 'post',
        headers: [
          { key: 'Content-Type', value: 'application/json' },
          { key: 'Host', value: 'evil.example' },
          { key: 'Origin', value: 'https://attacker.example' },
          { key: 'Referer', value: 'https://attacker.example/page' },
          { key: 'X-Api-Key', value: 'secret' },
        ],
        body: '{"name":"item"}',
      },
      { allowPrivateNetwork: false, fetchImpl: fetchMock }
    )

    expect(capturedUrl).toBe('https://8.8.8.8/items')
    expect(capturedInit?.method).toBe('POST')
    expect(capturedInit?.body).toBe('{"name":"item"}')

    const forwardedHeaders = capturedInit?.headers as Headers
    expect(forwardedHeaders.get('content-type')).toBe('application/json')
    expect(forwardedHeaders.get('x-api-key')).toBe('secret')
    expect(forwardedHeaders.has('host')).toBe(false)
    expect(forwardedHeaders.has('origin')).toBe(false)
    expect(forwardedHeaders.has('referer')).toBe(false)

    expect(result.statusCode).toBe(200)
    expect('error' in result.body).toBe(false)
    if (!('error' in result.body)) {
      expect(result.body.status).toBe(201)
      expect(result.body.statusText).toBe('Created')
      expect(result.body.isBase64).toBe(false)
      expect(result.body.contentType).toBe('application/json')
      expect(result.body.bodyText).toBe('{"ok":true}')
      expect(result.body.sizeBytes).toBe(Buffer.byteLength('{"ok":true}', 'utf-8'))
      expect(typeof result.body.durationMs).toBe('number')
      expect(result.body.durationMs).toBeGreaterThanOrEqual(0)
      expect(result.body.headers).toEqual(
        expect.arrayContaining([
          { key: 'content-type', value: 'application/json' },
          { key: 'x-custom', value: 'value' },
        ])
      )
    }
  })

  it('base64-encodes image/png responses with isBase64: true', async () => {
    const pngBytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

    const fetchMock: typeof fetch = async () =>
      new Response(pngBytes, {
        status: 200,
        statusText: 'OK',
        headers: {
          'content-type': 'image/png',
        },
      })

    const result = await executeProxyRequest(
      {
        url: 'http://localhost:3000/logo.png',
        method: 'GET',
      },
      { allowPrivateNetwork: true, fetchImpl: fetchMock }
    )

    expect(result.statusCode).toBe(200)
    if (!('error' in result.body)) {
      expect(result.body.isBase64).toBe(true)
      expect(result.body.contentType).toBe('image/png')
      expect(result.body.bodyText).toBe(Buffer.from(pngBytes).toString('base64'))
      expect(result.body.sizeBytes).toBe(pngBytes.byteLength)
    }
  })

  it('returns 502 when fetchImpl throws an error', async () => {
    const fetchMock: typeof fetch = async () => {
      throw new Error('Upstream connection refused')
    }

    const result = await executeProxyRequest(
      {
        url: 'http://localhost:3000/fail',
        method: 'GET',
      },
      { allowPrivateNetwork: true, fetchImpl: fetchMock }
    )

    expect(result).toEqual({
      statusCode: 502,
      body: { error: 'Upstream connection refused' },
    })
  })
})
