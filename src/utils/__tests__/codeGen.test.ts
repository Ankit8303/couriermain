import { describe, expect, it } from 'vitest'
import { generateCodeSnippet } from '../codeGen'

describe('generateCodeSnippet', () => {
  const postRequest = {
    method: 'post',
    url: 'https://api.example.com/users',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer token123',
      '   ': 'ignored',
    },
    body: '{"name":"Alice"}',
  }

  const getRequest = {
    method: 'GET',
    url: 'https://api.example.com/users?page=1',
    headers: {
      Accept: 'application/json',
    },
    body: 'should-be-omitted-for-get',
  }

  it('generates curl snippets with headers and body, and omits body for GET', () => {
    const postSnippet = generateCodeSnippet('curl', postRequest)
    expect(postSnippet).toBe(
      [
        "curl -X POST 'https://api.example.com/users'",
        "  -H 'Content-Type: application/json'",
        "  -H 'Authorization: Bearer token123'",
        `  -d '{"name":"Alice"}'`,
      ].join(' \\\n')
    )

    const getSnippet = generateCodeSnippet('curl', getRequest)
    expect(getSnippet).toBe(
      [
        "curl -X GET 'https://api.example.com/users?page=1'",
        "  -H 'Accept: application/json'",
      ].join(' \\\n')
    )
    expect(getSnippet).not.toContain(' -d ')
  })

  it('generates fetch snippets with headers and body, and omits body for GET', () => {
    const postSnippet = generateCodeSnippet('fetch', postRequest)
    expect(postSnippet).toContain('await fetch("https://api.example.com/users"')
    expect(postSnippet).toContain('"method": "POST"')
    expect(postSnippet).toContain('"Content-Type": "application/json"')
    expect(postSnippet).toContain('"Authorization": "Bearer token123"')
    expect(postSnippet).toContain('"body": "{\\"name\\":\\"Alice\\"}"')

    const getSnippet = generateCodeSnippet('fetch', getRequest)
    expect(getSnippet).toContain('"method": "GET"')
    expect(getSnippet).toContain('"Accept": "application/json"')
    expect(getSnippet).not.toContain('"body"')
  })

  it('generates python requests snippets with headers and body, and omits body for GET', () => {
    const postSnippet = generateCodeSnippet('python', postRequest)
    expect(postSnippet).toBe(
      [
        'import requests',
        '',
        'url = "https://api.example.com/users"',
        'headers = {',
        '    "Content-Type": "application/json",',
        '    "Authorization": "Bearer token123",',
        '}',
        'payload = "{\\"name\\":\\"Alice\\"}"',
        '',
        'response = requests.request("POST", url, headers=headers, data=payload)',
        'print(response.status_code)',
        'print(response.text)',
      ].join('\n')
    )

    const getSnippet = generateCodeSnippet('python', getRequest)
    expect(getSnippet).toBe(
      [
        'import requests',
        '',
        'url = "https://api.example.com/users?page=1"',
        'headers = {',
        '    "Accept": "application/json",',
        '}',
        '',
        'response = requests.request("GET", url, headers=headers)',
        'print(response.status_code)',
        'print(response.text)',
      ].join('\n')
    )
  })
})
