export type CodeLanguage = 'curl' | 'fetch' | 'python'

function quoteShellSingle(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`
}

function quotePythonDouble(value: string): string {
  const escaped = value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t')
  return `"${escaped}"`
}

export function generateCodeSnippet(
  language: CodeLanguage,
  req: {
    method: string
    url: string
    headers: Record<string, string>
    body?: string
  }
): string {
  const method = req.method.toUpperCase() || 'GET'
  const url = req.url || 'https://'
  const headerEntries = Object.entries(req.headers).filter(([k]) => k.trim().length > 0)
  const hasBody = Boolean(req.body && req.body.length > 0 && method !== 'GET')
  const body = req.body ?? ''

  if (language === 'curl') {
    const parts: string[] = [`curl -X ${method} ${quoteShellSingle(url)}`]
    for (const [key, value] of headerEntries) {
      parts.push(`  -H ${quoteShellSingle(`${key}: ${value}`)}`)
    }
    if (hasBody) {
      parts.push(`  -d ${quoteShellSingle(body)}`)
    }
    return parts.join(' \\\n')
  }

  if (language === 'fetch') {
    const options: Record<string, unknown> = { method }
    if (headerEntries.length > 0) {
      options.headers = Object.fromEntries(headerEntries)
    }
    if (hasBody) {
      options.body = body
    }

    return [
      `const response = await fetch(${JSON.stringify(url)}, ${JSON.stringify(options, null, 2)});`,
      `const data = await response.text();`,
      `console.log(response.status, data);`,
    ].join('\n')
  }

  // python (requests)
  const lines: string[] = ['import requests', '', `url = ${quotePythonDouble(url)}`]

  if (headerEntries.length > 0) {
    lines.push('headers = {')
    for (const [key, value] of headerEntries) {
      lines.push(`    ${quotePythonDouble(key)}: ${quotePythonDouble(value)},`)
    }
    lines.push('}')
  }

  if (hasBody) {
    lines.push(`payload = ${quotePythonDouble(body)}`)
  }

  const callArgs: string[] = [quotePythonDouble(method), 'url']
  if (headerEntries.length > 0) {
    callArgs.push('headers=headers')
  }
  if (hasBody) {
    callArgs.push('data=payload')
  }

  lines.push('')
  lines.push(`response = requests.request(${callArgs.join(', ')})`)
  lines.push('print(response.status_code)')
  lines.push('print(response.text)')

  return lines.join('\n')
}
