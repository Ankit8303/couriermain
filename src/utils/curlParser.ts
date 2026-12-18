import { v4 as uuidv4 } from 'uuid'
import type { AuthConfig, HttpMethod, KeyValueRow } from '../types/relayapi'

const VALID_METHODS: readonly HttpMethod[] = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH']

const VALUE_FLAGS = new Set([
  '-x',
  '--request',
  '-h',
  '--header',
  '-d',
  '--data',
  '--data-raw',
  '--data-binary',
  '--data-urlencode',
  '--data-ascii',
  '-u',
  '--user',
  '--url',
  '-a',
  '--user-agent',
  '-b',
  '--cookie',
  '-e',
  '--referer',
  '-m',
  '--max-time',
  '--connect-timeout',
  '-o',
  '--output',
  '--proxy',
  '--resolve',
])

function isHttpMethod(value: string): value is HttpMethod {
  return (VALID_METHODS as readonly string[]).includes(value)
}

function tokenizeCurl(input: string): string[] {
  const tokens: string[] = []
  let current = ''
  let tokenStarted = false
  let mode: 'none' | 'single' | 'double' | 'ansi' = 'none'

  let i = 0
  while (i < input.length) {
    const ch = input[i]

    if (mode === 'single') {
      if (ch === "'") {
        mode = 'none'
      } else {
        current += ch
      }
      i += 1
      continue
    }

    if (mode === 'ansi') {
      if (ch === "'") {
        mode = 'none'
        i += 1
        continue
      }
      if (ch === '\\' && i + 1 < input.length) {
        const next = input[i + 1]
        if (next === 'n') {
          current += '\n'
          i += 2
          continue
        }
        if (next === 'r') {
          current += '\r'
          i += 2
          continue
        }
        if (next === 't') {
          current += '\t'
          i += 2
          continue
        }
        if (next === "'" || next === '\\' || next === '"') {
          current += next
          i += 2
          continue
        }
      }
      current += ch
      i += 1
      continue
    }

    if (mode === 'double') {
      if (ch === '"') {
        mode = 'none'
        i += 1
        continue
      }
      if (ch === '\\' && i + 1 < input.length) {
        const next = input[i + 1]
        if (next === '\r' && input[i + 2] === '\n') {
          i += 3
          continue
        }
        if (next === '\n') {
          i += 2
          continue
        }
        if (next === '"' || next === '\\' || next === '$' || next === '`') {
          current += next
          i += 2
          continue
        }
      }
      current += ch
      i += 1
      continue
    }

    // mode === 'none'
    if (ch === '\\' && i + 1 < input.length) {
      const next = input[i + 1]
      if (next === '\r' && input[i + 2] === '\n') {
        i += 3
        continue
      }
      if (next === '\n') {
        i += 2
        continue
      }
      tokenStarted = true
      current += next
      i += 2
      continue
    }

    if (/\s/.test(ch)) {
      if (tokenStarted) {
        tokens.push(current)
        current = ''
        tokenStarted = false
      }
      i += 1
      continue
    }

    if (ch === '$' && input[i + 1] === "'") {
      tokenStarted = true
      mode = 'ansi'
      i += 2
      continue
    }

    if (ch === "'") {
      tokenStarted = true
      mode = 'single'
      i += 1
      continue
    }

    if (ch === '"') {
      tokenStarted = true
      mode = 'double'
      i += 1
      continue
    }

    tokenStarted = true
    current += ch
    i += 1
  }

  if (tokenStarted) {
    tokens.push(current)
  }

  return tokens
}

function isLikelyUrl(candidate: string): boolean {
  const trimmed = candidate.trim()
  if (!trimmed) return false
  if (/^https?:\/\/\S+/i.test(trimmed)) return true
  if (/^\{\{\s*[a-zA-Z0-9_.-]+\s*\}\}/.test(trimmed)) return true
  if (/^localhost(:\d+)?(\/.*)?$/i.test(trimmed)) return true
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(:\d+)?(\/.*)?$/.test(trimmed)) return true
  return false
}

export function parseCurlCommand(curlText: string): {
  method: HttpMethod
  url: string
  headers: KeyValueRow[]
  body: string
  auth?: Partial<AuthConfig>
} {
  const trimmedInput = curlText.trim()
  if (!trimmedInput) {
    throw new Error('cURL command is empty.')
  }

  const tokens = tokenizeCurl(trimmedInput)
  if (tokens.length === 0) {
    throw new Error('Could not parse cURL command.')
  }

  let startIndex = 0
  if (tokens[0].toLowerCase() === 'curl') {
    startIndex = 1
  }

  let explicitMethod: string | null = null
  let url = ''
  const headers: KeyValueRow[] = []
  const dataParts: string[] = []
  let hasData = false
  let auth: Partial<AuthConfig> | undefined

  const applyHeader = (rawHeader: string) => {
    const colonIdx = rawHeader.indexOf(':')
    if (colonIdx === -1) return
    const key = rawHeader.slice(0, colonIdx).trim()
    const value = rawHeader.slice(colonIdx + 1).trim()
    if (!key) return

    if (key.toLowerCase() === 'authorization') {
      const bearerMatch = /^Bearer\s+(.+)$/i.exec(value)
      if (bearerMatch) {
        auth = {
          type: 'bearer',
          bearerToken: bearerMatch[1].trim(),
        }
        return
      }
      const basicMatch = /^Basic\s+(.+)$/i.exec(value)
      if (basicMatch) {
        try {
          const decoded = atob(basicMatch[1].trim())
          const sepIdx = decoded.indexOf(':')
          auth = {
            type: 'basic',
            basicUser: sepIdx >= 0 ? decoded.slice(0, sepIdx) : decoded,
            basicPass: sepIdx >= 0 ? decoded.slice(sepIdx + 1) : '',
          }
          return
        } catch {
          // Fall through and keep as header if base64 decoding fails
        }
      }
    }

    headers.push({
      id: uuidv4(),
      key,
      value,
      enabled: true,
    })
  }

  const applyBasicUser = (userPass: string) => {
    const sepIdx = userPass.indexOf(':')
    auth = {
      type: 'basic',
      basicUser: sepIdx >= 0 ? userPass.slice(0, sepIdx) : userPass,
      basicPass: sepIdx >= 0 ? userPass.slice(sepIdx + 1) : '',
    }
  }

  let i = startIndex
  while (i < tokens.length) {
    const token = tokens[i]

    // Handle --flag=value syntax
    if (token.startsWith('--') && token.includes('=')) {
      const eqIdx = token.indexOf('=')
      const flag = token.slice(0, eqIdx).toLowerCase()
      const val = token.slice(eqIdx + 1)

      if (flag === '--request') {
        explicitMethod = val.toUpperCase()
      } else if (flag === '--header') {
        applyHeader(val)
      } else if (
        flag === '--data' ||
        flag === '--data-raw' ||
        flag === '--data-binary' ||
        flag === '--data-urlencode' ||
        flag === '--data-ascii'
      ) {
        hasData = true
        dataParts.push(val)
      } else if (flag === '--user') {
        applyBasicUser(val)
      } else if (flag === '--url') {
        url = val
      } else if (flag === '--user-agent') {
        applyHeader(`User-Agent: ${val}`)
      } else if (flag === '--cookie') {
        applyHeader(`Cookie: ${val}`)
      }
      i += 1
      continue
    }

    // Handle short attached flags like -XPOST or -H"..."
    if (/^-[XHdu][^\s]+/.test(token)) {
      const flag = token.slice(0, 2)
      const val = token.slice(2)
      if (flag === '-X') {
        explicitMethod = val.toUpperCase()
      } else if (flag === '-H') {
        applyHeader(val)
      } else if (flag === '-d') {
        hasData = true
        dataParts.push(val)
      } else if (flag === '-u') {
        applyBasicUser(val)
      }
      i += 1
      continue
    }

    const lower = token.toLowerCase()

    if (token === '-X' || lower === '--request') {
      if (i + 1 < tokens.length) {
        explicitMethod = tokens[i + 1].toUpperCase()
        i += 2
        continue
      }
    } else if (token === '-H' || lower === '--header') {
      if (i + 1 < tokens.length) {
        applyHeader(tokens[i + 1])
        i += 2
        continue
      }
    } else if (
      token === '-d' ||
      lower === '--data' ||
      lower === '--data-raw' ||
      lower === '--data-binary' ||
      lower === '--data-urlencode' ||
      lower === '--data-ascii'
    ) {
      if (i + 1 < tokens.length) {
        hasData = true
        dataParts.push(tokens[i + 1])
        i += 2
        continue
      }
    } else if (token === '-u' || lower === '--user') {
      if (i + 1 < tokens.length) {
        applyBasicUser(tokens[i + 1])
        i += 2
        continue
      }
    } else if (lower === '--url') {
      if (i + 1 < tokens.length) {
        url = tokens[i + 1]
        i += 2
        continue
      }
    } else if (token === '-A' || lower === '--user-agent') {
      if (i + 1 < tokens.length) {
        applyHeader(`User-Agent: ${tokens[i + 1]}`)
        i += 2
        continue
      }
    } else if (token === '-b' || lower === '--cookie') {
      if (i + 1 < tokens.length) {
        applyHeader(`Cookie: ${tokens[i + 1]}`)
        i += 2
        continue
      }
    } else if (VALUE_FLAGS.has(lower)) {
      i += 2
      continue
    } else if (token.startsWith('-')) {
      i += 1
      continue
    } else if (!url && isLikelyUrl(token)) {
      url = token
      i += 1
      continue
    }

    i += 1
  }

  if (!url || !isLikelyUrl(url)) {
    throw new Error(
      'Could not find a valid URL in the cURL command. Include a full URL (e.g. https://api.example.com) or --url.'
    )
  }

  let method: HttpMethod
  if (explicitMethod && isHttpMethod(explicitMethod)) {
    method = explicitMethod
  } else {
    method = hasData ? 'POST' : 'GET'
  }

  const body = dataParts.join('&')

  return {
    method,
    url,
    headers,
    body,
    ...(auth ? { auth } : {}),
  }
}
