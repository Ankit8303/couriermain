import { describe, expect, it } from 'vitest'
import { parseCurlCommand } from '../curlParser'

describe('parseCurlCommand', () => {
  it('parses a simple GET request', () => {
    const parsed = parseCurlCommand('curl https://api.example.com/users')

    expect(parsed).toEqual({
      method: 'GET',
      url: 'https://api.example.com/users',
      headers: [],
      body: '',
    })
  })

  it('handles multiline backslash continuations', () => {
    const cmd = `curl -X PATCH \\
      https://api.example.com/users/1 \\
      -H 'Content-Type: application/json' \\
      -d '{"active":true}'`

    const parsed = parseCurlCommand(cmd)

    expect(parsed.method).toBe('PATCH')
    expect(parsed.url).toBe('https://api.example.com/users/1')
    expect(parsed.headers).toHaveLength(1)
    expect(parsed.headers[0]).toMatchObject({
      key: 'Content-Type',
      value: 'application/json',
      enabled: true,
    })
    expect(parsed.body).toBe('{"active":true}')
  })

  it('parses -X POST with single quotes, double quotes, and escaped quotes in -d', () => {
    const singleQuoted = parseCurlCommand(
      `curl -X POST https://api.example.com/items -H 'Accept: application/json' -d '{"name":"widget"}'`
    )
    expect(singleQuoted.method).toBe('POST')
    expect(singleQuoted.body).toBe('{"name":"widget"}')

    const doubleQuoted = parseCurlCommand(
      `curl -X POST "https://api.example.com/items" -H "X-Custom: hello \\"world\\"" -d "{\\"name\\":\\"widget\\"}"`
    )
    expect(doubleQuoted.method).toBe('POST')
    expect(doubleQuoted.headers[0]).toMatchObject({
      key: 'X-Custom',
      value: 'hello "world"',
    })
    expect(doubleQuoted.body).toBe('{"name":"widget"}')
  })

  it('extracts Basic Auth from -u user:pass and --user', () => {
    const parsed = parseCurlCommand(
      'curl -u alice:s3cr3t https://api.example.com/private'
    )

    expect(parsed.auth).toEqual({
      type: 'basic',
      basicUser: 'alice',
      basicPass: 's3cr3t',
    })
  })

  it('extracts Authorization: Bearer ... into auth config without adding it to headers', () => {
    const parsed = parseCurlCommand(
      'curl -H "Authorization: Bearer my-jwt-token" -H "Accept: application/json" https://api.example.com/me'
    )

    expect(parsed.auth).toEqual({
      type: 'bearer',
      bearerToken: 'my-jwt-token',
    })
    expect(parsed.headers).toHaveLength(1)
    expect(parsed.headers[0]).toMatchObject({
      key: 'Accept',
      value: 'application/json',
    })
  })

  it('infers POST when --data is provided without -X', () => {
    const parsed = parseCurlCommand(
      'curl --data \'{"hello":"world"}\' https://api.example.com/echo'
    )

    expect(parsed.method).toBe('POST')
    expect(parsed.body).toBe('{"hello":"world"}')
  })

  it('supports --url and --url= flags', () => {
    const withSpace = parseCurlCommand('curl --url https://api.example.com/v1')
    expect(withSpace.url).toBe('https://api.example.com/v1')

    const withEquals = parseCurlCommand('curl --url=https://api.example.com/v2')
    expect(withEquals.url).toBe('https://api.example.com/v2')
  })

  it('throws on empty input, missing URL, or invalid URL', () => {
    expect(() => parseCurlCommand('   ')).toThrow(/empty/i)
    expect(() => parseCurlCommand('curl -X GET')).toThrow(/valid URL/i)
    expect(() => parseCurlCommand('curl -X POST not_a_valid_url')).toThrow(/valid URL/i)
  })
})
