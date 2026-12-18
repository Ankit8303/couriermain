import { describe, expect, it } from 'vitest'
import type { Environment, KeyValueRow } from '../../types/relayapi'
import {
  buildVariablesMap,
  formatByteSize,
  interpolateVariables,
} from '../variables'

function makeRow(
  key: string,
  value: string,
  enabled = true,
  id = 'row-1'
): KeyValueRow {
  return { id, key, value, enabled }
}

describe('buildVariablesMap', () => {
  it('ignores disabled rows and empty or whitespace-only keys', () => {
    const globals: KeyValueRow[] = [
      makeRow('baseUrl', 'https://api.example.com', true, '1'),
      makeRow('disabledVar', 'should-not-appear', false, '2'),
      makeRow('', 'empty-key', true, '3'),
      makeRow('   ', 'whitespace-key', true, '4'),
      makeRow('  trimmedKey  ', 'trimmed-value', true, '5'),
    ]

    const result = buildVariablesMap(globals, null)

    expect(result).toEqual({
      baseUrl: 'https://api.example.com',
      trimmedKey: 'trimmed-value',
    })
  })

  it('overrides global variables with enabled active environment variables', () => {
    const globals: KeyValueRow[] = [
      makeRow('baseUrl', 'https://global.example.com', true, 'g1'),
      makeRow('apiKey', 'global-key', true, 'g2'),
      makeRow('onlyGlobal', 'global-only', true, 'g3'),
    ]

    const activeEnv: Environment = {
      id: 'env-1',
      name: 'Staging',
      variables: [
        makeRow('baseUrl', 'https://staging.example.com', true, 'e1'),
        makeRow('apiKey', 'disabled-env-key', false, 'e2'),
        makeRow('   ', 'ignored', true, 'e3'),
        makeRow('envOnly', 'staging-only', true, 'e4'),
      ],
    }

    const result = buildVariablesMap(globals, activeEnv)

    expect(result).toEqual({
      baseUrl: 'https://staging.example.com',
      apiKey: 'global-key',
      onlyGlobal: 'global-only',
      envOnly: 'staging-only',
    })
  })
})

describe('interpolateVariables', () => {
  it('replaces multiple variables including whitespace inside braces', () => {
    const vars = {
      protocol: 'https',
      baseUrl: 'api.example.com',
      'user.id': '42',
      empty: '',
    }

    const { result, unresolved } = interpolateVariables(
      '{{protocol}}://{{ baseUrl }}/users/{{  user.id  }}?empty={{empty}}',
      vars
    )

    expect(result).toBe('https://api.example.com/users/42?empty=')
    expect(unresolved).toEqual([])
  })

  it('leaves unresolved variables literal and reports them deduplicated', () => {
    const vars = {
      host: 'example.com',
    }

    const { result, unresolved } = interpolateVariables(
      'https://{{host}}/{{missing}}/items/{{ missing }}/{{other}}',
      vars
    )

    expect(result).toBe('https://example.com/{{missing}}/items/{{ missing }}/{{other}}')
    expect(unresolved).toEqual(['missing', 'other'])
  })

  it('returns empty string unchanged and ignores Object.prototype properties', () => {
    expect(interpolateVariables('', { a: '1' })).toEqual({
      result: '',
      unresolved: [],
    })

    const protoCheck = interpolateVariables('{{toString}}/{{constructor}}', {})
    expect(protoCheck).toEqual({
      result: '{{toString}}/{{constructor}}',
      unresolved: ['toString', 'constructor'],
    })
  })
})

describe('formatByteSize', () => {
  it('formats zero, negative, and non-finite values as 0 B', () => {
    expect(formatByteSize(0)).toBe('0 B')
    expect(formatByteSize(-100)).toBe('0 B')
    expect(formatByteSize(Number.NaN)).toBe('0 B')
    expect(formatByteSize(Number.POSITIVE_INFINITY)).toBe('0 B')
  })

  it('formats byte values under 1024 B', () => {
    expect(formatByteSize(1)).toBe('1 B')
    expect(formatByteSize(512)).toBe('512 B')
    expect(formatByteSize(1023)).toBe('1023 B')
    expect(formatByteSize(512.6)).toBe('513 B')
  })

  it('formats kilobyte values', () => {
    expect(formatByteSize(1024)).toBe('1.0 KB')
    expect(formatByteSize(1536)).toBe('1.5 KB')
    expect(formatByteSize(1024 * 1024 - 1)).toBe('1024.0 KB')
  })

  it('formats megabyte values', () => {
    expect(formatByteSize(1024 * 1024)).toBe('1.00 MB')
    expect(formatByteSize(2.5 * 1024 * 1024)).toBe('2.50 MB')
  })
})
